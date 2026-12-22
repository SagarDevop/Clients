import { useState } from 'react';
import { Check, ExternalLink, RotateCcw } from 'lucide-react';
import { api } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/formatters';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';

const CATEGORY_ORDER = [
  { key: 'reels', type: 'REEL', label: 'Reels', singular: 'Reel' },
  { key: 'staticPosts', type: 'STATIC_POST', label: 'Static Posts', singular: 'Static Post' },
  { key: 'carousels', type: 'CAROUSEL', label: 'Carousels', singular: 'Carousel' },
  { key: 'stories', type: 'STORIES', label: 'Stories', singular: 'Story' },
  { key: 'other', type: 'OTHER', label: 'Other Services', singular: 'Other Deliverable' },
];

export function DeliverableBoxGrid({ subscription, deliverables = [], onUpdated }) {
  const toast = useToast();
  const [deliverTarget, setDeliverTarget] = useState(null);
  const [deliverForm, setDeliverForm] = useState({ title: '', publishedUrl: '' });
  const [viewItem, setViewItem] = useState(null);
  const [busy, setBusy] = useState(false);

  if (!subscription) return null;

  const snapshot = subscription.packageSnapshot || {};
  const approvedByType = {
    REEL: deliverables.filter((d) => d.type === 'REEL' && d.status === 'APPROVED'),
    STATIC_POST: deliverables.filter((d) => d.type === 'STATIC_POST' && d.status === 'APPROVED'),
    CAROUSEL: deliverables.filter((d) => d.type === 'CAROUSEL' && d.status === 'APPROVED'),
    OTHER: deliverables.filter((d) => d.type === 'OTHER' && d.status === 'APPROVED'),
  };

  const openQuickDeliver = (cat, boxNumber) => {
    setDeliverTarget({ ...cat, boxNumber });
    setDeliverForm({
      title: `${cat.singular} #${boxNumber}`,
      publishedUrl: '',
    });
  };

  const handleConfirmDeliver = async (e) => {
    e.preventDefault();
    if (!deliverTarget) return;
    setBusy(true);
    try {
      if (deliverTarget.type === 'STORIES') {
        const nextApproved = (subscription.storyApprovedCount || 0) + 1;
        const nextSubmitted = Math.max(subscription.storySubmittedCount || 0, nextApproved);
        await api.patch(`/admin/subscriptions/${subscription._id}/stories/submit`, {
          count: nextSubmitted,
          note: `Quick deliver Story #${deliverTarget.boxNumber}`,
        });
        await api.patch(`/admin/subscriptions/${subscription._id}/stories/approve`, {
          approvedCount: nextApproved,
        });
        toast.success(`Story #${deliverTarget.boxNumber} marked as delivered!`);
      } else {
        await api.post('/admin/deliverables/quick-deliver', {
          clientId: subscription.clientId?._id || subscription.clientId,
          subscriptionId: subscription._id,
          type: deliverTarget.type,
          title: deliverForm.title,
          publishedUrl: deliverForm.publishedUrl,
        });
        toast.success(`${deliverForm.title || deliverTarget.singular} delivered!`);
      }
      setDeliverTarget(null);
      onUpdated?.();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRevertDeliverable = async (id) => {
    setBusy(true);
    try {
      await api.patch(`/admin/deliverables/${id}/revert-approval`);
      toast.success('Moved back to pending');
      setViewItem(null);
      onUpdated?.();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {CATEGORY_ORDER.map((cat) => {
        const target = Number(snapshot[cat.key] || 0);
        const isStories = cat.type === 'STORIES';
        const completedList = isStories ? [] : approvedByType[cat.type] || [];
        const completedCount = isStories
          ? Number(subscription.storyApprovedCount || 0)
          : completedList.length;

        const boxCount = Math.max(target, completedCount);
        if (boxCount === 0) return null;

        return (
          <div
            key={cat.key}
            className="bg-white border border-[#E2E8F0] rounded-lg p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-[#0F172A]">{cat.label}</h3>
                <span className="text-xs font-medium px-2 py-0.5 rounded bg-[#F1F5F9] text-[#334155]">
                  {completedCount} / {target} Delivered
                </span>
              </div>
              <span className="text-xs text-[#64748B]">
                Click any white box to mark delivered
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {Array.from({ length: boxCount }).map((_, idx) => {
                const boxNum = idx + 1;
                const isDone = idx < completedCount;
                const deliverableItem = !isStories ? completedList[idx] : null;

                return (
                  <button
                    key={boxNum}
                    type="button"
                    onClick={() => {
                      if (isDone) {
                        if (deliverableItem) {
                          setViewItem(deliverableItem);
                        }
                      } else {
                        openQuickDeliver(cat, boxNum);
                      }
                    }}
                    className={`w-11 h-11 rounded-md border text-xs font-semibold flex flex-col items-center justify-center transition-all cursor-pointer ${
                      isDone
                        ? 'bg-[#16A34A] border-[#15803D] text-white hover:bg-[#15803D]'
                        : 'bg-white border-[#CBD5E1] text-[#334155] hover:border-[#DC2626] hover:bg-[#FEF2F2] hover:text-[#DC2626]'
                    }`}
                    title={
                      isDone
                        ? deliverableItem?.title || `${cat.singular} #${boxNum} Delivered`
                        : `Click to deliver ${cat.singular} #${boxNum}`
                    }
                  >
                    {isDone ? (
                      <>
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span className="text-[10px] leading-none mt-0.5">{boxNum}</span>
                      </>
                    ) : (
                      <span>{boxNum}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}

      {/* Quick Deliver Confirmation Modal */}
      <Modal
        isOpen={Boolean(deliverTarget)}
        onClose={() => setDeliverTarget(null)}
        title={`Deliver ${deliverTarget?.singular || ''} #${deliverTarget?.boxNumber || ''}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleConfirmDeliver} className="space-y-3.5">
          <p className="text-sm text-[#475569]">
            Mark <strong>{deliverTarget?.singular} #{deliverTarget?.boxNumber}</strong> as
            delivered? This box will turn green and update the client&apos;s progress immediately.
          </p>

          {deliverTarget?.type !== 'STORIES' && (
            <>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">
                  Title (optional)
                </label>
                <input
                  type="text"
                  value={deliverForm.title}
                  onChange={(e) => setDeliverForm((f) => ({ ...f, title: e.target.value }))}
                  className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">
                  Instagram Link (optional)
                </label>
                <input
                  type="url"
                  placeholder="https://instagram.com/..."
                  value={deliverForm.publishedUrl}
                  onChange={(e) =>
                    setDeliverForm((f) => ({ ...f, publishedUrl: e.target.value }))
                  }
                  className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
                />
              </div>
            </>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setDeliverTarget(null)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" variant="success" loading={busy}>
              <Check className="w-4 h-4" /> Yes, Deliver
            </Button>
          </div>
        </form>
      </Modal>

      {/* View Delivered Box Modal */}
      <Modal
        isOpen={Boolean(viewItem)}
        onClose={() => setViewItem(null)}
        title={viewItem?.title || 'Delivered Item'}
        maxWidth="max-w-md"
      >
        {viewItem && (
          <div className="space-y-4">
            <div className="text-xs text-[#64748B] space-y-1">
              <div>Published: {formatDate(viewItem.publishedDate || viewItem.approvedAt)}</div>
              {viewItem.publishedUrl && (
                <a
                  href={viewItem.publishedUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#DC2626] font-medium hover:underline"
                >
                  Open Instagram Link <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
              <Button
                variant="secondary"
                size="sm"
                loading={busy}
                onClick={() => handleRevertDeliverable(viewItem._id)}
              >
                <RotateCcw className="w-3.5 h-3.5" /> Undo Delivery
              </Button>
              <Button size="sm" onClick={() => setViewItem(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
