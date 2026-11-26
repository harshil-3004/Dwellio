export default function EmptyState({ icon, title, description, action, onAction, children }) {
  return (
    <div className="text-center py-12 px-6">
      {icon && <div className="text-[28px] mb-3">{icon}</div>}
      <p className="text-[14px] font-semibold text-charcoal mb-1">{title}</p>
      {description && <p className="text-[12px] text-sage-gray mb-4">{description}</p>}
      {action && onAction && (
        <button
          type="button"
          className="px-5 py-2 rounded-[10px] bg-forest text-white text-[13px] font-semibold hover:opacity-90 transition-all duration-150"
          onClick={onAction}
        >
          {action}
        </button>
      )}
      {children}
    </div>
  );
}
