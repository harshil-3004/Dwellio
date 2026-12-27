import { getCategoryColor, renderCategoryIcon } from './categoryUtils';

export function CategoryBadge({ category = 'Other', size = 'sm', showLabel = true }) {
  const color = getCategoryColor(category);
  const iconSize = size === 'xs' ? 11 : 12;

  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 leading-tight"
      style={{
        backgroundColor: `${color}1F`,
        color,
      }}
    >
      {renderCategoryIcon(category, iconSize)}
      {showLabel && <span>{category}</span>}
    </span>
  );
}
