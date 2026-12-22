import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Video,
  Image as ImageIcon,
  Layers,
  Globe,
  Calendar,
  ArrowRight,
  ExternalLink,
  Package,
  Wallet,
  CheckCircle2,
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

function getCategoryIcon(type, label = '') {
  if (label.toLowerCase().includes('google')) return Globe;
  if (type === 'REEL') return Video;
  if (type === 'STATIC_POST') return ImageIcon;
  return Layers;
}

function getTodayFormattedIST() {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());
}

function CircularProgress({ percent = 0 }) {
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
      <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
        <circle
          cx="48"
          cy="48"
          r={radius}
          fill="none"
          stroke="#E8EAF2"
          strokeWidth="8"
        />
        <circle
          cx="48"
          cy="48"
          r={radius}
          fill="none"
          stroke={clamped >= 100 ? '#16A34A' : '#DC2626'}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-lg font-bold text-[#171923] leading-none">{clamped}%</span>
        <span className="text-[10px] text-[#747B8C] mt-0.5">Completed</span>
      </div>
    </div>
  );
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
      {/* Welcome Section */}
      <div className="space-y-2.5 pt-1">
        <div>
          <h1 className="text-[22px] font-semibold text-[#171923] leading-snug">
            Welcome <span className="font-bold">{clientInfo?.contactPerson || clientInfo?.businessName}</span>, here&apos;s
            <br />
            how things stand today!
          </h1>
          <p className="text-xs text-[#747B8C] mt-1">Today is {getTodayFormattedIST()}</p>
        </div>

        {/* Pill Switcher */}
        <div className="flex items-center gap-2 pt-1">
          <span className="px-4 py-1.5 rounded-full bg-[#DC2626] text-white text-xs font-semibold">
            Overview
          </span>
          <Link
            to="/portal/deliverables"
            className="px-4 py-1.5 rounded-full bg-white border border-[#E8EAF2] text-[#171923] text-xs font-semibold hover:bg-[#F8FAFC]"
          >
            Content
          </Link>
        </div>
      </div>

      {/* Monthly Progress Card */}
      {!sub ? (
        <EmptyState
          icon={Package}
          title={`No package for ${getMonthLabel(month)} ${year}`}
          description="Select another month to view historical deliverables."
        />
      ) : (
        <>
          <div className="bg-gradient-to-br from-white via-white to-[#FEF2F2] border border-[#E8EAF2] rounded-2xl p-4 shadow-[0_2px_10px_rgba(23,25,35,0.04)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#171923]">Monthly Progress</h2>
              <div className="inline-flex items-center gap-1.5 bg-white border border-[#E8EAF2] rounded-full px-2.5 py-1 text-xs font-medium text-[#171923]">
                <Calendar className="w-3.5 h-3.5 text-[#747B8C]" />
                <select
                  value={month}
                  onChange={(e) => setMonth(Number(e.target.value))}
                  className="bg-transparent focus:outline-none cursor-pointer"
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
                  className="bg-transparent focus:outline-none cursor-pointer"
                >
                  {[ist.year - 1, ist.year, ist.year + 1].map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {progress && (
              <div className="flex items-center gap-5 pt-1">
                <CircularProgress percent={overallPercent} />
                <div className="space-y-1">
                  <div className="text-xl font-bold text-[#171923]">
                    {progress.summary.overallCompleted} / {progress.summary.overallTarget}
                  </div>
                  <div className="text-xs text-[#747B8C]">Deliverables Done</div>
                  {progress.summary.overallRemaining === 0 && progress.summary.overallTarget > 0 ? (
                    <div className="inline-flex items-center gap-1 text-xs font-medium text-[#16A34A]">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Fully delivered
                    </div>
                  ) : (
                    <div className="text-xs font-medium text-[#16A34A]">
                      {progress.summary.overallRemaining} remaining this month
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* This Month's Deliverables */}
          {categoryList.length > 0 && (
            <div className="bg-white border border-[#E8EAF2] rounded-2xl p-4 shadow-[0_2px_10px_rgba(23,25,35,0.04)] space-y-3">
              <h2 className="text-sm font-semibold text-[#171923]">This Month&apos;s Deliverables</h2>
              <div className="grid grid-cols-2 gap-2.5">
                {categoryList.map((cat) => {
                  const Icon = getCategoryIcon(cat.type, cat.label);
                  const isDone = cat.completed >= cat.target && cat.target > 0;
                  return (
                    <div
                      key={cat.label}
                      className="bg-[#F5F6FC]/70 border border-[#E8EAF2] rounded-xl p-3 space-y-2"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#171923] leading-none">
                            {cat.completed} / {cat.target}
                          </div>
                          <div className="text-[11px] text-[#747B8C] mt-1 truncate">
                            {cat.label}
                          </div>
                        </div>
                      </div>
                      <div className="w-full h-1.5 bg-[#E8EAF2] rounded-full overflow-hidden">
                        <div
                          className={`h-1.5 rounded-full transition-all duration-300 ${
                            isDone ? 'bg-[#16A34A]' : 'bg-[#DC2626]'
                          }`}
                          style={{ width: `${Math.min(100, cat.progressPercent)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Monthly Payment Card */}
          {payment && (payment.monthlyFee > 0 || payment.amountPaid > 0) && (
            <div className="bg-white border border-[#E8EAF2] rounded-2xl p-4 shadow-[0_2px_10px_rgba(23,25,35,0.04)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center shrink-0">
                  <Wallet className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[11px] text-[#747B8C] font-medium">Monthly Payment</div>
                  <div className="text-sm font-bold text-[#171923]">
                    {formatMoney(payment.amountPaid, payment.currency)} Paid
                    {payment.monthlyFee > 0 && (
                      <span className="text-xs font-normal text-[#747B8C]">
                        {' '}
                        / {formatMoney(payment.monthlyFee, payment.currency)}
                      </span>
                    )}
                  </div>
                  {payment.paymentNote && (
                    <div className="text-[11px] text-[#747B8C] mt-0.5">{payment.paymentNote}</div>
                  )}
                </div>
              </div>
              <div className="text-right shrink-0">
                <span
                  className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                    payment.paymentStatus === 'PAID'
                      ? 'bg-[#DCFCE7] text-[#16A34A]'
                      : payment.paymentStatus === 'PARTIAL'
                      ? 'bg-[#FEF3C7] text-[#D97706]'
                      : 'bg-[#F5F6FC] text-[#747B8C]'
                  }`}
                >
                  {payment.paymentStatus === 'PAID'
                    ? 'Paid'
                    : payment.paymentStatus === 'PARTIAL'
                    ? 'Partial'
                    : 'Unpaid'}
                </span>
                {balance > 0 && (
                  <div className="text-[11px] text-[#747B8C] mt-1">
                    Due: {formatMoney(balance, payment.currency)}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Recent Delivered Content */}
          <div className="bg-white border border-[#E8EAF2] rounded-2xl p-4 shadow-[0_2px_10px_rgba(23,25,35,0.04)] space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#171923]">Recent Delivered Content</h2>
              <Link
                to="/portal/deliverables"
                className="text-xs font-semibold text-[#DC2626] hover:underline inline-flex items-center gap-1"
              >
                See all <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {recent.length === 0 ? (
              <div className="py-5 text-center text-xs text-[#747B8C]">
                No approved deliverables recorded yet for this month.
              </div>
            ) : (
              <div className="space-y-2.5">
                {recent.map((item) => {
                  const Icon = getCategoryIcon(item.type, item.title);
                  return (
                    <div
                      key={item._id}
                      className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[#F5F6FC]/60 border border-[#E8EAF2]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-lg bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#171923] truncate">
                            {item.title}
                          </div>
                          <div className="text-[11px] text-[#747B8C] mt-0.5">
                            {DELIVERABLE_TYPE_LABELS[item.type] || item.type} ·{' '}
                            {formatDate(item.date)}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#16A34A] text-[10px] font-semibold">
                          Approved
                        </span>
                        {item.publishedUrl && (
                          <a
                            href={item.publishedUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1.5 text-[#747B8C] hover:text-[#DC2626]"
                            aria-label="Open published post"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
