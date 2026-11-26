import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, X } from 'lucide-react';
import { useHousehold } from '../context/HouseholdContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/ui/Avatar';
import EmptyState from '../components/ui/EmptyState';
import { CATEGORY_COLORS } from '../utils/constants';
import './Shopping.css';
import './Chores.css';

const SHOPPING_CATEGORIES = Object.keys(CATEGORY_COLORS);

export default function Shopping() {
  const navigate = useNavigate();
  const { shopping, hasHousehold, loading, toggleShopping, addShopping, removeShopping } = useHousehold();
  const toast = useToast();
  const [newItem, setNewItem] = useState('');
  const [newQty, setNewQty] = useState('');
  const [newCategory, setNewCategory] = useState('Other');
  const [showInput, setShowInput] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef(null);

  async function handleAdd() {
    if (!newItem.trim() || submitting) return;
    setSubmitting(true);
    try {
      const label = newItem.trim();
      await addShopping({
        label,
        quantity: newQty.trim() ? `× ${newQty.trim()}` : '',
        category: newCategory,
      });
      toast.success(`"${label}" added to list`);
      setNewItem('');
      setNewQty('');
      setNewCategory('Other');
      setShowInput(false);
    } catch (err) {
      toast.error(err.message || 'Failed to add shopping item');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggle(item) {
    try {
      await toggleShopping(item.id);
      if (!item.done) {
        toast.info(`"${item.label}" checked off`);
      }
    } catch (err) {
      toast.error(err.message || 'Failed to update item');
    }
  }

  async function handleRemove(id) {
    try {
      await removeShopping(id);
      toast.info('Item removed');
    } catch (err) {
      toast.error(err.message || 'Failed to remove item');
    }
  }

  if (!loading && !hasHousehold) {
    return (
      <div className="page">
        <EmptyState
          icon="🏠"
          title="Join or create a household first"
          description="Shared grocery and household shopping lists are scoped to your household."
          action="Go to Home"
          onAction={() => navigate('/')}
        />
      </div>
    );
  }

  const pending = shopping.filter((i) => !i.done);
  const done = shopping.filter((i) => i.done);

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
            onClick={() => {
              setShowInput(true);
              setTimeout(() => inputRef.current?.focus(), 50);
            }}
          >
            <Plus size={14} /> Add item
          </button>
        </div>

        <AnimatePresence>
          {showInput && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="card"
              style={{ marginBottom: 12, padding: '12px 16px', borderColor: 'var(--forest)' }}
            >
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 10 }}>
                <input
                  ref={inputRef}
                  className="input"
                  style={{ flex: 1 }}
                  placeholder="Item name"
                  value={newItem}
                  onChange={(e) => setNewItem(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
                />
                <input
                  className="input"
                  style={{ width: 80 }}
                  placeholder="Qty"
                  value={newQty}
                  onChange={(e) => setNewQty(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
                />
                <button className="btn btn--primary btn--sm" onClick={handleAdd} disabled={submitting || !newItem.trim()}>
                  {submitting ? '...' : 'Add'}
                </button>
                <button className="btn btn--secondary btn--sm" onClick={() => setShowInput(false)} aria-label="Cancel">
                  <X size={14} />
                </button>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {SHOPPING_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`chip ${newCategory === cat ? 'chip--active' : 'chip--inactive'}`}
                    style={{ fontSize: 11, padding: '3px 9px' }}
                    onClick={() => setNewCategory(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {pending.length === 0 ? (
          <EmptyState
            title="Your shopping list is empty."
            description="Add items to get started."
            action="Add item"
            onAction={() => {
              setShowInput(true);
              setTimeout(() => inputRef.current?.focus(), 50);
            }}
          />
        ) : (
          Object.entries(grouped).map(([category, items]) => (
            <div key={category} className="card" style={{ marginBottom: 8 }}>
              <div className="card__header" style={{ padding: '8px 16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      background: CATEGORY_COLORS[category] || 'var(--sage-gray)',
                    }}
                  />
                  <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--sage-gray)' }}>{category}</span>
                </div>
              </div>
              <AnimatePresence mode="popLayout">
                {items.map((item) => (
                  <motion.div
                    key={item.id}
                    layout
                    exit={{ opacity: 0, x: -20, height: 0 }}
                    className="shopping-item"
                  >
                    <button
                      className="chore-check"
                      onClick={() => handleToggle(item)}
                      aria-label={`Mark ${item.label} as done`}
                    />
                    <span style={{ flex: 1, fontSize: 13, color: 'var(--charcoal)' }}>{item.label}</span>
                    {item.quantity && (
                      <span style={{ fontSize: 11, color: 'var(--sage-gray)', fontWeight: 500 }}>{item.quantity}</span>
                    )}
                    <Avatar name={item.addedBy} size="xs" />
                    <button
                      className="shopping-remove"
                      onClick={() => handleRemove(item.id)}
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

        {done.length > 0 && (
          <div className="card" style={{ marginTop: 8 }}>
            <div className="card__header" style={{ padding: '8px 16px' }}>
              <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--sage-gray)' }}>
                In cart ({done.length})
              </span>
            </div>
            {done.map((item) => (
              <div key={item.id} className="shopping-item" style={{ opacity: 0.5 }}>
                <div
                  style={{
                    width: 20,
                    height: 20,
                    borderRadius: '50%',
                    background: 'var(--success)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <svg width="9" height="7" viewBox="0 0 9 7" fill="none">
                    <path d="M1 3.5l2 2L8 1" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <span style={{ flex: 1, fontSize: 13, color: 'var(--sage-gray)', textDecoration: 'line-through' }}>
                  {item.label}
                </span>
                {item.quantity && <span style={{ fontSize: 11, color: 'var(--sage-gray)' }}>{item.quantity}</span>}
                <button style={{ fontSize: 11, color: 'var(--sage-gray)' }} onClick={() => handleToggle(item)}>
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
