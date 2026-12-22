import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { Client } from '../models/Client.js';
import { Package } from '../models/Package.js';
import { MonthlySubscription } from '../models/MonthlySubscription.js';
import { ensureMonthlySubscription } from '../services/subscriptionService.js';
import { calculateSubscriptionProgress } from '../services/progressService.js';
import { Deliverable } from '../models/Deliverable.js';
import { recordActivity } from '../services/activityLogService.js';
import { getCurrentISTDateParts } from '../utils/dateUtils.js';
import { generateInitialPassword } from '../utils/passwordUtils.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createClient = asyncHandler(async (req, res) => {
  const {
    businessName,
    contactPerson,
    email,
    phone,
    businessCategory,
    logo,
    status,
    packageId,
    monthlyFee,
    currency,
    initialPassword,
  } = req.body;

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new ApiError(409, 'A user with this email already exists');
  }

  const pkg = await Package.findById(packageId);
  if (!pkg) {
    throw new ApiError(404, 'Selected package not found');
  }

  const passwordPlain = initialPassword || generateInitialPassword();
  const { month, year } = getCurrentISTDateParts();

  let createdUser = null;
  let createdClient = null;
  let createdSubscription = null;

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const [user] = await User.create(
        [
          {
            email,
            password: passwordPlain,
            role: 'client',
            isActive: status === 'active',
          },
        ],
        { session }
      );
      createdUser = user;

      const [client] = await Client.create(
        [
          {
            userId: user._id,
            businessName,
            contactPerson,
            phone,
            businessCategory,
            logo,
            defaultPackageId: pkg._id,
            status,
          },
        ],
        { session }
      );
      createdClient = client;

      const subResult = await ensureMonthlySubscription({
        clientId: client._id,
        packageId: pkg._id,
        month,
        year,
        monthlyFee,
        currency,
        actorId: req.user._id,
        session,
      });
      createdSubscription = subResult.subscription;

      await recordActivity(
        {
          actorId: req.user._id,
          clientId: client._id,
          subscriptionId: createdSubscription._id,
          action: 'CLIENT_CREATED',
          newValue: { businessName, contactPerson, email, status, packageName: pkg.name },
          description: `Created client "${businessName}" with package "${pkg.name}"`,
        },
        session
      );
    });
  } catch (err) {
    // Fallback if MongoDB is standalone (transactions require replica set)
    if (err?.message?.includes('Transaction numbers are only allowed on a replica set')) {
      createdUser = await User.create({
        email,
        password: passwordPlain,
        role: 'client',
        isActive: status === 'active',
      });
      try {
        createdClient = await Client.create({
          userId: createdUser._id,
          businessName,
          contactPerson,
          phone,
          businessCategory,
          logo,
          defaultPackageId: pkg._id,
          status,
        });
        const subResult = await ensureMonthlySubscription({
          clientId: createdClient._id,
          packageId: pkg._id,
          month,
          year,
          monthlyFee,
          currency,
          actorId: req.user._id,
        });
        createdSubscription = subResult.subscription;
        await recordActivity({
          actorId: req.user._id,
          clientId: createdClient._id,
          subscriptionId: createdSubscription._id,
          action: 'CLIENT_CREATED',
          newValue: { businessName, contactPerson, email, status, packageName: pkg.name },
          description: `Created client "${businessName}" with package "${pkg.name}"`,
        });
      } catch (innerErr) {
        if (createdClient) await Client.deleteOne({ _id: createdClient._id });
        if (createdUser) await User.deleteOne({ _id: createdUser._id });
        throw innerErr;
      }
    } else {
      throw err;
    }
  } finally {
    await session.endSession();
  }

  res.status(201).json({
    success: true,
    data: {
      client: createdClient,
      user: {
        _id: createdUser._id,
        email: createdUser.email,
        isActive: createdUser.isActive,
      },
      subscription: createdSubscription,
      initialPassword: passwordPlain,
    },
  });
});

