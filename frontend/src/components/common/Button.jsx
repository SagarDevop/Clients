const VARIANT_STYLES = {
  primary: 'bg-[#172B4D] text-white hover:bg-[#1E3A66] border border-[#172B4D]',
  secondary: 'bg-white text-[#172B4D] border border-[#E2E8F0] hover:bg-[#F8FAFC]',
  danger: 'bg-[#DC2626] text-white hover:bg-[#B91C1C] border border-[#DC2626]',
  success: 'bg-[#16A34A] text-white hover:bg-[#15803D] border border-[#16A34A]',
  ghost: 'bg-transparent text-[#64748B] hover:text-[#172B4D] hover:bg-[#F1F5F9] border border-transparent',
};

const SIZE_STYLES = {
  sm: 'h-8 px-3 text-xs',
  md: 'h-9 px-4 text-sm',
  lg: 'h-10 px-5 text-sm',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  loading = false,
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
        VARIANT_STYLES[variant] || VARIANT_STYLES.primary
      } ${SIZE_STYLES[size] || SIZE_STYLES.md} ${className}`}
      {...props}
    >
      {loading ? 'Processing...' : children}
    </button>
  );
}
