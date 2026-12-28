const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
export const money = (n) => rupees.format(n);

const digits = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
/** Fare without the ₹, for a calendar cell: 26,124, or 1.04L where the full number would not fit. */
export const cellMoney = (n) => (n >= 100000 ? shortMoney(n).slice(1) : digits.format(n));

/** Compact price for tight spots: ₹3,606 → 3.6k, ₹1,04,333 → 1.04L */
export function shortMoney(n) {
  if (n >= 100000) return `₹${(n / 100000).toFixed(n >= 1000000 ? 1 : 2)}L`;
  if (n >= 1000) return `₹${(n / 1000).toFixed(n >= 100000 ? 0 : 1)}k`;
  return `₹${n}`;
}

export function duration(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h && `${h}h`, m && `${m}m`].filter(Boolean).join(' ') || '0m';
}

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const stopsLabel = (n) => (n === 0 ? 'Nonstop' : plural(n, 'stop'));
export const nightsLabel = (n) => plural(n, 'night');

export function placeLabel(place) {
  if (place.type === 'airport') return place.city;
  return place.name;
}
export const placeList = (places) => places.map(placeLabel).join(', ');
