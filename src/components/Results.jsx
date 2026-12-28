import { useMemo, useState } from 'react';
import { weekdayDate } from '../lib/dates';
import { plural } from '../lib/format';
import { filterFlights, lowestByDay, noFilters, sortFlights } from '../lib/search';
import FareStrip from './FareStrip';
import Filters from './Filters';
import FlightRow from './FlightRow';

const PAGE = 15;

export default function Results({ run, onSelectDay, onRetry }) {
  const { search, status, error, calendar, day, pool } = run;
  const flights = useMemo(() => (day ? pool.filter((f) => f.date === day) : pool), [pool, day]);
  const fares = useMemo(() => lowestByDay(pool), [pool]);
  const [filters, setFilters] = useState(noFilters);
  const [sort, setSort] = useState('price');
  const [shown, setShown] = useState(PAGE);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const visible = useMemo(() => sortFlights(filterFlights(flights, filters), sort), [flights, filters, sort]);
  const lowest = Math.min(...flights.map((f) => f.price));
  const change = (setter) => (value) => { setter(value); setShown(PAGE); };
  const active = filters.airlines.length + filters.times.length + filters.destinations.length + (filters.stops !== null);

  let body;
  if (status === 'loading') {
    body = (
      <ul className="flights" aria-label="Loading flights">
        {[0, 1, 2, 3].map((i) => <li className="flight skeleton" key={i}><span /><span /><span /></li>)}
      </ul>
    );
  } else if (status === 'failed') {
    body = (
      <div className="notice" role="alert">
        <h2>The search did not finish</h2>
        <p>{error}</p>
        <button type="button" className="secondary" onClick={onRetry}>Search again</button>
      </div>
    );
  } else if (!flights.length) {
    body = (
      <div className="notice">
        <h2>No flights found{day ? ` on ${weekdayDate(day)}` : ' for these dates'}</h2>
        <p>
          {search.maxStops === 0 ? 'Allow at least one stop, or try' : 'Try'} a wider range of days
          {search.trip === 'return' && ', a different number of nights'} or a nearby airport.
        </p>
        {day && <button type="button" className="secondary" onClick={() => onSelectDay(null)}>Show all days</button>}
      </div>
    );
  } else if (!visible.length) {
    body = (
      <div className="notice">
        <h2>No flights match your filters</h2>
        <button type="button" className="secondary" onClick={() => change(setFilters)(noFilters)}>Clear filters</button>
      </div>
    );
  } else {
    body = (
      <>
        <ul className="flights">
          {visible.slice(0, shown).map((f) => <FlightRow key={f.id} flight={f} lowest={f.price === lowest && calendar !== 'loading'} />)}
        </ul>
        {visible.length > shown && (
          <button type="button" className="secondary more" onClick={() => setShown(shown + PAGE)}>
            Show {Math.min(PAGE, visible.length - shown)} more
          </button>
        )}
      </>
    );
  }

  const ready = status === 'done' && flights.length > 0;
  return (
    <div className="results">
      {search.dateFrom !== search.dateTo && (
        <FareStrip from={search.dateFrom} to={search.dateTo} fares={fares} status={calendar}
          selected={day} onSelect={onSelectDay} />
      )}
      <div className="results-columns">
        {ready && (
          <aside className={filtersOpen ? 'is-open' : undefined} id="filters">
            <Filters flights={flights} filters={filters} onChange={change(setFilters)} />
          </aside>
        )}
        <section className="results-list" aria-busy={status === 'loading'}>
          <div className="results-head">
            <p role="status">
              {status === 'loading' && 'Searching for flights'}
              {ready && `${visible.length < flights.length ? `${visible.length} of ` : ''}${plural(flights.length, 'flight')}${day ? ` on ${weekdayDate(day)}` : ''}`}
            </p>
            {ready && (
              <div className="results-tools">
                <button type="button" className="secondary filters-toggle" aria-expanded={filtersOpen} aria-controls="filters"
                  onClick={() => setFiltersOpen(!filtersOpen)}>
                  {filtersOpen ? 'Hide filters' : `Filters${active ? ` (${active})` : ''}`}
                </button>
                <label className="sort">
                  Sort by
                  <select value={sort} onChange={(e) => change(setSort)(e.target.value)}>
                    <option value="price">Lowest price</option>
                    <option value="duration">Shortest travel time</option>
                    <option value="departure">Earliest departure</option>
                  </select>
                </label>
              </div>
            )}
          </div>
          {body}
        </section>
      </div>
    </div>
  );
}
