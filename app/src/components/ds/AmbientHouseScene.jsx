import { Component, lazy, Suspense, useEffect, useState, useCallback } from 'react';
import AmbientHouseFallback from './AmbientHouseFallback';

const LazyAmbientHouseCanvas = lazy(() => import('./AmbientHouseCanvas'));

class WebGLGuard extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) return this.props.fallback;
    return this.props.children;
  }
}

function canUseWebGL() {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

/**
 * Lazy-loaded Three.js architectural scene with automatic static SVG fallback
 * for prefers-reduced-motion, missing WebGL, or initial load.
 */
export default function AmbientHouseScene({ className = '', tone = 'hero' }) {
  const [enabled, setEnabled] = useState(false);

  const handleError = useCallback(() => {
    setEnabled(false);
  }, []);

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !canUseWebGL()) {
      return;
    }

    // Defer mounting Three.js slightly until after first paint
    const id = window.requestAnimationFrame(() => {
      setEnabled(true);
    });

    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const onChange = (e) => {
      if (e.matches) setEnabled(false);
    };
    mq?.addEventListener?.('change', onChange);

    return () => {
      window.cancelAnimationFrame(id);
      mq?.removeEventListener?.('change', onChange);
    };
  }, []);

  const fallback = <AmbientHouseFallback tone={tone} className={className} />;

  if (!enabled) {
    return fallback;
  }

  return (
    <div className={className} aria-hidden="true">
      <WebGLGuard fallback={fallback}>
        <Suspense fallback={fallback}>
          <LazyAmbientHouseCanvas tone={tone} onError={handleError} />
        </Suspense>
      </WebGLGuard>
    </div>
  );
}
