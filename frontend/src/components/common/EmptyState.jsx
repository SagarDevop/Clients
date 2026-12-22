export function EmptyState({ icon: Icon, title, description, action = null }) {
  return (
    <div className="bg-white border border-[#E2E8F0] rounded-lg p-8 text-center">
      {Icon && (
        <div className="w-10 h-10 rounded-md bg-[#F1F5F9] text-[#64748B] flex items-center justify-center mx-auto mb-3">
          <Icon className="w-5 h-5" />
        </div>
      )}
      <h4 className="text-sm font-semibold text-[#172B4D]">{title}</h4>
      {description && <p className="text-xs text-[#64748B] mt-1 max-w-sm mx-auto">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
