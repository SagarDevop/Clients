import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ExternalLink, ArrowRight, Package, Wallet } from 'lucide-react';
import { api } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { useWebSocket } from '../../context/WebSocketContext';
import { MONTHS, DELIVERABLE_TYPE_LABELS } from '../../utils/constants';
import {
  getCurrentMonthYearIST,
  getMonthLabel,
  formatDate,
  formatMoney,
} from '../../utils/formatters';
import { StatusBadge, Badge } from '../../components/common/Badge';
import { ProgressBar } from '../../components/common/ProgressBar';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import { EmptyState } from '../../components/common/EmptyState';

export function ClientOverviewPage() {
  const ist = getCurrentMonthYearIST();
  const [month, setMonth] = useState(ist.month);
  const [year, setYear] = useState(ist.year);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const toast = useToast();
  const { subscribe, onReconnect } = useWebSocket();

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/client/dashboard', { params: { month, year } });
      setData(res.data.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [month, year, toast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    return onReconnect(() => {
      loadOverview();
    });
  }, [onReconnect, loadOverview]);

  useEffect(() => {
    return subscribe((msg) => {
      if (!data?.subscription) return;
      const subId = data.subscription._id;

      if (msg.event === 'story:updated' && msg.data?.subscriptionId === subId) {
        setData((prev) => {
          if (!prev?.progress) return prev;
          return {
            ...prev,
            progress: {
              ...prev.progress,
              categories: {
                ...prev.progress.categories,
                stories: {
                  ...prev.progress.categories.stories,
                  ...msg.data.storiesProgress,
                },
              },
              summary: {
                ...prev.progress.summary,
                ...msg.data.overallSummary,
              },
            },
          };
        });
      }

      if (
        (msg.event === 'deliverable:approved' || msg.event === 'deliverable:reverted') &&
        msg.data?.subscriptionId === subId
      ) {
        loadOverview();
      }

      if (msg.event === 'subscription:updated' && msg.data?.subscriptionId === subId && msg.data?.payment) {
        setData((prev) =>
          prev?.subscription
            ? { ...prev, subscription: { ...prev.subscription, payment: msg.data.payment } }
            : prev
        );
      }
    });
  }, [subscribe, data?.subscription, loadOverview]);

  if (loading && !data) {
    return <CardSkeleton count={4} />;
  }

  const clientInfo = data?.client;
  const sub = data?.subscription;
  const progress = data?.progress;
  const recent = data?.recentActivities || [];

  const categoryList = progress
    ? [
        ...Object.values(progress.categories).filter((c) => c.target > 0 || c.completed > 0),
        ...(progress.customServices || []).filter((c) => c.target > 0 || c.completed > 0),
      ]
    : [];

  const payment = sub?.payment;
  const balance = Math.max((payment?.monthlyFee || 0) - (payment?.amountPaid || 0), 0);

  return (
    <div className="space-y-5">
      {/* Welcome & Month Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs text-[#64748B]">Welcome back, {clientInfo?.contactPerson}</p>
          <h1 className="text-lg font-semibold text-[#172B4D]">{clientInfo?.businessName}</h1>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="h-9 px-2.5 text-xs bg-white border border-[#E2E8F0] rounded-md text-[#172B4D]"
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
            className="h-9 px-2.5 text-xs bg-white border border-[#E2E8F0] rounded-md text-[#172B4D]"
          >
            {[ist.year - 1, ist.year, ist.year + 1].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {!sub ? (
        <EmptyState
          icon={Package}
          title={`No package recorded for ${getMonthLabel(month)} ${year}`}
          description="Select another month to view historical deliverables."
        />
      ) : (
        <>
          {/* Package Summary Card */}
          <div className="bg-white border border-[#E2E8F0] rounded-lg p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs text-[#64748B]">
                  {getMonthLabel(sub.month)} {sub.year} · Monthly Package
                </div>
                <h2 className="text-base font-semibold text-[#172B4D] mt-0.5">
                  {sub.packageName}
                </h2>
              </div>
              <StatusBadge status={sub.subscriptionStatus} />
            </div>

            {progress && (
              <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#475569] font-medium">Overall Progress</span>
                  <span className="font-semibold text-[#172B4D]">
                    {progress.summary.overallCompleted} / {progress.summary.overallTarget} (
                    {progress.summary.overallProgressPercent}%)
                  </span>
                </div>
                <ProgressBar percent={progress.summary.overallProgressPercent} height="h-2.5" />
                {progress.summary.overallRemaining === 0 && progress.summary.overallTarget > 0 ? (
                  <div className="flex items-center gap-1.5 text-xs text-[#16A34A] font-medium pt-1">
                    <CheckCircle2 className="w-4 h-4" />
                    Your monthly package is fully delivered.
                  </div>
                ) : (
                  <p className="text-xs text-[#64748B] pt-0.5">
                    {progress.summary.overallRemaining} deliverable(s) remaining this month.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Monthly Payment Card */}
          {payment && (payment.monthlyFee > 0 || payment.amountPaid > 0) && (
            <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-md bg-[#F1F5F9] text-[#172B4D] flex items-center justify-center shrink-0">
                  <Wallet className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs text-[#64748B]">Monthly Payment</div>
                  <div className="text-sm font-semibold text-[#172B4D]">
                    {formatMoney(payment.amountPaid, payment.currency)} Paid
                    {payment.monthlyFee > 0 && (
                      <span className="text-xs font-normal text-[#64748B]">
                        {' '}
                        / {formatMoney(payment.monthlyFee, payment.currency)}
                      </span>
                    )}
                  </div>
                  {payment.paymentNote && (
                    <div className="text-[11px] text-[#64748B] mt-0.5">{payment.paymentNote}</div>
                  )}
                </div>
              </div>
              <div className="text-right">
                <Badge
                  variant={
                    payment.paymentStatus === 'PAID'
                      ? 'success'
                      : payment.paymentStatus === 'PARTIAL'
                      ? 'warning'
                      : 'slate'
                  }
                >
                  {payment.paymentStatus === 'PAID'
                    ? 'Paid'
                    : payment.paymentStatus === 'PARTIAL'
                    ? 'Partial'
                    : 'Unpaid'}
                </Badge>
                {balance > 0 && (
                  <div className="text-[11px] text-[#64748B] mt-1">
                    Balance: {formatMoney(balance, payment.currency)}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Simple Deliverables List */}
          <div className="bg-white border border-[#E2E8F0] rounded-lg divide-y divide-[#E2E8F0]">
            {categoryList.map((cat) => (
              <div key={cat.label} className="px-4 py-3 space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-[#0F172A]">{cat.label}</span>
                  <span className="font-semibold text-[#172B4D]">
                    {cat.completed} / {cat.target}
                  </span>
                </div>
                <ProgressBar
                  percent={cat.progressPercent}
                  height="h-1.5"
                  color={
                    cat.completed >= cat.target && cat.target > 0
                      ? 'bg-[#16A34A]'
                      : 'bg-[#172B4D]'
                  }
                />
                <div className="text-[11px] text-[#64748B]">
                  {cat.remaining > 0 ? `${cat.remaining} remaining` : 'Completed'}
                  {cat.extra > 0 ? ` · +${cat.extra} extra` : ''}
                </div>
              </div>
            ))}
          </div>

          {/* Recent Approved Activities */}
          <div className="bg-white border border-[#E2E8F0] rounded-lg">
            <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#172B4D]">Recent Approved Work</h3>
              <Link
                to="/portal/deliverables"
                className="text-xs font-medium text-[#172B4D] hover:underline inline-flex items-center gap-1"
              >
                View All <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            {recent.length === 0 ? (
              <div className="p-5 text-center text-xs text-[#64748B]">
                No approved deliverables recorded yet for this month.
              </div>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {recent.map((item) => (
                  <div key={item._id} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#0F172A] truncate">
                        {item.title}
                      </div>
                      <div className="text-xs text-[#64748B] mt-0.5">
                        {DELIVERABLE_TYPE_LABELS[item.type] || item.type} · {formatDate(item.date)}
                      </div>
                    </div>
                    {item.publishedUrl && (
                      <a
                        href={item.publishedUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E2E8F0] text-xs font-medium text-[#172B4D] hover:bg-[#F8FAFC]"
                      >
                        Open <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
