import { addDays, daysBetween, isIsoDate, today } from './dates';

export const MAX_WINDOW = 92;
export const ANY_STOPS = 3;

export const defaultSearch = () => ({
  origins: [], destinations: [], trip: 'return', nights: 5, adults: 1, maxStops: ANY_STOPS,
  dateFrom: addDays(today(), 14), dateTo: addDays(today(), 28),
});

export function validate(search) {
  if (!search.origins.length) return { field: 'origins', message: 'Add where you are flying from.' };
  if (!search.destinations.length) return { field: 'destinations', message: 'Add where you want to go.' };
  if (search.origins.length * search.destinations.length > 40) {
    return { field: 'destinations', message: 'That is too many combinations. Remove some places.' };
  }
  const from = new Set(search.origins.map((p) => p.iata));
  if (search.origins.length === 1 && search.destinations.every((p) => from.has(p.iata))) {
    return { field: 'destinations', message: 'Choose a destination that is different from where you start.' };
  }
  return null;
}

export const toRequest = (search) => ({
  origins: search.origins.map((p) => p.iata),
  destinations: search.destinations.map((p) => p.iata),
  dateFrom: search.dateFrom,
  dateTo: search.dateTo,
  nights: search.trip === 'return' ? search.nights : 0,
  adults: search.adults,
  maxStops: search.maxStops,
});

// --- Shareable links ---
export function toQuery(search) {
  const r = toRequest(search);
  const params = {
    from: r.origins.join('~'), to: r.destinations.join('~'), depart: r.dateFrom, until: r.dateTo,
    ...(r.nights && { nights: r.nights }), ...(r.adults > 1 && { adults: r.adults }),
    ...(r.maxStops < ANY_STOPS && { stops: r.maxStops }),
  };
  return `?${Object.entries(params).map(([k, v]) => `${k}=${encodeURIComponent(v).replace(/%2C/g, ',')}`).join('&')}`;
}

const intIn = (value, min, max, fallback) => {
  const n = Number(value);
  return value !== null && Number.isInteger(n) && n >= min && n <= max ? n : fallback;
};

/** Reads a link back. Dates that have passed fall back to the defaults. */
export function fromQuery(query) {
  const params = new URLSearchParams(query);
  const codes = (key) => (params.get(key) || '').split('~').filter(Boolean);
  if (!codes('from').length || !codes('to').length) return null;
  const base = defaultSearch();
  const from = params.get('depart');
  const until = params.get('until');
  const datesOk = isIsoDate(from) && isIsoDate(until) && from >= today() && until >= from
    && daysBetween(from, until) <= MAX_WINDOW;
  const nights = intIn(params.get('nights'), 1, 180, null);
  return {
    originCodes: codes('from'),
    destinationCodes: codes('to'),
    search: {
      ...base,
      ...(datesOk && { dateFrom: from, dateTo: until }),
      trip: nights ? 'return' : 'oneway',
      nights: nights || base.nights,
      adults: intIn(params.get('adults'), 1, 9, 1),
      maxStops: intIn(params.get('stops'), 0, ANY_STOPS, ANY_STOPS),
    },
  };
}

// --- Results ---
export const totalMinutes = (f) => f.duration_minutes + (f.return_duration_minutes || 0);
export const mostStops = (f) => Math.max(f.stops, f.return_stops || 0);

export const TIMES = [
  { id: 'early', label: 'Before 6 am', from: 0, to: 6 },
  { id: 'morning', label: '6 am to noon', from: 6, to: 12 },
  { id: 'afternoon', label: 'Noon to 6 pm', from: 12, to: 18 },
  { id: 'evening', label: 'After 6 pm', from: 18, to: 24 },
];
export const timeSlot = (f) => TIMES.find((t) => Number(f.departure_time.slice(0, 2)) < t.to).id;

const signature = (f) => f.routes.map((r) => `${r.flight_number}@${r.local_departure_date}T${r.local_departure}`).join('|');

/**
 * Every flight seen for a search, each listed once at its lowest price. The provider's list search
 * and its by-day search each miss some cheap flights, so the list and the fares by day both read
 * from this one pool and always agree.
 */
export function poolFlights(...lists) {
  const best = new Map();
  lists.flat().forEach((f) => {
    const key = signature(f);
    if (!best.has(key) || f.price < best.get(key).price) best.set(key, f);
  });
  return [...best.values()];
}

export function lowestByDay(flights) {
  const days = new Map();
  flights.forEach((f) => { if (!(days.get(f.date) <= f.price)) days.set(f.date, f.price); });
  return [...days].map(([date, price]) => ({ date, price })).sort((x, y) => x.date.localeCompare(y.date));
}

export const noFilters = { stops: null, airlines: [], times: [], destinations: [] };

const passes = {
  stops: (f, stops) => stops === null || mostStops(f) <= stops,
  airlines: (f, names) => !names.length || f.airline.every((a) => names.includes(a)),
  times: (f, ids) => !ids.length || ids.includes(timeSlot(f)),
  destinations: (f, codes) => !codes.length || codes.includes(f.destination_iata),
};

export const filterFlights = (flights, filters) =>
  flights.filter((f) => Object.keys(passes).every((key) => passes[key](f, filters[key])));

const SORTS = {
  price: (a, b) => a.price - b.price || totalMinutes(a) - totalMinutes(b),
  duration: (a, b) => totalMinutes(a) - totalMinutes(b) || a.price - b.price,
  departure: (a, b) => (a.date + a.departure_time).localeCompare(b.date + b.departure_time) || a.price - b.price,
};
export const sortFlights = (flights, by) => [...flights].sort(SORTS[by]);

/** Options worth showing for a filter: value, label and the lowest fare behind it. */
export function facet(flights, valuesOf, labelOf = (v) => v) {
  const lowest = new Map();
  flights.forEach((f) => valuesOf(f).forEach((value) => {
    const seen = lowest.get(value);
    if (!seen || f.price < seen.price) lowest.set(value, { value, label: labelOf(value, f), price: f.price });
  }));
  return [...lowest.values()].sort((a, b) => a.price - b.price);
}
