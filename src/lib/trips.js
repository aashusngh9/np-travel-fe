import { addDays, daysBetween, eachDay, shortDate, weekday, weekdayDate, dayOfMonth } from './dates';
import { mostStops } from './search';

// Reading and grouping the flights of a search. All of it works on the pool in search.js.

export const legsOf = (f) => ({ out: f.routes.filter((r) => !r.isReturn), back: f.routes.filter((r) => r.isReturn) });
/** Day the trip back starts. Not always leaving day plus nights: a flight can land the next day. */
export const backDate = (f) => legsOf(f).back[0]?.local_departure_date ?? null;
export const landDate = (f) => legsOf(f).out.at(-1).local_arrival_date;

const cheaper = (a, b) => (!a || b.price < a.price ? b : a);
export const lowestOf = (flights) => flights.reduce(cheaper, null);

/** Map of day to its cheapest flight. */
export function lowestPerDay(flights) {
  const days = new Map();
  flights.forEach((f) => days.set(f.date, cheaper(days.get(f.date), f)));
  return days;
}

const inOrder = (flights, keyOf) => {
  const groups = new Map();
  flights.forEach((f) => {
    const key = keyOf(f);
    if (groups.has(key)) groups.get(key).push(f);
    else groups.set(key, [f]);
  });
  return [...groups].map(([key, list]) => ({ key, flights: list }));
};

/** One entry for each way out, with every flight back that goes with it. Keeps the order given. */
export const groupByOutbound = (flights) => inOrder(flights, (f) => legsOf(f).out
  .map((r) => `${r.flight_number}@${r.local_departure_date}T${r.local_departure}`).join('|'));

/** One entry for each way out whatever the day, with its cheapest flight on each day, cheapest day first. */
export const groupBySchedule = (flights) => inOrder(flights, (f) => legsOf(f).out.map((r) => `${r.flight_number}${r.iataFrom}`).join('|'))
  .map(({ key, flights: list }) => ({
    key, days: [...lowestPerDay(list).values()].sort((a, b) => a.price - b.price || a.date.localeCompare(b.date)),
  }))
  .sort((a, b) => a.days[0].price - b.days[0].price);

const isFridayOrSaturday = (f) => ['Fri', 'Sat'].includes(weekday(f.date));

/** Trips worth comparing with the cheapest one. Ones that are the cheapest trip themselves are left out. */
export function choices(flights) {
  const best = lowestOf(flights);
  if (!best) return [];
  const nonstop = mostStops(best) > 0 && lowestOf(flights.filter((f) => mostStops(f) === 0));
  const weekend = !isFridayOrSaturday(best) && lowestOf(flights.filter(isFridayOrSaturday));
  return [
    { id: 'lowest', label: 'Lowest fare', flight: best },
    nonstop && { id: 'nonstop', label: 'Lowest nonstop', flight: nonstop },
    weekend && { id: 'weekend', label: 'Leaving Friday or Saturday', flight: weekend },
  ].filter(Boolean);
}

/** Tue 9 to Mon 15 Feb, or Sat 27 Feb to Fri 5 Mar. */
export function tripDates(from, to) {
  if (!to) return weekdayDate(from);
  const start = from.slice(0, 7) === to.slice(0, 7) ? `${weekday(from)} ${dayOfMonth(from)}` : weekdayDate(from);
  return `${start} to ${weekdayDate(to)}`;
}

export const SHORT_RANGE = 7;
export const isShort = (search) => daysBetween(search.dateFrom, search.dateTo) < SHORT_RANGE;

const mondayBefore = (iso) => addDays(iso, -['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(weekday(iso)));

/** Whole weeks around the window. Short stays also get the days to come back on. */
export function calendarDays({ dateFrom, dateTo, trip, nights }) {
  const last = trip === 'return' && nights <= 14 ? addDays(dateTo, nights + 1) : dateTo;
  return eachDay(mondayBefore(dateFrom), addDays(mondayBefore(last), 6))
    .map((day, i) => ({ day, inWindow: day >= dateFrom && day <= dateTo, label: i === 0 || dayOfMonth(day) === 1 ? shortDate(day) : String(dayOfMonth(day)) }));
}
