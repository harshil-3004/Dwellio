import { createContext, useContext, useState, useEffect, useCallback } from 'react';

const PWAContext = createContext(null);

// eslint-disable-next-line react-refresh/only-export-components
export function getIsStandalone() {
  if (typeof window === 'undefined') return false;

  // Chromium / Android / Desktop standalone media query
  const isStandaloneMedia = window.matchMedia('(display-mode: standalone)').matches;

  // iOS Safari standalone
  const isIOSStandalone = window.navigator.standalone === true;

  // Android TWA / app launcher
  const isAndroidApp = document.referrer.includes('android-app://');

  // Fullscreen display mode
  const isFullscreen = window.matchMedia('(display-mode: fullscreen)').matches;

  return isStandaloneMedia || isIOSStandalone || isAndroidApp || isFullscreen;
}

export function PWAProvider({ children }) {
  const [isStandalone, setIsStandalone] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    // Initial check and apply attribute to HTML element
    const updateDisplayMode = () => {
      const standalone = getIsStandalone();
      setIsStandalone(standalone);
      if (standalone) {
        document.documentElement.classList.add('is-standalone');
        document.documentElement.setAttribute('data-display-mode', 'standalone');
      } else {
        document.documentElement.classList.remove('is-standalone');
        document.documentElement.setAttribute('data-display-mode', 'browser');
      }
    };

    updateDisplayMode();

    // Listen for display-mode changes (e.g. user moves tab or window state changes)
    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    const handleMediaChange = () => updateDisplayMode();

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', handleMediaChange);
    } else {
      mediaQuery.addListener(handleMediaChange);
    }

    // Capture Chromium beforeinstallprompt event
    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      console.log('[Dwellio PWA] Native install prompt captured');
    };

    // Listen for app installation completion
    const handleAppInstalled = () => {
      console.log('[Dwellio PWA] App successfully installed to home screen/desktop');
      setIsInstalled(true);
      setDeferredPrompt(null);
      updateDisplayMode();
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      if (mediaQuery.removeEventListener) {
        mediaQuery.removeEventListener('change', handleMediaChange);
      } else {
        mediaQuery.removeListener(handleMediaChange);
      }
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) {
      return { supported: false, outcome: null };
    }

    try {
      deferredPrompt.prompt();
      const choiceResult = await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      if (choiceResult.outcome === 'accepted') {
        setIsInstalled(true);
      }
      return { supported: true, outcome: choiceResult.outcome };
    } catch (err) {
      console.error('[Dwellio PWA] Error triggering native install prompt:', err);
      return { supported: false, error: err };
    }
  }, [deferredPrompt]);

  const value = {
    isStandalone,
    displayMode: isStandalone ? 'standalone' : 'browser',
    isInstallable: !!deferredPrompt,
    isInstalled,
    promptInstall,
  };

  return <PWAContext.Provider value={value}>{children}</PWAContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePWA() {
  const ctx = useContext(PWAContext);
  if (!ctx) {
    throw new Error('usePWA must be used within a PWAProvider');
  }
  return ctx;
}
