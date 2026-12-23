import { Client } from '../models/Client.js';
import { MonthlySubscription } from '../models/MonthlySubscription.js';
import { Deliverable } from '../models/Deliverable.js';
import { calculateSubscriptionProgress } from './progressService.js';
import {
  getCurrentISTDateParts,
  getMonthDateRangeIST,
  getMonthName,
} from '../utils/dateUtils.js';

function calcTodayNeeded(remaining, daysRemaining) {
  if (!remaining || remaining <= 0) return 0;
  return Math.ceil(remaining / Math.max(daysRemaining, 1));
}

function determinePriority({ overallTarget, overallCompleted, overallRemaining, expectedPercent, actualPercent, daysRemaining }) {
  if (overallTarget > 0 && overallRemaining === 0) return 'COMPLETED';
  if (overallRemaining === 0) return 'ON_TRACK';

  const gap = expectedPercent - actualPercent;
  const dailyTotalNeeded = overallRemaining / Math.max(daysRemaining, 1);

  if (gap >= 20 || (daysRemaining <= 5 && overallRemaining > 0) || dailyTotalNeeded >= 3) {
    return 'URGENT';
  }
  if (gap >= 8 || dailyTotalNeeded >= 1.5) {
    return 'ATTENTION';
  }
  return 'ON_TRACK';
}

/**
 * Computes real-time daily action plan for all active clients for the current IST month.
 */
export async function buildDailyPlannerData() {
  const ist = getCurrentISTDateParts();
  const { lastDay } = getMonthDateRangeIST(ist.month, ist.year);
  const daysRemaining = Math.max(lastDay - ist.day + 1, 1);
  const expectedPercent = Math.round((ist.day / lastDay) * 100);

  const [activeClients, subscriptions] = await Promise.all([
    Client.find({ status: 'active' })
      .populate('defaultPackageId', 'name')
      .sort({ businessName: 1 })
      .lean(),
    MonthlySubscription.find({ month: ist.month, year: ist.year }).lean(),
  ]);

  const subByClient = new Map(subscriptions.map((s) => [s.clientId.toString(), s]));
  const subIds = subscriptions.map((s) => s._id);
  const deliverables = await Deliverable.find({ subscriptionId: { $in: subIds } })
    .select('subscriptionId type customServiceName status')
    .lean();

  const delivBySub = new Map();
  for (const d of deliverables) {
    const sid = d.subscriptionId.toString();
    if (!delivBySub.has(sid)) delivBySub.set(sid, []);
    delivBySub.get(sid).push(d);
  }

  const clientPlans = [];
  let totalRemainingWork = 0;
  let totalTodayTasks = 0;
  let urgentCount = 0;
  let completedClients = 0;

  for (const client of activeClients) {
    const sub = subByClient.get(client._id.toString()) || null;
    if (!sub) {
      clientPlans.push({
        clientId: client._id.toString(),
        businessName: client.businessName,
        contactPerson: client.contactPerson,
        packageName: client.defaultPackageId?.name || 'No Subscription',
        hasSubscription: false,
        priority: 'ATTENTION',
        overallTarget: 0,
        overallCompleted: 0,
        overallRemaining: 0,
        overallProgressPercent: 0,
        todayTasks: [],
        remainingByCategory: [],
        payment: null,
      });
      continue;
    }

    const subDeliverables = delivBySub.get(sub._id.toString()) || [];
    const progress = await calculateSubscriptionProgress(sub, subDeliverables);

    const allCats = [
      progress.categories.stories,
      progress.categories.reels,
      progress.categories.staticPosts,
      progress.categories.other,
      ...(progress.customServices || []),
    ].filter((c) => c && (c.target > 0 || c.approved > 0));

    const remainingByCategory = [];
    const todayTasks = [];

    for (const cat of allCats) {
      if (cat.remaining > 0) {
        const todayCount = calcTodayNeeded(cat.remaining, daysRemaining);
        remainingByCategory.push({
          label: cat.label,
          approved: cat.approved,
          target: cat.target,
          remaining: cat.remaining,
        });
        todayTasks.push({
          label: cat.label,
          count: todayCount,
          remaining: cat.remaining,
        });
        totalTodayTasks += todayCount;
      }
    }

    const priority = determinePriority({
      overallTarget: progress.summary.overallTarget,
      overallCompleted: progress.summary.overallCompleted,
      overallRemaining: progress.summary.overallRemaining,
      expectedPercent,
      actualPercent: progress.summary.overallProgressPercent,
      daysRemaining,
    });

    if (priority === 'URGENT') urgentCount += 1;
    if (priority === 'COMPLETED') completedClients += 1;
    totalRemainingWork += progress.summary.overallRemaining;

    clientPlans.push({
      clientId: client._id.toString(),
      subscriptionId: sub._id.toString(),
      businessName: client.businessName,
      contactPerson: client.contactPerson,
      packageName: sub.packageSnapshot?.name || client.defaultPackageId?.name || 'Package',
      hasSubscription: true,
      priority,
      overallTarget: progress.summary.overallTarget,
      overallCompleted: progress.summary.overallCompleted,
      overallRemaining: progress.summary.overallRemaining,
      overallProgressPercent: progress.summary.overallProgressPercent,
      todayTasks,
      remainingByCategory,
      payment: sub.payment || null,
    });
  }

  const priorityOrder = { URGENT: 0, ATTENTION: 1, ON_TRACK: 2, COMPLETED: 3 };
  clientPlans.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);

  return {
    meta: {
      dateIST: `${String(ist.day).padStart(2, '0')} ${getMonthName(ist.month)} ${ist.year}`,
      month: ist.month,
      monthName: getMonthName(ist.month),
      year: ist.year,
      currentDay: ist.day,
      totalDaysInMonth: lastDay,
      daysRemaining,
      expectedMonthProgressPercent: expectedPercent,
    },
    summary: {
      activeClients: activeClients.length,
      urgentClients: urgentCount,
      completedClients,
      totalRemainingWork,
      totalTodayTasks,
    },
    clients: clientPlans,
  };
}
