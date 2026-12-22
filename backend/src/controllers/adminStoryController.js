import { MonthlySubscription } from '../models/MonthlySubscription.js';
import { calculateSubscriptionProgress } from '../services/progressService.js';
import { recordActivity } from '../services/activityLogService.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function computeStoryStatus(submitted, approved) {
  if (submitted > approved) return 'PENDING';
  if (approved > 0) return 'APPROVED';
  return 'NONE';
}

export const submitStoryCount = asyncHandler(async (req, res) => {
  const { count, note } = req.body;
  const sub = await MonthlySubscription.findById(req.params.id);
  if (!sub) {
    throw new ApiError(404, 'Monthly subscription not found');
  }

  if (count < sub.storyApprovedCount) {
    throw new ApiError(
      400,
      `Submitted count (${count}) cannot be less than already approved count (${sub.storyApprovedCount}). Use the correction endpoint to adjust approved counts.`
    );
  }

  const oldValue = {
    storySubmittedCount: sub.storySubmittedCount,
    storyApprovedCount: sub.storyApprovedCount,
    storyApprovalStatus: sub.storyApprovalStatus,
  };

  const updated = await MonthlySubscription.findOneAndUpdate(
    { _id: sub._id, storyApprovedCount: { $lte: count } },
    {
      $set: {
        storySubmittedCount: count,
        storyApprovalStatus: computeStoryStatus(count, sub.storyApprovedCount),
        storyLastUpdatedAt: new Date(),
      },
    },
    { new: true }
  );

  if (!updated) {
    throw new ApiError(409, 'Concurrent update detected. Please retry.');
  }

  await recordActivity({
    actorId: req.user._id,
    clientId: updated.clientId,
    subscriptionId: updated._id,
    action: 'STORY_COUNT_SUBMITTED',
    oldValue,
    newValue: {
      storySubmittedCount: updated.storySubmittedCount,
      storyApprovedCount: updated.storyApprovedCount,
      note,
    },
    description: `Submitted story count: ${count}${note ? ` (${note})` : ''}`,
  });

  const progress = await calculateSubscriptionProgress(updated);

  res.status(200).json({
    success: true,
    data: { subscription: updated, progress },
  });
});

export const approveStoryCount = asyncHandler(async (req, res) => {
  const sub = await MonthlySubscription.findById(req.params.id);
  if (!sub) {
    throw new ApiError(404, 'Monthly subscription not found');
  }

  const targetApproved =
    req.body.approvedCount !== undefined ? req.body.approvedCount : sub.storySubmittedCount;

  if (targetApproved > sub.storySubmittedCount) {
    throw new ApiError(
      400,
      `Approved story count (${targetApproved}) cannot exceed submitted count (${sub.storySubmittedCount})`
    );
  }

  const oldValue = {
    storySubmittedCount: sub.storySubmittedCount,
    storyApprovedCount: sub.storyApprovedCount,
    storyApprovalStatus: sub.storyApprovalStatus,
  };

  const updated = await MonthlySubscription.findOneAndUpdate(
    { _id: sub._id, storySubmittedCount: { $gte: targetApproved } },
    {
      $set: {
        storyApprovedCount: targetApproved,
        storyApprovalStatus: computeStoryStatus(sub.storySubmittedCount, targetApproved),
        storyLastUpdatedAt: new Date(),
      },
    },
    { new: true }
  );

  if (!updated) {
    throw new ApiError(409, 'Concurrent update detected. Please retry.');
  }

  await recordActivity({
    actorId: req.user._id,
    clientId: updated.clientId,
    subscriptionId: updated._id,
    action: 'STORY_COUNT_APPROVED',
    oldValue,
    newValue: {
      storySubmittedCount: updated.storySubmittedCount,
      storyApprovedCount: updated.storyApprovedCount,
      note: req.body.note || '',
    },
    description: `Approved ${targetApproved} stories (submitted: ${updated.storySubmittedCount})`,
  });

  const progress = await calculateSubscriptionProgress(updated);

  res.status(200).json({
    success: true,
    data: { subscription: updated, progress },
  });
});

export const correctStoryCount = asyncHandler(async (req, res) => {
  const { submittedCount, approvedCount, reason } = req.body;
  if (approvedCount > submittedCount) {
    throw new ApiError(400, 'Approved count cannot exceed submitted count');
  }

  const sub = await MonthlySubscription.findById(req.params.id);
  if (!sub) {
    throw new ApiError(404, 'Monthly subscription not found');
  }

  const oldValue = {
    storySubmittedCount: sub.storySubmittedCount,
    storyApprovedCount: sub.storyApprovedCount,
    storyApprovalStatus: sub.storyApprovalStatus,
  };

  sub.storySubmittedCount = submittedCount;
  sub.storyApprovedCount = approvedCount;
  sub.storyApprovalStatus = computeStoryStatus(submittedCount, approvedCount);
  sub.storyLastUpdatedAt = new Date();
  await sub.save();

  await recordActivity({
    actorId: req.user._id,
    clientId: sub.clientId,
    subscriptionId: sub._id,
    action: 'STORY_COUNT_CORRECTED',
    oldValue,
    newValue: {
      storySubmittedCount: sub.storySubmittedCount,
      storyApprovedCount: sub.storyApprovedCount,
      reason,
    },
    description: `Corrected story count (submitted: ${submittedCount}, approved: ${approvedCount}). Reason: ${reason}`,
  });

  const progress = await calculateSubscriptionProgress(sub);

  res.status(200).json({
    success: true,
    data: { subscription: sub, progress },
  });
});
