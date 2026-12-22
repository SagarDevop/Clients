const VARIANT_CLASSES = {
  navy: 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]',
  slate: 'bg-[#F5F6FC] text-[#747B8C] border-[#E8EAF2]',
  success: 'bg-[#DCFCE7] text-[#16A34A] border-[#BBF7D0]',
  warning: 'bg-[#FEF3C7] text-[#D97706] border-[#FDE68A]',
  danger: 'bg-[#FEE2E2] text-[#DC2626] border-[#FECACA]',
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
