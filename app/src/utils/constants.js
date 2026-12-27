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
  'Rent',
  'Groceries',
  'Utilities',
  'Internet',
  'Food',
  'Household',
  'Transport',
  'Other',
];

export const EXPENSE_CATEGORY_COLORS = {
  Rent: '#0F4C45',
  Groceries: '#15734E',
  Utilities: '#8F5B00',
  Internet: '#1D5F8A',
  Food: '#B84E21',
  Household: '#28666E',
  Transport: '#4B6B8A',
  Other: '#4E605B',
};

const PALETTE = [
  '#0F4C45',
  '#28666E',
  '#B84E21',
  '#5B4B8A',
  '#1D5F8A',
  '#7A5230',
  '#15734E',
  '#8F5B00',
  '#8C4A6B',
  '#3E5560',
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
