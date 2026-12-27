import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Zap, CheckSquare, Repeat, UtensilsCrossed } from 'lucide-react';
import { useHousehold } from '../context/HouseholdContext';
import EmptyState from '../components/ui/EmptyState';
import { formatCurrency } from '../utils/formatCurrency';
import { getLocalDateStr } from '../utils/helpers';
import { ui } from '../utils/styles';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const TYPE_META = {
  bill: { label: 'Bill', dot: 'bg-terracotta', badge: 'bg-terracotta/12 text-terracotta', path: '/bills', Icon: Zap },
  chore: { label: 'Chore', dot: 'bg-success', badge: 'bg-success/12 text-success', path: '/chores', Icon: CheckSquare },
  recurring: { label: 'Recurring', dot: 'bg-forest', badge: 'bg-forest/12 text-forest', path: '/expenses', Icon: Repeat },
  meal: { label: 'Meal', dot: 'bg-warning', badge: 'bg-warning/15 text-warning', path: '/meals', Icon: UtensilsCrossed },
};

export default function Calendar() {
  const navigate = useNavigate();
  const { bills, chores, recurringExpenses, meals, hasHousehold, loading } = useHousehold();
  const todayIso = getLocalDateStr(0);

  const [viewMonth, setViewMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDay, setSelectedDay] = useState(todayIso);

  const eventsByDate = useMemo(() => {
    const map = {};
    const pushEvent = (dateStr, item) => {
      if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return;
      if (!map[dateStr]) map[dateStr] = [];
      map[dateStr].push(item);
    };

    (bills || []).forEach((b) => {
      if (!b.dueDate) return;
      const iso = new Date(b.dueDate).toISOString().split('T')[0];
      pushEvent(iso, {
        id: `bill_${b.id}`,
        type: 'bill',
        title: b.name,
        subtitle: `${formatCurrency(b.amount)} · ${b.status === 'paid' ? 'Paid' : b.status}`,
        done: b.status === 'paid',
      });
    });

    (chores || []).forEach((c) => {
      if (!c.dueDate) return;
      pushEvent(c.dueDate, {
        id: `chore_${c.id}`,
        type: 'chore',
        title: c.label,
        subtitle: `Assigned to ${c.assignee}${c.done ? ' · Done' : ''}`,
        done: c.done,
      });
    });

    (recurringExpenses || []).forEach((r) => {
      if (!r.enabled || !r.nextDueDate) return;
      const iso = new Date(r.nextDueDate).toISOString().split('T')[0];
      pushEvent(iso, {
        id: `rec_${r.id}`,
        type: 'recurring',
        title: r.title,
        subtitle: `${formatCurrency(r.amount)} · ${r.frequency} auto-split`,
        done: false,
      });
    });

    (meals || []).forEach((m) => {
      if (!m.menu && (m.counts?.totalPlates || 0) === 0) return;
      pushEvent(m.date, {
        id: `meal_${m.id}`,
        type: 'meal',
        title: `${m.mealType[0].toUpperCase()}${m.mealType.slice(1)}${m.menu ? `: ${m.menu}` : ''}`,
        subtitle: `${m.counts?.totalPlates || 0} plates marked IN`,
        done: false,
      });
    });

    return map;
  }, [bills, chores, recurringExpenses, meals]);

  const calendarDays = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDayIdx = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells = [];
    for (let i = 0; i < firstDayIdx; i += 1) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const m = String(month + 1).padStart(2, '0');
      const d = String(day).padStart(2, '0');
      cells.push(`${year}-${m}-${d}`);
    }
    return cells;
  }, [viewMonth]);

  const selectedEvents = eventsByDate[selectedDay] || [];

  const monthLabel = viewMonth.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  if (!loading && !hasHousehold) {
    return (
      <div className={ui.page}>
        <EmptyState
          icon="📅"
          title="Join or create a household first"
          description="View household bill due dates, chores, recurring splits, and meals on one shared calendar."
          action="Go to Home"
          onAction={() => navigate('/')}
        />
      </div>
    );
  }

  return (
    <div className={ui.pageWide}>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}>
        <div className={ui.pageHeader}>
          <div>
            <h1 className={ui.pageTitle}>House calendar</h1>
            <p className={ui.pageSub}>Bills, chores, recurring expenses & meals</p>
          </div>
          <button type="button" className={`${ui.btnSecondary} ${ui.btnSm}`} onClick={() => {
            const now = new Date();
            setViewMonth(new Date(now.getFullYear(), now.getMonth(), 1));
            setSelectedDay(todayIso);
          }}>
            Today
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.35fr)_minmax(300px,1fr)] gap-4 items-start">
        {/* Month Grid */}
        <div className={`${ui.card} p-4 sm:p-5`}>
          <div className="flex items-center justify-between mb-4">
            <button
              type="button"
              onClick={() => setViewMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))}
              className="min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] rounded-[12px] bg-secondary flex items-center justify-center text-foreground hover:bg-muted cursor-pointer transition-colors"
              aria-label="Previous month"
            >
              <ChevronLeft size={17} />
            </button>
            <h2 className="font-display text-[17px] font-bold text-foreground tracking-[-0.02em]">
              {monthLabel}
            </h2>
            <button
              type="button"
              onClick={() => setViewMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))}
              className="min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] rounded-[12px] bg-secondary flex items-center justify-center text-foreground hover:bg-muted cursor-pointer transition-colors"
              aria-label="Next month"
            >
              <ChevronRight size={17} />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1.5 mb-2 text-center">
            {WEEKDAYS.map((wd) => (
              <span key={wd} className="text-[11px] font-semibold text-muted-foreground">
                {wd}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {calendarDays.map((iso, idx) => {
              if (!iso) return <div key={`empty_${idx}`} className="h-11 sm:h-12" />;
              const items = eventsByDate[iso] || [];
              const uniqueTypes = Array.from(new Set(items.map((i) => i.type))).slice(0, 4);
              const isSelected = iso === selectedDay;
              const isToday = iso === todayIso;
              const dayNum = Number(iso.split('-')[2]);

              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => setSelectedDay(iso)}
                  className={`h-11 sm:h-12 rounded-[12px] flex flex-col items-center justify-center gap-1 border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-primary text-primary-foreground border-primary font-bold'
                      : isToday
                      ? 'bg-[var(--accent-soft)] text-accent border-accent/40 font-bold'
                      : 'bg-secondary/45 text-foreground border-transparent hover:border-border'
                  }`}
                >
                  <span className="text-[13px] leading-none tabular-nums">{dayNum}</span>
                  <div className="flex items-center gap-0.5 h-1.5">
                    {uniqueTypes.map((t) => (
                      <span
                        key={t}
                        className={`w-1.5 h-1.5 rounded-full ${
                          isSelected ? 'bg-primary-foreground' : TYPE_META[t]?.dot || 'bg-muted-foreground'
                        }`}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Date Agenda */}
        <div className={ui.card}>
          <div className={ui.cardHeader}>
            <span className={ui.cardHeaderTitle}>
              Agenda for {selectedDay === todayIso ? 'Today' : selectedDay}
            </span>
            <span className="text-[11.5px] text-sage-gray">{selectedEvents.length} items</span>
          </div>

          {selectedEvents.length === 0 ? (
            <div className="py-8 px-4 text-center">
              <p className="text-[13px] text-sage-gray">No bills, chores, or meals scheduled for this day.</p>
            </div>
          ) : (
            selectedEvents.map((ev) => {
              const meta = TYPE_META[ev.type] || TYPE_META.chore;
              const Icon = meta.Icon;
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => navigate(meta.path)}
                  className="w-full text-left flex items-center gap-3 px-4 py-3 border-b border-border last:border-b-0 hover:bg-secondary/50 transition-colors cursor-pointer"
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${meta.badge}`}>
                    <Icon size={14} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`text-[13px] font-semibold truncate ${ev.done ? 'line-through text-sage-gray' : 'text-charcoal'}`}>
                      {ev.title}
                    </p>
                    <p className="text-[11px] text-sage-gray truncate">{ev.subtitle}</p>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${meta.badge}`}>{meta.label}</span>
                </button>
              );
            })
          )}
        </div>
        </div>
      </motion.div>
    </div>
  );
}
