import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Download, X, Share2, MoreVertical, Smartphone } from 'lucide-react';
import { usePWA } from '../../context/PWAContext';
import './InstallPrompt.css';

export default function InstallPrompt() {
  const { isStandalone, isInstallable, isInstalled, promptInstall } = usePWA();
  const [show, setShow] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    // If running in standalone installed mode, never show
    if (isStandalone) return;

    const userAgent = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(userAgent));

    // Show after 1.2 seconds if in browser mode and not dismissed in this view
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

  // Do not render inside installed standalone app
  if (isStandalone) return null;

  return (
    <>
      <AnimatePresence>
        {show && (
          <motion.div
            className="install-prompt"
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.95 }}
            transition={{ type: 'spring', damping: 20, stiffness: 250 }}
          >
            <div className="install-prompt__icon">
              <Download size={18} />
            </div>
            <div className="install-prompt__text">
              <p className="install-prompt__title">Install Dwellio App</p>
              <p className="install-prompt__desc">Add to home screen for the full app experience</p>
            </div>
            <button className="install-prompt__btn" onClick={handleInstallClick}>
              Install
            </button>
            <button className="install-prompt__close" onClick={handleDismiss} aria-label="Dismiss">
              <X size={15} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Guided steps modal for browser / iOS where native prompt is blocked */}
      <AnimatePresence>
        {showGuide && (
          <div className="install-guide-overlay" onClick={() => setShowGuide(false)}>
            <motion.div
              className="install-guide-modal"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="install-guide-header">
                <div className="install-guide-badge">
                  <Smartphone size={18} />
                </div>
                <h3>Install Dwellio</h3>
                <button className="install-guide-close" onClick={() => setShowGuide(false)}>
                  <X size={16} />
                </button>
              </div>

              {isIOS ? (
                <div className="install-guide-steps">
                  <div className="install-guide-step">
                    <span className="step-num">1</span>
                    <p>Tap the <strong>Share</strong> button <Share2 size={16} style={{ display: 'inline', verticalAlign: 'middle' }} /> in Safari.</p>
                  </div>
                  <div className="install-guide-step">
                    <span className="step-num">2</span>
                    <p>Scroll down and tap <strong>"Add to Home Screen"</strong>.</p>
                  </div>
                  <div className="install-guide-step">
                    <span className="step-num">3</span>
                    <p>Tap <strong>Add</strong> in the top-right corner.</p>
                  </div>
                </div>
              ) : (
                <div className="install-guide-steps">
                  <div className="install-guide-step">
                    <span className="step-num">1</span>
                    <p>Tap the browser menu <MoreVertical size={16} style={{ display: 'inline', verticalAlign: 'middle' }} /> (three dots) in Chrome.</p>
                  </div>
                  <div className="install-guide-step">
                    <span className="step-num">2</span>
                    <p>Tap <strong>"Install app"</strong> or <strong>"Add to Home screen"</strong>.</p>
                  </div>
                  <div className="install-guide-step">
                    <span className="step-num">3</span>
                    <p>Confirm the prompt by tapping <strong>Install</strong>.</p>
                  </div>
                </div>
              )}

              <button className="btn btn--primary install-guide-gotit" onClick={() => setShowGuide(false)}>
                Got it
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
