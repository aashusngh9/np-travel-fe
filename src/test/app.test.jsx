import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { addDays, today, weekdayDate } from '../lib/dates';

const airport = (iata, city, name) => ({ type: 'airport', iata, city, name, region: 'Goa', country: 'India', airports: [] });
const GOI = airport('GOI', 'Goa', 'Dabolim');
const GOX = airport('GOX', 'Goa', 'Mopa');
const BLR = airport('BLR', 'Bengaluru', 'Kempegowda');
const GOA = { type: 'group', iata: 'GOI,GOX', name: 'Goa', city: 'Goa', region: 'Goa', country: 'India', airports: [GOI, GOX] };
const DAY = addDays(today(), 14);

const segment = (over) => ({
  id: 's1', cityFrom: 'Bengaluru', cityTo: 'Goa', iataFrom: 'BLR', iataTo: 'GOI', local_departure: '09:00',
  local_arrival: '10:25', local_departure_date: DAY, local_arrival_date: DAY, duration_minutes: 85, layover_minutes: null,
  isReturn: 0, airline: 'IndiGo', flight_number: '6E 1', bags_recheck_required: false, ...over,
});
const flight = (id, price, over = {}) => ({
  id, price, price_per_adult: price, adults: 1, origin_city: 'Bengaluru', destination_city: 'Goa', destination_iata: 'GOI',
  date: DAY, departure_time: '09:00', airline: ['IndiGo'], stops: 0, return_stops: null, duration_minutes: 85,
  return_duration_minutes: null, nights: null, link: 'https://www.kiwi.com/x', routes: [segment({ id, flight_number: id })], ...over,
});

const on = (days) => {
  const date = addDays(DAY, days);
  return { date, routes: [segment({ id: `d${days}`, flight_number: `d${days}`, local_departure_date: date, local_arrival_date: date })] };
};
const day = (price, ...flights) => ({ date: flights[0].date, price, checked: true, flights });
const bookings = () => screen.getAllByRole('link', { name: /Book on Kiwi/ }).map((a) => a.closest('li'));

let server;
beforeEach(() => {
  server = {
    places: { goa: [GOA, GOI, GOX], ben: [BLR] },
    search: () => [flight('6E 1', 5000), flight('AI 2', 6000, { airline: ['Air India'] })],
    calendar: () => [day(4000, flight('QP 3', 4000)), day(4500, flight('6E 9', 4500, on(1)))],
    bodies: [],
  };
  global.fetch = vi.fn(async (url, options) => {
    const reply = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });
    const { pathname, searchParams } = new URL(url, 'http://x');
    if (pathname === '/api/autosuggest') return reply(server.places[searchParams.get('search_text').toLowerCase()] || []);
    if (pathname === '/api/places') {
      return reply(searchParams.get('codes').split('|').map((c) => [GOA, GOI, GOX, BLR].find((p) => p.iata === c)).filter(Boolean));
    }
    server.bodies.push([pathname, JSON.parse(options.body)]);
    const result = await (pathname === '/api/search' ? server.search() : server.calendar(JSON.parse(options.body)));
    return typeof result === 'number' ? reply({ detail: 'x' }, result) : reply(result);
  });
});

const user = userEvent.setup();
async function choose(label, text, option) {
  await user.type(screen.getByRole('combobox', { name: label }), text);
  await user.click(await screen.findByRole('option', { name: option }));
}
async function searchGoa() {
  render(<App />);
  await choose('From', 'ben', /Bengaluru/);
  await choose('To', 'goa', /Goa, all airports/);
  await user.click(screen.getByRole('button', { name: 'Search flights' }));
}

