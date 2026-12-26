import { createElement } from 'react';
import {
  Home,
  ShoppingBasket,
  Zap,
  Wifi,
  Utensils,
  Package,
  Car,
  Tag,
} from 'lucide-react';
import { EXPENSE_CATEGORY_COLORS } from '../../utils/constants';

const CATEGORY_ICONS = {
  Rent: Home,
  Groceries: ShoppingBasket,
  Utilities: Zap,
  Internet: Wifi,
  Food: Utensils,
  Household: Package,
  Transport: Car,
  Other: Tag,
};

export function getCategoryIcon(category) {
  return CATEGORY_ICONS[category] || Tag;
}

export function getCategoryColor(category) {
  return EXPENSE_CATEGORY_COLORS[category] || '#7C817B';
}

export function renderCategoryIcon(category, size = 12) {
  return createElement(CATEGORY_ICONS[category] || Tag, { size });
}
