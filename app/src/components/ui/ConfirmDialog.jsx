import { motion, AnimatePresence } from 'framer-motion';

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
  if (!isOpen) return null;

  const confirmClass =
    variant === 'primary'
      ? 'bg-forest text-white hover:opacity-90'
      : 'bg-danger text-white hover:opacity-90';

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center p-6"
          role="alertdialog"
          aria-modal="true"
          aria-label={title}
        >
          <motion.div
            className="absolute inset-0 bg-black/35"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            className="relative bg-cream rounded-2xl p-6 max-w-[340px] w-full shadow-[0_8px_32px_rgba(0,0,0,0.12)]"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ type: 'spring', damping: 25, stiffness: 400 }}
          >
            <h3 className="text-[15px] font-bold text-charcoal mb-2">{title}</h3>
            <p className="text-[13px] text-sage-gray leading-normal mb-5">{message}</p>
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                className="px-4 py-2 rounded-[10px] text-[13px] font-semibold bg-secondary text-charcoal hover:bg-border transition-all duration-150"
                onClick={onClose}
              >
                Cancel
              </button>
              <button
                type="button"
                className={`px-4 py-2 rounded-[10px] text-[13px] font-semibold transition-all duration-150 ${confirmClass} disabled:opacity-45 disabled:cursor-not-allowed`}
                disabled={confirmDisabled}
                onClick={() => {
                  if (confirmDisabled) return;
                  onConfirm();
                  onClose();
                }}
              >
                {confirmText}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
