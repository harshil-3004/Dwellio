import { useState } from 'react';
import { 
  Send, Receipt, CheckSquare, 
  ShoppingCart, FileText, Megaphone, Check, Bell, AlertCircle, ShieldCheck
} from 'lucide-react';
import Modal from './Modal';
import { useNotification } from '../../context/NotificationContext';
import { useHousehold } from '../../context/HouseholdContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export default function TestNotificationModal({ isOpen, onClose }) {
  const { 
    notifyHousehold, 
    nativePermission,
    requestNativePermission,
    sendNativeNotification,
  } = useNotification();
  const { members } = useHousehold();
  const { user } = useAuth();
  const toast = useToast();

  const otherMembers = (members || []).filter(m => m.name !== user?.name);
  const actorList = otherMembers.length > 0 
    ? otherMembers.map(m => m.name) 
    : ['Roommate'];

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

  // Quick Preset Scenarios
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

    notifyHousehold({
      actorName: currentActorName,
      type: selectedCategory,
      title: `${selectedCategory === 'expense' ? '💰' : selectedCategory === 'chore' ? '🧹' : selectedCategory === 'shopping' ? '🛒' : selectedCategory === 'bill' ? '📄' : '📢'} ${currentActorName}: ${customTitle.trim()}`,
      message: customMessage.trim() || 'Activity updated in your flat.',
      actionUrl: selectedCategory === 'expense' ? '/expenses' : selectedCategory === 'chore' ? '/chores' : selectedCategory === 'shopping' ? '/shopping' : selectedCategory === 'bill' ? '/bills' : '/people',
    });

    toast.success(`Custom notification sent from ${currentActorName}!`);
    setCustomTitle('');
    setCustomMessage('');
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="🧪 Test Flat Notifications">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Native Browser / OS Notification Permission Status */}
        {nativePermission === 'granted' ? (
          <div style={{
            padding: '12px 14px',
            borderRadius: 14,
            background: 'rgba(111, 143, 114, 0.14)',
            border: '1px solid var(--success)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
              <div style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                background: 'var(--success)',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}>
                <ShieldCheck size={20} />
              </div>
              <div>
                <p style={{ fontSize: 13, fontWeight: 700, margin: 0, color: 'var(--charcoal)' }}>
                  ✅ Native OS Notifications Active
                </p>
                <p style={{ fontSize: 11, color: 'var(--sage-gray)', margin: '2px 0 0 0' }}>
                  Alerts will pop up on your Windows/Mac/Phone system tray.
                </p>
              </div>
            </div>
            <button
              className="btn btn--primary btn--sm"
              onClick={() => {
                sendNativeNotification({
                  title: '🏠 Dwellio OS Alert',
                  message: `${currentActorName} added ₹1,240 for Groceries`,
                  actionUrl: '/expenses',
                });
                toast.success('Triggered OS notification popup!');
              }}
              style={{ padding: '6px 12px', fontSize: 11, fontWeight: 700, borderRadius: 8, whiteSpace: 'nowrap' }}
            >
              Test OS Popup
            </button>
          </div>
        ) : nativePermission === 'denied' ? (
          <div style={{
            padding: '12px 14px',
            borderRadius: 14,
            background: 'rgba(231, 76, 60, 0.1)',
            border: '1px solid rgba(231, 76, 60, 0.4)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <AlertCircle size={20} style={{ color: 'var(--danger)', flexShrink: 0 }} />
              <div>
                <p style={{ fontSize: 13, fontWeight: 700, margin: 0, color: 'var(--danger)' }}>
                  Notifications are Blocked in Browser
                </p>
                <p style={{ fontSize: 11, color: 'var(--charcoal)', margin: '3px 0 0 0', lineHeight: 1.4 }}>
                  The browser does not show the prompt because it was set to <strong>Block</strong>.
                </p>
              </div>
            </div>
            <div style={{
              fontSize: 11,
              background: 'var(--card)',
              padding: '8px 10px',
              borderRadius: 8,
              border: '1px solid var(--border)',
              color: 'var(--charcoal)',
              lineHeight: 1.45,
            }}>
              <strong>To enable OS notifications:</strong><br />
              1. Look at your browser address bar at the top (next to <code>localhost</code>).<br />
              2. Click the <strong>Site Controls 🔒 or ⚙️</strong> on the left.<br />
              3. Set <strong>Notifications</strong> to <strong>"Allow"</strong>.<br />
              4. Then click the button below:
            </div>
            <button
              className="btn btn--primary btn--sm"
              onClick={handleEnableNative}
              style={{ padding: '7px 12px', fontSize: 12, fontWeight: 700, borderRadius: 8, alignSelf: 'flex-start' }}
            >
              🔄 Re-check Permission
            </button>
          </div>
        ) : (
          <div style={{
            padding: '12px 14px',
            borderRadius: 14,
            background: 'rgba(217, 119, 87, 0.12)',
            border: '1px solid rgba(217, 119, 87, 0.3)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
              <div style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                background: 'var(--terracotta)',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}>
                <Bell size={18} />
              </div>
              <div>
                <p style={{ fontSize: 13, fontWeight: 700, margin: 0, color: 'var(--charcoal)' }}>
                  Enable Device OS Notifications
                </p>
                <p style={{ fontSize: 11, color: 'var(--sage-gray)', margin: '2px 0 0 0' }}>
                  Click to allow Windows / Mac / Phone system alerts.
                </p>
              </div>
            </div>
            <button
              className="btn btn--primary btn--sm"
              onClick={handleEnableNative}
              style={{ padding: '7px 14px', fontSize: 12, fontWeight: 700, borderRadius: 8, whiteSpace: 'nowrap' }}
            >
              Ask Permission
            </button>
          </div>
        )}

        <p style={{ fontSize: 13, color: 'var(--sage-gray)', margin: 0, lineHeight: 1.45 }}>
          Trigger a flatmate scenario to test real-time notification alerts sent to your flat and device:
        </p>

        {/* 1-Tap Preset Scenarios */}
        <div>
          <label className="input-label" style={{ fontWeight: 700, textTransform: 'uppercase', fontSize: 11, letterSpacing: 0.5, marginBottom: 8 }}>
            Quick Preset Alerts
          </label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {PRESETS.map((preset) => {
              const Icon = preset.icon;
              const isSent = lastSent === preset.id;
              return (
                <button
                  key={preset.id}
                  onClick={() => handleRunPreset(preset)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '10px 14px',
                    borderRadius: 12,
                    border: '1px solid var(--border)',
                    background: isSent ? 'rgba(111, 143, 114, 0.15)' : 'var(--card)',
                    color: 'var(--charcoal)',
                    textAlign: 'left',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                    <div style={{
                      width: 32,
                      height: 32,
                      borderRadius: 10,
                      background: 'var(--secondary)',
                      color: 'var(--forest)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}>
                      <Icon size={16} />
                    </div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <p style={{ fontSize: 13, fontWeight: 700, margin: 0, color: 'var(--charcoal)' }}>
                        {preset.label} <span style={{ fontSize: 11, fontWeight: 500, color: 'var(--sage-gray)' }}>by {preset.actor}</span>
                      </p>
                      <p style={{ fontSize: 12, color: 'var(--sage-gray)', margin: '2px 0 0 0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {preset.detail}
                      </p>
                    </div>
                  </div>
                  <span style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '4px 10px',
                    borderRadius: 8,
                    background: isSent ? 'var(--success)' : 'var(--forest)',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    flexShrink: 0
                  }}>
                    {isSent ? <Check size={12} /> : <Send size={11} />} {isSent ? 'Sent!' : 'Trigger'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Notification Tester */}
        <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
          <label className="input-label" style={{ fontWeight: 700, textTransform: 'uppercase', fontSize: 11, letterSpacing: 0.5, marginBottom: 8 }}>
            Custom Test Alert
          </label>

          <div className="form-group" style={{ marginBottom: 10 }}>
            <label className="input-label">Actor (Simulated Flatmate)</label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {actorList.map((act) => (
                <button
                  key={act}
                  className={`chip ${effectiveActor === act ? 'chip--active' : 'chip--inactive'}`}
                  onClick={() => setCustomActor(act)}
                >
                  {act}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 10 }}>
            <label className="input-label">Category</label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {['expense', 'chore', 'shopping', 'bill', 'announcement'].map((cat) => (
                <button
                  key={cat}
                  className={`chip ${selectedCategory === cat ? 'chip--active' : 'chip--inactive'}`}
                  onClick={() => setSelectedCategory(cat)}
                  style={{ textTransform: 'capitalize' }}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 10 }}>
            <input
              className="input"
              placeholder="e.g. Added ₹850 for Water Tanker"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
            />
          </div>

          <div className="form-group" style={{ marginBottom: 14 }}>
            <input
              className="input"
              placeholder="Optional details / message..."
              value={customMessage}
              onChange={(e) => setCustomMessage(e.target.value)}
            />
          </div>

          <button
            className="btn btn--primary"
            style={{ width: '100%', padding: '12px' }}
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
