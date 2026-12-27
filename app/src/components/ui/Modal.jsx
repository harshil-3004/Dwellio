import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { useEffect } from 'react';

const SIZE_CLASSES = {
  sm: 'md:max-w-[390px]',
  md: 'md:max-w-[490px]',
  lg: 'md:max-w-[600px]',
};

export default function Modal({ isOpen, onClose, title, children, size = 'md' }) {
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-end md:items-center justify-center md:p-5"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <motion.div
            className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
          />
          <motion.div
            className={`relative w-full bg-card text-card-foreground border-t md:border border-border rounded-t-[24px] md:rounded-[22px] px-5 pt-3 pb-[calc(24px+env(safe-area-inset-bottom,0px))] md:p-6 shadow-[0_-12px_40px_rgba(0,0,0,0.2)] md:shadow-[0_18px_48px_rgba(0,0,0,0.22)] max-h-[90dvh] overflow-y-auto overscroll-contain ${
              SIZE_CLASSES[size] || SIZE_CLASSES.md
            }`}
            initial={{ opacity: 0, y: 36, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ type: 'spring', damping: 30, stiffness: 360 }}
          >
            <div className="w-10 h-1 rounded-full bg-border mx-auto mb-3 md:hidden" aria-hidden="true" />
            {title && (
              <div className="flex items-center justify-between gap-3 mb-5">
                <h2 className="font-display text-[18px] font-bold text-foreground leading-tight tracking-[-0.02em]">
                  {title}
                </h2>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] -mr-2 flex items-center justify-center rounded-full bg-secondary text-foreground hover:bg-muted transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  aria-label="Close"
                >
                  <X size={16} />
                </button>
              </div>
            )}
            <div>{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
