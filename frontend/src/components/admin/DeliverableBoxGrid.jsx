import { useState } from 'react';
import { Check, Clock, ExternalLink, RotateCcw, Loader2 } from 'lucide-react';
import { api } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { formatDate, toInputDate } from '../../utils/formatters';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';
import { ProgressBar } from '../common/ProgressBar';
import { StatusBadge } from '../common/Badge';

// Exact order required: Stories, Reels, Static Posts, Carousels, Other Services
const CATEGORY_ORDER = [
  { key: 'stories', type: 'STORIES', label: 'Stories', singular: 'Story' },
  { key: 'reels', type: 'REEL', label: 'Reels', singular: 'Reel' },
  { key: 'staticPosts', type: 'STATIC_POST', label: 'Static Posts', singular: 'Static Post' },
  { key: 'carousels', type: 'CAROUSEL', label: 'Carousels', singular: 'Carousel' },
  { key: 'other', type: 'OTHER', label: 'Other Services', singular: 'Other Service' },
];

function pad2(n) {
  return String(n).padStart(2, '0');
}

/**
 * Maps deliverables of a given type into fixed numbered slots 1..boxCount.
 * Deliverables with explicit slotNumber occupy that slot; legacy deliverables
 * without slotNumber fill remaining slots sequentially.
 */
function buildCategorySlotMap(deliverablesOfType, boxCount) {
  const slotMap = new Map();
  const unslotted = [];

  for (const d of deliverablesOfType) {
    if (d.slotNumber && !slotMap.has(d.slotNumber)) {
      slotMap.set(d.slotNumber, d);
    } else {
      unslotted.push(d);
    }
  }

  let nextSlot = 1;
  for (const d of unslotted) {
    while (slotMap.has(nextSlot) && nextSlot <= boxCount) {
      nextSlot += 1;
    }
    slotMap.set(nextSlot, d);
    nextSlot += 1;
  }

  return slotMap;
}

