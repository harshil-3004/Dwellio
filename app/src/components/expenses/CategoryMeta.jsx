import { getCategoryColor, renderCategoryIcon } from './categoryUtils';

export function CategoryBadge({ category = 'Other', size = 'sm', showLabel = true }) {
  const color = getCategoryColor(category);
  const iconSize = size === 'xs' ? 10 : 12;

  return (
    <span
      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10.5px] font-semibold shrink-0"
      style={{
        backgroundColor: `${color}1A`,
        color,
      }}
    >
      {renderCategoryIcon(category, iconSize)}
      {showLabel && <span>{category}</span>}
    </span>
  );
}
