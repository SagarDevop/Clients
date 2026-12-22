import { Deliverable } from '../models/Deliverable.js';

const CATEGORY_MAP = [
  { key: 'reels', type: 'REEL', label: 'Reels' },
  { key: 'staticPosts', type: 'STATIC_POST', label: 'Static Posts' },
  { key: 'carousels', type: 'CAROUSEL', label: 'Carousels' },
  { key: 'other', type: 'OTHER', label: 'Other Services' },
];

function calcPercent(approved, target) {
  if (!target || target <= 0) return 0;
  return Math.min(Math.round((approved / target) * 100), 100);
}

/**
 * Computes consistent progress metrics for a single MonthlySubscription
 * from its packageSnapshot, story counters, and Deliverable records.
 */
export async function calculateSubscriptionProgress(subscription, deliverablesList = null) {
  const deliverables =
    deliverablesList ??
    (await Deliverable.find({ subscriptionId: subscription._id })
      .select('type status')
      .lean());

  const countsByType = {
    REEL: { planned: 0, pending: 0, approved: 0 },
    STATIC_POST: { planned: 0, pending: 0, approved: 0 },
    CAROUSEL: { planned: 0, pending: 0, approved: 0 },
    OTHER: { planned: 0, pending: 0, approved: 0 },
  };

  for (const item of deliverables) {
    const bucket = countsByType[item.type];
    if (!bucket) continue;
    if (item.status === 'PLANNED') bucket.planned += 1;
    else if (item.status === 'PENDING_APPROVAL') bucket.pending += 1;
    else if (item.status === 'APPROVED') bucket.approved += 1;
  }

  const snapshot = subscription.packageSnapshot || {};
  const categories = {};
  let totalIndividualTarget = 0;
  let totalIndividualApproved = 0;
  let totalIndividualPending = 0;
  let totalIndividualPlanned = 0;

  for (const { key, type, label } of CATEGORY_MAP) {
    const target = Number(snapshot[key] || 0);
    const { planned, pending, approved } = countsByType[type];
    const remaining = Math.max(target - approved, 0);
    const extra = Math.max(approved - target, 0);

    categories[key] = {
      label,
      type,
      target,
      approved,
      pending,
      planned,
      remaining,
      extra,
      progressPercent: calcPercent(approved, target),
    };

    totalIndividualTarget += target;
    totalIndividualApproved += approved;
    totalIndividualPending += pending;
    totalIndividualPlanned += planned;
  }

  const storyTarget = Number(snapshot.stories || 0);
  const storySubmitted = Number(subscription.storySubmittedCount || 0);
  const storyApproved = Number(subscription.storyApprovedCount || 0);
  const storyPending = Math.max(storySubmitted - storyApproved, 0);
  const storyRemaining = Math.max(storyTarget - storyApproved, 0);
  const storyExtra = Math.max(storyApproved - storyTarget, 0);

  categories.stories = {
    label: 'Stories',
    type: 'STORIES',
    target: storyTarget,
    submitted: storySubmitted,
    approved: storyApproved,
    pending: storyPending,
    remaining: storyRemaining,
    extra: storyExtra,
    approvalStatus: subscription.storyApprovalStatus || 'NONE',
    progressPercent: calcPercent(storyApproved, storyTarget),
  };

  const overallTarget = totalIndividualTarget + storyTarget;
  const overallCompleted = totalIndividualApproved + storyApproved;
  const overallRemaining = Math.max(overallTarget - overallCompleted, 0);
  const overallExtra = Math.max(overallCompleted - overallTarget, 0);

  return {
    categories,
    summary: {
      overallTarget,
      overallCompleted,
      overallRemaining,
      overallExtra,
      overallProgressPercent: calcPercent(overallCompleted, overallTarget),
      individualTarget: totalIndividualTarget,
      individualApproved: totalIndividualApproved,
      individualPending: totalIndividualPending,
      individualPlanned: totalIndividualPlanned,
      storyPending,
      totalPendingApprovals: totalIndividualPending + (storyPending > 0 ? 1 : 0),
    },
  };
}
