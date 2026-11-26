/**
 * Shared Tailwind utility class presets keeping visual styling consistent across pages & components.
 */
export const ui = {
  page: 'max-w-[640px] mx-auto px-4 pt-5 pb-6 md:px-6 md:py-8',
  pageHeader: 'flex items-center justify-between gap-3 mb-6 flex-wrap',
  pageTitle: 'text-[20px] font-extrabold text-charcoal leading-tight',
  pageSub: 'text-[13px] text-sage-gray mt-0.5',

  card: 'rounded-[14px] bg-card border border-border overflow-hidden',
  cardHeader: 'flex items-center justify-between px-4 py-3 border-b border-border gap-2',
  cardHeaderTitle: 'text-[13px] font-bold text-charcoal flex items-center gap-2',
  cardHeaderAction: 'text-[12px] text-sage-gray flex items-center gap-0.5 font-medium hover:text-forest transition-colors',
  cardRow: 'flex items-center gap-3 px-4 py-3 border-b border-border last:border-b-0',

  btnPrimary:
    'inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-[10px] text-[13px] font-semibold bg-forest text-white hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-150 shrink-0',
  btnSecondary:
    'inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-[10px] text-[13px] font-semibold bg-secondary text-charcoal hover:bg-border disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-150 shrink-0',
  btnGhost:
    'inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-[10px] text-[13px] font-semibold bg-transparent text-sage-gray hover:bg-secondary hover:text-charcoal disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-150 shrink-0',
  btnDanger:
    'inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-[10px] text-[13px] font-semibold bg-danger text-white hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-150 shrink-0',
  btnSm: '!px-3 !py-1.5 !text-[12px] !rounded-lg',

  input:
    'w-full px-3.5 py-2.5 rounded-[10px] bg-secondary border-2 border-transparent text-[13px] text-charcoal placeholder:text-sage-gray outline-none transition-all duration-150 focus:border-ring focus:bg-card',
  inputErrorBorder: '!border-danger',
  label: 'block text-[12px] font-medium text-sage-gray mb-1.5',
  errorText: 'text-[11px] text-danger mt-1',
  formGroup: 'mb-3.5',

  chipBase:
    'inline-flex items-center gap-1 px-3 py-[5px] rounded-lg text-[12px] font-medium transition-all duration-150 cursor-pointer',
  chipActive: 'bg-forest text-white',
  chipInactive: 'bg-secondary text-charcoal hover:bg-border',

  toggleBase: 'w-10 h-6 rounded-full relative transition-colors duration-200 shrink-0 cursor-pointer',
  toggleKnobBase: 'w-[18px] h-[18px] rounded-full bg-white absolute top-[3px] transition-all duration-200',

  avatarStack: 'flex [&>*]:-ml-1.5 [&>*:first-child]:ml-0',
};
