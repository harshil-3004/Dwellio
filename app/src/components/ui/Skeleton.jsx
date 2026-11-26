export function SkeletonLine({ width = '100%', height = 14 }) {
  return <div className="animate-skeleton rounded-md mb-2" style={{ width, height }} />;
}

export function SkeletonCircle({ size = 32 }) {
  return (
    <div
      className="animate-skeleton rounded-full mb-0 shrink-0"
      style={{ width: size, height: size }}
    />
  );
}

export function SkeletonCard({ lines = 3 }) {
  return (
    <div className="p-4 rounded-[14px] border border-border bg-card mb-2">
      <div className="flex items-center gap-3 mb-3">
        <SkeletonCircle size={32} />
        <div className="flex-1">
          <SkeletonLine width="60%" />
        </div>
      </div>
      {Array.from({ length: lines }).map((_, i) => (
        <SkeletonLine key={i} width={`${80 - i * 15}%`} height={12} />
      ))}
    </div>
  );
}
