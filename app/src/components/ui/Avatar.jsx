import { getMemberColor } from '../../utils/constants';

const SIZE_CLASSES = {
  xs: 'w-6 h-6 text-[9.5px]',
  sm: 'w-8 h-8 text-[11px]',
  md: 'w-10 h-10 text-[13px]',
  lg: 'w-14 h-14 text-[18px]',
  xl: 'w-[72px] h-[72px] text-[24px]',
};

export default function Avatar({ name, size = 'sm', color, className = '' }) {
  const safeName =
    typeof name === 'string' && name.trim()
      ? name.trim()
      : typeof name === 'object' && name?.name
      ? String(name.name).trim()
      : 'Roommate';

  const initials =
    safeName
      .split(/\s+/)
      .filter(Boolean)
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || '?';

  const bg = color || getMemberColor(safeName);

  return (
    <div
      className={`rounded-full flex items-center justify-center font-bold shrink-0 text-white leading-none ring-1 ring-black/5 dark:ring-white/10 ${
        SIZE_CLASSES[size] || SIZE_CLASSES.sm
      } ${className}`}
      style={{ background: bg }}
      title={safeName}
      aria-label={safeName}
    >
      {initials}
    </div>
  );
}
