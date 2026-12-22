import { useState, useEffect, useCallback } from 'react';
import { CalendarRange, Plus, Check, Edit3 } from 'lucide-react';
import { api } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { MONTHS } from '../../utils/constants';
import { getCurrentMonthYearIST, getMonthLabel } from '../../utils/formatters';
import { Button } from '../../components/common/Button';
import { StatusBadge } from '../../components/common/Badge';
import { ProgressBar } from '../../components/common/ProgressBar';
import { Modal } from '../../components/common/Modal';
import { EmptyState } from '../../components/common/EmptyState';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';

export function AdminMonthlyPage() {
  const ist = getCurrentMonthYearIST();
  const [clients, setClients] = useState([]);
  const [packages, setPackages] = useState([]);
  const [selectedClientId, setSelectedClientId] = useState('');
  const [month, setMonth] = useState(ist.month);
  const [year, setYear] = useState(ist.year);

  const [subscription, setSubscription] = useState(null);
  const [progress, setProgress] = useState(null);
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [newPackageId, setNewPackageId] = useState('');

  // Story counter states
  const [storySubmitInput, setStorySubmitInput] = useState(0);
  const [storyApproveInput, setStoryApproveInput] = useState(0);
  const [correctOpen, setCorrectOpen] = useState(false);
  const [correctForm, setCorrectForm] = useState({ submittedCount: 0, approvedCount: 0, reason: '' });
  const [busy, setBusy] = useState(false);

  const toast = useToast();

  useEffect(() => {
    (async () => {
      try {
        const [cRes, pRes] = await Promise.all([
          api.get('/admin/clients', { params: { limit: 100 } }),
          api.get('/admin/packages', { params: { active: 'true' } }),
        ]);
        const list = cRes.data.data;
        setClients(list);
        setPackages(pRes.data.data);
        if (list.length > 0) setSelectedClientId(list[0]._id);
        if (pRes.data.data.length > 0) setNewPackageId(pRes.data.data[0]._id);
      } catch (err) {
        toast.error(err.message);
      }
    })();
  }, [toast]);

  const loadSubscription = useCallback(async () => {
    if (!selectedClientId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await api.get('/admin/subscriptions', {
        params: { clientId: selectedClientId, month, year },
      });
      const sub = res.data.data[0] || null;
      setSubscription(sub);
      setProgress(sub?.progress || null);
      if (sub) {
        setStorySubmitInput(sub.storySubmittedCount || 0);
        setStoryApproveInput(sub.storySubmittedCount || 0);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedClientId, month, year, toast]);

  useEffect(() => {
    loadSubscription();
  }, [loadSubscription]);

  const handleCreateSubscription = async () => {
    if (!selectedClientId || !newPackageId) return;
    setBusy(true);
    try {
      await api.post('/admin/subscriptions', {
        clientId: selectedClientId,
        packageId: newPackageId,
        month,
        year,
      });
      toast.success(`Created subscription for ${getMonthLabel(month)} ${year}`);
      setCreateOpen(false);
      loadSubscription();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleStatusChange = async (nextStatus) => {
    if (!subscription) return;
    setBusy(true);
    try {
      await api.patch(`/admin/subscriptions/${subscription._id}`, {
        subscriptionStatus: nextStatus,
      });
      toast.success('Subscription status updated');
      loadSubscription();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitStories = async () => {
    if (!subscription) return;
    setBusy(true);
    try {
      await api.patch(`/admin/subscriptions/${subscription._id}/stories/submit`, {
        count: Number(storySubmitInput),
      });
      toast.success('Story count submitted for approval');
      loadSubscription();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleApproveStories = async () => {
    if (!subscription) return;
    setBusy(true);
    try {
      await api.patch(`/admin/subscriptions/${subscription._id}/stories/approve`, {
        approvedCount: Number(storyApproveInput),
      });
      toast.success('Story count approved');
      loadSubscription();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleCorrectStories = async (e) => {
    e.preventDefault();
    if (!subscription) return;
    setBusy(true);
    try {
      await api.patch(`/admin/subscriptions/${subscription._id}/stories/correct`, {
        submittedCount: Number(correctForm.submittedCount),
        approvedCount: Number(correctForm.approvedCount),
        reason: correctForm.reason,
      });
      toast.success('Story count corrected and logged');
      setCorrectOpen(false);
      loadSubscription();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[#172B4D]">Monthly Management</h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Calendar-based monthly snapshots & aggregate story counter management.
          </p>
        </div>
      </div>

      {/* Selectors */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs font-medium text-[#64748B] mb-1">Client</label>
          <select
            value={selectedClientId}
            onChange={(e) => setSelectedClientId(e.target.value)}
            className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md bg-white"
          >
            {clients.map((c) => (
              <option key={c._id} value={c._id}>
                {c.businessName} ({c.status})
              </option>
            ))}
          </select>
        </div>
        <div className="w-36">
          <label className="block text-xs font-medium text-[#64748B] mb-1">Month</label>
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md bg-white"
          >
            {MONTHS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
        <div className="w-28">
          <label className="block text-xs font-medium text-[#64748B] mb-1">Year</label>
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md bg-white"
          >
            {[ist.year - 1, ist.year, ist.year + 1].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={4} />
      ) : !subscription ? (
        <EmptyState
          icon={CalendarRange}
          title={`No subscription for ${getMonthLabel(month)} ${year}`}
          description="Generate a monthly subscription snapshot for this client and month."
          action={
            selectedClientId && (
              <Button onClick={() => setCreateOpen(true)}>
                <Plus className="w-4 h-4" /> Create Monthly Subscription
              </Button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Package Snapshot & Overall Progress */}
          <div className="bg-white border border-[#E2E8F0] rounded-lg p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs text-[#64748B]">
                  {getMonthLabel(subscription.month)} {subscription.year} Snapshot
                </div>
                <h2 className="text-base font-semibold text-[#172B4D]">
                  {subscription.packageSnapshot?.name}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={subscription.subscriptionStatus} />
                <select
                  value={subscription.subscriptionStatus}
                  onChange={(e) => handleStatusChange(e.target.value)}
                  disabled={busy}
                  className="h-7 px-2 text-xs border border-[#E2E8F0] rounded bg-white"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="PAUSED">PAUSED</option>
                  <option value="COMPLETED">COMPLETED</option>
                </select>
              </div>
            </div>

            {progress && (
              <div className="space-y-3 pt-2 border-t border-[#E2E8F0]">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#334155]">Overall Delivery</span>
                  <span className="font-semibold text-[#172B4D]">
                    {progress.summary.overallCompleted} / {progress.summary.overallTarget} (
                    {progress.summary.overallProgressPercent}%)
                  </span>
                </div>
                <ProgressBar percent={progress.summary.overallProgressPercent} height="h-2.5" />

                <div className="grid grid-cols-2 gap-2.5 pt-2">
                  {Object.values(progress.categories).map((cat) => (
                    <div key={cat.type} className="p-3 rounded-md bg-[#F8FAFC] border border-[#E2E8F0]">
                      <div className="text-xs text-[#64748B]">{cat.label}</div>
                      <div className="text-sm font-semibold text-[#172B4D] mt-0.5">
                        {cat.approved} / {cat.target}
                      </div>
                      <div className="text-[11px] text-[#64748B] mt-0.5">
                        Remaining: {cat.remaining}
                        {cat.pending > 0 ? ` · Pending: ${cat.pending}` : ''}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Story Counter Management */}
          <div className="bg-white border border-[#E2E8F0] rounded-lg p-5 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-base font-semibold text-[#172B4D]">Story Counter Manager</h2>
                <p className="text-xs text-[#64748B]">
                  Stories use an aggregate monthly counter. Clients only see the approved count.
                </p>
              </div>
              <StatusBadge status={subscription.storyApprovalStatus} />
            </div>

            <div className="grid grid-cols-4 gap-2 text-center">
              <div className="p-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md">
                <div className="text-[11px] text-[#64748B]">Target</div>
                <div className="text-lg font-semibold text-[#172B4D]">
                  {subscription.packageSnapshot?.stories ?? 0}
                </div>
              </div>
              <div className="p-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md">
                <div className="text-[11px] text-[#64748B]">Submitted</div>
                <div className="text-lg font-semibold text-[#172B4D]">
                  {subscription.storySubmittedCount}
                </div>
              </div>
              <div className="p-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md">
                <div className="text-[11px] text-[#64748B]">Approved</div>
                <div className="text-lg font-semibold text-[#16A34A]">
                  {subscription.storyApprovedCount}
                </div>
              </div>
              <div className="p-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md">
                <div className="text-[11px] text-[#64748B]">Pending</div>
                <div className="text-lg font-semibold text-[#D97706]">
                  {Math.max(subscription.storySubmittedCount - subscription.storyApprovedCount, 0)}
                </div>
              </div>
            </div>

            {/* Submit Count */}
            <div className="pt-3 border-t border-[#E2E8F0] space-y-2">
              <label className="block text-xs font-medium text-[#334155]">
                1. Submit Total Stories Count
              </label>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setStorySubmitInput((v) => Math.max(0, Number(v) - 1))}
                >
                  -1
                </Button>
                <input
                  type="number"
                  min="0"
                  value={storySubmitInput}
                  onChange={(e) => setStorySubmitInput(Math.max(0, Number(e.target.value)))}
                  className="w-24 h-8 px-2.5 text-sm text-center border border-[#E2E8F0] rounded-md"
                />
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setStorySubmitInput((v) => Number(v) + 1)}
                >
                  +1
                </Button>
                <Button size="sm" onClick={handleSubmitStories} loading={busy} className="ml-auto">
                  Submit Count
                </Button>
              </div>
            </div>

            {/* Approve Count */}
            <div className="pt-3 border-t border-[#E2E8F0] space-y-2">
              <label className="block text-xs font-medium text-[#334155]">
                2. Approve Submitted Stories (up to {subscription.storySubmittedCount})
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="0"
                  max={subscription.storySubmittedCount}
                  value={storyApproveInput}
                  onChange={(e) => setStoryApproveInput(Math.max(0, Number(e.target.value)))}
                  className="w-24 h-8 px-2.5 text-sm text-center border border-[#E2E8F0] rounded-md"
                />
                <Button
                  size="sm"
                  variant="success"
                  onClick={handleApproveStories}
                  loading={busy}
                  disabled={subscription.storySubmittedCount === 0}
                >
                  <Check className="w-3.5 h-3.5" /> Approve Stories
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="ml-auto"
                  onClick={() => {
                    setCorrectForm({
                      submittedCount: subscription.storySubmittedCount,
                      approvedCount: subscription.storyApprovedCount,
                      reason: '',
                    });
                    setCorrectOpen(true);
                  }}
                >
                  <Edit3 className="w-3.5 h-3.5" /> Correct
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Subscription Modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title={`Create ${getMonthLabel(month)} ${year} Subscription`}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">
              Select Package Template
            </label>
            <select
              value={newPackageId}
              onChange={(e) => setNewPackageId(e.target.value)}
              className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md bg-white"
            >
              {packages.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} ({p.deliverables.reels}R / {p.deliverables.staticPosts}P /{' '}
                  {p.deliverables.carousels}C / {p.deliverables.stories}S)
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateSubscription} loading={busy}>
              Create Subscription
            </Button>
          </div>
        </div>
      </Modal>

      {/* Correct Story Count Modal */}
      <Modal
        isOpen={correctOpen}
        onClose={() => setCorrectOpen(false)}
        title="Correct Story Counts"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCorrectStories} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">
                Submitted Count
              </label>
              <input
                type="number"
                min="0"
                required
                value={correctForm.submittedCount}
                onChange={(e) =>
                  setCorrectForm((f) => ({ ...f, submittedCount: Number(e.target.value) }))
                }
                className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">
                Approved Count
              </label>
              <input
                type="number"
                min="0"
                required
                value={correctForm.approvedCount}
                onChange={(e) =>
                  setCorrectForm((f) => ({ ...f, approvedCount: Number(e.target.value) }))
                }
                className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">
              Correction Reason *
            </label>
            <textarea
              rows={2}
              required
              minLength={3}
              placeholder="Explain why this adjustment is needed..."
              value={correctForm.reason}
              onChange={(e) => setCorrectForm((f) => ({ ...f, reason: e.target.value }))}
              className="w-full p-2.5 text-sm border border-[#E2E8F0] rounded-md"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCorrectOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={busy}>
              Save Correction
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