describe('choosing places', () => {
  it('replaces single airports when the whole place is picked', async () => {
    render(<App />);
    await choose('To', 'goa', /Mopa/);
    expect(screen.getByRole('button', { name: 'Remove Goa' })).toBeInTheDocument();
    await choose('To', 'goa', /all airports/);
    expect(screen.getAllByRole('button', { name: 'Remove Goa' })).toHaveLength(1);
  });
  it('works from the keyboard alone', async () => {
    render(<App />);
    const to = screen.getByRole('combobox', { name: 'To' });
    await user.type(to, 'goa');
    await screen.findByRole('option', { name: /Mopa/ });
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(screen.getByText('GOX')).toBeInTheDocument();
    await user.keyboard('{Backspace}');
    expect(screen.queryByText('GOX')).not.toBeInTheDocument();
  });
  it('says so when nothing matches', async () => {
    render(<App />);
    await user.type(screen.getByRole('combobox', { name: 'To' }), 'zzz');
    expect(await screen.findByText(/No place matches/)).toBeInTheDocument();
  });
});

describe('searching', () => {
  beforeEach(() => window.history.replaceState(null, '', '/?view=days'));

  it('asks for what is missing before calling the server', async () => {
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Search flights' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Add where you are flying from');
    expect(server.bodies).toHaveLength(0);
  });
  it('answers with the cheapest day and opens its flights', async () => {
    await searchGoa();
    expect(await screen.findByRole('heading', { name: '₹4,000 is the lowest fare' })).toBeInTheDocument();
    expect(server.bodies[0]).toMatchObject(['/api/search/calendar', { origins: ['BLR'], destinations: ['GOI,GOX'], nights: 5 }]);
    expect(await screen.findByText('3 ways out')).toBeInTheDocument();
    expect(server.bodies.at(-1)).toMatchObject(['/api/search', { dateFrom: DAY, dateTo: DAY }]);
    expect(server.bodies).toHaveLength(2);
    const rows = bookings();
    expect(within(rows[0]).getByText('₹4,000')).toBeInTheDocument();
    expect(within(rows[0]).getByText('Lowest fare')).toBeInTheDocument();
  });
  it('points out a return from, or to, another airport', async () => {
    const back = (over) => segment({ id: 'b', isReturn: 1, cityFrom: 'Goa', iataFrom: 'GOI', cityTo: 'Bengaluru', iataTo: 'BLR', ...over });
    const trip = (id, price, over) => flight(id, price, { nights: 4, return_stops: 0, return_duration_minutes: 75, routes: [segment({ id, flight_number: id }), back(over)] });
    server.search = () => [
      trip('same', 5000), trip('mopa', 6000, { cityFrom: 'Mopa', iataFrom: 'GOX' }), trip('hosur', 7000, { cityTo: 'Hosur', iataTo: 'HOS' }),
    ];
    server.calendar = () => [day(8000, trip('dear', 8000))];
    await searchGoa();
    expect(await screen.findByText('Returns from Mopa (GOX), not Goa (GOI)')).toBeInTheDocument();
    expect(screen.getByText('Lands back at Hosur (HOS), not Bengaluru (BLR)')).toBeInTheDocument();
    expect(document.querySelectorAll('.airport-change')).toHaveLength(2);
  });
  it('shows one day when a day is pressed', async () => {
    await searchGoa();
    await user.click(await screen.findByRole('button', { name: /from ₹4,500/ }));
    const other = addDays(DAY, 1);
    server.search = () => [flight('6E 9', 4500, on(1))];
    expect(await screen.findByRole('heading', { name: `Leaving ${weekdayDate(other)}` })).toBeInTheDocument();
    await waitFor(() => expect(server.bodies.at(-1)[1]).toMatchObject({ dateFrom: other, dateTo: other }));
    expect(await screen.findByText('1 way out')).toBeInTheDocument();
    expect(bookings()).toHaveLength(1);
  });
  it('changes the fares by day when a filter is chosen', async () => {
    const oneStop = { stops: 1 };
    server.calendar = () => [day(4000, flight('QP 3', 4000, oneStop)), day(4500, flight('6E 9', 4500, on(1)))];
    server.search = () => [];
    await searchGoa();
    await user.click(await screen.findByRole('radio', { name: 'Nonstop' }));
    expect(screen.getByRole('heading', { name: '₹4,500 is the lowest nonstop fare' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /from ₹4,000/ })).not.toBeInTheDocument();
  });
  it('says which fares by day may be lower until the day is opened', async () => {
    server.calendar = () => [day(4000, flight('QP 3', 4000)), { ...day(4500, flight('6E 9', 4500, on(1))), checked: false }];
    await searchGoa();
    expect(await screen.findByText(/1 day may have a lower fare/)).toBeInTheDocument();
    await screen.findByText('3 ways out');
    server.search = () => [flight('6E 9', 3000, on(1))];
    await user.click(screen.getByRole('button', { name: /from ₹4,500/ }));
    expect(await screen.findByRole('heading', { name: '₹3,000 is the lowest fare' })).toBeInTheDocument();
    expect(screen.queryByText(/may have a lower fare/)).not.toBeInTheDocument();
  });
  it('folds other flights back under the way out', async () => {
    const back = (n, time) => segment({ id: n, flight_number: n, isReturn: 1, cityFrom: 'Goa', iataFrom: 'GOI', cityTo: 'Bengaluru', iataTo: 'BLR', local_departure: time, local_departure_date: addDays(DAY, 5), local_arrival_date: addDays(DAY, 5) });
    const trip = (id, price, time) => flight(id, price, { nights: 5, return_stops: 0, return_duration_minutes: 75, routes: [segment(), back(id, time)] });
    server.calendar = () => [day(4000, trip('b1', 4000, '08:00'))];
    server.search = () => [trip('b1', 4000, '08:00'), trip('b2', 4600, '19:00')];
    await searchGoa();
    await user.click(await screen.findByRole('button', { name: '1 other flight back, ₹600 more' }));
    expect(bookings()).toHaveLength(1);
    await user.click(screen.getByRole('radio', { name: /19:00 GOI/ }));
    expect(within(bookings()[0]).getByText('₹4,600')).toBeInTheDocument();
  });
  it('shows a week or less as days that open', async () => {
    window.history.replaceState(null, '', `/?from=BLR&to=GOI,GOX&depart=${DAY}&until=${addDays(DAY, 1)}&view=days`);
    render(<App />);
    expect(await screen.findByRole('list', { name: 'Days you could leave' })).toBeInTheDocument();
    const [first, second] = screen.getAllByRole('button', { name: /₹4,(000|500)/ });
    expect(first).toHaveAttribute('aria-expanded', 'true');
    await user.click(second);
    expect(second).toHaveAttribute('aria-expanded', 'true');
    await user.click(second);
    expect(screen.queryByRole('link', { name: /Book on Kiwi/ })).not.toBeInTheDocument();
  });
  it('lists flights first, each with its cheapest days', async () => {
    window.history.replaceState(null, '', '/');
    server.calendar = () => {
      const again = on(1);
      again.routes[0].flight_number = 'QP 3';
      return [day(4000, flight('QP 3', 4000)), day(4500, flight('late', 4500, again))];
    };
    await searchGoa();
    const days = await screen.findByRole('group', { name: 'Day you leave' });
    expect(window.location.search).not.toContain('view=');
    expect(bookings()).toHaveLength(1);
    await user.click(within(days).getByRole('button', { name: /₹4,500/ }));
    expect(within(days).getByRole('button', { name: /₹4,500/ })).toHaveFocus();
    expect(within(bookings()[0]).getByText(weekdayDate(addDays(DAY, 1)), { selector: '.leg *' })).toBeInTheDocument();
    expect(server.bodies).toHaveLength(1);
  });
  describe('a long range', () => {
    const rough = (...days) => days.map((d) => ({ ...d, checked: false }));
    const sameFlight = (days, price) => {
      const other = on(days);
      other.routes[0].flight_number = 'QP 3';
      return flight(`x${days}`, price, other);
    };
    let finish;
    beforeEach(() => {
      window.history.replaceState(null, '', '/');
      const checked = new Promise((resolve) => { finish = resolve; });
      server.calendar = ({ quick }) => (quick ? rough(day(4000, flight('QP 3', 4000)), day(4500, sameFlight(1, 4500))) : checked);
    });

    it('shows rough fares first, then the checked ones', async () => {
      await searchGoa();
      expect(await screen.findByRole('heading', { name: '₹4,000 is the lowest fare so far' })).toBeInTheDocument();
      expect(screen.getByText(/Checking the most promising days/)).toBeInTheDocument();
      finish([day(3500, sameFlight(1, 3500))]);
      expect(await screen.findByRole('heading', { name: '₹3,500 is the lowest fare' })).toBeInTheDocument();
      expect(screen.queryByText(/Checking the most promising days/)).not.toBeInTheDocument();
      expect(within(bookings()[0]).getByText(weekdayDate(addDays(DAY, 1)), { selector: '.leg *' })).toBeInTheDocument();
      expect(server.bodies.map(([, body]) => body.quick)).toEqual([true, false]);
    });
    it('keeps the day that was pressed when fares change', async () => {
      await searchGoa();
      await user.click(await screen.findByRole('button', { name: /₹4,500/ }));
      finish([day(3000, sameFlight(2, 3000))]);
      expect(await screen.findByRole('heading', { name: '₹3,000 is the lowest fare' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /₹4,500/ })).toHaveAttribute('aria-pressed', 'true');
    });
    it('keeps the rough fares when checking them fails', async () => {
      await searchGoa();
      await screen.findByRole('heading', { name: '₹4,000 is the lowest fare so far' });
      finish(502);
      expect(await screen.findByText(/2 days may have a lower fare/)).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: '₹4,000 is the lowest fare' })).toBeInTheDocument();
    });
    it('opens the cheapest day of the calendar only once fares are checked', async () => {
      window.history.replaceState(null, '', '/?view=days');
      await searchGoa();
      await screen.findByRole('heading', { name: '₹4,000 is the lowest fare so far' });
      await new Promise((resolve) => { setTimeout(resolve, 400); });
      expect(server.bodies.filter(([path]) => path === '/api/search')).toHaveLength(0);
      finish([day(3500, sameFlight(1, 3500))]);
      await waitFor(() => expect(server.bodies.at(-1)).toMatchObject(['/api/search', { dateFrom: addDays(DAY, 1) }]));
    });
  });
  it('tells a failure apart from no flights', async () => {
    server.calendar = () => 502;
    await searchGoa();
    expect(await screen.findByText('The search did not finish')).toBeInTheDocument();
    server.calendar = () => [];
    await user.click(screen.getByRole('button', { name: 'Search again' }));
    expect(await screen.findByText(/No flights found/)).toBeInTheDocument();
  });
  it('keeps the flights it has when one day does not load', async () => {
    server.search = () => 502;
    await searchGoa();
    expect(await screen.findByText(/Some flights on this day could not be loaded/)).toBeInTheDocument();
    expect(bookings()).toHaveLength(1);
    server.search = () => [flight('6E 1', 5000)];
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('2 ways out')).toBeInTheDocument();
  });
  it('opens the form again without losing the results', async () => {
    await searchGoa();
    await screen.findByRole('heading', { name: '₹4,000 is the lowest fare' });
    expect(screen.queryByRole('button', { name: 'Search flights' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Change search' }));
    expect(screen.getByRole('button', { name: 'Search flights' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Keep the search below' }));
    expect(screen.getByRole('heading', { name: 'Bengaluru to Goa' })).toBeInTheDocument();
  });
  it('opens a shared link and searches', async () => {
    window.history.replaceState(null, '', `/?from=BLR&to=GOI,GOX&depart=${DAY}&until=${DAY}`);
    render(<App />);
    expect(await screen.findByText('2 ways out')).toBeInTheDocument();
    expect(server.bodies).toHaveLength(server.bodies.filter(([path]) => path === '/api/search').length);
  });
});
