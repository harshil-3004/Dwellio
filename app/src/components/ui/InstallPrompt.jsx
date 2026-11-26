import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Download, X, Share2, MoreVertical, Smartphone } from 'lucide-react';
import { usePWA } from '../../context/PWAContext';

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
      if (!dismissed) {
        setShow(true);
      }
    }, 1200);

    return () => clearTimeout(timer);
  }, [isStandalone, dismissed]);

  const handleInstallClick = async () => {
    if (isInstallable) {
      const result = await promptInstall();
      if (result.outcome === 'accepted') {
        setShow(false);
      }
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
            className="fixed bottom-20 left-4 right-4 md:left-auto md:right-6 md:bottom-6 md:max-w-[380px] z-[9999] bg-forest text-ivory rounded-2xl px-4 py-3.5 flex items-center gap-3 shadow-[0_10px_35px_rgba(0,0,0,0.35)] border border-white/15"
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.95 }}
            transition={{ type: 'spring', damping: 20, stiffness: 250 }}
          >
            <div className="w-[38px] h-[38px] rounded-[10px] bg-white/15 flex items-center justify-center shrink-0 text-white">
              <Download size={18} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[15px] font-bold text-white m-0">Install Dwellio App</p>
              <p className="text-[13px] opacity-85 mt-0.5 text-[#E2DDD5]">
                Add to home screen for the full app experience
              </p>
            </div>
            <button
              type="button"
              className="px-4 py-2 rounded-full bg-white text-[#243B36] text-[13px] font-bold shrink-0 hover:bg-[#F7F4EE] hover:scale-[1.03] transition-all duration-150"
              onClick={handleInstallClick}
            >
              Install
            </button>
            <button
              type="button"
              className="w-7 h-7 flex items-center justify-center rounded-full text-white/60 hover:text-white hover:bg-white/15 shrink-0 transition-all duration-150"
              onClick={handleDismiss}
              aria-label="Dismiss"
            >
              <X size={15} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showGuide && (
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-xs z-[1000] flex items-center justify-center p-5"
            onClick={() => setShowGuide(false)}
          >
            <motion.div
              className="bg-white text-[#1A1A1A] rounded-[20px] p-6 max-w-[380px] w-full shadow-[0_20px_40px_rgba(0,0,0,0.2)]"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3 mb-5 relative">
                <div className="w-9 h-9 rounded-[10px] bg-[#EBF2EE] text-[#243B36] flex items-center justify-center shrink-0">
                  <Smartphone size={18} />
                </div>
                <h3 className="text-[18px] font-bold text-[#243B36] m-0 flex-1">Install Dwellio</h3>
                <button
                  type="button"
                  className="text-[#888] p-1 hover:text-[#1A1A1A]"
                  onClick={() => setShowGuide(false)}
                >
                  <X size={16} />
                </button>
              </div>

              {isIOS ? (
                <div className="flex flex-col gap-3.5 mb-[22px]">
                  <div className="flex items-start gap-3 text-[14px] text-[#444] leading-[1.45]">
                    <span className="w-[22px] h-[22px] rounded-full bg-[#243B36] text-white text-[12px] font-bold flex items-center justify-center shrink-0 mt-px">
                      1
                    </span>
                    <p>
                      Tap the <strong>Share</strong> button <Share2 size={16} className="inline align-middle" /> in Safari.
                    </p>
                  </div>
                  <div className="flex items-start gap-3 text-[14px] text-[#444] leading-[1.45]">
                    <span className="w-[22px] h-[22px] rounded-full bg-[#243B36] text-white text-[12px] font-bold flex items-center justify-center shrink-0 mt-px">
                      2
                    </span>
                    <p>
                      Scroll down and tap <strong>"Add to Home Screen"</strong>.
                    </p>
                  </div>
                  <div className="flex items-start gap-3 text-[14px] text-[#444] leading-[1.45]">
                    <span className="w-[22px] h-[22px] rounded-full bg-[#243B36] text-white text-[12px] font-bold flex items-center justify-center shrink-0 mt-px">
                      3
                    </span>
                    <p>
                      Tap <strong>Add</strong> in the top-right corner.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-3.5 mb-[22px]">
                  <div className="flex items-start gap-3 text-[14px] text-[#444] leading-[1.45]">
                    <span className="w-[22px] h-[22px] rounded-full bg-[#243B36] text-white text-[12px] font-bold flex items-center justify-center shrink-0 mt-px">
                      1
                    </span>
                    <p>
                      Tap the browser menu <MoreVertical size={16} className="inline align-middle" /> (three dots) in Chrome.
                    </p>
                  </div>
                  <div className="flex items-start gap-3 text-[14px] text-[#444] leading-[1.45]">
                    <span className="w-[22px] h-[22px] rounded-full bg-[#243B36] text-white text-[12px] font-bold flex items-center justify-center shrink-0 mt-px">
                      2
                    </span>
                    <p>
                      Tap <strong>"Install app"</strong> or <strong>"Add to Home screen"</strong>.
                    </p>
                  </div>
                  <div className="flex items-start gap-3 text-[14px] text-[#444] leading-[1.45]">
                    <span className="w-[22px] h-[22px] rounded-full bg-[#243B36] text-white text-[12px] font-bold flex items-center justify-center shrink-0 mt-px">
                      3
                    </span>
                    <p>
                      Confirm the prompt by tapping <strong>Install</strong>.
                    </p>
                  </div>
                </div>
              )}

              <button
                type="button"
                className="w-full p-3 rounded-xl bg-[#243B36] text-white font-semibold text-[15px] hover:opacity-90 transition-opacity"
                onClick={() => setShowGuide(false)}
              >
                Got it
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
