import { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Plus, IndianRupee } from 'lucide-react';
import { api } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { useWebSocket } from '../../context/WebSocketContext';
import { getMonthLabel, getCurrentMonthYearIST, formatMoney } from '../../utils/formatters';
import { MONTHS } from '../../utils/constants';
import { StatusBadge, Badge } from '../../components/common/Badge';
import { ProgressBar } from '../../components/common/ProgressBar';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';
import { DeliverableBoxGrid } from '../../components/admin/DeliverableBoxGrid';
import { PaymentModal } from '../../components/admin/PaymentModal';

export function AdminClientDetailPage() {
  const { id } = useParams();
  const ist = getCurrentMonthYearIST();
  const [month, setMonth] = useState(ist.month);
  const [year, setYear] = useState(ist.year);

  const [client, setClient] = useState(null);
  const [subscription, setSubscription] = useState(null);
  const [progress, setProgress] = useState(null);
  const [deliverables, setDeliverables] = useState([]);
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);

  const [createSubOpen, setCreateSubOpen] = useState(false);
  const [newPkgId, setNewPkgId] = useState('');
  const [creatingSub, setCreatingSub] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);

  const toast = useToast();
  const { subscribe, onReconnect } = useWebSocket();

  const loadClientMonth = useCallback(async () => {
    setLoading(true);
    try {
      const [clientRes, subRes, pkgRes] = await Promise.all([
        api.get(`/admin/clients/${id}`),
        api.get('/admin/subscriptions', { params: { clientId: id, month, year } }),
        api.get('/admin/packages', { params: { active: 'true' } }),
      ]);

      setClient(clientRes.data.data.client);
      setPackages(pkgRes.data.data);
      if (pkgRes.data.data.length > 0) {
        setNewPkgId((prev) => prev || pkgRes.data.data[0]._id);
      }

      const sub = subRes.data.data[0] || null;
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
  }, [id, month, year, toast]);

  useEffect(() => {
    loadClientMonth();
  }, [loadClientMonth]);

  // Reconcile state after WebSocket reconnect
  useEffect(() => {
    return onReconnect(() => {
      loadClientMonth();
    });
  }, [onReconnect, loadClientMonth]);

  // Real-time WebSocket updates without full page reload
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

  const handleCreateSubscription = async () => {
    if (!newPkgId) return;
    setCreatingSub(true);
    try {
      await api.post('/admin/subscriptions', {
        clientId: id,
        packageId: newPkgId,
        month,
        year,
      });
      toast.success(`Created ${getMonthLabel(month)} ${year} subscription`);
      setCreateSubOpen(false);
      loadClientMonth();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCreatingSub(false);
    }
  };

  if (loading && !client) return <TableSkeleton rows={6} />;
  if (!client) return null;

  const overallCompleted = progress?.summary?.overallCompleted ?? 0;
  const overallTarget = progress?.summary?.overallTarget ?? 0;
  const overallPercent = progress?.summary?.overallProgressPercent ?? 0;

  return (
    <div className="space-y-4">
      {/* Compact Header */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              to="/admin/clients"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B] hover:text-[#172B4D]"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Clients
            </Link>
            <span className="text-[#CBD5E1]">/</span>
            <h1 className="text-base font-semibold text-[#172B4D]">{client.businessName}</h1>
            <StatusBadge status={client.status} />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="h-8 px-2.5 text-xs bg-white border border-[#E2E8F0] rounded-md text-[#172B4D]"
            >
              {MONTHS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="h-8 px-2.5 text-xs bg-white border border-[#E2E8F0] rounded-md text-[#172B4D]"
            >
              {[ist.year - 1, ist.year, ist.year + 1].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        {subscription && (
          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#E2E8F0]">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="font-semibold text-[#172B4D]">
                {subscription.packageSnapshot?.name}
              </span>
              <span className="text-[#64748B]">
                {getMonthLabel(month)} {year}
              </span>
              <span className="text-[#64748B]">
                Target: <strong className="text-[#172B4D]">{overallTarget}</strong> · Completed:{' '}
                <strong className="text-[#16A34A]">{overallCompleted}</strong>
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
              <div className="flex items-center gap-2.5 min-w-[160px]">
                <ProgressBar
                  percent={overallPercent}
                  height="h-2"
                  color={overallPercent >= 100 && overallTarget > 0 ? 'bg-[#16A34A]' : 'bg-[#172B4D]'}
                />
                <span className="text-xs font-semibold text-[#172B4D] w-9 text-right">
                  {overallPercent}%
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Legend */}
      {subscription && (
        <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#64748B] px-1">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#F1F5F9] border border-[#CBD5E1]" /> Incomplete
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#FEF3C7] border border-[#F59E0B]" /> Pending Approval
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#16A34A] border border-[#15803D]" /> Approved / Completed
          </span>
        </div>
      )}

      {/* Grid-Based Tracker */}
      {loading ? (
        <TableSkeleton rows={5} />
      ) : subscription ? (
        <DeliverableBoxGrid
          subscription={subscription}
          deliverables={deliverables}
          onLocalDeliverableChange={handleLocalDeliverableChange}
          onLocalStoryChange={handleLocalStoryChange}
        />
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-8 text-center space-y-3">
          <p className="text-sm font-medium text-[#172B4D]">
            No subscription for {getMonthLabel(month)} {year}
          </p>
          <p className="text-xs text-[#64748B]">
            Create a monthly package snapshot to start tracking deliverables for this month.
          </p>
          <Button size="sm" onClick={() => setCreateSubOpen(true)}>
            <Plus className="w-4 h-4" /> Create {getMonthLabel(month)} {year} Subscription
          </Button>
        </div>
      )}

      {/* Create Subscription Modal */}
      <Modal
        isOpen={createSubOpen}
        onClose={() => setCreateSubOpen(false)}
        title={`Create ${getMonthLabel(month)} ${year} Subscription`}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">
              Select Package Template
            </label>
            <select
              value={newPkgId}
              onChange={(e) => setNewPkgId(e.target.value)}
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
            <Button variant="secondary" onClick={() => setCreateSubOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateSubscription} loading={creatingSub}>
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
