import Button from '../ds/Button';

export default function EmptyState({ icon, title, description, action, onAction, children }) {
  return (
    <div className="rounded-[20px] bg-card border border-border text-center py-10 px-6">
      {icon && (
        <div
          className="w-12 h-12 rounded-[14px] bg-[var(--brand-soft)] text-primary flex items-center justify-center mx-auto mb-3.5 text-[22px]"
          aria-hidden="true"
        >
          {icon}
        </div>
      )}
      <p className="font-display text-[17px] font-bold text-foreground mb-1.5 tracking-[-0.02em]">
        {title}
      </p>
      {description && (
        <p className="text-[13.5px] text-muted-foreground mb-5 max-w-[340px] mx-auto leading-relaxed">
          {description}
        </p>
      )}
      {action && onAction && (
        <Button variant="primary" size="md" onClick={onAction}>
          {action}
        </Button>
      )}
      {children}
    </div>
  );
}
