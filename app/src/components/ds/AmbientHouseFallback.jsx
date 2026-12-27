/**
 * Lightweight static isometric floorplan blueprint SVG fallback.
 * Rendered when WebGL is unavailable, Three.js is lazy-loading,
 * or the user has prefers-reduced-motion enabled.
 */
export default function AmbientHouseFallback({ className = '', tone = 'hero' }) {
  const isHero = tone === 'hero';
  const strokePrimary = isHero ? 'rgba(242,245,244,0.34)' : 'rgba(15,76,69,0.28)';
  const strokeAccent = isHero ? 'rgba(235,134,88,0.72)' : 'rgba(184,78,33,0.58)';
  const fillTop = isHero ? 'rgba(255,255,255,0.08)' : 'rgba(15,76,69,0.07)';
  const fillLeft = isHero ? 'rgba(255,255,255,0.04)' : 'rgba(15,76,69,0.04)';
  const fillRight = isHero ? 'rgba(15,76,69,0.28)' : 'rgba(15,76,69,0.11)';

  return (
    <div
      className={`pointer-events-none select-none flex items-center justify-center ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 180 180" fill="none" className="w-full h-full">
        {/* Subtle blueprint grid */}
        <path
          d="M20 120 L90 160 L160 120 M20 100 L90 140 L160 100"
          stroke={strokePrimary}
          strokeWidth="0.75"
          strokeDasharray="3 4"
        />
        {/* Lower shared room block */}
        <polygon points="90,82 142,112 90,142 38,112" fill={fillTop} stroke={strokePrimary} strokeWidth="1.2" />
        <polygon points="38,112 90,142 90,162 38,132" fill={fillLeft} stroke={strokePrimary} strokeWidth="1.2" />
        <polygon points="90,142 142,112 142,132 90,162" fill={fillRight} stroke={strokePrimary} strokeWidth="1.2" />
        {/* Upper offset room block */}
        <polygon points="90,34 128,56 90,78 52,56" fill={fillTop} stroke={strokePrimary} strokeWidth="1.2" />
        <polygon points="52,56 90,78 90,108 52,86" fill={fillLeft} stroke={strokePrimary} strokeWidth="1.2" />
        <polygon points="90,78 128,56 128,86 90,108" fill={fillRight} stroke={strokePrimary} strokeWidth="1.2" />
        {/* Accent key node */}
        <circle cx="90" cy="56" r="6" fill={strokeAccent} opacity="0.9" />
        <circle cx="90" cy="56" r="12" stroke={strokeAccent} strokeWidth="1.2" opacity="0.45" />
      </svg>
    </div>
  );
}
