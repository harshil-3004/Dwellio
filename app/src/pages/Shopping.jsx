import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, X } from 'lucide-react';
import { useHousehold } from '../context/HouseholdContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/ui/Avatar';
import EmptyState from '../components/ui/EmptyState';
import { CATEGORY_COLORS } from '../utils/constants';
import './Shopping.css';
import './Chores.css';

export default function Shopping() {
  const { shopping, toggleShopping, addShopping, removeShopping } = useHousehold();
  const toast = useToast();
  const [newItem, setNewItem] = useState('');
  const [newQty, setNewQty] = useState('');
  const [showInput, setShowInput] = useState(false);
  const inputRef = useRef(null);

  function handleAdd() {
    if (!newItem.trim()) return;
    addShopping({ label: newItem.trim(), quantity: newQty ? `× ${newQty}` : '', category: 'Other' });
    toast.success(`"${newItem.trim()}" added to list`);
    setNewItem('');
    setNewQty('');
    setShowInput(false);
  }

  const pending = shopping.filter(i => !i.done);
  const done = shopping.filter(i => i.done);

  // Group pending by category
  const grouped = pending.reduce((acc, item) => {
    const cat = item.category || 'Other';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(item);
    return acc;
  }, {});

  return (
    <div className="page">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
        <div className="page-header">
          <div>
            <h1 className="page-header__title">Shopping</h1>
            <p className="page-header__sub">{pending.length} items remaining</p>
          </div>
          <button
            className="btn btn--primary"
            onClick={() => { setShowInput(true); setTimeout(() => inputRef.current?.focus(), 50); }}
          >
            <Plus size={14} /> Add item
          </button>
        </div>

        {/* Quick add */}
        <AnimatePresence>
          {showInput && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="shopping-add-bar card"
            >
              <input
                ref={inputRef}
                className="input"
                style={{ flex: 1 }}
                placeholder="Item name"
                value={newItem}
                onChange={e => setNewItem(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleAdd()}
              />
              <input
                className="input"
                style={{ width: 80 }}
                placeholder="Qty"
                value={newQty}
                onChange={e => setNewQty(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleAdd()}
              />
              <button className="btn btn--primary btn--sm" onClick={handleAdd}>Add</button>
              <button className="btn btn--secondary btn--sm" onClick={() => setShowInput(false)} aria-label="Cancel">
                <X size={14} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Pending items grouped by category */}
        {pending.length === 0 ? (
          <EmptyState
            title="Your shopping list is empty."
            description="Add items to get started."
            action="Add item"
            onAction={() => { setShowInput(true); setTimeout(() => inputRef.current?.focus(), 50); }}
          />
        ) : (
          Object.entries(grouped).map(([category, items]) => (
            <div key={category} className="card" style={{ marginBottom: 8 }}>
              <div className="card__header" style={{ padding: '8px 16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: CATEGORY_COLORS[category] || 'var(--sage-gray)' }} />
                  <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--sage-gray)' }}>{category}</span>
                </div>
              </div>
              <AnimatePresence mode="popLayout">
                {items.map(item => (
                  <motion.div
                    key={item.id}
                    layout
                    exit={{ opacity: 0, x: -20, height: 0 }}
                    className="shopping-item"
                  >
                    <button
                      className="chore-check"
                      onClick={() => { toggleShopping(item.id); toast.info(`"${item.label}" checked off`); }}
                      aria-label={`Mark ${item.label} as done`}
                    />
                    <span style={{ flex: 1, fontSize: 13, color: 'var(--charcoal)' }}>{item.label}</span>
                    {item.quantity && <span style={{ fontSize: 11, color: 'var(--sage-gray)', fontWeight: 500 }}>{item.quantity}</span>}
                    <Avatar name={item.addedBy} size="xs" />
                    <button
                      className="shopping-remove"
                      onClick={() => { removeShopping(item.id); toast.info('Item removed'); }}
                      aria-label={`Remove ${item.label}`}
                    >
                      <X size={11} />
                    </button>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          ))
        )}

        {/* Done items */}
        {done.length > 0 && (
          <div className="card" style={{ marginTop: 8 }}>
            <div className="card__header" style={{ padding: '8px 16px' }}>
              <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--sage-gray)' }}>In cart ({done.length})</span>
            </div>
            {done.map(item => (
              <div key={item.id} className="shopping-item" style={{ opacity: 0.5 }}>
                <div style={{ width: 20, height: 20, borderRadius: '50%', background: 'var(--success)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <svg width="9" height="7" viewBox="0 0 9 7" fill="none">
                    <path d="M1 3.5l2 2L8 1" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <span style={{ flex: 1, fontSize: 13, color: 'var(--sage-gray)', textDecoration: 'line-through' }}>{item.label}</span>
                {item.quantity && <span style={{ fontSize: 11, color: 'var(--sage-gray)' }}>{item.quantity}</span>}
                <button
                  style={{ fontSize: 11, color: 'var(--sage-gray)' }}
                  onClick={() => toggleShopping(item.id)}
                >
                  Undo
                </button>
              </div>
            ))}
          </div>
        )}
      </motion.div>
    </div>
  );
}
