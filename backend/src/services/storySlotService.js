/**
 * Preserves backward compatibility with aggregate story counts while supporting
 * per-slot visual grids (1..storyTarget).
 */
export function getEffectiveStorySlots(sub) {
  if (Array.isArray(sub.storySlots) && sub.storySlots.length > 0) {
    return sub.storySlots.map((s) => ({
      slotNumber: s.slotNumber,
      status: s.status,
      updatedAt: s.updatedAt,
    }));
  }

  const slots = [];
  const approved = Number(sub.storyApprovedCount || 0);
  const submitted = Number(sub.storySubmittedCount || 0);

  for (let i = 1; i <= approved; i += 1) {
    slots.push({ slotNumber: i, status: 'APPROVED', updatedAt: sub.storyLastUpdatedAt || sub.updatedAt });
  }
  for (let i = approved + 1; i <= submitted; i += 1) {
    slots.push({ slotNumber: i, status: 'PENDING', updatedAt: sub.storyLastUpdatedAt || sub.updatedAt });
  }

  return slots;
}

export function syncStoryCountsFromSlots(sub, slots) {
  const sorted = [...slots].sort((a, b) => a.slotNumber - b.slotNumber);
  const approvedCount = sorted.filter((s) => s.status === 'APPROVED').length;
  const pendingCount = sorted.filter((s) => s.status === 'PENDING').length;
  const submittedCount = approvedCount + pendingCount;

  sub.storySlots = sorted;
  sub.storyApprovedCount = approvedCount;
  sub.storySubmittedCount = submittedCount;
  sub.storyApprovalStatus = pendingCount > 0 ? 'PENDING' : approvedCount > 0 ? 'APPROVED' : 'NONE';
  sub.storyLastUpdatedAt = new Date();
  return sub;
}

export function buildSlotsFromAggregateCounts(submittedCount, approvedCount) {
  const slots = [];
  const now = new Date();
  for (let i = 1; i <= approvedCount; i += 1) {
    slots.push({ slotNumber: i, status: 'APPROVED', updatedAt: now });
  }
  for (let i = approvedCount + 1; i <= submittedCount; i += 1) {
    slots.push({ slotNumber: i, status: 'PENDING', updatedAt: now });
  }
  return slots;
}
