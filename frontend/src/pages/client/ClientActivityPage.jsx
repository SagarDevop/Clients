import { useState, useEffect, useCallback } from 'react';
import { Activity, ExternalLink, Calendar } from 'lucide-react';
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
      <div className="flex items-start justify-between gap-3 pt-1">
        <div>
          <h1 className="text-xl font-bold text-[#171923]">Activity History</h1>
          <p className="text-xs text-[#747B8C] mt-0.5">
            Chronological log of approved deliveries.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 bg-white border border-[#E8EAF2] rounded-full px-2.5 py-1.5 text-xs font-medium text-[#171923] shrink-0">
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

      {loading ? (
        <TableSkeleton rows={4} />
      ) : events.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No approved activity yet"
          description="Published and approved deliverables for this month will appear here."
        />
      ) : (
        <div className="bg-white border border-[#E8EAF2] rounded-2xl shadow-[0_2px_10px_rgba(23,25,35,0.04)] divide-y divide-[#E8EAF2]">
          {events.map((ev) => (
            <div key={ev.id} className="p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#EEF2FF] text-[#2457F5] flex items-center justify-center shrink-0">
                  <Activity className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#171923] truncate">
                    {ev.kind === 'STORIES'
                      ? ev.title
                      : `${DELIVERABLE_TYPE_LABELS[ev.type] || ev.type} Published: ${ev.title}`}
                  </div>
                  <div className="text-[11px] text-[#747B8C] mt-0.5">{formatDate(ev.date)}</div>
                </div>
              </div>
              {ev.publishedUrl && (
                <a
                  href={ev.publishedUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 p-1.5 text-[#747B8C] hover:text-[#2457F5]"
                  aria-label="Open published link"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
