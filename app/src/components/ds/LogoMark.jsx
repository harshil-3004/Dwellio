/**
 * Custom geometric floorplan emblem for Dwellio.
 * Two overlapping room planes forming an architectural house mark.
 */
export default function LogoMark({ size = 28, showWordmark = true, className = '', inverted = false }) {
  const strokeMain = inverted ? '#F2F5F4' : 'var(--primary)';
  const accentFill = inverted ? '#EB8658' : 'var(--accent)';
  const bgTile = inverted ? 'rgba(255,255,255,0.14)' : 'var(--brand-soft)';

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <span
        className="inline-flex items-center justify-center rounded-[10px] shrink-0"
        style={{ width: size, height: size, backgroundColor: bgTile }}
        aria-hidden="true"
      >
        <svg
          width={Math.round(size * 0.68)}
          height={Math.round(size * 0.68)}
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M3.5 10.75L12 3.75L20.5 10.75V19.25C20.5 19.94 19.94 20.5 19.25 20.5H4.75C4.06 20.5 3.5 19.94 3.5 19.25V10.75Z"
            stroke={strokeMain}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path
            d="M12 11.2V20.5"
            stroke={strokeMain}
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <circle cx="16.2" cy="14.9" r="2.1" fill={accentFill} />
        </svg>
      </span>
      {showWordmark && (
        <span
          className={`font-display text-[19px] font-extrabold tracking-[-0.04em] leading-none ${
            inverted ? 'text-white' : 'text-foreground'
          }`}
        >
          dwellio
        </span>
      )}
    </span>
  );
}
