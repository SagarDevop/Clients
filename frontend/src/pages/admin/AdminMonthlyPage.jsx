import { useState, useEffect, useCallback } from 'react';
import { CalendarRange, Plus, IndianRupee } from 'lucide-react';
import { api } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { useWebSocket } from '../../context/WebSocketContext';
import { MONTHS } from '../../utils/constants';
import { getCurrentMonthYearIST, getMonthLabel, formatMoney } from '../../utils/formatters';
import { Button } from '../../components/common/Button';
import { StatusBadge, Badge } from '../../components/common/Badge';
import { ProgressBar } from '../../components/common/ProgressBar';
import { Modal } from '../../components/common/Modal';
import { EmptyState } from '../../components/common/EmptyState';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';
import { DeliverableBoxGrid } from '../../components/admin/DeliverableBoxGrid';
import { PaymentModal } from '../../components/admin/PaymentModal';

export function AdminMonthlyPage() {
  const ist = getCurrentMonthYearIST();
  const [clients, setClients] = useState([]);
  const [packages, setPackages] = useState([]);
  const [selectedClientId, setSelectedClientId] = useState('');
  const [month, setMonth] = useState(ist.month);
  const [year, setYear] = useState(ist.year);

  const [subscription, setSubscription] = useState(null);
  const [progress, setProgress] = useState(null);
  const [deliverables, setDeliverables] = useState([]);
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [newPackageId, setNewPackageId] = useState('');
  const [busy, setBusy] = useState(false);

  const toast = useToast();
  const { subscribe, onReconnect } = useWebSocket();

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
        const delivRes = await api.get('/admin/deliverables', {
          params: { subscriptionId: sub._id, limit: 200 },
        });
        setDeliverables(delivRes.data.data);
      } else {
        setDeliverables([]);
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

  useEffect(() => {
    return onReconnect(() => {
      loadSubscription();
    });
  }, [onReconnect, loadSubscription]);

  useEffect(() => {
    return subscribe((msg) => {
      if (!subscription) return;
      const subId = subscription._id;

      if (msg.event === 'story:updated' && msg.data?.subscriptionId === subId) {
        setSubscription((prev) =>
          prev
            ? {
                ...prev,
                storySubmittedCount: msg.data.storySubmittedCount,
                storyApprovedCount: msg.data.storyApprovedCount,
                storyApprovalStatus: msg.data.storyApprovalStatus,
                storySlots: msg.data.storySlots,
              }
            : prev
        );
        if (msg.data.progress) setProgress(msg.data.progress);
      }

      if (
        (msg.event === 'deliverable:approved' ||
          msg.event === 'deliverable:reverted' ||
          msg.event === 'deliverable:updated') &&
        msg.data?.subscriptionId === subId
      ) {
        const incoming = msg.data.deliverable;
        if (incoming) {
          setDeliverables((prev) => {
            const exists = prev.some((d) => d._id === incoming._id);
            if (exists) {
              return prev.map((d) => (d._id === incoming._id ? incoming : d));
            }
            return [...prev, incoming];
          });
        }
        if (msg.data.progress) setProgress(msg.data.progress);
      }

      if (msg.event === 'subscription:updated' && msg.data?.subscriptionId === subId && msg.data?.payment) {
        setSubscription((prev) => (prev ? { ...prev, payment: msg.data.payment } : prev));
      }
    });
  }, [subscribe, subscription]);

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

  const handleLocalDeliverableChange = ({ deliverable, progress: nextProgress }) => {
    if (deliverable) {
      setDeliverables((prev) => {
        const exists = prev.some((d) => d._id === deliverable._id);
        if (exists) {
          return prev.map((d) => (d._id === deliverable._id ? deliverable : d));
        }
        return [...prev, deliverable];
      });
    }
    if (nextProgress) setProgress(nextProgress);
  };

  const handleLocalStoryChange = (payload) => {
    if (payload.subscription) {
      setSubscription((prev) => ({
        ...prev,
        ...payload.subscription,
        storySlots: payload.storySlots || payload.subscription.storySlots,
      }));
    }
    if (payload.progress) setProgress(payload.progress);
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-[#172B4D]">Monthly Management</h1>
        <p className="text-xs text-[#64748B] mt-0.5">
          Select a client and month to manage deliverables via the visual box grid.
        </p>
      </div>

      {/* Compact Selectors */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-3.5 flex flex-wrap items-end gap-3">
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
        <div className="space-y-3">
          {/* Compact Package Summary Header */}
          <div className="bg-white border border-[#E2E8F0] rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="text-sm font-semibold text-[#172B4D]">
                {subscription.packageSnapshot?.name}
              </span>
              <StatusBadge status={subscription.subscriptionStatus} />
              <span className="text-[#64748B]">
                {getMonthLabel(subscription.month)} {subscription.year}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-md px-2.5 py-1">
                <IndianRupee className="w-3.5 h-3.5 text-[#64748B]" />
                <span className="text-[#64748B]">Paid:</span>
                <strong className="text-[#172B4D]">
                  {formatMoney(subscription.payment?.amountPaid, subscription.payment?.currency)}
                </strong>
                <span className="text-[#94A3B8]">/</span>
                <span className="text-[#475569]">
                  {formatMoney(subscription.payment?.monthlyFee, subscription.payment?.currency)}
                </span>
                <Badge
                  variant={
                    subscription.payment?.paymentStatus === 'PAID'
                      ? 'success'
                      : subscription.payment?.paymentStatus === 'PARTIAL'
                      ? 'warning'
                      : 'slate'
                  }
                >
                  {subscription.payment?.paymentStatus || 'UNPAID'}
                </Badge>
                <button
                  type="button"
                  onClick={() => setPaymentOpen(true)}
                  className="ml-1 text-[#172B4D] font-medium hover:underline cursor-pointer"
                >
                  Edit
                </button>
              </div>
              {progress && (
                <div className="flex items-center gap-3 min-w-[180px]">
                  <span className="text-xs font-semibold text-[#172B4D]">
                    {progress.summary.overallCompleted} / {progress.summary.overallTarget}
                  </span>
                  <div className="flex-1">
                    <ProgressBar
                      percent={progress.summary.overallProgressPercent}
                      height="h-2"
                      color={
                        progress.summary.overallProgressPercent >= 100 &&
                        progress.summary.overallTarget > 0
                          ? 'bg-[#16A34A]'
                          : 'bg-[#172B4D]'
                      }
                    />
                  </div>
                  <span className="text-xs font-semibold text-[#172B4D]">
                    {progress.summary.overallProgressPercent}%
                  </span>
                </div>
              )}
            </div>
          </div>

          <DeliverableBoxGrid
            subscription={subscription}
            deliverables={deliverables}
            onLocalDeliverableChange={handleLocalDeliverableChange}
            onLocalStoryChange={handleLocalStoryChange}
          />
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
      <PaymentModal
        isOpen={paymentOpen}
        onClose={() => setPaymentOpen(false)}
        subscription={subscription}
        onSaved={(payment) =>
          setSubscription((prev) => (prev ? { ...prev, payment } : prev))
        }
      />
    </div>
  );
}
