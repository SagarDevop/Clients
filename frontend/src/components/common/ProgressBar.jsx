export function ProgressBar({ percent = 0, height = 'h-2', color = 'bg-[#DC2626]' }) {
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
  return (
    <div className={`w-full bg-[#FEE2E2] rounded-full overflow-hidden ${height}`}>
      <div
        className={`${height} ${color} rounded-full transition-all duration-300`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
