import { Client } from '../models/Client.js';
import { Package } from '../models/Package.js';
import { MonthlySubscription } from '../models/MonthlySubscription.js';
import { Deliverable } from '../models/Deliverable.js';
import { calculateSubscriptionProgress } from '../services/progressService.js';
import { getEffectiveStorySlots } from '../services/storySlotService.js';
import {
  buildPackageSnapshot,
  ensureMonthlySubscription,
  reconcileCurrentMonthSubscriptions,
} from '../services/subscriptionService.js';
import { recordActivity } from '../services/activityLogService.js';
import { broadcastPortalEvent } from '../services/wsService.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createSubscription = asyncHandler(async (req, res) => {
  const { clientId, packageId, month, year } = req.body;

  const client = await Client.findById(clientId);
  if (!client) {
    throw new ApiError(404, 'Client not found');
  }

  const existing = await MonthlySubscription.findOne({ clientId, year, month });
  if (existing) {
    throw new ApiError(409, `Subscription already exists for ${month}/${year}`);
  }

  const { subscription } = await ensureMonthlySubscription({
    clientId,
    packageId,
    month,
    year,
    actorId: req.user._id,
  });

  const progress = await calculateSubscriptionProgress(subscription, []);

  res.status(201).json({
    success: true,
    data: {
      subscription,
      progress,
    },
  });
});

export const listSubscriptions = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.clientId) filter.clientId = req.query.clientId;
  if (req.query.month) filter.month = Number(req.query.month);
  if (req.query.year) filter.year = Number(req.query.year);
  if (req.query.status) filter.subscriptionStatus = req.query.status;

  const subscriptions = await MonthlySubscription.find(filter)
    .populate('clientId', 'businessName contactPerson status')
    .sort({ year: -1, month: -1, createdAt: -1 })
    .lean();

  const subIds = subscriptions.map((s) => s._id);
  const allDeliverables = await Deliverable.find({ subscriptionId: { $in: subIds } })
    .select('subscriptionId type status')
    .lean();

  const bySub = new Map();
  for (const d of allDeliverables) {
    const key = d.subscriptionId.toString();
    if (!bySub.has(key)) bySub.set(key, []);
    bySub.get(key).push(d);
  }

  const enriched = await Promise.all(
    subscriptions.map(async (sub) => {
      const progress = await calculateSubscriptionProgress(sub, bySub.get(sub._id.toString()) || []);
      return { ...sub, storySlots: getEffectiveStorySlots(sub), progress };
    })
  );

  res.status(200).json({
    success: true,
    data: enriched,
  });
});

export const getSubscriptionById = asyncHandler(async (req, res) => {
  const subscription = await MonthlySubscription.findById(req.params.id)
    .populate('clientId', 'businessName contactPerson status')
    .lean();

  if (!subscription) {
    throw new ApiError(404, 'Monthly subscription not found');
  }

  const deliverables = await Deliverable.find({ subscriptionId: subscription._id })
    .sort({ createdAt: -1 })
    .lean();

  const progress = await calculateSubscriptionProgress(subscription, deliverables);

  res.status(200).json({
    success: true,
    data: {
      subscription: { ...subscription, storySlots: getEffectiveStorySlots(subscription) },
      progress,
      deliverables,
    },
  });
});

export const updateSubscription = asyncHandler(async (req, res) => {
  const subscription = await MonthlySubscription.findById(req.params.id);
  if (!subscription) {
    throw new ApiError(404, 'Monthly subscription not found');
  }

  const oldValue = {
    subscriptionStatus: subscription.subscriptionStatus,
    packageId: subscription.packageId,
    packageSnapshot: subscription.packageSnapshot,
  };

  if (req.body.subscriptionStatus) {
    subscription.subscriptionStatus = req.body.subscriptionStatus;
  }

  if (req.body.packageId) {
    const pkg = await Package.findById(req.body.packageId);
    if (!pkg) {
      throw new ApiError(404, 'Package not found');
    }
    subscription.packageId = pkg._id;
    subscription.packageSnapshot = buildPackageSnapshot(pkg);
  } else if (req.body.packageSnapshot) {
    subscription.packageSnapshot = req.body.packageSnapshot;
  }

  await subscription.save();

  await recordActivity({
    actorId: req.user._id,
    clientId: subscription.clientId,
    subscriptionId: subscription._id,
    action: 'SUBSCRIPTION_UPDATED',
    oldValue,
    newValue: {
      subscriptionStatus: subscription.subscriptionStatus,
      packageId: subscription.packageId,
      packageSnapshot: subscription.packageSnapshot,
    },
    description: `Updated ${subscription.month}/${subscription.year} subscription`,
  });

  const progress = await calculateSubscriptionProgress(subscription);

  res.status(200).json({
    success: true,
    data: {
      subscription,
      progress,
    },
  });
});

export const reconcileSubscriptions = asyncHandler(async (req, res) => {
  const result = await reconcileCurrentMonthSubscriptions(req.user._id);
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const updateSubscriptionPayment = asyncHandler(async (req, res) => {
  const { monthlyFee, amountPaid, currency, paymentNote } = req.body;
  const subscription = await MonthlySubscription.findById(req.params.id);
  if (!subscription) {
    throw new ApiError(404, 'Monthly subscription not found');
  }

  let paymentStatus = 'UNPAID';
  if (amountPaid > 0 && (monthlyFee === 0 || amountPaid >= monthlyFee)) {
    paymentStatus = 'PAID';
  } else if (amountPaid > 0) {
    paymentStatus = 'PARTIAL';
  }

  const oldValue = subscription.payment || {};
  subscription.payment = {
    monthlyFee,
    amountPaid,
    currency: currency || 'INR',
    paymentStatus,
    paymentNote: paymentNote || '',
    updatedAt: new Date(),
  };
  await subscription.save();

  await recordActivity({
    actorId: req.user._id,
    clientId: subscription.clientId,
    subscriptionId: subscription._id,
    action: 'SUBSCRIPTION_UPDATED',
    oldValue: { payment: oldValue },
    newValue: { payment: subscription.payment },
    description: `Updated ${subscription.month}/${subscription.year} payment: ${subscription.payment.currency} ${amountPaid} / ${monthlyFee} (${paymentStatus})`,
  });

  broadcastPortalEvent({
    clientId: subscription.clientId,
    event: 'subscription:updated',
    adminPayload: {
      subscriptionId: subscription._id.toString(),
      payment: subscription.payment,
    },
    clientPayload: {
      subscriptionId: subscription._id.toString(),
      payment: subscription.payment,
    },
  });

  res.status(200).json({
    success: true,
    data: {
      subscription,
      payment: subscription.payment,
    },
  });
});
