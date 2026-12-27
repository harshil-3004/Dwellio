import { useState, useEffect } from 'react';
import { Sun, Moon } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function ThemeToggle({ compact = false, inverted = false, className = '' }) {
  const { user, updateProfile, isAuthenticated } = useAuth();
  const [isDark, setIsDark] = useState(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains('dark'));
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  async function toggle() {
    const nextDark = !isDark;
    const nextTheme = nextDark ? 'dark' : 'light';
    setIsDark(nextDark);
    document.documentElement.classList.toggle('dark', nextDark);
    localStorage.setItem('dwellio_theme', nextTheme);

    // Update mobile browser chrome theme-color
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', nextDark ? '#0D1413' : '#0F4C45');
    }

    if (isAuthenticated && user) {
      try {
        await updateProfile({ theme: nextTheme });
      } catch {
        // localStorage already updated
      }
    }
  }

  if (compact) {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
        title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
        className={`inline-flex items-center justify-center min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] rounded-[12px] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
          inverted
            ? 'text-white/85 hover:bg-white/15'
            : 'text-muted-foreground hover:text-foreground hover:bg-secondary border border-transparent hover:border-border'
        } ${className}`}
      >
        {isDark ? <Sun size={18} /> : <Moon size={18} />}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      className={`w-full flex items-center justify-between gap-2.5 px-3 min-h-[44px] rounded-[12px] text-[13.5px] font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${className}`}
    >
      <span className="flex items-center gap-2.5">
        {isDark ? <Sun size={17} /> : <Moon size={17} />}
        <span>{isDark ? 'Light mode' : 'Dark mode'}</span>
      </span>
      <span className="text-[11.5px] font-semibold px-2 py-0.5 rounded-full bg-secondary text-muted-foreground">
        {isDark ? 'Dark' : 'Light'}
      </span>
    </button>
  );
}
