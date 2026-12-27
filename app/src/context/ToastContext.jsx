import { createContext, useContext, useState, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

const ToastContext = createContext(null);

const TOAST_BG = {
  error: 'bg-[#B42318] border-[#912018]',
  warning: 'bg-[#8F5B00] border-[#734A00]',
  info: 'bg-[#0F4C45] border-[#0A3530]',
  success: 'bg-[#15734E] border-[#0F573B]',
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message, type = 'success', duration = 3000) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    if (duration > 0) {
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, duration);
    }
    return id;
  }, []);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = {
    success: (msg, dur) => addToast(msg, 'success', dur),
    error: (msg, dur) => addToast(msg, 'error', dur),
    info: (msg, dur) => addToast(msg, 'info', dur),
    warning: (msg, dur) => addToast(msg, 'warning', dur),
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        className="fixed top-[calc(14px+env(safe-area-inset-top,0px))] right-3 left-3 sm:left-auto sm:right-5 z-[9999] flex flex-col gap-2 pointer-events-none sm:max-w-[360px]"
        role="status"
        aria-live="polite"
      >
        <AnimatePresence mode="popLayout">
          {toasts.map((t) => (
            <motion.button
              type="button"
              key={t.id}
              initial={{ opacity: 0, y: -16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.96 }}
              transition={{ duration: 0.18 }}
              onClick={() => removeToast(t.id)}
              className={`pointer-events-auto text-left px-4 py-3 rounded-[14px] border text-[13.5px] font-semibold cursor-pointer shadow-[0_10px_28px_rgba(0,0,0,0.18)] text-white ${
                TOAST_BG[t.type] || TOAST_BG.success
              }`}
            >
              {t.message}
            </motion.button>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
