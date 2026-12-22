import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  CheckCircle2,
  Clock,
  Target,
  Search,
  ExternalLink,
  Check,
  ArrowRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { api } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { useWebSocket } from '../../context/WebSocketContext';
import { MONTHS, DELIVERABLE_TYPE_LABELS } from '../../utils/constants';
import { getCurrentMonthYearIST, getMonthLabel, formatDate, formatDateTime } from '../../utils/formatters';
import { CardSkeleton, TableSkeleton } from '../../components/common/LoadingSkeleton';
import { StatusBadge, Badge } from '../../components/common/Badge';
import { ProgressBar } from '../../components/common/ProgressBar';
import { Button } from '../../components/common/Button';
import { EmptyState } from '../../components/common/EmptyState';

export function AdminDashboardPage() {
  const ist = getCurrentMonthYearIST();
  const [month, setMonth] = useState(ist.month);
  const [year, setYear] = useState(ist.year);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [data, setData] = useState(null);
  const [feedbacks, setFeedbacks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [approvingId, setApprovingId] = useState(null);
  const toast = useToast();
  const { subscribe } = useWebSocket();

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const [dashRes, fbRes] = await Promise.all([
        api.get('/admin/dashboard', { params: { month, year, search, status } }),
        api.get('/admin/feedback'),
      ]);
      setData(dashRes.data.data);
      setFeedbacks(fbRes.data.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [month, year, search, status, toast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    return subscribe((msg) => {
      if (msg.event === 'feedback:created' && msg.data?.feedback) {
        setFeedbacks((prev) => [msg.data.feedback, ...prev]);
      }
    });
  }, [subscribe]);

  const handleMarkFeedbackReviewed = async (id) => {
    try {
      await api.patch(`/admin/feedback/${id}/review`);
      setFeedbacks((prev) =>
        prev.map((f) => (f._id === id ? { ...f, status: 'REVIEWED' } : f))
      );
      toast.success('Feedback marked as reviewed');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleQuickApproveDeliverable = async (id) => {
    setApprovingId(id);
    try {
      await api.patch(`/admin/deliverables/${id}/approve`);
      toast.success('Deliverable approved');
      loadDashboard();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setApprovingId(null);
    }
  };

  const handleQuickApproveStories = async (item) => {
    setApprovingId(item.subscriptionId);
    try {
      await api.patch(`/admin/subscriptions/${item.subscriptionId}/stories/approve`, {
        approvedCount: item.storySubmittedCount,
      });
      toast.success(`Approved ${item.storySubmittedCount} stories for ${item.businessName}`);
      loadDashboard();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setApprovingId(null);
    }
  };

  const setCurrentMonth = () => {
    setMonth(ist.month);
    setYear(ist.year);
  };

  const setPreviousMonth = () => {
    if (ist.month === 1) {
      setMonth(12);
      setYear(ist.year - 1);
    } else {
      setMonth(ist.month - 1);
      setYear(ist.year);
    }
  };

  const stats = data?.stats || {};
  const clients = data?.clients || [];
  const pendingDeliverables = data?.pendingApprovals?.deliverables || [];
  const pendingStories = data?.pendingApprovals?.stories || [];

  const chartData = clients.slice(0, 8).map((c) => ({
    name: c.businessName.length > 14 ? `${c.businessName.slice(0, 14)}…` : c.businessName,
    Approved: c.overallCompleted,
    Remaining: c.overallRemaining,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[#172B4D]">Agency Dashboard</h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Delivery overview for {getMonthLabel(month)} {year}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={setCurrentMonth}>
            Current Month
          </Button>
          <Button variant="secondary" size="sm" onClick={setPreviousMonth}>
            Previous Month
          </Button>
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

      {/* Stats Cards */}
      {loading && !data ? (
        <CardSkeleton count={4} />
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#E2E8F0] rounded-lg p-4">
            <div className="flex items-center justify-between text-xs text-[#64748B]">
              <span>Clients</span>
              <Users className="w-4 h-4 text-[#172B4D]" />
            </div>
            <div className="text-2xl font-semibold text-[#172B4D] mt-2">
              {stats.totalClients ?? 0}
            </div>
            <div className="text-xs text-[#64748B] mt-1">
              {stats.activeClients ?? 0} active · {stats.inactiveClients ?? 0} inactive
            </div>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-lg p-4">
            <div className="flex items-center justify-between text-xs text-[#64748B]">
              <span>Monthly Target</span>
              <Target className="w-4 h-4 text-[#172B4D]" />
            </div>
            <div className="text-2xl font-semibold text-[#172B4D] mt-2">
              {stats.totalMonthlyDeliverables ?? 0}
            </div>
            <div className="text-xs text-[#64748B] mt-1">
              {stats.remainingDeliverables ?? 0} remaining
            </div>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-lg p-4">
            <div className="flex items-center justify-between text-xs text-[#64748B]">
              <span>Approved Deliverables</span>
              <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
            </div>
            <div className="text-2xl font-semibold text-[#16A34A] mt-2">
              {stats.approvedDeliverables ?? 0}
            </div>
            <div className="text-xs text-[#64748B] mt-1">Client-visible completed</div>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-lg p-4">
            <div className="flex items-center justify-between text-xs text-[#64748B]">
              <span>Pending Approvals</span>
              <Clock className="w-4 h-4 text-[#D97706]" />
            </div>
            <div className="text-2xl font-semibold text-[#D97706] mt-2">
              {stats.pendingApprovals ?? 0}
            </div>
            <div className="text-xs text-[#64748B] mt-1">Waiting for review</div>
          </div>
        </div>
      )}

      {/* Pending Approvals Queue */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg">
        <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[#172B4D]">Pending Approvals</h2>
            <p className="text-xs text-[#64748B]">
              {pendingDeliverables.length + pendingStories.length === 0
                ? 'All published items have been reviewed.'
                : `${pendingDeliverables.length + pendingStories.length} item(s) waiting for review.`}
            </p>
          </div>
          <Link
            to="/admin/monthly"
            className="text-xs font-medium text-[#172B4D] hover:underline inline-flex items-center gap-1"
          >
            Open Monthly Grid <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {pendingDeliverables.length === 0 && pendingStories.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#64748B]">
            No deliverables or story counts waiting for approval in {getMonthLabel(month)} {year}.
          </div>
        ) : (
          <div className="divide-y divide-[#E2E8F0]">
            {pendingDeliverables.map((item) => (
              <div
                key={item._id}
                className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-[#0F172A] truncate">
                      {item.title}
                    </span>
                    <StatusBadge status="PENDING_APPROVAL" />
                  </div>
                  <div className="text-xs text-[#64748B] mt-0.5">
                    {item.businessName} · {DELIVERABLE_TYPE_LABELS[item.type] || item.type} ·
                    Published {formatDate(item.publishedDate)}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {item.publishedUrl && (
                    <a
                      href={item.publishedUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-[#172B4D] hover:underline px-2 py-1"
                    >
                      Link <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  <Button
                    size="sm"
                    variant="success"
                    loading={approvingId === item._id}
                    onClick={() => handleQuickApproveDeliverable(item._id)}
                  >
                    <Check className="w-3.5 h-3.5" /> Approve
                  </Button>
                </div>
              </div>
            ))}

            {pendingStories.map((st) => (
              <div
                key={st.subscriptionId}
                className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-[#0F172A]">
                      Stories Counter Update ({st.storyPendingCount} pending)
                    </span>
                    <StatusBadge status="PENDING" />
                  </div>
                  <div className="text-xs text-[#64748B] mt-0.5">
                    {st.businessName} · Submitted: {st.storySubmittedCount} · Currently Approved:{' '}
                    {st.storyApprovedCount}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="success"
                  loading={approvingId === st.subscriptionId}
                  onClick={() => handleQuickApproveStories(st)}
                >
                  <Check className="w-3.5 h-3.5" /> Approve All ({st.storySubmittedCount})
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Delivery Progress Chart (only when clients exist) */}
      {chartData.length > 0 && (
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-4">
          <h2 className="text-sm font-semibold text-[#172B4D] mb-3">
            Client Delivery Progress ({getMonthLabel(month)} {year})
          </h2>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 5, right: 10, left: -15, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="Approved" stackId="a" fill="#172B4D" radius={[0, 0, 0, 0]} />
                <Bar dataKey="Remaining" stackId="a" fill="#E2E8F0" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Client Overview Table */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#172B4D]">Client Overview</h2>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search client..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-8 pl-8 pr-3 text-xs bg-white border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#172B4D]"
              />
            </div>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="h-8 px-2.5 text-xs bg-white border border-[#E2E8F0] rounded-md text-[#172B4D]"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>

        {loading && !data ? (
          <TableSkeleton rows={4} />
        ) : clients.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No clients found"
            description="Adjust your filters or add a new client to start tracking monthly deliverables."
          />
        ) : (
          <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
                  <th className="py-2.5 px-4">Business</th>
                  <th className="py-2.5 px-4">Package</th>
                  <th className="py-2.5 px-4">Progress</th>
                  <th className="py-2.5 px-4 text-right">Approved / Target</th>
                  <th className="py-2.5 px-4 text-right">Pending</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-sm">
                {clients.map((c) => (
                  <tr key={c._id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#172B4D]">{c.businessName}</div>
                      <div className="text-xs text-[#64748B]">{c.contactPerson}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#334155]">{c.packageName}</td>
                    <td className="py-3 px-4 min-w-[140px]">
                      <div className="flex items-center gap-2">
                        <ProgressBar percent={c.overallProgressPercent} />
                        <span className="text-xs font-medium text-[#172B4D] w-9 text-right">
                          {c.overallProgressPercent}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right text-xs font-medium text-[#0F172A]">
                      {c.overallCompleted} / {c.overallTarget}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {c.pendingApprovalCount > 0 ? (
                        <span className="text-xs font-medium text-[#D97706]">
                          {c.pendingApprovalCount}
                        </span>
                      ) : (
                        <span className="text-xs text-[#94A3B8]">0</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={c.status} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Link
                        to={`/admin/clients/${c._id}`}
                        className="text-xs font-medium text-[#172B4D] hover:underline"
                      >
                        Open Grid
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Client Feedback */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg">
        <div className="px-4 py-3 border-b border-[#E2E8F0]">
          <h2 className="text-sm font-semibold text-[#172B4D]">Client Feedback</h2>
          <p className="text-xs text-[#64748B]">
            Messages submitted from Client Portal feedback boxes.
          </p>
        </div>
        {feedbacks.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#64748B]">
            No client feedback submitted yet.
          </div>
        ) : (
          <div className="divide-y divide-[#E2E8F0]">
            {feedbacks.slice(0, 10).map((fb) => (
              <div
                key={fb._id}
                className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-semibold text-[#172B4D]">
                      {fb.clientId?.businessName || 'Client'}
                    </span>
                    {fb.rating && (
                      <span className="text-xs font-medium text-[#D97706]">
                        {fb.rating}/5 ★
                      </span>
                    )}
                    <Badge variant={fb.status === 'REVIEWED' ? 'success' : 'warning'}>
                      {fb.status}
                    </Badge>
                    <span className="text-[11px] text-[#64748B]">
                      {formatDateTime(fb.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm text-[#334155]">{fb.message}</p>
                </div>
                {fb.status === 'NEW' && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleMarkFeedbackReviewed(fb._id)}
                  >
                    Mark Reviewed
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
