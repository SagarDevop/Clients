import { Deliverable } from '../models/Deliverable.js';
import { MonthlySubscription } from '../models/MonthlySubscription.js';
import { recordActivity } from '../services/activityLogService.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createDeliverable = asyncHandler(async (req, res) => {
  const { clientId, subscriptionId, type, title, description, scheduledDate, internalNote } = req.body;

  const subscription = await MonthlySubscription.findById(subscriptionId);
  if (!subscription) {
    throw new ApiError(404, 'Monthly subscription not found');
  }
  if (subscription.clientId.toString() !== clientId) {
    throw new ApiError(400, 'Subscription does not belong to the specified client');
  }

  const deliverable = await Deliverable.create({
    clientId,
    subscriptionId,
    type,
    title,
    description,
    scheduledDate: scheduledDate ? new Date(scheduledDate) : null,
    internalNote,
    status: 'PLANNED',
    createdBy: req.user._id,
  });

  await recordActivity({
    actorId: req.user._id,
    clientId,
    subscriptionId,
    deliverableId: deliverable._id,
    action: 'DELIVERABLE_CREATED',
    newValue: { type, title, status: 'PLANNED' },
    description: `Created planned ${type.toLowerCase()} "${title}"`,
  });

  res.status(201).json({
    success: true,
    data: deliverable,
  });
});

export const listDeliverables = asyncHandler(async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 200);

  const filter = {};
  if (req.query.clientId) filter.clientId = req.query.clientId;
  if (req.query.subscriptionId) filter.subscriptionId = req.query.subscriptionId;
  if (req.query.type && req.query.type !== 'ALL') filter.type = req.query.type;
  if (req.query.status && req.query.status !== 'ALL') filter.status = req.query.status;

  if (!filter.subscriptionId && req.query.month && req.query.year) {
    const subFilter = {
      month: Number(req.query.month),
      year: Number(req.query.year),
    };
    if (filter.clientId) subFilter.clientId = filter.clientId;
    const subs = await MonthlySubscription.find(subFilter).select('_id').lean();
    filter.subscriptionId = { $in: subs.map((s) => s._id) };
  }

  const [items, total] = await Promise.all([
    Deliverable.find(filter)
      .populate('clientId', 'businessName')
      .populate('createdBy', 'email')
      .populate('approvedBy', 'email')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Deliverable.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
});

export const updateDeliverable = asyncHandler(async (req, res) => {
  const deliverable = await Deliverable.findById(req.params.id);
  if (!deliverable) {
    throw new ApiError(404, 'Deliverable not found');
  }

  const oldValue = {
    type: deliverable.type,
    title: deliverable.title,
    description: deliverable.description,
    scheduledDate: deliverable.scheduledDate,
    publishedDate: deliverable.publishedDate,
    publishedUrl: deliverable.publishedUrl,
    internalNote: deliverable.internalNote,
  };

  const fields = ['type', 'title', 'description', 'publishedUrl', 'internalNote'];
  for (const field of fields) {
    if (req.body[field] !== undefined) {
      deliverable[field] = req.body[field];
    }
  }

  if (req.body.scheduledDate !== undefined) {
    deliverable.scheduledDate = req.body.scheduledDate ? new Date(req.body.scheduledDate) : null;
  }
  if (req.body.publishedDate !== undefined) {
    deliverable.publishedDate = req.body.publishedDate ? new Date(req.body.publishedDate) : null;
  }

  deliverable.updatedBy = req.user._id;
  await deliverable.save();

  await recordActivity({
    actorId: req.user._id,
    clientId: deliverable.clientId,
    subscriptionId: deliverable.subscriptionId,
    deliverableId: deliverable._id,
    action: 'DELIVERABLE_EDITED',
    oldValue,
    newValue: {
      type: deliverable.type,
      title: deliverable.title,
      publishedDate: deliverable.publishedDate,
      publishedUrl: deliverable.publishedUrl,
    },
    description: `Edited deliverable "${deliverable.title}"`,
  });

  res.status(200).json({
    success: true,
    data: deliverable,
  });
});

export const publishDeliverable = asyncHandler(async (req, res) => {
  const deliverable = await Deliverable.findById(req.params.id);
  if (!deliverable) {
    throw new ApiError(404, 'Deliverable not found');
  }

  if (deliverable.status === 'APPROVED') {
    throw new ApiError(400, 'Deliverable is already approved. Revert approval before re-publishing.');
  }

  const oldStatus = deliverable.status;
  deliverable.status = 'PENDING_APPROVAL';
  deliverable.publishedDate = new Date(req.body.publishedDate);
  if (req.body.publishedUrl !== undefined) {
    deliverable.publishedUrl = req.body.publishedUrl;
  }
  deliverable.updatedBy = req.user._id;
  await deliverable.save();

  await recordActivity({
    actorId: req.user._id,
    clientId: deliverable.clientId,
    subscriptionId: deliverable.subscriptionId,
    deliverableId: deliverable._id,
    action: 'DELIVERABLE_PUBLISHED',
    oldValue: { status: oldStatus },
    newValue: {
      status: 'PENDING_APPROVAL',
      publishedDate: deliverable.publishedDate,
      publishedUrl: deliverable.publishedUrl,
    },
    description: `Marked "${deliverable.title}" as published (pending approval)`,
  });

  res.status(200).json({
    success: true,
    data: deliverable,
  });
});

