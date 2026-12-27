/**
 * Shared Tailwind utility class presets aligned with the Architectural Ledger design system.
 * Keeps existing screens cohesive while individual pages are rebuilt in Phase 3.
 */
export const ui = {
  page: 'w-full max-w-[780px] lg:max-w-[960px] mx-auto px-4 pt-5 pb-8 md:px-6 md:py-8 lg:px-8',
  pageWide: 'w-full max-w-[1160px] mx-auto px-4 pt-4 pb-8 md:px-6 md:py-7 lg:px-8 lg:py-8',
  pageHeader: 'flex items-center justify-between gap-3 mb-6 flex-wrap',
  pageTitle: 'font-display text-[24px] sm:text-[28px] font-extrabold text-foreground leading-[1.15] tracking-[-0.03em]',
  pageSub: 'text-[13.5px] text-muted-foreground mt-1',

  card: 'rounded-[18px] bg-card border border-border overflow-hidden',
  cardHeader: 'flex items-center justify-between px-4 py-3.5 border-b border-border gap-2',
  cardHeaderTitle: 'text-[14px] font-bold text-foreground flex items-center gap-2',
  cardHeaderAction:
    'inline-flex items-center gap-1 min-h-[36px] px-2 -mr-2 rounded-lg text-[12.5px] text-muted-foreground font-semibold hover:text-primary hover:bg-secondary transition-colors cursor-pointer',
  cardRow: 'flex items-center gap-3 px-4 py-3 border-b border-border last:border-b-0 min-h-[52px]',

  btnPrimary:
    'inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-[12px] text-[13.5px] font-semibold bg-primary text-primary-foreground hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed transition-all duration-150 shrink-0 cursor-pointer',
  btnSecondary:
    'inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-[12px] text-[13.5px] font-semibold bg-secondary text-foreground border border-border hover:border-primary/40 hover:bg-muted disabled:opacity-45 disabled:cursor-not-allowed transition-all duration-150 shrink-0 cursor-pointer',
  btnGhost:
    'inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-[11px] text-[13px] font-semibold bg-transparent text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-45 disabled:cursor-not-allowed transition-all duration-150 shrink-0 cursor-pointer',
  btnDanger:
    'inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-[12px] text-[13.5px] font-semibold bg-danger text-white hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed transition-all duration-150 shrink-0 cursor-pointer',
  btnSm: '!min-h-[38px] sm:!min-h-[34px] !px-3 !py-1.5 !text-[12.5px] !rounded-[10px]',

  input:
    'w-full min-h-[44px] px-3.5 py-2.5 rounded-[12px] bg-secondary/80 border border-border text-[14px] text-foreground placeholder:text-muted-foreground outline-none transition-colors duration-150 focus:border-ring focus:bg-card',
  inputErrorBorder: '!border-danger',
  label: 'block text-[12.5px] font-semibold text-foreground mb-1.5',
  errorText: 'text-[12px] text-danger font-medium mt-1',
  formGroup: 'mb-4',

  chipBase:
    'inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-full text-[12.5px] font-semibold transition-colors duration-150 cursor-pointer',
  chipActive: 'bg-primary text-primary-foreground',
  chipInactive: 'bg-secondary text-foreground hover:bg-muted border border-transparent hover:border-border',

  toggleBase: 'w-11 h-6 rounded-full relative transition-colors duration-200 shrink-0 cursor-pointer',
  toggleKnobBase: 'w-[18px] h-[18px] rounded-full bg-white absolute top-[3px] transition-all duration-200 shadow-xs',

  avatarStack: 'flex [&>*]:-ml-1.5 [&>*:first-child]:ml-0',
};
