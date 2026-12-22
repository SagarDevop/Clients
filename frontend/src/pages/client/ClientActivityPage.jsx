import { useState, useEffect, useCallback } from 'react';
import { Clock, ExternalLink } from 'lucide-react';
import { api } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { useWebSocket } from '../../context/WebSocketContext';
import { MONTHS, DELIVERABLE_TYPE_LABELS } from '../../utils/constants';
import { getCurrentMonthYearIST, formatDate } from '../../utils/formatters';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';
import { EmptyState } from '../../components/common/EmptyState';

export function ClientActivityPage() {
  const ist = getCurrentMonthYearIST();
  const [month, setMonth] = useState(ist.month);
  const [year, setYear] = useState(ist.year);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const toast = useToast();
  const { subscribe, onReconnect } = useWebSocket();

  const loadActivity = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/client/activity', { params: { month, year } });
      setEvents(res.data.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [month, year, toast]);

  useEffect(() => {
    loadActivity();
  }, [loadActivity]);

  useEffect(() => {
    return onReconnect(() => {
      loadActivity();
    });
  }, [onReconnect, loadActivity]);

  useEffect(() => {
    return subscribe((msg) => {
      if (
        msg.event === 'deliverable:approved' ||
        msg.event === 'deliverable:reverted' ||
        msg.event === 'story:updated'
      ) {
        loadActivity();
      }
    });
  }, [subscribe, loadActivity]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-[#172B4D]">Activity History</h1>
          <p className="text-xs text-[#64748B]">Chronological timeline of approved deliveries.</p>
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

      {loading ? (
        <TableSkeleton rows={4} />
      ) : events.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No approved activity yet"
          description="Published and approved deliverables for this month will appear here."
        />
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-lg divide-y divide-[#E2E8F0]">
          {events.map((ev) => (
            <div key={ev.id} className="p-4 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-[#64748B]">{formatDate(ev.date)}</div>
                <div className="text-sm font-medium text-[#172B4D] mt-0.5">
                  {ev.kind === 'STORIES'
                    ? ev.title
                    : `${DELIVERABLE_TYPE_LABELS[ev.type] || ev.type} Published: ${ev.title}`}
                </div>
              </div>
              {ev.publishedUrl && (
                <a
                  href={ev.publishedUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 inline-flex items-center gap-1 text-xs font-medium text-[#172B4D] hover:underline"
                >
                  Link <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
