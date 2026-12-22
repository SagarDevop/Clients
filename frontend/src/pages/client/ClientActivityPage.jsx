import { useState, useEffect, useCallback } from 'react';
import { Heart, ExternalLink } from 'lucide-react';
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
      <div className="bg-white border border-[#DBDBDB] rounded-xl p-4 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-bold text-[#262626]">Activity</h1>
          <p className="text-xs text-[#737373]">Approved deliveries timeline</p>
        </div>
        <div className="flex items-center gap-1.5">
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

      {loading ? (
        <TableSkeleton rows={4} />
      ) : events.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="No activity yet"
          description="Approved deliverables for this month will appear here."
        />
      ) : (
        <div className="bg-white border border-[#DBDBDB] rounded-xl divide-y divide-[#EFEFEF]">
          {events.map((ev) => (
            <div key={ev.id} className="p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-full bg-[#FAFAFA] border border-[#EFEFEF] flex items-center justify-center shrink-0">
                  <Heart className="w-4 h-4 text-[#DD2A7B]" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#262626] truncate">
                    {ev.kind === 'STORIES'
                      ? ev.title
                      : `${DELIVERABLE_TYPE_LABELS[ev.type] || ev.type}: ${ev.title}`}
                  </div>
                  <div className="text-[11px] text-[#737373] mt-0.5">{formatDate(ev.date)}</div>
                </div>
              </div>
              {ev.publishedUrl && (
                <a
                  href={ev.publishedUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EFEFEF] text-xs font-semibold text-[#262626]"
                >
                  Open <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
