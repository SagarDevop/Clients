const VARIANT_STYLES = {
  primary: 'bg-[#DC2626] text-white hover:bg-[#B91C1C] border border-[#DC2626]',
  secondary: 'bg-white text-[#171923] border border-[#E8EAF2] hover:bg-[#F5F6FC]',
  danger: 'bg-[#991B1B] text-white hover:bg-[#7F1D1D] border border-[#991B1B]',
  success: 'bg-[#16A34A] text-white hover:bg-[#15803D] border border-[#16A34A]',
  ghost: 'bg-transparent text-[#747B8C] hover:text-[#DC2626] hover:bg-[#FEF2F2] border border-transparent',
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
      className={`inline-flex items-center justify-center gap-1.5 rounded-full font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
        VARIANT_STYLES[variant] || VARIANT_STYLES.primary
      } ${SIZE_STYLES[size] || SIZE_STYLES.md} ${className}`}
      {...props}
    >
      {loading ? 'Processing...' : children}
    </button>
  );
}
