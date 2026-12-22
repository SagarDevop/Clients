import { Client } from '../models/Client.js';
import { Package } from '../models/Package.js';
import { MonthlySubscription } from '../models/MonthlySubscription.js';
import { recordActivity } from './activityLogService.js';
import { getCurrentISTDateParts } from '../utils/dateUtils.js';
import { ApiError } from '../utils/ApiError.js';

export function buildPackageSnapshot(pkg) {
  return {
    name: pkg.name,
    reels: pkg.deliverables?.reels ?? 0,
    staticPosts: pkg.deliverables?.staticPosts ?? 0,
    carousels: pkg.deliverables?.carousels ?? 0,
    stories: pkg.deliverables?.stories ?? 0,
    other: pkg.deliverables?.other ?? 0,
    customServices: Array.isArray(pkg.deliverables?.customServices)
      ? pkg.deliverables.customServices.map((c) => ({ name: c.name, count: c.count }))
      : [],
  };
}

/**
 * Idempotently creates a MonthlySubscription for a client/month/year
 * using a package snapshot. Safe against duplicate calls.
 */
export async function ensureMonthlySubscription({
  clientId,
  packageId,
  month,
  year,
  monthlyFee = 0,
  currency = 'INR',
  actorId = null,
  session = null,
}) {
  const existing = await MonthlySubscription.findOne({ clientId, year, month }).session(session);
  if (existing) {
    return { subscription: existing, created: false };
  }

  const pkg = await Package.findById(packageId).session(session);
  if (!pkg) {
    throw new ApiError(404, 'Assigned package not found');
  }

  const payload = {
    clientId,
    packageId: pkg._id,
    month,
    year,
    packageSnapshot: buildPackageSnapshot(pkg),
    storySubmittedCount: 0,
    storyApprovedCount: 0,
    storyApprovalStatus: 'NONE',
    payment: {
      monthlyFee: Number(monthlyFee) || 0,
      amountPaid: 0,
      currency: currency || 'INR',
      paymentStatus: 'UNPAID',
      paymentNote: '',
      updatedAt: monthlyFee > 0 ? new Date() : null,
    },
    subscriptionStatus: 'ACTIVE',
  };

  let createdSub;
  try {
    if (session) {
      [createdSub] = await MonthlySubscription.create([payload], { session });
    } else {
      createdSub = await MonthlySubscription.create(payload);
    }
  } catch (err) {
    if (err?.code === 11000) {
      const concurrent = await MonthlySubscription.findOne({ clientId, year, month }).session(session);
      return { subscription: concurrent, created: false };
    }
    throw err;
  }

  if (actorId) {
    await recordActivity(
      {
        actorId,
        clientId,
        subscriptionId: createdSub._id,
        action: 'SUBSCRIPTION_CREATED',
        newValue: {
          month,
          year,
          packageSnapshot: createdSub.packageSnapshot,
        },
        description: `Created ${month}/${year} subscription with package "${pkg.name}"`,
      },
      session
    );
  }

  return { subscription: createdSub, created: true };
}

/**
 * Idempotent reconciliation service that ensures every active client
 * with a defaultPackageId has a subscription for the current IST month.
 */
export async function reconcileCurrentMonthSubscriptions(actorId = null) {
  const { month, year } = getCurrentISTDateParts();
  const activeClients = await Client.find({
    status: 'active',
    defaultPackageId: { $ne: null },
  }).lean();

  let createdCount = 0;
  for (const client of activeClients) {
    const result = await ensureMonthlySubscription({
      clientId: client._id,
      packageId: client.defaultPackageId,
      month,
      year,
      actorId,
    });
    if (result.created) createdCount += 1;
  }

  return { month, year, totalActiveClients: activeClients.length, createdCount };
}