export function DeliverableBoxGrid({
  subscription,
  deliverables = [],
  onLocalDeliverableChange,
  onLocalStoryChange,
}) {
  const toast = useToast();
  const [busySlotKey, setBusySlotKey] = useState(null);

  // Modal for completing an incomplete / planned box
  const [completeTarget, setCompleteTarget] = useState(null);
  const [completeForm, setCompleteForm] = useState({
    title: '',
    scheduledDate: '',
    publishedUrl: '',
  });

  // Modal for inspecting / approving / correcting a pending or approved box
  const [inspectTarget, setInspectTarget] = useState(null);
  const [revertReason, setRevertReason] = useState('');
  const [showRevertConfirm, setShowRevertConfirm] = useState(false);

  if (!subscription) return null;

  const snapshot = subscription.packageSnapshot || {};
  const storySlotsList = subscription.storySlots || [];
  const storySlotMap = new Map(storySlotsList.map((s) => [s.slotNumber, s]));

  const openCompleteModal = (cat, boxNum, existingDeliverable = null) => {
    setCompleteTarget({ ...cat, boxNum, existingDeliverable });
    setCompleteForm({
      title: existingDeliverable?.title || `${cat.singular} #${pad2(boxNum)}`,
      scheduledDate: toInputDate(existingDeliverable?.scheduledDate),
      publishedUrl: existingDeliverable?.publishedUrl || '',
    });
  };

  const handleConfirmComplete = async (e) => {
    e.preventDefault();
    if (!completeTarget || busySlotKey) return;

    const slotKey = `${completeTarget.key}-${completeTarget.boxNum}`;
    setBusySlotKey(slotKey);

    try {
      if (completeTarget.type === 'STORIES') {
        const res = await api.patch(`/admin/subscriptions/${subscription._id}/stories/slot`, {
          slotNumber: completeTarget.boxNum,
          action: 'COMPLETE',
        });
        onLocalStoryChange?.(res.data.data);
        toast.success(`Story #${pad2(completeTarget.boxNum)} completed`);
      } else {
        const res = await api.post('/admin/deliverables/quick-deliver', {
          clientId: subscription.clientId?._id || subscription.clientId,
          subscriptionId: subscription._id,
          type: completeTarget.type === 'CUSTOM' ? 'OTHER' : completeTarget.type,
          customServiceName: completeTarget.customServiceName || '',
          slotNumber: completeTarget.boxNum,
          title: completeForm.title,
          scheduledDate: completeForm.scheduledDate || null,
          publishedUrl: completeForm.publishedUrl,
        });
        onLocalDeliverableChange?.({
          deliverable: res.data.data,
          progress: res.data.progress,
        });
        toast.success(`${completeForm.title || completeTarget.singular} completed`);
      }
      setCompleteTarget(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusySlotKey(null);
    }
  };

  const handleApprovePending = async () => {
    if (!inspectTarget || busySlotKey) return;
    const slotKey = `${inspectTarget.type}-${inspectTarget.boxNum}`;
    setBusySlotKey(slotKey);

    try {
      if (inspectTarget.type === 'STORIES') {
        const res = await api.patch(`/admin/subscriptions/${subscription._id}/stories/slot`, {
          slotNumber: inspectTarget.boxNum,
          action: 'APPROVE',
        });
        onLocalStoryChange?.(res.data.data);
        toast.success(`Story #${pad2(inspectTarget.boxNum)} approved`);
      } else if (inspectTarget.deliverable) {
        const res = await api.patch(
          `/admin/deliverables/${inspectTarget.deliverable._id}/approve`
        );
        onLocalDeliverableChange?.({
          deliverable: res.data.data,
          progress: res.data.progress,
        });
        toast.success(`${inspectTarget.deliverable.title} approved`);
      }
      setInspectTarget(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusySlotKey(null);
    }
  };

  const handleRevertApproved = async (e) => {
    e.preventDefault();
    if (!inspectTarget || busySlotKey) return;
    const slotKey = `${inspectTarget.type}-${inspectTarget.boxNum}`;
    setBusySlotKey(slotKey);

    try {
      if (inspectTarget.type === 'STORIES') {
        const res = await api.patch(`/admin/subscriptions/${subscription._id}/stories/slot`, {
          slotNumber: inspectTarget.boxNum,
          action: 'REVERT',
          reason: revertReason || 'Admin correction',
        });
        onLocalStoryChange?.(res.data.data);
        toast.success(`Story #${pad2(inspectTarget.boxNum)} reverted`);
      } else if (inspectTarget.deliverable) {
        const res = await api.patch(
          `/admin/deliverables/${inspectTarget.deliverable._id}/revert-approval`
        );
        onLocalDeliverableChange?.({
          deliverable: res.data.data,
          progress: res.data.progress,
        });
        toast.success(`${inspectTarget.deliverable.title} moved to Pending Approval`);
      }
      setShowRevertConfirm(false);
      setRevertReason('');
      setInspectTarget(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusySlotKey(null);
    }
  };

  const customCategories = (snapshot.customServices || []).map((cs) => ({
    key: `custom-${cs.name}`,
    type: 'CUSTOM',
    customServiceName: cs.name,
    label: cs.name,
    singular: cs.name,
    target: Number(cs.count || 0),
  }));

  const allSections = [
    ...CATEGORY_ORDER.map((c) => ({
      ...c,
      customServiceName: '',
      target: Number(snapshot[c.key] || 0),
    })),
    ...customCategories,
  ];

  return (
    <div className="space-y-3">
      {allSections.map((cat) => {
        const target = cat.target;
        const isStories = cat.type === 'STORIES';
        const isCustom = cat.type === 'CUSTOM';

        const ofType = isStories
          ? []
          : isCustom
          ? deliverables.filter((d) => d.customServiceName === cat.customServiceName)
          : deliverables.filter((d) => d.type === cat.type && !d.customServiceName);

        const approvedCount = isStories
          ? storySlotsList.filter((s) => s.status === 'APPROVED').length ||
            Number(subscription.storyApprovedCount || 0)
          : ofType.filter((d) => d.status === 'APPROVED').length;

        if (target === 0 && approvedCount === 0) {
          return null;
        }

        const boxCount = Math.max(target, ofType.length);
        const slotMap = isStories ? storySlotMap : buildCategorySlotMap(ofType, boxCount);
        const percent = target > 0 ? Math.min(Math.round((approvedCount / target) * 100), 100) : 0;

        return (
          <div
            key={cat.key}
            className="bg-white border border-[#E2E8F0] rounded-lg p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="text-xs font-bold tracking-wider uppercase text-[#172B4D]">
                  {cat.label}
                </span>
                <span className="text-xs font-semibold text-[#64748B]">
                  {approvedCount} / {target} COMPLETED
                </span>
              </div>
              <div className="w-28">
                <ProgressBar
                  percent={percent}
                  height="h-1.5"
                  color={approvedCount >= target && target > 0 ? 'bg-[#16A34A]' : 'bg-[#172B4D]'}
                />
              </div>
            </div>

            <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-2">
              {Array.from({ length: boxCount }).map((_, idx) => {
                const boxNum = idx + 1;
                const slotKey = `${cat.key}-${boxNum}`;
                const isBusy = busySlotKey === slotKey;

                let status = 'INCOMPLETE';
                let deliverable = null;

                if (isStories) {
                  const slotObj = slotMap.get(boxNum);
                  if (slotObj) status = slotObj.status;
                } else {
                  deliverable = slotMap.get(boxNum) || null;
                  if (deliverable) status = deliverable.status;
                }

                const isApproved = status === 'APPROVED';
                const isPending = status === 'PENDING' || status === 'PENDING_APPROVAL';

                return (
                  <button
                    key={boxNum}
                    type="button"
                    disabled={Boolean(busySlotKey)}
                    onClick={() => {
                      if (isApproved || isPending) {
                        setShowRevertConfirm(false);
                        setRevertReason('');
                        setInspectTarget({
                          ...cat,
                          boxNum,
                          status,
                          deliverable,
                        });
                      } else {
                        openCompleteModal(cat, boxNum, deliverable);
                      }
                    }}
                    className={`h-10 rounded border text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:opacity-60 ${
                      isApproved
                        ? 'bg-[#16A34A] border-[#15803D] text-white hover:bg-[#15803D]'
                        : isPending
                        ? 'bg-[#FEF3C7] border-[#F59E0B] text-[#B45309] hover:bg-[#FDE68A]'
                        : 'bg-[#F1F5F9] border-[#CBD5E1] text-[#475569] hover:border-[#172B4D] hover:bg-white hover:text-[#172B4D]'
                    }`}
                    title={
                      isApproved
                        ? `${cat.singular} #${pad2(boxNum)} — Approved`
                        : isPending
                        ? `${cat.singular} #${pad2(boxNum)} — Pending Approval`
                        : `Complete ${cat.singular} #${pad2(boxNum)}`
                    }
                  >
                    {isBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : isApproved ? (
                      <>
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>{pad2(boxNum)}</span>
                      </>
                    ) : isPending ? (
                      <>
                        <Clock className="w-3 h-3" />
                        <span>{pad2(boxNum)}</span>
                      </>
                    ) : (
                      <span>{pad2(boxNum)}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}

      {/* Complete Slot Confirmation Modal */}
      <Modal
        isOpen={Boolean(completeTarget)}
        onClose={() => setCompleteTarget(null)}
        title={
          completeTarget?.type === 'STORIES'
            ? `Mark Story #${pad2(completeTarget.boxNum)} as completed?`
            : `Complete ${completeTarget?.singular || ''} #${pad2(completeTarget?.boxNum || 0)}?`
        }
        maxWidth="max-w-md"
      >
        <form onSubmit={handleConfirmComplete} className="space-y-3.5">
          {completeTarget?.type !== 'STORIES' && (
            <>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">
                  Title (optional)
                </label>
                <input
                  type="text"
                  value={completeForm.title}
                  onChange={(e) => setCompleteForm((f) => ({ ...f, title: e.target.value }))}
                  className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">
                    Scheduled Date (optional)
                  </label>
                  <input
                    type="date"
                    value={completeForm.scheduledDate}
                    onChange={(e) =>
                      setCompleteForm((f) => ({ ...f, scheduledDate: e.target.value }))
                    }
                    className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">
                    Published URL (optional)
                  </label>
                  <input
                    type="url"
                    placeholder="https://instagram.com/..."
                    value={completeForm.publishedUrl}
                    onChange={(e) =>
                      setCompleteForm((f) => ({ ...f, publishedUrl: e.target.value }))
                    }
                    className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
                  />
                </div>
              </div>
            </>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              onClick={() => setCompleteTarget(null)}
              disabled={Boolean(busySlotKey)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="success" loading={Boolean(busySlotKey)}>
              <Check className="w-4 h-4" />{' '}
              {completeTarget?.type === 'STORIES' ? 'Yes, Mark Done' : 'Confirm Completion'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Inspect / Approve Pending / Revert Approved Modal */}
      <Modal
        isOpen={Boolean(inspectTarget)}
        onClose={() => setInspectTarget(null)}
        title={`${inspectTarget?.singular || ''} #${pad2(inspectTarget?.boxNum || 0)}`}
        maxWidth="max-w-md"
      >
        {inspectTarget && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#64748B]">Current Status</span>
              <StatusBadge status={inspectTarget.status} />
            </div>

            {inspectTarget.deliverable && (
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-md p-3 space-y-1.5 text-xs">
                <div className="font-semibold text-[#172B4D]">
                  {inspectTarget.deliverable.title}
                </div>
                {inspectTarget.deliverable.scheduledDate && (
                  <div className="text-[#64748B]">
                    Scheduled: {formatDate(inspectTarget.deliverable.scheduledDate)}
                  </div>
                )}
                {inspectTarget.deliverable.publishedDate && (
                  <div className="text-[#64748B]">
                    Published: {formatDate(inspectTarget.deliverable.publishedDate)}
                  </div>
                )}
                {inspectTarget.deliverable.publishedUrl && (
                  <a
                    href={inspectTarget.deliverable.publishedUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#172B4D] font-medium hover:underline"
                  >
                    Open Published URL <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            )}

            {(inspectTarget.status === 'PENDING' ||
              inspectTarget.status === 'PENDING_APPROVAL') && (
              <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
                <Button variant="secondary" onClick={() => setInspectTarget(null)}>
                  Close
                </Button>
                <Button
                  variant="success"
                  onClick={handleApprovePending}
                  loading={Boolean(busySlotKey)}
                >
                  <Check className="w-4 h-4" /> Approve Completion
                </Button>
              </div>
            )}

            {inspectTarget.status === 'APPROVED' && !showRevertConfirm && (
              <div className="flex items-center justify-between pt-2 border-t border-[#E2E8F0]">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowRevertConfirm(true)}
                  className="text-[#DC2626] hover:text-[#B91C1C]"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Correct / Revert
                </Button>
                <Button size="sm" onClick={() => setInspectTarget(null)}>
                  Close
                </Button>
              </div>
            )}

            {inspectTarget.status === 'APPROVED' && showRevertConfirm && (
              <form
                onSubmit={handleRevertApproved}
                className="space-y-3 pt-3 border-t border-[#E2E8F0]"
              >
                <p className="text-xs text-[#B91C1C] font-medium">
                  Confirm correction: this action will be recorded in Activity Logs.
                </p>
                {inspectTarget.type === 'STORIES' && (
                  <input
                    type="text"
                    required
                    minLength={3}
                    placeholder="Reason for correction..."
                    value={revertReason}
                    onChange={(e) => setRevertReason(e.target.value)}
                    className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-md"
                  />
                )}
                <div className="flex justify-end gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setShowRevertConfirm(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="danger"
                    size="sm"
                    loading={Boolean(busySlotKey)}
                  >
                    Confirm Revert
                  </Button>
                </div>
              </form>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
