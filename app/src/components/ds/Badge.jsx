const TONES = {
  neutral: 'bg-secondary text-muted-foreground',
  brand: 'bg-[var(--brand-soft)] text-primary',
  accent: 'bg-[var(--accent-soft)] text-accent',
  success: 'bg-[var(--success-soft)] text-success',
  warning: 'bg-[var(--warning-soft)] text-warning',
  danger: 'bg-[var(--danger-soft)] text-danger',
  inverted: 'bg-white/15 text-white border border-white/15',
};

export default function Badge({ tone = 'neutral', className = '', children }) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11.5px] font-semibold leading-none whitespace-nowrap ${
        TONES[tone] || TONES.neutral
      } ${className}`}
    >
      {children}
    </span>
  );
}
