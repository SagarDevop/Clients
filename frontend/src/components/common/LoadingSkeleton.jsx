export function CardSkeleton({ count = 4 }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="bg-white border border-[#E2E8F0] rounded-lg p-4 animate-pulse">
          <div className="h-3 w-24 bg-[#E2E8F0] rounded mb-3" />
          <div className="h-7 w-16 bg-[#E2E8F0] rounded" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 5 }) {
  return (
    <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden animate-pulse">
      <div className="h-10 bg-[#F8FAFC] border-b border-[#E2E8F0]" />
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="h-12 border-b border-[#E2E8F0] last:border-b-0 px-4 flex items-center gap-4">
          <div className="h-3 w-1/4 bg-[#E2E8F0] rounded" />
          <div className="h-3 w-1/5 bg-[#E2E8F0] rounded" />
          <div className="h-3 w-1/6 bg-[#E2E8F0] rounded" />
          <div className="h-3 w-1/6 bg-[#E2E8F0] rounded ml-auto" />
        </div>
      ))}
    </div>
  );
}
