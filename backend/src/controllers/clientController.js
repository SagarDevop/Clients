import { MonthlySubscription } from '../models/MonthlySubscription.js';
import { Deliverable } from '../models/Deliverable.js';
import { Feedback } from '../models/Feedback.js';
import { calculateSubscriptionProgress } from '../services/progressService.js';
import { broadcastPortalEvent } from '../services/wsService.js';
import { ApiError } from '../utils/ApiError.js';
import { getCurrentISTDateParts, getMonthName } from '../utils/dateUtils.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function sanitizeProgressForClient(progress) {
  const { categories, customServices = [], summary } = progress;
  const safeCategories = {};
  for (const [key, cat] of Object.entries(categories)) {
    safeCategories[key] = {
      label: cat.label,
      type: cat.type,
      target: cat.target,
      completed: cat.approved,
      remaining: cat.remaining,
      extra: cat.extra,
      progressPercent: cat.progressPercent,
    };
  }

  const safeCustomServices = customServices.map((cs) => ({
    name: cs.name,
    label: cs.label,
    type: cs.type,
    target: cs.target,
    completed: cs.approved,
    remaining: cs.remaining,
    extra: cs.extra,
    progressPercent: cs.progressPercent,
  }));

  return {
    categories: safeCategories,
    customServices: safeCustomServices,
    summary: {
      overallTarget: summary.overallTarget,
      overallCompleted: summary.overallCompleted,
      overallRemaining: summary.overallRemaining,
      overallExtra: summary.overallExtra,
      overallProgressPercent: summary.overallProgressPercent,
    },
  };
}

function sanitizeDeliverableForClient(d) {
  return {
    _id: d._id,
    type: d.type,
    title: d.title,
    description: d.description,
    publishedDate: d.publishedDate,
    publishedUrl: d.publishedUrl,
    approvedAt: d.approvedAt,
  };
}

export const getClientDashboard = asyncHandler(async (req, res) => {
  const client = req.client;
  const ist = getCurrentISTDateParts();
  const month = Number(req.query.month) || ist.month;
  const year = Number(req.query.year) || ist.year;

  const [subscription, availableMonths] = await Promise.all([
    MonthlySubscription.findOne({ clientId: client._id, month, year }).lean(),
    MonthlySubscription.find({ clientId: client._id })
      .select('month year subscriptionStatus packageSnapshot.name')
      .sort({ year: -1, month: -1 })
      .lean(),
  ]);

  if (!subscription) {
    return res.status(200).json({
      success: true,
      data: {
        client: {
          businessName: client.businessName,
          contactPerson: client.contactPerson,
          businessCategory: client.businessCategory,
          logo: client.logo,
        },
        period: { month, year, monthName: getMonthName(month) },
        subscription: null,
        progress: null,
        recentActivities: [],
        availableMonths,
      },
    });
  }

  const approvedDeliverables = await Deliverable.find({
    clientId: client._id,
    subscriptionId: subscription._id,
    status: 'APPROVED',
  })
    .sort({ publishedDate: -1, approvedAt: -1 })
    .lean();

  const fullProgress = await calculateSubscriptionProgress(subscription, approvedDeliverables);
  const progress = sanitizeProgressForClient(fullProgress);

  const recentActivities = approvedDeliverables.slice(0, 5).map((d) => ({
    _id: d._id,
    type: d.type,
    title: d.title,
    date: d.publishedDate || d.approvedAt,
    publishedUrl: d.publishedUrl,
  }));

  return res.status(200).json({
    success: true,
    data: {
      client: {
        businessName: client.businessName,
        contactPerson: client.contactPerson,
        businessCategory: client.businessCategory,
        logo: client.logo,
      },
      period: { month, year, monthName: getMonthName(month) },
      subscription: {
        _id: subscription._id,
        month: subscription.month,
        year: subscription.year,
        packageName: subscription.packageSnapshot?.name,
        subscriptionStatus: subscription.subscriptionStatus,
        payment: subscription.payment || {
          monthlyFee: 0,
          amountPaid: 0,
          currency: 'INR',
          paymentStatus: 'UNPAID',
          paymentNote: '',
        },
      },
      progress,
      recentActivities,
      availableMonths,
    },
  });
});

