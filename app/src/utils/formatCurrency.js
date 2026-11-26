export function formatCurrency(amount) {
  return `₹${Math.abs(amount).toLocaleString('en-IN')}`;
}

export function formatCurrencyShort(amount) {
  if (Math.abs(amount) >= 100000) {
    return `₹${(amount / 100000).toFixed(1)}L`;
  }
  if (Math.abs(amount) >= 1000) {
    return `₹${(amount / 1000).toFixed(1)}K`;
  }
  return `₹${amount.toLocaleString('en-IN')}`;
}