export const approveDeliverable = asyncHandler(async (req, res) => {
  const deliverable = await Deliverable.findById(req.params.id);
  if (!deliverable) {
    throw new ApiError(404, 'Deliverable not found');
  }

  if (deliverable.status !== 'PENDING_APPROVAL') {
    throw new ApiError(400, `Cannot approve deliverable from status "${deliverable.status}". It must be marked as published first.`);
  }

  deliverable.status = 'APPROVED';
  deliverable.approvedAt = new Date();
  deliverable.approvedBy = req.user._id;
  deliverable.updatedBy = req.user._id;
  await deliverable.save();

  await recordActivity({
    actorId: req.user._id,
    clientId: deliverable.clientId,
    subscriptionId: deliverable.subscriptionId,
    deliverableId: deliverable._id,
    action: 'DELIVERABLE_APPROVED',
    oldValue: { status: 'PENDING_APPROVAL' },
    newValue: { status: 'APPROVED', approvedAt: deliverable.approvedAt },
    description: `Approved deliverable "${deliverable.title}"`,
  });

  res.status(200).json({
    success: true,
    data: deliverable,
  });
});

export const revertDeliverableApproval = asyncHandler(async (req, res) => {
  const deliverable = await Deliverable.findById(req.params.id);
  if (!deliverable) {
    throw new ApiError(404, 'Deliverable not found');
  }

  if (deliverable.status !== 'APPROVED') {
    throw new ApiError(400, 'Only approved deliverables can be reverted');
  }

  deliverable.status = 'PENDING_APPROVAL';
  deliverable.approvedAt = null;
  deliverable.approvedBy = null;
  deliverable.updatedBy = req.user._id;
  await deliverable.save();

  await recordActivity({
    actorId: req.user._id,
    clientId: deliverable.clientId,
    subscriptionId: deliverable.subscriptionId,
    deliverableId: deliverable._id,
    action: 'DELIVERABLE_REVERTED',
    oldValue: { status: 'APPROVED' },
    newValue: { status: 'PENDING_APPROVAL' },
    description: `Reverted approval for deliverable "${deliverable.title}"`,
  });

  res.status(200).json({
    success: true,
    data: deliverable,
  });
});

export const deleteDeliverable = asyncHandler(async (req, res) => {
  const deliverable = await Deliverable.findById(req.params.id);
  if (!deliverable) {
    throw new ApiError(404, 'Deliverable not found');
  }

  const snapshot = {
    type: deliverable.type,
    title: deliverable.title,
    status: deliverable.status,
  };

  await deliverable.deleteOne();

  await recordActivity({
    actorId: req.user._id,
    clientId: deliverable.clientId,
    subscriptionId: deliverable.subscriptionId,
    deliverableId: deliverable._id,
    action: 'DELIVERABLE_DELETED',
    oldValue: snapshot,
    description: `Deleted deliverable "${snapshot.title}" (${snapshot.status})`,
  });

  res.status(200).json({
    success: true,
    message: 'Deliverable deleted successfully',
  });
});

export const quickDeliver = asyncHandler(async (req, res) => {
  const { clientId, subscriptionId, type, title, publishedDate, publishedUrl } = req.body;

  const subscription = await MonthlySubscription.findById(subscriptionId);
  if (!subscription) {
    throw new ApiError(404, 'Monthly subscription not found');
  }
  if (subscription.clientId.toString() !== clientId) {
    throw new ApiError(400, 'Subscription does not belong to the specified client');
  }

  const existingCount = await Deliverable.countDocuments({
    subscriptionId,
    type,
    status: 'APPROVED',
  });

  const typeLabelMap = {
    REEL: 'Reel',
    STATIC_POST: 'Static Post',
    CAROUSEL: 'Carousel',
    OTHER: 'Other Deliverable',
  };

  const finalTitle = title?.trim() || `${typeLabelMap[type] || type} #${existingCount + 1}`;
  const now = new Date();
  const pubDate = publishedDate ? new Date(publishedDate) : now;

  const deliverable = await Deliverable.create({
    clientId,
    subscriptionId,
    type,
    title: finalTitle,
    publishedDate: pubDate,
    publishedUrl: publishedUrl || '',
    status: 'APPROVED',
    approvedAt: now,
    approvedBy: req.user._id,
    createdBy: req.user._id,
    updatedBy: req.user._id,
  });

  await recordActivity({
    actorId: req.user._id,
    clientId,
    subscriptionId,
    deliverableId: deliverable._id,
    action: 'DELIVERABLE_APPROVED',
    newValue: { type, title: finalTitle, status: 'APPROVED', publishedUrl: deliverable.publishedUrl },
    description: `Quick-delivered and approved ${typeLabelMap[type] || type} "${finalTitle}"`,
  });

  res.status(201).json({
    success: true,
    data: deliverable,
  });
});
