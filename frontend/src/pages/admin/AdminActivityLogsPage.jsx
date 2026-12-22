import { useState, useEffect, useCallback } from 'react';
import { History } from 'lucide-react';
import { api } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { formatDateTime } from '../../utils/formatters';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';
import { EmptyState } from '../../components/common/EmptyState';

const ACTIONS = [
  'CLIENT_CREATED',
  'CLIENT_UPDATED',
  'CLIENT_DEACTIVATED',
  'CLIENT_ACTIVATED',
  'CLIENT_DELETED',
  'PACKAGE_CREATED',
  'PACKAGE_UPDATED',
  'SUBSCRIPTION_CREATED',
  'SUBSCRIPTION_UPDATED',
  'DELIVERABLE_CREATED',
  'DELIVERABLE_PUBLISHED',
  'DELIVERABLE_APPROVED',
  'DELIVERABLE_REVERTED',
  'DELIVERABLE_EDITED',
  'DELIVERABLE_DELETED',
  'STORY_COUNT_SUBMITTED',
  'STORY_COUNT_APPROVED',
  'STORY_COUNT_CORRECTED',
  'PASSWORD_RESET',
];

export function AdminActivityLogsPage() {
  const [logs, setLogs] = useState([]);
  const [clients, setClients] = useState([]);
  const [clientId, setClientId] = useState('');
  const [action, setAction] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const toast = useToast();

  useEffect(() => {
    api
      .get('/admin/clients', { params: { limit: 100 } })
      .then((res) => setClients(res.data.data))
      .catch(() => {});
  }, []);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/activity-logs', {
        params: {
          page,
          limit: 25,
          ...(clientId ? { clientId } : {}),
          ...(action ? { action } : {}),
          ...(startDate ? { startDate } : {}),
          ...(endDate ? { endDate } : {}),
        },
      });
      setLogs(res.data.data);
      setPagination(res.data.pagination);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, clientId, action, startDate, endDate, toast]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-[#172B4D]">Activity Logs</h1>
        <p className="text-xs text-[#64748B] mt-0.5">
          Immutable audit trail of all administrative actions. Never exposed to clients.
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <select
          value={clientId}
          onChange={(e) => {
            setClientId(e.target.value);
            setPage(1);
          }}
          className="h-9 px-3 text-sm border border-[#E2E8F0] rounded-md bg-white"
        >
          <option value="">All Clients</option>
          {clients.map((c) => (
            <option key={c._id} value={c._id}>
              {c.businessName}
            </option>
          ))}
        </select>

        <select
          value={action}
          onChange={(e) => {
            setAction(e.target.value);
            setPage(1);
          }}
          className="h-9 px-3 text-sm border border-[#E2E8F0] rounded-md bg-white"
        >
          <option value="">All Actions</option>
          {ACTIONS.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={startDate}
          onChange={(e) => {
            setStartDate(e.target.value);
            setPage(1);
          }}
          className="h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
        />

        <input
          type="date"
          value={endDate}
          onChange={(e) => {
            setEndDate(e.target.value);
            setPage(1);
          }}
          className="h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
        />
      </div>

      {loading ? (
        <TableSkeleton rows={6} />
      ) : logs.length === 0 ? (
        <EmptyState
          icon={History}
          title="No activity logs found"
          description="Administrative actions will appear here automatically."
        />
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
                <th className="py-2.5 px-4">Timestamp</th>
                <th className="py-2.5 px-4">Action</th>
                <th className="py-2.5 px-4">Client</th>
                <th className="py-2.5 px-4">Description</th>
                <th className="py-2.5 px-4">Actor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-sm">
              {logs.map((log) => (
                <tr key={log._id} className="hover:bg-[#F8FAFC]">
                  <td className="py-3 px-4 text-xs text-[#64748B] whitespace-nowrap">
                    {formatDateTime(log.createdAt)}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <Badge variant="navy">{log.action}</Badge>
                  </td>
                  <td className="py-3 px-4 text-xs font-medium text-[#172B4D]">
                    {log.clientId?.businessName || '—'}
                  </td>
                  <td className="py-3 px-4 text-xs text-[#334155]">{log.description}</td>
                  <td className="py-3 px-4 text-xs text-[#64748B]">{log.actorId?.email || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {pagination.totalPages > 1 && (
            <div className="px-4 py-3 border-t border-[#E2E8F0] flex items-center justify-between text-xs text-[#64748B]">
              <span>
                Page {page} of {pagination.totalPages} ({pagination.total} records)
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
