import { describe, expect, it } from 'vitest';
import { addDays, addMonths, daysBetween, isIsoDate, monthGrid, today } from '../lib/dates';
import { cellMoney, duration, money, shortMoney } from '../lib/format';
import { defaultSearch, filterFlights, fromQuery, noFilters, poolFlights, readView, sortFlights, toQuery, toRequest, validate } from '../lib/search';
import { calendarDays, choices, groupByOutbound, groupBySchedule, lowestPerDay, tripDates } from '../lib/trips';

const BLR = { type: 'airport', iata: 'BLR', city: 'Bengaluru' };
const GOA = { type: 'group', iata: 'GOI,GOX', name: 'Goa' };
const flight = (over = {}) => ({
  price: 5000, stops: 0, return_stops: null, duration_minutes: 90, return_duration_minutes: null, airline: ['IndiGo'],
  departure_time: '09:00', date: '2027-02-03', destination_iata: 'GOI',
  routes: [{ flight_number: '6E 1', local_departure_date: '2027-02-03', local_departure: '09:00' }], ...over,
});

describe('dates', () => {
  it('steps across months, years and leap days', () => {
    expect(addDays('2027-12-31', 1)).toBe('2028-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addMonths('2027-12', 1)).toBe('2028-01');
    expect(daysBetween('2027-02-01', '2027-03-01')).toBe(28);
  });
  it('rejects impossible dates', () => {
    expect([isIsoDate('2027-02-30'), isIsoDate(''), isIsoDate(null), isIsoDate('2027-02-28')]).toEqual([false, false, false, true]);
  });
  it('starts weeks on Monday', () => {
    expect(monthGrid('2027-01').indexOf('2027-01-01')).toBe(4); // a Friday
    expect(monthGrid('2027-01').filter(Boolean)).toHaveLength(31);
  });
});

describe('format', () => {
  it('writes rupees the Indian way', () => {
    expect(money(104333)).toBe('₹1,04,333');
    expect([shortMoney(3606), shortMoney(104333), shortMoney(950)]).toEqual(['₹3.6k', '₹1.04L', '₹950']);
    expect([cellMoney(26124), cellMoney(104333)]).toEqual(['26,124', '1.04L']);
  });
  it('writes durations', () => expect([duration(85), duration(120), duration(45)]).toEqual(['1h 25m', '2h', '45m']));
});

describe('search', () => {
  const search = { ...defaultSearch(), origins: [BLR], destinations: [GOA], maxStops: 0, adults: 2 };

  it('starts with a five night return in two weeks', () => {
    expect(defaultSearch()).toMatchObject({ trip: 'return', nights: 5, adults: 1, dateFrom: addDays(today(), 14), dateTo: addDays(today(), 28) });
  });
  it('survives a round trip through a link', () => {
    const back = fromQuery(toQuery(search));
    expect(back.originCodes).toEqual(['BLR']);
    expect(back.destinationCodes).toEqual(['GOI,GOX']);
    expect(back.search).toMatchObject({ nights: 5, trip: 'return', adults: 2, maxStops: 0, dateFrom: search.dateFrom, dateTo: search.dateTo });
    expect(fromQuery(toQuery({ ...search, trip: 'oneway' })).search.trip).toBe('oneway');
  });
  it('keeps the calendar page in the link', () => {
    expect(readView(toQuery(search, 'days'))).toBe('days');
    expect(toQuery(search, 'flights')).toBe(toQuery(search));
    expect([readView(''), readView('?view=flights'), readView('?view=nonsense')]).toEqual(['flights', 'flights', 'flights']);
  });
  it('replaces dates that have passed and ignores nonsense', () => {
    const back = fromQuery('?from=BLR&to=GOI&depart=2020-01-01&until=2020-01-05&adults=99&stops=x&nights=-4');
    expect(back.search.dateFrom >= today()).toBe(true);
    expect(back.search).toMatchObject({ adults: 1, maxStops: 3, trip: 'oneway' });
    expect(fromQuery('?from=BLR')).toBeNull();
  });
  it('sends no stay for one way', () => expect(toRequest({ ...search, trip: 'oneway' }).nights).toBe(0));
  it('explains what is missing', () => {
    expect(validate(defaultSearch()).field).toBe('origins');
    expect(validate({ ...search, destinations: [] }).field).toBe('destinations');
    expect(validate({ ...search, destinations: [BLR] }).field).toBe('destinations');
    expect(validate(search)).toBeNull();
  });
  it('filters by the worse direction and by every airline', () => {
    const flights = [flight(), flight({ return_stops: 1 }), flight({ airline: ['IndiGo', 'Akasa'] }), flight({ departure_time: '12:00' })];
    expect(filterFlights(flights, { ...noFilters, stops: 0 })).toHaveLength(3);
    expect(filterFlights(flights, { ...noFilters, airlines: ['IndiGo'] })).toHaveLength(3);
    expect(filterFlights(flights, { ...noFilters, time: 'late' })).toHaveLength(1);
  });
  it('sorts without changing the original', () => {
    const flights = [flight({ price: 9, duration_minutes: 1 }), flight({ price: 1, duration_minutes: 9 })];
    expect(sortFlights(flights, 'price')[0].price).toBe(1);
    expect(sortFlights(flights, 'duration')[0].price).toBe(9);
    expect(flights[0].price).toBe(9);
  });
  it('pools flights once each and reads the lowest fare per day from the same pool', () => {
    const later = flight({ price: 10, date: '2027-02-04', routes: [{ flight_number: 'AI 2', local_departure_date: '2027-02-04', local_departure: '10:00' }] });
    const pool = poolFlights([flight(), later], [flight({ price: 4000 })]);
    expect(pool.map((f) => f.price)).toEqual([4000, 10]);
    expect([...lowestPerDay(pool)].map(([day, f]) => [day, f.price])).toEqual([['2027-02-03', 4000], ['2027-02-04', 10]]);
  });
});

describe('trips', () => {
  const seg = (number, day, isReturn = 0, time = '09:00') => ({
    flight_number: number, isReturn, iataFrom: 'BLR', local_departure_date: day, local_arrival_date: day, local_departure: time,
  });
  const trip = (price, out, back, day = '2027-02-03', over = {}) =>
    flight({ price, date: day, routes: [seg(out, day), seg(back, addDays(day, 5), 1)], ...over });

  it('puts the flights back under their way out', () => {
    const groups = groupByOutbound([trip(1, 'A', 'X'), trip(2, 'B', 'X'), trip(3, 'A', 'Y')]);
    expect(groups.map((g) => g.flights.map((f) => f.price))).toEqual([[1, 3], [2]]);
  });
  it('lists the days of a flight from the cheapest', () => {
    const rows = groupBySchedule([trip(9, 'A', 'X'), trip(5, 'A', 'Y', '2027-02-04'), trip(7, 'A', 'X', '2027-02-04'), trip(6, 'B', 'X')]);
    expect(rows.map((r) => r.days.map((f) => [f.date, f.price]))).toEqual([[['2027-02-04', 5], ['2027-02-03', 9]], [['2027-02-03', 6]]]);
  });
  it('offers only choices that differ from the cheapest trip', () => {
    const wednesday = trip(1, 'A', 'X', '2027-02-03', { stops: 1 });
    const friday = trip(2, 'B', 'X', '2027-02-05', { stops: 1 });
    const nonstop = trip(3, 'C', 'X');
    expect(choices([friday, nonstop, wednesday]).map((c) => [c.id, c.flight.price])).toEqual([['lowest', 1], ['nonstop', 3], ['weekend', 2]]);
    expect(choices([trip(1, 'C', 'X', '2027-02-05'), friday, nonstop]).map((c) => c.id)).toEqual(['lowest']);
    expect(choices([])).toEqual([]);
  });
  it('writes the two dates of a trip', () => {
    expect(tripDates('2027-02-10', '2027-02-16')).toBe('Wed 10 to Tue 16 Feb');
    expect(tripDates('2027-02-27', '2027-03-05')).toBe('Sat 27 Feb to Fri 5 Mar');
    expect(tripDates('2027-02-10', null)).toBe('Wed 10 Feb');
  });
  it('shows whole weeks around the window', () => {
    const days = calendarDays({ dateFrom: '2027-02-03', dateTo: '2027-02-16', trip: 'oneway', nights: 5 });
    expect([days[0].day, days.at(-1).day, days.length]).toEqual(['2027-02-01', '2027-02-21', 21]);
    expect(days.filter((d) => d.inWindow)).toHaveLength(14);
    expect(calendarDays({ dateFrom: '2027-02-03', dateTo: '2027-02-16', trip: 'return', nights: 5 }).at(-1).day).toBe('2027-02-28');
  });
});
