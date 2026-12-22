import { MonthlySubscription } from '../models/MonthlySubscription.js';
import { calculateSubscriptionProgress } from '../services/progressService.js';
import { recordActivity } from '../services/activityLogService.js';
import {
  buildSlotsFromAggregateCounts,
  getEffectiveStorySlots,
  syncStoryCountsFromSlots,
} from '../services/storySlotService.js';
import { broadcastPortalEvent } from '../services/wsService.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function computeStoryStatus(submitted, approved) {
  if (submitted > approved) return 'PENDING';
  if (approved > 0) return 'APPROVED';
  return 'NONE';
}

function emitStoryUpdate(sub, progress) {
  const effectiveSlots = getEffectiveStorySlots(sub);
  broadcastPortalEvent({
    clientId: sub.clientId,
    event: 'story:updated',
    adminPayload: {
      subscriptionId: sub._id.toString(),
      clientId: sub.clientId.toString(),
      month: sub.month,
      year: sub.year,
      storySubmittedCount: sub.storySubmittedCount,
      storyApprovedCount: sub.storyApprovedCount,
      storyApprovalStatus: sub.storyApprovalStatus,
      storySlots: effectiveSlots,
      progress,
    },
    clientPayload: {
      subscriptionId: sub._id.toString(),
      month: sub.month,
      year: sub.year,
      storyApprovedCount: sub.storyApprovedCount,
      storiesProgress: {
        completed: progress.categories.stories.approved,
        target: progress.categories.stories.target,
        remaining: progress.categories.stories.remaining,
        progressPercent: progress.categories.stories.progressPercent,
      },
      overallSummary: {
        overallCompleted: progress.summary.overallCompleted,
        overallTarget: progress.summary.overallTarget,
        overallRemaining: progress.summary.overallRemaining,
        overallProgressPercent: progress.summary.overallProgressPercent,
      },
    },
  });
}

export const updateStorySlot = asyncHandler(async (req, res) => {
  const { slotNumber, action, reason } = req.body;
  const sub = await MonthlySubscription.findById(req.params.id);
  if (!sub) {
    throw new ApiError(404, 'Monthly subscription not found');
  }

  const target = Number(sub.packageSnapshot?.stories || 0);
  if (slotNumber > target && target > 0) {
    throw new ApiError(400, `Story slot #${slotNumber} exceeds package target (${target})`);
  }

  const slots = getEffectiveStorySlots(sub);
  const existingIdx = slots.findIndex((s) => s.slotNumber === slotNumber);
  const existingSlot = existingIdx >= 0 ? slots[existingIdx] : null;

  const oldValue = {
    slotNumber,
    status: existingSlot?.status || 'INCOMPLETE',
    storyApprovedCount: sub.storyApprovedCount,
    storySubmittedCount: sub.storySubmittedCount,
  };

  let logAction = 'STORY_COUNT_APPROVED';
  let description = '';

  if (action === 'COMPLETE' || action === 'APPROVE') {
    if (existingSlot?.status === 'APPROVED') {
      throw new ApiError(409, `Story #${slotNumber} is already completed`);
    }
    if (existingIdx >= 0) {
      slots[existingIdx].status = 'APPROVED';
      slots[existingIdx].updatedAt = new Date();
    } else {
      slots.push({ slotNumber, status: 'APPROVED', updatedAt: new Date() });
    }
    description = `Marked Story #${String(slotNumber).padStart(2, '0')} as completed`;
  } else if (action === 'SUBMIT') {
    if (existingSlot?.status === 'APPROVED') {
      throw new ApiError(409, `Story #${slotNumber} is already approved`);
    }
    if (existingIdx >= 0) {
      slots[existingIdx].status = 'PENDING';
      slots[existingIdx].updatedAt = new Date();
    } else {
      slots.push({ slotNumber, status: 'PENDING', updatedAt: new Date() });
    }
    logAction = 'STORY_COUNT_SUBMITTED';
    description = `Submitted Story #${String(slotNumber).padStart(2, '0')} for approval`;
  } else if (action === 'REVERT') {
    if (!existingSlot) {
      throw new ApiError(400, `Story #${slotNumber} is not marked as completed or pending`);
    }
    slots.splice(existingIdx, 1);
    logAction = 'STORY_COUNT_CORRECTED';
    description = `Reverted Story #${String(slotNumber).padStart(2, '0')}${
      reason ? ` (${reason})` : ''
    }`;
  }

  syncStoryCountsFromSlots(sub, slots);
  await sub.save();

  await recordActivity({
    actorId: req.user._id,
    clientId: sub.clientId,
    subscriptionId: sub._id,
    action: logAction,
    oldValue,
    newValue: {
      slotNumber,
      status: action === 'REVERT' ? 'INCOMPLETE' : action === 'SUBMIT' ? 'PENDING' : 'APPROVED',
      storyApprovedCount: sub.storyApprovedCount,
      storySubmittedCount: sub.storySubmittedCount,
      reason,
    },
    description,
  });

  const progress = await calculateSubscriptionProgress(sub);
  emitStoryUpdate(sub, progress);

  res.status(200).json({
    success: true,
    data: {
      subscription: sub,
      storySlots: getEffectiveStorySlots(sub),
      progress,
    },
  });
});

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

  const nextSlots = buildSlotsFromAggregateCounts(count, sub.storyApprovedCount);
  const updated = await MonthlySubscription.findOneAndUpdate(
    { _id: sub._id, storyApprovedCount: { $lte: count } },
    {
      $set: {
        storySubmittedCount: count,
        storySlots: nextSlots,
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
  emitStoryUpdate(updated, progress);

  res.status(200).json({
    success: true,
    data: { subscription: updated, storySlots: getEffectiveStorySlots(updated), progress },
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

  const nextSlots = buildSlotsFromAggregateCounts(sub.storySubmittedCount, targetApproved);
  const updated = await MonthlySubscription.findOneAndUpdate(
    { _id: sub._id, storySubmittedCount: { $gte: targetApproved } },
    {
      $set: {
        storyApprovedCount: targetApproved,
        storySlots: nextSlots,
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
  emitStoryUpdate(updated, progress);

  res.status(200).json({
    success: true,
    data: { subscription: updated, storySlots: getEffectiveStorySlots(updated), progress },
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
  sub.storySlots = buildSlotsFromAggregateCounts(submittedCount, approvedCount);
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
  emitStoryUpdate(sub, progress);

  res.status(200).json({
    success: true,
    data: { subscription: sub, storySlots: getEffectiveStorySlots(sub), progress },
  });
});
