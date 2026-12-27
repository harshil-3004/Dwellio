import LogoMark from './LogoMark';
import ThemeToggle from './ThemeToggle';
import AmbientHouseScene from './AmbientHouseScene';

/**
 * Shared split architectural layout for Login, Signup, Forgot Password, and Reset Password.
 * Lazy-loads the Three.js scene only on the desktop showcase panel.
 */
export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="min-h-screen min-h-dvh bg-background text-foreground grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      {/* Desktop Showcase Panel */}
      <aside className="hidden lg:flex flex-col justify-between p-10 xl:p-14 bg-[var(--hero-bg)] text-[var(--hero-fg)] blueprint-grid relative overflow-hidden">
        <div className="relative z-10 flex items-center justify-between">
          <LogoMark size={34} inverted />
          <ThemeToggle compact inverted />
        </div>

        <div className="relative z-10 my-auto py-8 max-w-[440px]">
          <div className="w-[240px] h-[240px] mb-6 -ml-4">
            <AmbientHouseScene tone="hero" className="w-full h-full" />
          </div>
          <h2 className="font-display text-[34px] xl:text-[38px] font-extrabold leading-[1.1] tracking-[-0.03em] text-white mb-4">
            Shared living, without the spreadsheet headaches.
          </h2>
          <p className="text-[15px] text-[var(--hero-muted)] leading-relaxed">
            Keep rent, bills, chores, groceries, and balances clear for everyone under one roof.
          </p>
        </div>

        <p className="relative z-10 text-[12.5px] text-[var(--hero-muted)]">
          Dwellio · Installable PWA for flatmates
        </p>
      </aside>

      {/* Form Column */}
      <main className="flex flex-col min-h-screen min-h-dvh px-5 py-6 pt-[calc(20px+env(safe-area-inset-top,0px))] pb-[calc(28px+env(safe-area-inset-bottom,0px))] sm:px-8">
        <div className="flex items-center justify-between lg:hidden mb-8">
          <LogoMark size={30} />
          <ThemeToggle compact />
        </div>

        <div className="w-full max-w-[400px] m-auto">
          <div className="mb-7">
            <h1 className="font-display text-[28px] sm:text-[32px] font-extrabold text-foreground leading-[1.12] tracking-[-0.03em] mb-2">
              {title}
            </h1>
            <p className="text-[14.5px] text-muted-foreground leading-relaxed">{subtitle}</p>
          </div>

          <div className="rounded-[22px] bg-card border border-border p-5 sm:p-7">
            {children}
          </div>

          {footer && <div className="mt-6 text-center">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
