import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { addDays, today } from '../lib/dates';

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

let server;
beforeEach(() => {
  server = {
    places: { goa: [GOA, GOI, GOX], ben: [BLR] },
    search: () => [flight('6E 1', 5000), flight('AI 2', 6000, { airline: ['Air India'] })],
    calendar: () => [{ date: DAY, price: 4000, flight: flight('QP 3', 4000) }],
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
    const result = pathname === '/api/search' ? server.search() : server.calendar();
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
  it('asks for what is missing before calling the server', async () => {
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Search flights' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Add where you are flying from');
    expect(server.bodies).toHaveLength(0);
  });
  it('lists flights, including the cheapest one only the calendar found', async () => {
    await searchGoa();
    expect(await screen.findByText('3 flights')).toBeInTheDocument();
    expect(server.bodies[0][1]).toMatchObject({ origins: ['BLR'], destinations: ['GOI,GOX'], nights: 5 });
    const rows = screen.getAllByRole('link', { name: /Book on Kiwi/ }).map((a) => a.closest('li'));
    expect(within(rows[0]).getByText('₹4,000')).toBeInTheDocument();
    expect(within(rows[0]).getByText('Lowest fare')).toBeInTheDocument();
  });
  it('points out a return from, or to, another airport', async () => {
    const back = (over) => segment({ id: 'b', isReturn: 1, cityFrom: 'Goa', iataFrom: 'GOI', cityTo: 'Bengaluru', iataTo: 'BLR', ...over });
    const trip = (id, price, over) => flight(id, price, { nights: 4, return_stops: 0, return_duration_minutes: 75, routes: [segment({ id, flight_number: id }), back(over)] });
    server.search = () => [
      trip('same', 5000), trip('mopa', 6000, { cityFrom: 'Mopa', iataFrom: 'GOX' }), trip('hosur', 7000, { cityTo: 'Hosur', iataTo: 'HOS' }),
    ];
    server.calendar = () => [];
    await searchGoa();
    expect(await screen.findByText('Returns from Mopa (GOX), not Goa (GOI)')).toBeInTheDocument();
    expect(screen.getByText('Lands back at Hosur (HOS), not Bengaluru (BLR)')).toBeInTheDocument();
    expect(document.querySelectorAll('.airport-change')).toHaveLength(2);
  });
  it('shows one day when a day is pressed', async () => {
    await searchGoa();
    await user.click(await screen.findByRole('button', { name: /from ₹4,000/ }));
    await waitFor(() => expect(server.bodies.at(-1)[1]).toMatchObject({ dateFrom: DAY, dateTo: DAY }));
    expect(await screen.findByRole('button', { name: 'Show all days' })).toBeInTheDocument();
  });
  it('tells a failure apart from no flights', async () => {
    server.search = () => 502;
    await searchGoa();
    expect(await screen.findByText('The search did not finish')).toBeInTheDocument();
    server.search = () => [];
    server.calendar = () => [];
    await user.click(screen.getByRole('button', { name: 'Search again' }));
    expect(await screen.findByText(/No flights found/)).toBeInTheDocument();
  });
  it('opens a shared link and searches', async () => {
    window.history.replaceState(null, '', `/?from=BLR&to=GOI,GOX&depart=${DAY}&until=${DAY}`);
    render(<App />);
    expect(await screen.findByText('2 flights')).toBeInTheDocument();
    expect(server.bodies).toHaveLength(server.bodies.filter(([path]) => path === '/api/search').length);
  });
});
