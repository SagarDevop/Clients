import { Client } from '../models/Client.js';
import { MonthlySubscription } from '../models/MonthlySubscription.js';
import { Deliverable } from '../models/Deliverable.js';
import { calculateSubscriptionProgress } from '../services/progressService.js';
import { getCurrentISTDateParts } from '../utils/dateUtils.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getAdminDashboard = asyncHandler(async (req, res) => {
  const ist = getCurrentISTDateParts();
  const month = Number(req.query.month) || ist.month;
  const year = Number(req.query.year) || ist.year;
  const search = (req.query.search || '').trim().toLowerCase();
  const statusFilter = req.query.status || 'all';

  const [allClients, subscriptions, deliverables] = await Promise.all([
    Client.find().populate('defaultPackageId', 'name').sort({ businessName: 1 }).lean(),
    MonthlySubscription.find({ month, year }).lean(),
    Deliverable.find()
      .populate('clientId', 'businessName status')
      .populate('subscriptionId', 'month year')
      .sort({ updatedAt: -1 })
      .lean(),
  ]);

  const totalClients = allClients.length;
  const activeClients = allClients.filter((c) => c.status === 'active').length;
  const inactiveClients = totalClients - activeClients;

  const subByClientId = new Map(subscriptions.map((s) => [s.clientId.toString(), s]));
  const deliverablesBySubId = new Map();
  for (const d of deliverables) {
    const sid = d.subscriptionId?._id?.toString() || d.subscriptionId?.toString();
    if (!sid) continue;
    if (!deliverablesBySubId.has(sid)) deliverablesBySubId.set(sid, []);
    deliverablesBySubId.get(sid).push(d);
  }

  let totalMonthlyDeliverables = 0;
  let approvedDeliverables = 0;
  let pendingDeliverablesCount = 0;
  let remainingDeliverables = 0;

  const clientOverviews = [];
  const pendingStoryReviews = [];

  for (const client of allClients) {
    const sub = subByClientId.get(client._id.toString()) || null;
    let progress = null;

    if (sub) {
      const subDeliverables = deliverablesBySubId.get(sub._id.toString()) || [];
      progress = await calculateSubscriptionProgress(sub, subDeliverables);

      totalMonthlyDeliverables += progress.summary.overallTarget;
      approvedDeliverables += progress.summary.overallCompleted;
      pendingDeliverablesCount += progress.summary.individualPending;
      remainingDeliverables += progress.summary.overallRemaining;

      if (progress.summary.storyPending > 0) {
        pendingStoryReviews.push({
          subscriptionId: sub._id,
          clientId: client._id,
          businessName: client.businessName,
          month: sub.month,
          year: sub.year,
          storySubmittedCount: sub.storySubmittedCount,
          storyApprovedCount: sub.storyApprovedCount,
          storyPendingCount: progress.summary.storyPending,
        });
      }
    }

    const matchesStatus = statusFilter === 'all' || client.status === statusFilter;
    const matchesSearch =
      !search ||
      client.businessName.toLowerCase().includes(search) ||
      client.contactPerson.toLowerCase().includes(search);

    if (matchesStatus && matchesSearch) {
      clientOverviews.push({
        _id: client._id,
        businessName: client.businessName,
        contactPerson: client.contactPerson,
        status: client.status,
        subscriptionId: sub?._id || null,
        subscriptionStatus: sub?.subscriptionStatus || null,
        packageName: sub?.packageSnapshot?.name || client.defaultPackageId?.name || 'Unassigned',
        overallTarget: progress?.summary.overallTarget ?? 0,
        overallCompleted: progress?.summary.overallCompleted ?? 0,
        overallRemaining: progress?.summary.overallRemaining ?? 0,
        overallProgressPercent: progress?.summary.overallProgressPercent ?? 0,
        pendingApprovalCount: progress?.summary.totalPendingApprovals ?? 0,
      });
    }
  }

  // Pending approvals queue across selected month/year (or all pending deliverables)
  const pendingDeliverables = deliverables
    .filter((d) => {
      if (d.status !== 'PENDING_APPROVAL') return false;
      return d.subscriptionId?.month === month && d.subscriptionId?.year === year;
    })
    .map((d) => ({
      _id: d._id,
      title: d.title,
      type: d.type,
      publishedDate: d.publishedDate,
      publishedUrl: d.publishedUrl,
      clientId: d.clientId?._id || d.clientId,
      businessName: d.clientId?.businessName || 'Unknown',
      subscriptionId: d.subscriptionId?._id || d.subscriptionId,
    }));

  res.status(200).json({
    success: true,
    data: {
      period: { month, year },
      stats: {
        totalClients,
        activeClients,
        inactiveClients,
        totalMonthlyDeliverables,
        approvedDeliverables,
        pendingApprovals: pendingDeliverablesCount + pendingStoryReviews.length,
        remainingDeliverables,
      },
      clients: clientOverviews,
      pendingApprovals: {
        deliverables: pendingDeliverables,
        stories: pendingStoryReviews,
      },
    },
  });
});
