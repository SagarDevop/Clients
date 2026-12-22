import { useState, useEffect, useCallback } from 'react';
import {
  Video,
  Image as ImageIcon,
  Layers,
  Globe,
  Calendar,
  ChevronRight,
  ExternalLink,
  Folder,
} from 'lucide-react';
import { api } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { useWebSocket } from '../../context/WebSocketContext';
import { MONTHS, DELIVERABLE_TYPE_LABELS } from '../../utils/constants';
import { getCurrentMonthYearIST, formatDate } from '../../utils/formatters';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';
import { EmptyState } from '../../components/common/EmptyState';

function getCategoryIcon(type, label = '') {
  if (label.toLowerCase().includes('google')) return Globe;
  if (type === 'REEL') return Video;
  if (type === 'STATIC_POST') return ImageIcon;
  return Layers;
}

export function ClientDeliverablesPage() {
  const ist = getCurrentMonthYearIST();
  const [month, setMonth] = useState(ist.month);
  const [year, setYear] = useState(ist.year);
  const [type, setType] = useState('ALL');
  const [customFilter, setCustomFilter] = useState('');
  const [items, setItems] = useState([]);
  const [subData, setSubData] = useState(null);
  const [loading, setLoading] = useState(true);
  const toast = useToast();
  const { subscribe, onReconnect } = useWebSocket();

  const loadDeliverables = useCallback(async () => {
    setLoading(true);
    try {
      const [delivRes, subRes] = await Promise.all([
        api.get('/client/deliverables', { params: { month, year, type } }),
        api.get('/client/subscription', { params: { month, year } }),
      ]);
      setItems(delivRes.data.data);
      setSubData(subRes.data.data);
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
      } else if (msg.event === 'story:updated') {
        loadDeliverables();
      }
    });
  }, [subscribe, type, loadDeliverables]);

  const progress = subData?.progress;
  const categoryCards = progress
    ? [
        ...Object.values(progress.categories).filter((c) => c.target > 0 || c.completed > 0),
        ...(progress.customServices || []).filter((c) => c.target > 0 || c.completed > 0),
      ]
    : [];

  const filterPills = [
    { key: 'ALL', label: 'All', type: 'ALL', custom: '' },
    { key: 'REEL', label: 'Reels', type: 'REEL', custom: '' },
    { key: 'STATIC_POST', label: 'Static Posts', type: 'STATIC_POST', custom: '' },
    ...(progress?.customServices || [])
      .filter((c) => c.target > 0 || c.completed > 0)
      .map((c) => ({
        key: `custom-${c.name}`,
        label: c.name,
        type: 'OTHER',
        custom: c.name,
      })),
  ];

  const displayedItems = customFilter
    ? items.filter((i) => i.title?.toLowerCase().includes(customFilter.toLowerCase()) || i.type === 'OTHER')
    : items;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 pt-1">
        <div>
          <h1 className="text-xl font-bold text-[#171923]">My Deliverables</h1>
          <p className="text-xs text-[#747B8C] mt-0.5">
            Track all your monthly content and publishing progress.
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

      {/* Category Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {filterPills.map((f) => {
          const active = type === f.type && customFilter === f.custom;
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => {
                setType(f.type);
                setCustomFilter(f.custom);
              }}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-[#2457F5] text-white'
                  : 'bg-white border border-[#E8EAF2] text-[#171923] hover:bg-[#F8FAFC]'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {/* Category Progress Cards */}
      {categoryCards.length > 0 && (
        <div className="space-y-2.5">
          {categoryCards.map((cat) => {
            const Icon = getCategoryIcon(cat.type, cat.label);
            const isDone = cat.completed >= cat.target && cat.target > 0;
            return (
              <button
                key={cat.label}
                type="button"
                onClick={() => {
                  if (cat.type === 'REEL' || cat.type === 'STATIC_POST') {
                    setType(cat.type);
                    setCustomFilter('');
                  } else if (cat.type === 'CUSTOM') {
                    setType('OTHER');
                    setCustomFilter(cat.name);
                  }
                }}
                className="w-full text-left bg-white border border-[#E8EAF2] rounded-2xl p-3.5 shadow-[0_2px_10px_rgba(23,25,35,0.04)] flex items-center gap-3 hover:border-[#2457F5]/40 transition-colors cursor-pointer"
              >
                <div className="w-9 h-9 rounded-xl bg-[#EEF2FF] text-[#2457F5] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#171923]">{cat.label}</span>
                    <span className="font-bold text-[#171923]">
                      {cat.completed} / {cat.target}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-[#E8EAF2] rounded-full overflow-hidden">
                    <div
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        isDone ? 'bg-[#16A34A]' : 'bg-[#2457F5]'
                      }`}
                      style={{ width: `${Math.min(100, cat.progressPercent)}%` }}
                    />
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#747B8C] shrink-0" />
              </button>
            );
          })}
        </div>
      )}

      {/* Recent Deliveries */}
      <div className="bg-white border border-[#E8EAF2] rounded-2xl p-4 shadow-[0_2px_10px_rgba(23,25,35,0.04)] space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#171923]">Recent Deliveries</h2>
          <span className="text-xs text-[#747B8C]">{displayedItems.length} approved</span>
        </div>

        {loading ? (
          <TableSkeleton rows={3} />
        ) : displayedItems.length === 0 ? (
          <EmptyState
            icon={Folder}
            title="No deliverables recorded for this month."
            description="Approved deliverables will appear here once published."
          />
        ) : (
          <div className="space-y-2.5">
            {displayedItems.map((item) => {
              const Icon = getCategoryIcon(item.type, item.title);
              return (
                <div
                  key={item._id}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[#F5F6FC]/60 border border-[#E8EAF2]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-[#EEF2FF] text-[#2457F5] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#171923] truncate">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-[#747B8C] mt-0.5">
                        {formatDate(item.publishedDate)} ·{' '}
                        {DELIVERABLE_TYPE_LABELS[item.type] || item.type}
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
                        className="p-1.5 text-[#747B8C] hover:text-[#2457F5]"
                        aria-label="Open published content"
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
    </div>
  );
}
