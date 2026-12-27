import { useState, useEffect } from 'react';
import { ArrowRight, Sparkles, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useHousehold } from '../../context/HouseholdContext';
import Modal from '../ui/Modal';
import Avatar from '../ui/Avatar';
import { CategoryBadge } from './CategoryMeta';
import { formatCurrency } from '../../utils/formatCurrency';

export default function BalanceExplainModal({ isOpen, onClose, counterparty }) {
  const { explainBalance } = useHousehold();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const counterpartyId = (counterparty?.id || counterparty?._id || '').toString();

  useEffect(() => {
    if (!isOpen || !counterpartyId) return;
    let active = true;
    const t = setTimeout(() => {
      if (active) {
        setLoading(true);
        setError('');
      }
    }, 0);
    explainBalance(counterpartyId)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Unable to load balance breakdown.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [isOpen, counterpartyId, explainBalance]);

  const name = data?.counterparty?.name || counterparty?.name || 'Member';
  const formatExact = (paise) => {
    const abs = Math.abs(paise || 0) / 100;
    const formatted = abs.toLocaleString('en-IN', {
      minimumFractionDigits: Math.abs(paise || 0) % 100 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    });
    return `₹${formatted}`;
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Why this balance with ${name}?`} size="md">
      {loading ? (
        <p className="text-[13px] text-sage-gray text-center py-8">Calculating paisa-by-paisa ledger...</p>
      ) : error ? (
        <p className="text-[13px] text-danger text-center py-6">{error}</p>
      ) : data ? (
        <div>
          {/* Summary Header */}
          <div className="p-4 rounded-[16px] bg-secondary/80 border border-border flex items-center justify-between gap-3 mb-4 flex-wrap">
            <div className="flex items-center gap-3 min-w-0">
              <Avatar name={name} size="sm" />
              <div className="min-w-0">
                <p className="text-[12px] font-semibold text-muted-foreground">
                  Direct shared balance
                </p>
                <p className="text-[13px] font-medium text-foreground">
                  {data.directNetPaise > 0
                    ? `${name} owes you`
                    : data.directNetPaise < 0
                    ? `You owe ${name}`
                    : 'No direct balance between you two'}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p
                className={`font-display text-[22px] font-extrabold tabular-nums leading-tight ${
                  data.directNetPaise > 0
                    ? 'text-success'
                    : data.directNetPaise < 0
                    ? 'text-accent'
                    : 'text-foreground'
                }`}
              >
                {data.directNetPaise > 0 ? '+' : data.directNetPaise < 0 ? '-' : ''}
                {formatExact(data.directNetPaise)}
              </p>
              {data.matchesExact && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-success">
                  <CheckCircle2 size={12} /> Exact match
                </span>
              )}
            </div>
          </div>

          {/* Smart Settlement Netting Explanation */}
          {data.smartContext?.enabled && data.smartContext.differsFromDirect && (
            <div className="p-4 rounded-[16px] border border-primary/25 bg-[var(--brand-soft)]/60 mb-4">
              <div className="flex items-center gap-1.5 text-[13px] font-bold text-foreground mb-1">
                <Sparkles size={14} className="text-primary" />
                <span>Smart settlement netting</span>
              </div>
              <p className="text-[12.5px] text-muted-foreground leading-relaxed mb-3">
                {data.smartContext.reason}
              </p>
              <div className="grid grid-cols-2 gap-2.5 mb-2.5">
                <div className="p-2.5 rounded-[12px] bg-card border border-border">
                  <p className="text-[11px] font-medium text-muted-foreground">Your overall net</p>
                  <p
                    className={`font-display text-[15px] font-extrabold tabular-nums ${
                      data.smartContext.myOverallNetPaise >= 0 ? 'text-success' : 'text-accent'
                    }`}
                  >
                    {data.smartContext.myOverallNetPaise > 0 ? '+' : data.smartContext.myOverallNetPaise < 0 ? '-' : ''}
                    {formatExact(data.smartContext.myOverallNetPaise)}
                  </p>
                </div>
                <div className="p-2.5 rounded-[12px] bg-card border border-border">
                  <p className="text-[11px] font-medium text-muted-foreground truncate">{name}&apos;s overall net</p>
                  <p
                    className={`font-display text-[15px] font-extrabold tabular-nums ${
                      data.smartContext.otherOverallNetPaise >= 0 ? 'text-success' : 'text-accent'
                    }`}
                  >
                    {data.smartContext.otherOverallNetPaise > 0
                      ? '+'
                      : data.smartContext.otherOverallNetPaise < 0
                      ? '-'
                      : ''}
                    {formatExact(data.smartContext.otherOverallNetPaise)}
                  </p>
                </div>
              </div>
              {data.smartContext.relatedDirectDebts?.length > 0 && (
                <div className="p-3 rounded-[12px] bg-card border border-border">
                  <p className="text-[11px] font-semibold text-muted-foreground mb-1.5">
                    Underlying direct debts being netted
                  </p>
                  {data.smartContext.relatedDirectDebts.map((d, idx) => (
                    <div key={idx} className="flex items-center justify-between text-[12px] py-1 border-b border-dashed border-border last:border-b-0">
                      <span className="flex items-center gap-1 text-foreground min-w-0 truncate">
                        <strong className="truncate">{d.from?.name}</strong>
                        <ArrowRight size={11} className="text-muted-foreground shrink-0" />
                        <strong className="truncate">{d.to?.name}</strong>
                      </span>
                      <span className="font-bold text-primary shrink-0 tabular-nums">{formatExact(d.amountPaise)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Chronological Timeline */}
          <p className="text-[12px] font-semibold text-muted-foreground mb-2">
            Direct ledger history ({data.timeline.length})
          </p>

          {data.timeline.length === 0 ? (
            <p className="text-[13px] text-muted-foreground text-center py-6 rounded-[14px] bg-secondary/50 border border-border">
              No direct expenses or settlements recorded between you and {name}.
            </p>
          ) : (
            <div className="rounded-[14px] border border-border overflow-hidden max-h-[320px] overflow-y-auto divide-y divide-border">
              {data.timeline.map((ev) => (
                <div key={`${ev.kind}_${ev.id}`} className="p-3.5 bg-card flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[13.5px] font-semibold text-foreground truncate">{ev.title}</span>
                      {ev.kind === 'expense' && ev.category && (
                        <CategoryBadge category={ev.category} size="xs" />
                      )}
                      {ev.disputed && (
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[var(--warning-soft)] text-warning text-[10.5px] font-bold">
                          <AlertTriangle size={10} /> Disputed
                        </span>
                      )}
                    </div>
                    <p className="text-[11.5px] text-muted-foreground mt-0.5">
                      {ev.date}
                      {ev.time ? ` · ${ev.time}` : ''}
                      {ev.kind === 'expense'
                        ? ` · Paid by ${ev.payerName} (Total ${formatCurrency(ev.totalAmount)})`
                        : ` · ${ev.paymentMethod}${ev.note ? ` · "${ev.note}"` : ''}`}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`text-[13.5px] font-bold tabular-nums ${
                        ev.deltaPaise >= 0 ? 'text-success' : 'text-accent'
                      }`}
                    >
                      {ev.deltaPaise >= 0 ? '+' : '-'}
                      {formatExact(ev.deltaPaise)}
                    </p>
                    <p className="text-[11px] text-muted-foreground tabular-nums">
                      Running: {ev.runningBalancePaise > 0 ? '+' : ev.runningBalancePaise < 0 ? '-' : ''}
                      {formatExact(ev.runningBalancePaise)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </Modal>
  );
}
