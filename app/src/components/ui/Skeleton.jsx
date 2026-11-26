import './Skeleton.css';

export function SkeletonLine({ width = '100%', height = 14 }) {
  return <div className="skeleton-line" style={{ width, height }} />;
}

export function SkeletonCircle({ size = 32 }) {
  return <div className="skeleton-circle" style={{ width: size, height: size }} />;
}

export function SkeletonCard({ lines = 3 }) {
  return (
    <div className="skeleton-card">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <SkeletonCircle size={32} />
        <div style={{ flex: 1 }}>
          <SkeletonLine width="60%" />
        </div>
      </div>
      {Array.from({ length: lines }).map((_, i) => (
        <SkeletonLine key={i} width={`${80 - i * 15}%`} height={12} />
      ))}
    </div>
  );
}
