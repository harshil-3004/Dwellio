import { getMemberColor } from '../../utils/constants';
import './Avatar.css';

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
      className={`avatar avatar--${size} ${className}`}
      style={{ background: bg }}
      title={safeName}
      aria-label={safeName}
    >
      {initials}
    </div>
  );
}
