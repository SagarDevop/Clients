import { useState, useEffect, useCallback } from 'react';
import { ExternalLink, Clapperboard } from 'lucide-react';
import { api } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { useWebSocket } from '../../context/WebSocketContext';
import { MONTHS, DELIVERABLE_TYPE_LABELS } from '../../utils/constants';
import { getCurrentMonthYearIST, formatDate } from '../../utils/formatters';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';
import { EmptyState } from '../../components/common/EmptyState';

const TYPE_FILTERS = [
  { value: 'ALL', label: 'All' },
  { value: 'REEL', label: 'Reels' },
  { value: 'STATIC_POST', label: 'Posts' },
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
            prev.some((x) => x._id === d._id)
              ? prev.map((x) => (x._id === d._id ? d : x))
              : [d, ...prev]
          );
        }
      } else if (msg.event === 'deliverable:reverted' && msg.data?.deletedId) {
        setItems((prev) => prev.filter((x) => x._id !== msg.data.deletedId));
      }
    });
  }, [subscribe, type]);

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#DBDBDB] rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-base font-bold text-[#262626]">Delivered Content</h1>
            <p className="text-xs text-[#737373]">All approved posts & links</p>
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

        {/* Instagram-style Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto">
          {TYPE_FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setType(f.value)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                type === f.value
                  ? 'bg-[#262626] text-white'
                  : 'bg-[#EFEFEF] text-[#262626] hover:bg-[#DBDBDB]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={4} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Clapperboard}
          title="No deliverables recorded for this month."
          description="Approved posts will appear here as soon as they are published."
        />
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item._id}
              className="bg-white border border-[#DBDBDB] rounded-xl p-4 flex items-center justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-[#EFEFEF] text-[11px] font-semibold text-[#262626]">
                    {DELIVERABLE_TYPE_LABELS[item.type] || item.type}
                  </span>
                  <span className="text-[11px] text-[#737373]">
                    {formatDate(item.publishedDate)}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-[#262626] truncate">{item.title}</h3>
                {item.description && (
                  <p className="text-xs text-[#737373] line-clamp-2">{item.description}</p>
                )}
              </div>

              {item.publishedUrl && (
                <a
                  href={item.publishedUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#0095F6] text-white text-xs font-semibold hover:bg-[#1877F2]"
                >
                  View <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