export const getClientSubscription = asyncHandler(async (req, res) => {
  const client = req.client;
  const ist = getCurrentISTDateParts();
  const month = Number(req.query.month) || ist.month;
  const year = Number(req.query.year) || ist.year;

  const subscription = await MonthlySubscription.findOne({
    clientId: client._id,
    month,
    year,
  }).lean();

  if (!subscription) {
    return res.status(200).json({
      success: true,
      data: null,
    });
  }

  const approvedDeliverables = await Deliverable.find({
    clientId: client._id,
    subscriptionId: subscription._id,
    status: 'APPROVED',
  }).lean();

  const fullProgress = await calculateSubscriptionProgress(subscription, approvedDeliverables);

  return res.status(200).json({
    success: true,
    data: {
      _id: subscription._id,
      month: subscription.month,
      year: subscription.year,
      packageSnapshot: subscription.packageSnapshot,
      subscriptionStatus: subscription.subscriptionStatus,
      progress: sanitizeProgressForClient(fullProgress),
    },
  });
});

export const getClientDeliverables = asyncHandler(async (req, res) => {
  const client = req.client;
  const ist = getCurrentISTDateParts();
  const month = Number(req.query.month) || ist.month;
  const year = Number(req.query.year) || ist.year;
  const type = req.query.type;

  const subscription = await MonthlySubscription.findOne({
    clientId: client._id,
    month,
    year,
  }).lean();

  if (!subscription) {
    return res.status(200).json({
      success: true,
      data: [],
    });
  }

  const filter = {
    clientId: client._id,
    subscriptionId: subscription._id,
    status: 'APPROVED',
  };
  if (type && type !== 'ALL') {
    filter.type = type;
  }

  const deliverables = await Deliverable.find(filter)
    .sort({ publishedDate: -1, approvedAt: -1 })
    .lean();

  return res.status(200).json({
    success: true,
    data: deliverables.map(sanitizeDeliverableForClient),
  });
});

export const getClientActivity = asyncHandler(async (req, res) => {
  const client = req.client;
  const ist = getCurrentISTDateParts();
  const month = Number(req.query.month) || ist.month;
  const year = Number(req.query.year) || ist.year;

  const subscription = await MonthlySubscription.findOne({
    clientId: client._id,
    month,
    year,
  }).lean();

  if (!subscription) {
    return res.status(200).json({
      success: true,
      data: [],
    });
  }

  const approvedDeliverables = await Deliverable.find({
    clientId: client._id,
    subscriptionId: subscription._id,
    status: 'APPROVED',
  })
    .sort({ publishedDate: -1, approvedAt: -1 })
    .lean();

  const events = approvedDeliverables.map((d) => ({
    id: d._id,
    kind: 'DELIVERABLE',
    type: d.type,
    title: d.title,
    date: d.publishedDate || d.approvedAt,
    publishedUrl: d.publishedUrl,
  }));

  if (subscription.storyApprovedCount > 0) {
    events.push({
      id: `stories-${subscription._id}`,
      kind: 'STORIES',
      type: 'STORIES',
      title: `${subscription.storyApprovedCount} Stories Approved & Delivered`,
      date: subscription.storyLastUpdatedAt || subscription.updatedAt,
      publishedUrl: '',
    });
  }

  events.sort((a, b) => new Date(b.date) - new Date(a.date));

  return res.status(200).json({
    success: true,
    data: events,
  });
});

export const getClientProfile = asyncHandler(async (req, res) => {
  const client = req.client;
  res.status(200).json({
    success: true,
    data: {
      businessName: client.businessName,
      contactPerson: client.contactPerson,
      email: req.user.email,
      phone: client.phone,
      businessCategory: client.businessCategory,
      logo: client.logo,
      status: client.status,
      joinedAt: client.joinedAt,
    },
  });
});

export const createClientFeedback = asyncHandler(async (req, res) => {
  const message = (req.body?.message || '').trim();
  if (message.length < 3) {
    throw new ApiError(400, 'Please enter at least 3 characters of feedback');
  }

  const rawRating = req.body?.rating;
  const rating =
    rawRating !== undefined && rawRating !== null && rawRating !== ''
      ? Math.min(5, Math.max(1, Number(rawRating)))
      : null;

  const feedback = await Feedback.create({
    clientId: req.client._id,
    userId: req.user._id,
    message,
    rating: Number.isNaN(rating) ? null : rating,
    status: 'NEW',
  });

  broadcastPortalEvent({
    clientId: req.client._id,
    event: 'feedback:created',
    adminPayload: {
      feedback: {
        ...feedback.toJSON(),
        clientId: {
          _id: req.client._id,
          businessName: req.client.businessName,
          contactPerson: req.client.contactPerson,
        },
      },
    },
    clientPayload: null,
  });

  res.status(201).json({
    success: true,
    data: feedback,
  });
});

export const listClientFeedback = asyncHandler(async (req, res) => {
  const items = await Feedback.find({ clientId: req.client._id })
    .sort({ createdAt: -1 })
    .limit(30)
    .lean();

  res.status(200).json({
    success: true,
    data: items,
  });
});
