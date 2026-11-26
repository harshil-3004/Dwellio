/**
 * Application Constants and Dynamic Utilities
 */

export const CATEGORY_COLORS = {
  Dairy: '#6B8FAB',
  Bakery: '#B08B6B',
  Cleaning: '#6B9B7A',
  Produce: '#8FAB6B',
  Personal: '#AB6B8F',
  Grains: '#C4A35A',
  Beverages: '#7A6BAB',
  Other: '#7C817B',
};

const PALETTE = [
  '#243B36', // Deep Forest
  '#4A7C6A', // Sage Teal
  '#8B6B4A', // Warm Amber
  '#6B4A8B', // Muted Violet
  '#2A6F97', // Soft Ocean
  '#9C6644', // Terracotta
  '#588157', // Moss Green
  '#B08B6B', // Sandstone
  '#AB6B8F', // Dusty Rose
  '#5C6B73', // Slate
];

/**
 * Returns a stable, deterministic color for any member name.
 * Uses a string hash to pick a harmonious color from the palette.
 */
export function getMemberColor(name) {
  if (!name) return '#7C817B';
  let hash = 0;
  const str = String(name).trim();
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % PALETTE.length;
  return PALETTE[index];
}
