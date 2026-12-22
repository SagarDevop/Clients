import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ExternalLink,
  ChevronRight,
  Package,
  Wallet,
  Sparkles,
  Film,
  Image as ImageIcon,
  Layers,
} from 'lucide-react';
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
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import { EmptyState } from '../../components/common/EmptyState';

function getInitials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
}

function getCategoryIcon(type) {
  if (type === 'REEL') return Film;
  if (type === 'STATIC_POST') return ImageIcon;
  return Layers;
}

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

      if (
        msg.event === 'subscription:updated' &&
        msg.data?.subscriptionId === subId &&
        msg.data?.payment
      ) {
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
  const overallPercent = progress?.summary?.overallProgressPercent ?? 0;

  return (
    <div className="space-y-4">
      {/* Welcome to Jugarr Profile Card */}
      <div className="bg-white border border-[#DBDBDB] rounded-xl p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            {/* Instagram Gradient Story Ring */}
            <div className="p-[2.5px] rounded-full bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] shrink-0">
              <div className="w-13 h-13 rounded-full bg-white p-[2px] flex items-center justify-center">
                {clientInfo?.logo ? (
                  <img
                    src={clientInfo.logo}
                    alt={clientInfo.businessName}
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full rounded-full bg-[#262626] text-white text-sm font-bold flex items-center justify-center">
                    {getInitials(clientInfo?.businessName)}
                  </div>
                )}
              </div>
            </div>

            <div className="min-w-0">
              <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#DD2A7B]">
                <Sparkles className="w-3 h-3" /> Welcome to Jugarr
              </div>
              <h1 className="text-base font-bold text-[#262626] truncate">
                {clientInfo?.businessName}
              </h1>
              <p className="text-xs text-[#737373] truncate">Hi, {clientInfo?.contactPerson}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="h-8 px-2 text-xs bg-[#FAFAFA] border border-[#DBDBDB] rounded-lg text-[#262626] font-medium"
            >
              {MONTHS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label.slice(0, 3)}
                </option>
              ))}
            </select>
            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="h-8 px-2 text-xs bg-[#FAFAFA] border border-[#DBDBDB] rounded-lg text-[#262626] font-medium"
            >
              {[ist.year - 1, ist.year, ist.year + 1].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Overall Monthly Progress Strip */}
        {sub && progress && (
          <div className="mt-4 pt-3.5 border-t border-[#EFEFEF] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#262626]">
                {sub.packageName} · {getMonthLabel(sub.month)}
              </span>
              <span className="font-bold text-[#262626]">
                {progress.summary.overallCompleted}/{progress.summary.overallTarget} ({overallPercent}
                %)
              </span>
            </div>
            <div className="w-full h-2 bg-[#EFEFEF] rounded-full overflow-hidden">
              <div
                className="h-2 rounded-full bg-gradient-to-r from-[#F58529] via-[#DD2A7B] to-[#8134AF] transition-all duration-300"
                style={{ width: `${Math.min(100, overallPercent)}%` }}
              />
            </div>
            {progress.summary.overallRemaining === 0 && progress.summary.overallTarget > 0 ? (
              <div className="flex items-center gap-1.5 text-xs text-[#16A34A] font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Your monthly package is fully delivered.
              </div>
            ) : (
              <p className="text-[11px] text-[#737373]">
                {progress.summary.overallRemaining} deliverable(s) remaining this month
              </p>
            )}
          </div>
        )}
      </div>

      {!sub ? (
        <EmptyState
          icon={Package}
          title={`No package for ${getMonthLabel(month)} ${year}`}
          description="Select another month above to view your past work."
        />
      ) : (
        <>
          {/* Instagram Story-Style Deliverable Highlights */}
          {categoryList.length > 0 && (
            <div className="bg-white border border-[#DBDBDB] rounded-xl p-4">
              <div className="text-xs font-semibold text-[#737373] uppercase tracking-wider mb-3">
                Monthly Highlights
              </div>
              <div className="flex items-start gap-4 overflow-x-auto pb-1">
                {categoryList.map((cat) => {
                  const isDone = cat.completed >= cat.target && cat.target > 0;
                  const Icon = getCategoryIcon(cat.type);
                  return (
                    <div
                      key={cat.label}
                      className="flex flex-col items-center gap-1.5 min-w-[68px] shrink-0"
                    >
                      <div
                        className={`p-[2.5px] rounded-full ${
                          isDone
                            ? 'bg-[#16A34A]'
                            : cat.completed > 0
                            ? 'bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF]'
                            : 'bg-[#DBDBDB]'
                        }`}
                      >
                        <div className="w-14 h-14 rounded-full bg-white flex flex-col items-center justify-center">
                          <Icon className="w-4 h-4 text-[#262626]" />
                          <span className="text-[11px] font-bold text-[#262626] mt-0.5">
                            {cat.completed}/{cat.target}
                          </span>
                        </div>
                      </div>
                      <span className="text-[11px] font-medium text-[#262626] text-center leading-tight line-clamp-1">
                        {cat.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Monthly Payment Card */}
          {payment && (payment.monthlyFee > 0 || payment.amountPaid > 0) && (
            <div className="bg-white border border-[#DBDBDB] rounded-xl p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#FAFAFA] border border-[#EFEFEF] flex items-center justify-center shrink-0">
                  <Wallet className="w-4 h-4 text-[#262626]" />
                </div>
                <div>
                  <div className="text-[11px] text-[#737373] font-medium">Monthly Payment</div>
                  <div className="text-sm font-bold text-[#262626]">
                    {formatMoney(payment.amountPaid, payment.currency)} Paid
                    {payment.monthlyFee > 0 && (
                      <span className="text-xs font-normal text-[#737373]">
                        {' '}
                        / {formatMoney(payment.monthlyFee, payment.currency)}
                      </span>
                    )}
                  </div>
                  {payment.paymentNote && (
                    <div className="text-[11px] text-[#737373] mt-0.5">{payment.paymentNote}</div>
                  )}
                </div>
              </div>
              <div className="text-right shrink-0">
                <span
                  className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                    payment.paymentStatus === 'PAID'
                      ? 'bg-[#DCFCE7] text-[#15803D]'
                      : payment.paymentStatus === 'PARTIAL'
                      ? 'bg-[#FEF3C7] text-[#B45309]'
                      : 'bg-[#F5F5F5] text-[#737373]'
                  }`}
                >
                  {payment.paymentStatus === 'PAID'
                    ? 'Paid'
                    : payment.paymentStatus === 'PARTIAL'
                    ? 'Partial'
                    : 'Unpaid'}
                </span>
                {balance > 0 && (
                  <div className="text-[11px] text-[#737373] mt-1">
                    Due: {formatMoney(balance, payment.currency)}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Recent Approved Feed */}
          <div className="bg-white border border-[#DBDBDB] rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#EFEFEF] flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#262626]">Recent Delivered Content</h3>
              <Link
                to="/portal/deliverables"
                className="text-xs font-semibold text-[#0095F6] hover:underline inline-flex items-center gap-0.5"
              >
                See all <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            {recent.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#737373]">
                No approved deliverables yet for this month.
              </div>
            ) : (
              <div className="divide-y divide-[#EFEFEF]">
                {recent.map((item) => (
                  <div key={item._id} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#262626] truncate">
                        {item.title}
                      </div>
                      <div className="text-xs text-[#737373] mt-0.5">
                        {DELIVERABLE_TYPE_LABELS[item.type] || item.type} · {formatDate(item.date)}
                      </div>
                    </div>
                    {item.publishedUrl && (
                      <a
                        href={item.publishedUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EFEFEF] text-xs font-semibold text-[#262626] hover:bg-[#DBDBDB]"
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
