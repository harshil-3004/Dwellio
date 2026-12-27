const TONES = {
  hero: 'rounded-[24px] bg-[var(--hero-bg)] text-[var(--hero-fg)] border border-[var(--hero-border)] overflow-hidden relative',
  panel: 'rounded-[18px] bg-card text-card-foreground border border-border overflow-hidden',
  inset: 'rounded-[14px] bg-secondary/75 text-foreground border border-border/70',
  interactive:
    'rounded-[18px] bg-card text-card-foreground border border-border hover:border-primary/45 transition-[border-color,background-color,transform] duration-150 active:scale-[0.992]',
};

export default function Surface({ tone = 'panel', className = '', as = 'div', children, ...rest }) {
  const Component = as;
  return (
    <Component className={`${TONES[tone] || TONES.panel} ${className}`} {...rest}>
      {children}
    </Component>
  );
}
