import { getMemberColor } from '../../utils/constants';
import './Avatar.css';

export default function Avatar({ name, size = 'sm', color, className = '' }) {
  const initials = name
    .split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const bg = color || getMemberColor(name);

  return (
    <div
      className={`avatar avatar--${size} ${className}`}
      style={{ background: bg }}
      title={name}
      aria-label={name}
    >
      {initials}
    </div>
  );
}
