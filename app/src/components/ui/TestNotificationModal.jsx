import { useState } from 'react';
import {
  Send,
  Receipt,
  CheckSquare,
  ShoppingCart,
  FileText,
  Megaphone,
  Check,
  Bell,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import Modal from './Modal';
import { useNotification } from '../../context/NotificationContext';
import { useHousehold } from '../../context/HouseholdContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ui } from '../../utils/styles';

export default function TestNotificationModal({ isOpen, onClose }) {
  const { notifyHousehold, nativePermission, requestNativePermission, sendNativeNotification } = useNotification();
  const { members } = useHousehold();
  const { user } = useAuth();
  const toast = useToast();

  const otherMembers = (members || []).filter((m) => m.name !== user?.name);
  const actorList = otherMembers.length > 0 ? otherMembers.map((m) => m.name) : ['Roommate'];

  const [selectedCategory, setSelectedCategory] = useState('expense');
  const [customActor, setCustomActor] = useState(actorList[0] || 'Roommate');
  const [customTitle, setCustomTitle] = useState('');
  const [customMessage, setCustomMessage] = useState('');
  const [lastSent, setLastSent] = useState(null);

  const effectiveActor = actorList.includes(customActor) ? customActor : actorList[0] || 'Roommate';

  const handleEnableNative = async () => {
    const perm = await requestNativePermission();
    if (perm === 'granted') {
      toast.success('System OS notification permission granted!');
      sendNativeNotification({
        title: '🏠 Dwellio System Alert',
        message: 'Native OS notifications are active on your device!',
        actionUrl: '/',
      });
    } else if (perm === 'denied') {
      toast.error('Notification permission was blocked in browser settings.');
    }
  };

  const currentActorName = effectiveActor;

  const PRESETS = [
    {
      id: 'expense_groceries',
      type: 'expense',
      actor: currentActorName,
      icon: Receipt,
      label: 'Shared Expense',
      detail: `${currentActorName} added ₹1,650 for Supermarket Groceries`,
      run: () => {
        notifyHousehold({
          actorName: currentActorName,
          type: 'expense',
          title: `💰 ${currentActorName} added an expense`,
          message: 'Supermarket Groceries & Snacks · ₹1,650',
          actionUrl: '/expenses',
        });
      },
    },
    {
      id: 'chore_assigned',
      type: 'chore',
      actor: currentActorName,
      icon: CheckSquare,
      label: 'Chore Assigned',
      detail: `${currentActorName} assigned you "Clean Kitchen Counter"`,
      run: () => {
        notifyHousehold({
          actorName: currentActorName,
          type: 'chore',
          title: `🧹 ${currentActorName} assigned you a chore`,
          message: 'Clean Kitchen Counter & Sink · Scheduled for today',
          actionUrl: '/chores',
        });
      },
    },
    {
      id: 'chore_done',
      type: 'chore',
      actor: currentActorName,
      icon: CheckSquare,
      label: 'Chore Completed',
      detail: `${currentActorName} finished "Take out trash & recycling"`,
      run: () => {
        notifyHousehold({
          actorName: currentActorName,
          type: 'chore',
          title: `🧹 ${currentActorName} completed a chore`,
          message: '"Take out trash & recycling" marked done',
          actionUrl: '/chores',
        });
      },
    },
    {
      id: 'shopping_add',
      type: 'shopping',
      actor: currentActorName,
      icon: ShoppingCart,
      label: 'Market Item Added',
      detail: `${currentActorName} added "Dishwashing Liquid & Sponges"`,
      run: () => {
        notifyHousehold({
          actorName: currentActorName,
          type: 'shopping',
          title: `🛒 ${currentActorName} added an item`,
          message: 'Dishwashing Liquid & Sponges · Added to shared shopping list',
          actionUrl: '/shopping',
        });
      },
    },
    {
      id: 'bill_paid',
      type: 'bill',
      actor: currentActorName,
      icon: FileText,
      label: 'Bill Paid',
      detail: `${currentActorName} marked "WiFi & Fiber Internet" (₹999) paid`,
      run: () => {
        notifyHousehold({
          actorName: currentActorName,
          type: 'bill',
          title: `📄 ${currentActorName} marked a bill as paid`,
          message: 'WiFi & Fiber Internet (₹999) settled',
          actionUrl: '/bills',
        });
      },
    },
    {
      id: 'announcement',
      type: 'announcement',
      actor: currentActorName,
      icon: Megaphone,
      label: 'Flat Announcement',
      detail: `${currentActorName}: "Water maintenance today 2–4 PM"`,
      run: () => {
        notifyHousehold({
          actorName: currentActorName,
          type: 'announcement',
          title: `📢 ${currentActorName} posted an announcement`,
          message: 'Water maintenance from 2 PM – 4 PM today. Please store water.',
          actionUrl: '/people',
        });
      },
    },
  ];

  const handleRunPreset = (preset) => {
    preset.run();
    setLastSent(preset.id);
    toast.success(`Sent test notification from ${preset.actor}!`);
    setTimeout(() => setLastSent(null), 1500);
  };

  const handleSendCustom = () => {
    if (!customTitle.trim()) {
      toast.error('Please enter a notification title');
      return;
    }

    const prefix =
      selectedCategory === 'expense'
        ? '💰'
        : selectedCategory === 'chore'
        ? '🧹'
        : selectedCategory === 'shopping'
        ? '🛒'
        : selectedCategory === 'bill'
        ? '📄'
        : '📢';

    const actionUrl =
      selectedCategory === 'expense'
        ? '/expenses'
        : selectedCategory === 'chore'
        ? '/chores'
        : selectedCategory === 'shopping'
        ? '/shopping'
        : selectedCategory === 'bill'
        ? '/bills'
        : '/people';

    notifyHousehold({
      actorName: currentActorName,
      type: selectedCategory,
      title: `${prefix} ${currentActorName}: ${customTitle.trim()}`,
      message: customMessage.trim() || 'Activity updated in your flat.',
      actionUrl,
    });

    toast.success(`Custom notification sent from ${currentActorName}!`);
    setCustomTitle('');
    setCustomMessage('');
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="🧪 Test Flat Notifications">
      <div className="flex flex-col gap-4">
        {nativePermission === 'granted' ? (
          <div className="px-3.5 py-3 rounded-[14px] bg-success/15 border border-success flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="w-[34px] h-[34px] rounded-[10px] bg-success text-white flex items-center justify-center shrink-0">
                <ShieldCheck size={20} />
              </div>
              <div>
                <p className="text-[13px] font-bold m-0 text-charcoal">✅ Native OS Notifications Active</p>
                <p className="text-[11px] text-sage-gray mt-0.5">
                  Alerts will pop up on your Windows/Mac/Phone system tray.
                </p>
              </div>
            </div>
            <button
              type="button"
              className={`${ui.btnPrimary} ${ui.btnSm} !text-[11px] !font-bold whitespace-nowrap`}
              onClick={() => {
                sendNativeNotification({
                  title: '🏠 Dwellio OS Alert',
                  message: `${currentActorName} added ₹1,240 for Groceries`,
                  actionUrl: '/expenses',
                });
                toast.success('Triggered OS notification popup!');
              }}
            >
              Test OS Popup
            </button>
          </div>
        ) : nativePermission === 'denied' ? (
          <div className="px-3.5 py-3 rounded-[14px] bg-danger/10 border border-danger/40 flex flex-col gap-2">
            <div className="flex items-center gap-2.5">
              <AlertCircle size={20} className="text-danger shrink-0" />
              <div>
                <p className="text-[13px] font-bold m-0 text-danger">Notifications are Blocked in Browser</p>
                <p className="text-[11px] text-charcoal mt-[3px] leading-[1.4]">
                  The browser does not show the prompt because it was set to <strong>Block</strong>.
                </p>
              </div>
            </div>
            <div className="text-[11px] bg-card px-2.5 py-2 rounded-lg border border-border text-charcoal leading-[1.45]">
              <strong>To enable OS notifications:</strong>
              <br />
              1. Look at your browser address bar at the top (next to <code>localhost</code>).
              <br />
              2. Click the <strong>Site Controls 🔒 or ⚙️</strong> on the left.
              <br />
              3. Set <strong>Notifications</strong> to <strong>"Allow"</strong>.
              <br />
              4. Then click the button below:
            </div>
            <button
              type="button"
              className={`${ui.btnPrimary} ${ui.btnSm} !font-bold self-start`}
              onClick={handleEnableNative}
            >
              🔄 Re-check Permission
            </button>
          </div>
        ) : (
          <div className="px-3.5 py-3 rounded-[14px] bg-terracotta/12 border border-terracotta/30 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="w-[34px] h-[34px] rounded-[10px] bg-accent text-accent-foreground flex items-center justify-center shrink-0">
                <Bell size={18} />
              </div>
              <div>
                <p className="text-[13px] font-bold m-0 text-charcoal">Enable Device OS Notifications</p>
                <p className="text-[11px] text-sage-gray mt-0.5">
                  Click to allow Windows / Mac / Phone system alerts.
                </p>
              </div>
            </div>
            <button
              type="button"
              className={`${ui.btnPrimary} ${ui.btnSm} !font-bold whitespace-nowrap`}
              onClick={handleEnableNative}
            >
              Ask Permission
            </button>
          </div>
        )}

        <p className="text-[13px] text-sage-gray m-0 leading-[1.45]">
          Trigger a flatmate scenario to test real-time notification alerts sent to your flat and device:
        </p>

        <div>
          <label className={`${ui.label} !font-bold uppercase !text-[11px] tracking-[0.5px] !mb-2`}>
            Quick Preset Alerts
          </label>
          <div className="flex flex-col gap-2">
            {PRESETS.map((preset) => {
              const Icon = preset.icon;
              const isSent = lastSent === preset.id;
              return (
                <button
                  type="button"
                  key={preset.id}
                  onClick={() => handleRunPreset(preset)}
                  className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-border text-charcoal text-left transition-all duration-150 ${
                    isSent ? 'bg-success/15' : 'bg-card hover:bg-secondary/60'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div className="w-8 h-8 rounded-[10px] bg-secondary text-forest flex items-center justify-center shrink-0">
                      <Icon size={16} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-bold m-0 text-charcoal">
                        {preset.label}{' '}
                        <span className="text-[11px] font-medium text-sage-gray">by {preset.actor}</span>
                      </p>
                      <p className="text-[12px] text-sage-gray mt-0.5 truncate">{preset.detail}</p>
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-lg text-white flex items-center gap-1 shrink-0 ${
                      isSent ? 'bg-success' : 'bg-forest'
                    }`}
                  >
                    {isSent ? <Check size={12} /> : <Send size={11} />} {isSent ? 'Sent!' : 'Trigger'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="border-t border-border pt-3.5">
          <label className={`${ui.label} !font-bold uppercase !text-[11px] tracking-[0.5px] !mb-2`}>
            Custom Test Alert
          </label>

          <div className="mb-2.5">
            <label className={ui.label}>Actor (Simulated Flatmate)</label>
            <div className="flex gap-1.5 flex-wrap">
              {actorList.map((act) => (
                <button
                  type="button"
                  key={act}
                  className={`${ui.chipBase} ${effectiveActor === act ? ui.chipActive : ui.chipInactive}`}
                  onClick={() => setCustomActor(act)}
                >
                  {act}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-2.5">
            <label className={ui.label}>Category</label>
            <div className="flex gap-1.5 flex-wrap">
              {['expense', 'chore', 'shopping', 'bill', 'announcement'].map((cat) => (
                <button
                  type="button"
                  key={cat}
                  className={`${ui.chipBase} capitalize ${
                    selectedCategory === cat ? ui.chipActive : ui.chipInactive
                  }`}
                  onClick={() => setSelectedCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-2.5">
            <input
              className={ui.input}
              placeholder="e.g. Added ₹850 for Water Tanker"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
            />
          </div>

          <div className="mb-3.5">
            <input
              className={ui.input}
              placeholder="Optional details / message..."
              value={customMessage}
              onChange={(e) => setCustomMessage(e.target.value)}
            />
          </div>

          <button
            type="button"
            className={`${ui.btnPrimary} w-full py-3`}
            onClick={handleSendCustom}
            disabled={!customTitle.trim()}
          >
            <Send size={14} /> Send Custom Alert
          </button>
        </div>
      </div>
    </Modal>
  );
}
