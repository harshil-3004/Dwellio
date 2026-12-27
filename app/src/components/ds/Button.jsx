import { forwardRef } from 'react';

const VARIANTS = {
  primary: 'bg-primary text-primary-foreground hover:brightness-110 active:scale-[0.985]',
  secondary: 'bg-secondary text-foreground border border-border hover:border-primary/40 hover:bg-muted active:scale-[0.985]',
  accent: 'bg-accent text-accent-foreground hover:brightness-110 active:scale-[0.985]',
  soft: 'bg-[var(--brand-soft)] text-primary hover:brightness-95 dark:hover:brightness-110 active:scale-[0.985]',
  ghost: 'bg-transparent text-muted-foreground hover:bg-secondary hover:text-foreground active:scale-[0.985]',
  danger: 'bg-danger text-white hover:brightness-110 active:scale-[0.985]',
};

const SIZES = {
  sm: 'min-h-[44px] sm:min-h-[36px] px-3.5 text-[13px] rounded-[11px] gap-1.5',
  md: 'min-h-[44px] px-4 text-[14px] rounded-[12px] gap-2',
  lg: 'min-h-[48px] px-5 text-[15px] rounded-[14px] gap-2',
  icon: 'min-w-[44px] min-h-[44px] sm:min-w-[40px] sm:min-h-[40px] p-0 rounded-[12px]',
};

const Button = forwardRef(function Button(
  {
    variant = 'primary',
    size = 'md',
    className = '',
    type = 'button',
    disabled = false,
    children,
    ...rest
  },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled}
      className={`inline-flex items-center justify-center font-semibold leading-none whitespace-nowrap transition-[transform,background-color,border-color,color,opacity,filter] duration-150 cursor-pointer select-none disabled:opacity-45 disabled:cursor-not-allowed disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
        VARIANTS[variant] || VARIANTS.primary
      } ${SIZES[size] || SIZES.md} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
});

export default Button;