export const listClients = asyncHandler(async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
  const search = (req.query.search || '').trim();
  const status = req.query.status || 'all';

  const filter = {};
  if (status === 'active' || status === 'inactive') {
    filter.status = status;
  }
  if (search) {
    filter.$or = [
      { businessName: { $regex: search, $options: 'i' } },
      { contactPerson: { $regex: search, $options: 'i' } },
      { businessCategory: { $regex: search, $options: 'i' } },
    ];
  }

  const [clients, total] = await Promise.all([
    Client.find(filter)
      .populate('userId', 'email isActive lastLoginAt')
      .populate('defaultPackageId', 'name deliverables')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Client.countDocuments(filter),
  ]);

  const { month, year } = getCurrentISTDateParts();
  const clientIds = clients.map((c) => c._id);
  const currentSubs = await MonthlySubscription.find({
    clientId: { $in: clientIds },
    month,
    year,
  }).lean();
  const subIds = currentSubs.map((s) => s._id);
  const subDeliverables = await Deliverable.find({ subscriptionId: { $in: subIds } })
    .select('subscriptionId type status')
    .lean();

  const delivBySub = new Map();
  for (const d of subDeliverables) {
    const k = d.subscriptionId.toString();
    if (!delivBySub.has(k)) delivBySub.set(k, []);
    delivBySub.get(k).push(d);
  }
  const subByClient = new Map(currentSubs.map((s) => [s.clientId.toString(), s]));

  const enrichedClients = await Promise.all(
    clients.map(async (c) => {
      const sub = subByClient.get(c._id.toString());
      if (!sub) {
        return { ...c, currentMonthSummary: null };
      }
      const progress = await calculateSubscriptionProgress(sub, delivBySub.get(sub._id.toString()) || []);
      return {
        ...c,
        currentMonthSummary: {
          month,
          year,
          packageName: sub.packageSnapshot?.name || c.defaultPackageId?.name || 'Unassigned',
          overallCompleted: progress.summary.overallCompleted,
          overallTarget: progress.summary.overallTarget,
          overallProgressPercent: progress.summary.overallProgressPercent,
        },
      };
    })
  );

  res.status(200).json({
    success: true,
    data: enrichedClients,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
});

export const getClientById = asyncHandler(async (req, res) => {
  const client = await Client.findById(req.params.id)
    .populate('userId', 'email isActive lastLoginAt')
    .populate('defaultPackageId', 'name description deliverables')
    .lean();

  if (!client) {
    throw new ApiError(404, 'Client not found');
  }

  const subscriptions = await MonthlySubscription.find({ clientId: client._id })
    .sort({ year: -1, month: -1 })
    .limit(12)
    .lean();

  res.status(200).json({
    success: true,
    data: {
      client,
      subscriptions,
    },
  });
});

export const updateClient = asyncHandler(async (req, res) => {
  const client = await Client.findById(req.params.id);
  if (!client) {
    throw new ApiError(404, 'Client not found');
  }

  const allowedFields = ['businessName', 'contactPerson', 'phone', 'businessCategory', 'logo', 'defaultPackageId'];
  const oldValue = {};
  const newValue = {};

  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      oldValue[field] = client[field];
      client[field] = req.body[field];
      newValue[field] = req.body[field];
    }
  }

  if (req.body.defaultPackageId) {
    const pkg = await Package.findById(req.body.defaultPackageId);
    if (!pkg) {
      throw new ApiError(404, 'Package not found');
    }
  }

  await client.save();

  await recordActivity({
    actorId: req.user._id,
    clientId: client._id,
    action: 'CLIENT_UPDATED',
    oldValue,
    newValue,
    description: `Updated client profile for "${client.businessName}"`,
  });

  const updated = await Client.findById(client._id)
    .populate('userId', 'email isActive lastLoginAt')
    .populate('defaultPackageId', 'name deliverables')
    .lean();

  res.status(200).json({
    success: true,
    data: updated,
  });
});

export const updateClientStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  const client = await Client.findById(req.params.id);
  if (!client) {
    throw new ApiError(404, 'Client not found');
  }

  const previousStatus = client.status;
  client.status = status;
  await client.save();

  await User.findByIdAndUpdate(client.userId, { isActive: status === 'active' });

  await recordActivity({
    actorId: req.user._id,
    clientId: client._id,
    action: status === 'active' ? 'CLIENT_ACTIVATED' : 'CLIENT_DEACTIVATED',
    oldValue: { status: previousStatus },
    newValue: { status },
    description: `${status === 'active' ? 'Activated' : 'Deactivated'} client "${client.businessName}"`,
  });

  res.status(200).json({
    success: true,
    data: client,
  });
});

export const resetClientPassword = asyncHandler(async (req, res) => {
  const client = await Client.findById(req.params.id);
  if (!client) {
    throw new ApiError(404, 'Client not found');
  }

  const user = await User.findById(client.userId);
  if (!user) {
    throw new ApiError(404, 'Client user account not found');
  }

  const newPassword = req.body?.newPassword || generateInitialPassword();
  user.password = newPassword;
  await user.save();

  await recordActivity({
    actorId: req.user._id,
    clientId: client._id,
    action: 'PASSWORD_RESET',
    description: `Reset login password for client "${client.businessName}"`,
  });

  res.status(200).json({
    success: true,
    data: {
      temporaryPassword: newPassword,
    },
    message: 'Client password reset successfully',
  });
});

export const deleteClient = asyncHandler(async (req, res) => {
  const client = await Client.findById(req.params.id);
  if (!client) {
    throw new ApiError(404, 'Client not found');
  }

  const snapshot = {
    businessName: client.businessName,
    contactPerson: client.contactPerson,
    userId: client.userId,
  };

  await Promise.all([
    Deliverable.deleteMany({ clientId: client._id }),
    MonthlySubscription.deleteMany({ clientId: client._id }),
    Client.deleteOne({ _id: client._id }),
    User.deleteOne({ _id: client.userId }),
  ]);

  await recordActivity({
    actorId: req.user._id,
    clientId: null,
    action: 'CLIENT_DELETED',
    oldValue: snapshot,
    description: `Permanently deleted client "${snapshot.businessName}" and all associated records`,
  });

  res.status(200).json({
    success: true,
    message: `Client "${snapshot.businessName}" permanently deleted`,
  });
});
