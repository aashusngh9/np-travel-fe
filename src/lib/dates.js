// Dates travel as 'YYYY-MM-DD' strings. Parsing at UTC noon keeps them clear of time-zone shifts.
const parse = (iso) => new Date(`${iso}T12:00:00Z`);

export const toIso = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export const today = () => toIso(new Date());

export function addDays(iso, days) {
  const date = parse(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export const daysBetween = (from, to) => Math.round((parse(to) - parse(from)) / 86400000);

export const eachDay = (from, to) =>
  Array.from({ length: daysBetween(from, to) + 1 }, (_, i) => addDays(from, i));

export const isIsoDate = (value) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value || '') && !Number.isNaN(parse(value).getTime()) && addDays(value, 0) === value;

const format = (options) => {
  const formatter = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options });
  return (iso) => formatter.format(parse(iso));
};

export const shortDate = format({ day: 'numeric', month: 'short' });
export const weekdayDate = format({ weekday: 'short', day: 'numeric', month: 'short' });
export const longDate = format({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const weekday = format({ weekday: 'short' });
export const dayOfMonth = (iso) => Number(iso.slice(8));
export const monthName = format({ month: 'long', year: 'numeric' });

export const dateRange = (from, to) => (from === to ? weekdayDate(from) : `${shortDate(from)} to ${shortDate(to)}`);

export const addMonths = (month, n) => {
  const [year, m] = month.split('-').map(Number);
  return new Date(Date.UTC(year, m - 1 + n, 1)).toISOString().slice(0, 7);
};

/** Weeks of a 'YYYY-MM' month starting on Monday, padded with nulls. */
export function monthGrid(month) {
  const first = `${month}-01`;
  const lead = (parse(first).getUTCDay() + 6) % 7;
  const count = daysBetween(first, `${addMonths(month, 1)}-01`);
  return [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => addDays(first, i))];
}
