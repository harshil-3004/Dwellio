import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Download, X, Share2, MoreVertical, Smartphone } from 'lucide-react';
import { usePWA } from '../../context/PWAContext';
import Button from '../ds/Button';

export default function InstallPrompt() {
  const { isStandalone, isInstallable, promptInstall } = usePWA();
  const [show, setShow] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [isIOS] = useState(() =>
    typeof window !== 'undefined' && /iphone|ipad|ipod/.test(window.navigator.userAgent.toLowerCase())
  );
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (isStandalone) return;
    const timer = setTimeout(() => {
      if (!dismissed) setShow(true);
    }, 1200);
    return () => clearTimeout(timer);
  }, [isStandalone, dismissed]);

  const handleInstallClick = async () => {
    if (isInstallable) {
      const result = await promptInstall();
      if (result.outcome === 'accepted') setShow(false);
    } else {
      setShowGuide(true);
    }
  };

  const handleDismiss = () => {
    setShow(false);
    setDismissed(true);
  };

  if (isStandalone) return null;

  return (
    <>
      <AnimatePresence>
        {show && (
          <motion.div
            className="fixed bottom-[calc(76px+env(safe-area-inset-bottom,0px))] left-3 right-3 md:left-auto md:right-6 md:bottom-6 md:max-w-[390px] z-[9990] bg-[var(--hero-bg)] text-white rounded-[18px] px-4 py-3.5 flex items-center gap-3 shadow-[0_14px_38px_rgba(0,0,0,0.28)] border border-white/15"
            initial={{ opacity: 0, y: 36, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 28, scale: 0.96 }}
            transition={{ type: 'spring', damping: 24, stiffness: 280 }}
          >
            <div className="w-10 h-10 rounded-[12px] bg-white/15 flex items-center justify-center shrink-0 text-white">
              <Download size={18} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-display text-[14.5px] font-bold text-white leading-tight m-0">
                Install Dwellio
              </p>
              <p className="text-[12px] text-white/80 mt-0.5 leading-snug">
                Add to your home screen for quick offline access
              </p>
            </div>
            <button
              type="button"
              className="min-h-[40px] px-3.5 rounded-[11px] bg-white text-[#0F4C45] text-[13px] font-bold shrink-0 hover:bg-[#F2F5F4] transition-colors cursor-pointer"
              onClick={handleInstallClick}
            >
              Install
            </button>
            <button
              type="button"
              className="min-w-[36px] min-h-[36px] -mr-1 flex items-center justify-center rounded-full text-white/75 hover:text-white hover:bg-white/15 shrink-0 transition-colors cursor-pointer"
              onClick={handleDismiss}
              aria-label="Dismiss install banner"
            >
              <X size={16} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showGuide && (
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px] z-[1000] flex items-center justify-center p-4"
            onClick={() => setShowGuide(false)}
            role="dialog"
            aria-modal="true"
            aria-label="Install Dwellio instructions"
          >
            <motion.div
              className="bg-card text-card-foreground border border-border rounded-[22px] p-6 max-w-[390px] w-full shadow-[0_20px_48px_rgba(0,0,0,0.24)]"
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3 mb-5">
                <div className="w-10 h-10 rounded-[12px] bg-[var(--brand-soft)] text-primary flex items-center justify-center shrink-0">
                  <Smartphone size={19} />
                </div>
                <h3 className="font-display text-[18px] font-bold text-foreground m-0 flex-1">
                  Install Dwellio
                </h3>
                <button
                  type="button"
                  className="min-w-[40px] min-h-[40px] -mr-2 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer"
                  onClick={() => setShowGuide(false)}
                  aria-label="Close"
                >
                  <X size={17} />
                </button>
              </div>

              {isIOS ? (
                <div className="flex flex-col gap-3.5 mb-6">
                  {[
                    <>Tap the <strong>Share</strong> button <Share2 size={15} className="inline align-middle mx-0.5" /> in Safari.</>,
                    <>Scroll down and tap <strong>&ldquo;Add to Home Screen&rdquo;</strong>.</>,
                    <>Tap <strong>Add</strong> in the top-right corner.</>,
                  ].map((step, i) => (
                    <div key={i} className="flex items-start gap-3 text-[13.5px] text-foreground leading-relaxed">
                      <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground text-[12px] font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                        {i + 1}
                      </span>
                      <p className="m-0">{step}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col gap-3.5 mb-6">
                  {[
                    <>Tap the browser menu <MoreVertical size={15} className="inline align-middle mx-0.5" /> (three dots) in Chrome.</>,
                    <>Tap <strong>&ldquo;Install app&rdquo;</strong> or <strong>&ldquo;Add to Home screen&rdquo;</strong>.</>,
                    <>Confirm the prompt by tapping <strong>Install</strong>.</>,
                  ].map((step, i) => (
                    <div key={i} className="flex items-start gap-3 text-[13.5px] text-foreground leading-relaxed">
                      <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground text-[12px] font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                        {i + 1}
                      </span>
                      <p className="m-0">{step}</p>
                    </div>
                  ))}
                </div>
              )}

              <Button variant="primary" size="lg" className="w-full" onClick={() => setShowGuide(false)}>
                Got it
              </Button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
