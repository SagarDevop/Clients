const VARIANT_CLASSES = {
  navy: 'bg-[#172B4D]/10 text-[#172B4D] border-[#172B4D]/20',
  slate: 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]',
  success: 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]',
  warning: 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]',
  danger: 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]',
};

export function Badge({ children, variant = 'slate', className = '' }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.slate
      } ${className}`}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status }) {
  const map = {
    active: { label: 'Active', variant: 'success' },
    ACTIVE: { label: 'Active', variant: 'success' },
    inactive: { label: 'Inactive', variant: 'danger' },
    PAUSED: { label: 'Paused', variant: 'warning' },
    COMPLETED: { label: 'Completed', variant: 'navy' },
    PLANNED: { label: 'Planned', variant: 'slate' },
    PENDING_APPROVAL: { label: 'Pending Approval', variant: 'warning' },
    PENDING: { label: 'Pending Approval', variant: 'warning' },
    APPROVED: { label: 'Approved', variant: 'success' },
    NONE: { label: 'Not Submitted', variant: 'slate' },
  };
  const cfg = map[status] || { label: status, variant: 'slate' };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}
