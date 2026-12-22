import { useState, useEffect, useCallback } from 'react';
import { ExternalLink, CheckCircle2 } from 'lucide-react';
import { api } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { useWebSocket } from '../../context/WebSocketContext';
import { MONTHS, DELIVERABLE_TYPE_LABELS } from '../../utils/constants';
import { getCurrentMonthYearIST, formatDate } from '../../utils/formatters';
import { Badge } from '../../components/common/Badge';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';
import { EmptyState } from '../../components/common/EmptyState';

const TYPE_FILTERS = [
  { value: 'ALL', label: 'All' },
  { value: 'REEL', label: 'Reels' },
  { value: 'STATIC_POST', label: 'Static Posts' },
  { value: 'CAROUSEL', label: 'Carousels' },
  { value: 'OTHER', label: 'Other' },
];

export function ClientDeliverablesPage() {
  const ist = getCurrentMonthYearIST();
  const [month, setMonth] = useState(ist.month);
  const [year, setYear] = useState(ist.year);
  const [type, setType] = useState('ALL');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const toast = useToast();
  const { subscribe, onReconnect } = useWebSocket();

  const loadDeliverables = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/client/deliverables', {
        params: { month, year, type },
      });
      setItems(res.data.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [month, year, type, toast]);

  useEffect(() => {
    loadDeliverables();
  }, [loadDeliverables]);

  useEffect(() => {
    return onReconnect(() => {
      loadDeliverables();
    });
  }, [onReconnect, loadDeliverables]);

  useEffect(() => {
    return subscribe((msg) => {
      if (msg.event === 'deliverable:approved' && msg.data?.deliverable) {
        const d = msg.data.deliverable;
        if (type === 'ALL' || d.type === type) {
          setItems((prev) =>
            prev.some((x) => x._id === d._id) ? prev.map((x) => (x._id === d._id ? d : x)) : [d, ...prev]
          );
        }
      } else if (msg.event === 'deliverable:reverted' && msg.data?.deletedId) {
        setItems((prev) => prev.filter((x) => x._id !== msg.data.deletedId));
      }
    });
  }, [subscribe, type]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-[#172B4D]">My Deliverables</h1>
          <p className="text-xs text-[#64748B]">Approved & published content for your account.</p>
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

      {/* Type Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {TYPE_FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setType(f.value)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              type === f.value
                ? 'bg-[#172B4D] text-white'
                : 'bg-white border border-[#E2E8F0] text-[#475569] hover:bg-[#F8FAFC]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <TableSkeleton rows={4} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="No deliverables recorded for this month."
          description="Approved deliverables will appear here once published and verified."
        />
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item._id}
              className="bg-white border border-[#E2E8F0] rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="navy">{DELIVERABLE_TYPE_LABELS[item.type] || item.type}</Badge>
                  <span className="text-xs text-[#64748B]">
                    Published {formatDate(item.publishedDate)}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-[#172B4D]">{item.title}</h3>
                {item.description && (
                  <p className="text-xs text-[#475569] leading-relaxed">{item.description}</p>
                )}
              </div>

              {item.publishedUrl && (
                <a
                  href={item.publishedUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-md bg-[#172B4D] text-white text-xs font-medium hover:bg-[#1E3A66]"
                >
                  View Post <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
