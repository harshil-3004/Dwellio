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

export const EXPENSE_CATEGORIES = [
  'Food',
  'Groceries',
  'Utilities',
  'Rent',
  'Household',
  'Transport',
  'Entertainment',
  'Other',
];

export const EXPENSE_CATEGORY_COLORS = {
  Food: '#D97757',
  Groceries: '#6F8F72',
  Utilities: '#D5A34A',
  Rent: '#243B36',
  Household: '#4A7C6A',
  Transport: '#6B8FAB',
  Entertainment: '#6B4A8B',
  Other: '#7C817B',
};

const PALETTE = [
  '#243B36',
  '#4A7C6A',
  '#8B6B4A',
  '#6B4A8B',
  '#2A6F97',
  '#9C6644',
  '#588157',
  '#B08B6B',
  '#AB6B8F',
  '#5C6B73',
];

/**
 * Returns a stable, deterministic color for any member name.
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

/**
 * Convert base64url VAPID public key into Uint8Array for PushManager.subscribe.
 */
export function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}
