import { motion, AnimatePresence } from 'framer-motion';
import Button from '../ds/Button';

export default function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Confirm',
  variant = 'danger',
  confirmDisabled = false,
}) {
  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-label={title}
        >
          <motion.div
            className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            className="relative bg-card text-card-foreground border border-border rounded-[22px] p-6 max-w-[360px] w-full shadow-[0_18px_48px_rgba(0,0,0,0.22)]"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ type: 'spring', damping: 28, stiffness: 380 }}
          >
            <h3 className="font-display text-[17px] font-bold text-foreground mb-2 tracking-[-0.02em]">
              {title}
            </h3>
            <p className="text-[13.5px] text-muted-foreground leading-relaxed mb-5">{message}</p>
            <div className="flex gap-2 justify-end flex-wrap">
              <Button variant="secondary" size="md" onClick={onClose}>
                Cancel
              </Button>
              <Button
                variant={variant === 'primary' ? 'primary' : 'danger'}
                size="md"
                disabled={confirmDisabled}
                onClick={() => {
                  if (confirmDisabled) return;
                  onConfirm();
                  onClose();
                }}
              >
                {confirmText}
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
