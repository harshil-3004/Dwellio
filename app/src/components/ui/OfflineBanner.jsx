import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { WifiOff, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { readJsonStorage } from '../../utils/helpers';

export default function OfflineBanner() {
  const { user } = useAuth();
  const userId = user?.id || user?._id || 'anon';
  const [online, setOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [queuedCount, setQueuedCount] = useState(
    () => readJsonStorage(`dwellio_offline_queue_${userId}`, []).length
  );

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    const onQueue = (e) => {
      if (typeof e?.detail?.count === 'number') {
        setQueuedCount(e.detail.count);
      } else {
        setQueuedCount(readJsonStorage(`dwellio_offline_queue_${userId}`, []).length);
      }
    };
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    window.addEventListener('dwellio:queue-updated', onQueue);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
      window.removeEventListener('dwellio:queue-updated', onQueue);
    };
  }, [userId]);

  const visible = !online || queuedCount > 0;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="status"
          aria-live="polite"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          className={`fixed top-0 left-0 right-0 z-[9998] pt-safe text-white text-[12.5px] font-semibold flex items-center justify-center gap-2 py-1.5 px-3 overflow-hidden shadow-sm ${
            !online ? 'bg-[#8F5B00]' : 'bg-[#0F4C45]'
          }`}
        >
          {!online ? <WifiOff size={13} /> : <RefreshCw size={13} className="animate-spin" />}
          <span>
            {!online
              ? queuedCount > 0
                ? `Offline · ${queuedCount} change${queuedCount === 1 ? '' : 's'} queued to sync`
                : "You're offline · Showing cached data"
              : `Syncing ${queuedCount} queued change${queuedCount === 1 ? '' : 's'}...`}
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
