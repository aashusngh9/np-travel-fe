import { useEffect, useMemo, useState } from 'react';
import { dateRange, weekdayDate } from '../lib/dates';
import { money, plural } from '../lib/format';
import { filterFlights, noFilters } from '../lib/search';
import { backDate, choices, isShort, lowestOf, lowestPerDay, tripDates } from '../lib/trips';
import DayFlights from './DayFlights';
import FareCalendar from './FareCalendar';
import Filters from './Filters';
import FlightFirst from './FlightFirst';
import Icon from './Icon';

/** Some fares by day come from a quicker, rougher search. Opening a day checks it. */
const UncheckedNote = ({ count, canOpen, refining }) => (refining || count > 0) && (
  <p className="unchecked" role="status">
    {refining ? 'Checking the most promising days. Fares may still change.'
      : `${plural(count, 'day')} may have a lower fare than shown. ${canOpen ? 'Open a day to check it.' : 'Search fewer days to check them all.'}`}
  </p>
);

function Answer({ best, ties, filters, showRoute, view, oneDay, refining }) {
  const kind = JSON.stringify(filters) === JSON.stringify(noFilters) ? 'lowest fare'
    : JSON.stringify({ ...filters, stops: null }) === JSON.stringify(noFilters) && filters.stops === 0 ? 'lowest nonstop fare'
      : 'lowest fare with your filters';
  const back = backDate(best);
  const others = ties > 1 && !oneDay ? `, or choose ${ties === 2 ? 'another day' : `one of ${ties - 1} other days`} at this fare` : '';
  return (
    <div className="answer">
      <h2>{money(best.price)} is the {kind}{refining && ' so far'}</h2>
      <p>
        {showRoute && `${best.origin_city} to ${best.destination_city}. `}
        {view === 'flights' ? 'Pick a flight, then the day you leave'
          : `Leave ${weekdayDate(best.date)}${back ? `, back ${weekdayDate(back)}` : ''}${others}`}
      </p>
    </div>
  );
}

function Choices({ list, day, onPick, showRoute }) {
  if (list.length < 2) return null;
  const low = list[0].flight.price;
  return (
    <section className="choices" aria-labelledby="choices-title">
      <h3 id="choices-title">Worth comparing</h3>
      <ul>
        {list.map((c) => (
          <li key={c.id}>
            <button type="button" aria-pressed={c.flight.date === day} onClick={() => onPick(c)}>
              <span>
                <strong>{c.label}</strong>
                <span>{tripDates(c.flight.date, backDate(c.flight))}{showRoute && `, ${c.flight.destination_city}`}</span>
              </span>
              <span>
                <strong>{money(c.flight.price)}</strong>
                {c.flight.price > low && <span>{money(c.flight.price - low)} more</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function DayButton({ flight, icon, onSelect }) {
  return flight && (
    <button type="button" className={`is-${icon}`} onClick={() => onSelect(flight.date)}>
      <Icon name={icon} size={16} />
      <span><strong>{weekdayDate(flight.date)}</strong><span>{money(flight.price)}</span></span>
    </button>
  );
}

/**
 * `run.pool` holds every flight found so far. The answer, the fares by day and the lists are all read from
 * it, after the same filters, so their prices always agree.
 */
export default function Results({ run, view, onShowDay, onRetry }) {
  const { search, pool, status, error, days, dayError, unchecked, refining } = run;
  const oneDay = search.dateFrom === search.dateTo;
  const short = !oneDay && isShort(search);
  const [filters, setFilters] = useState(noFilters);
  const [picked, setPicked] = useState(undefined); // a day, null for none open, undefined for the cheapest

  const flights = useMemo(() => filterFlights(pool, filters), [pool, filters]);
  const fares = useMemo(() => new Map([...lowestPerDay(flights)].sort(([a], [b]) => a.localeCompare(b))), [flights]);
  const best = useMemo(() => lowestOf([...fares.values()]), [fares]); // the earliest day when several are equal
  const day = picked === null || fares.has(picked) ? picked : best?.date;
  const dayFlights = useMemo(() => flights.filter((f) => f.date === day), [flights, day]);
  const lowest = lowestOf(pool)?.price;
  const showRoute = new Set(pool.map((f) => `${f.origin_city}>${f.destination_city}`)).size > 1;

  // Wait a moment, so stepping through the days quickly does not start a search for each one.
  const needed = view === 'days' && status === 'done' && !refining && day && !days[day] ? day : null;
  useEffect(() => {
    if (!needed) return undefined;
    const timer = setTimeout(() => onShowDay(needed), 250);
    return () => clearTimeout(timer);
  }, [needed, onShowDay]);

  if (status === 'loading') {
    return (
      <div className="results" aria-busy="true">
        <div className="answer">
          <h2 role="status">{oneDay ? `Searching ${weekdayDate(search.dateFrom)}` : 'Checking every day in your range'}</h2>
          <p>{dateRange(search.dateFrom, search.dateTo)}</p>
        </div>
        <ul className="flights" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => <li className="flight skeleton" key={i}><span /><span /><span /></li>)}
        </ul>
      </div>
    );
  }
  if (status === 'failed') {
    return (
      <div className="notice" role="alert">
        <h2>The search did not finish</h2>
        <p>{error}</p>
        <button type="button" className="secondary" onClick={onRetry}>Search again</button>
      </div>
    );
  }
  if (!pool.length) {
    return (
      <div className="notice" role="status">
        <h2>No flights found for these dates</h2>
        <p>
          {search.maxStops === 0 ? 'Allow at least one stop, or try' : 'Try'} a wider range of days
          {search.trip === 'return' && ', a different number of nights'} or a nearby airport.
        </p>
      </div>
    );
  }

  const canOpen = view === 'days';
  const note = !oneDay && <UncheckedNote count={unchecked.length} canOpen={canOpen} refining={refining} />;
  const changeFilters = (next) => { setFilters(next); setPicked(undefined); };
  const filterBar = <Filters flights={pool} filters={filters} onChange={changeFilters} />;
  if (!best) {
    return (
      <div className="results">
        <div className="answer" role="status"><h2>No flights match your filters</h2><p>Allow more stops, or any time of day.</p></div>
        {filterBar}
      </div>
    );
  }

  const list = day && (
    <DayFlights key={`${day}${JSON.stringify(filters)}`} flights={dayFlights} lowest={lowest} showRoute={showRoute}
      status={days[day] || 'loading'} error={dayError} onRetry={() => onShowDay(day)} />
  );
  const ties = [...fares.values()].filter((f) => f.price === best.price).length;
  const answer = <Answer best={best} ties={ties} filters={filters} showRoute={showRoute} view={oneDay ? 'days' : view} oneDay={oneDay} refining={refining} />;

  if (oneDay || view === 'flights') {
    return (
      <div className="results">
        {answer}
        {filterBar}
        {note}
        {oneDay ? list : <FlightFirst key={JSON.stringify(filters)} flights={flights} lowest={lowest} showRoute={showRoute} />}
      </div>
    );
  }

  if (short) {
    return (
      <div className="results">
        {answer}
        {filterBar}
        {note}
        <ul className="day-list" aria-label="Days you could leave">
          {[...fares.values()].map((f) => (
            <li key={f.date} className={f.price === best.price ? 'is-lowest' : undefined}>
              <button type="button" aria-expanded={f.date === day} onClick={() => setPicked(f.date === day ? null : f.date)}>
                <strong>{tripDates(f.date, backDate(f))}</strong>
                <span className="day-list-price">
                  <strong>{money(f.price)}</strong>
                  <span>{f.price === best.price ? 'Lowest fare' : `${money(f.price - best.price)} more`}</span>
                </span>
                <Icon name="down" size={18} />
              </button>
              {f.date === day && list}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  const dates = [...fares.values()];
  const at = dates.findIndex((f) => f.date === day);
  const onPick = (choice) => {
    if (choice.id === 'nonstop') setFilters({ ...filters, stops: 0 });
    setPicked(choice.flight.date);
  };
  const more = fares.get(day).price - best.price;
  return (
    <div className="results has-calendar">
      {answer}
      <Choices list={choices(flights)} day={day} onPick={onPick} showRoute={showRoute} />
      {filterBar}
      <FareCalendar search={search} fares={fares} day={day} back={backDate(fares.get(day))} onSelect={setPicked} note={note} />
      <section className="day" aria-labelledby="day-title">
        <div className="day-head">
          <div>
            <h3 id="day-title">Leaving {weekdayDate(day)}</h3>
            <p>From {money(fares.get(day).price)}, {more ? `${money(more)} more than ${weekdayDate(best.date)}` : 'the lowest in your range'}</p>
          </div>
          <nav aria-label="Other days">
            <DayButton flight={dates[at - 1]} icon="left" onSelect={setPicked} />
            <DayButton flight={dates[at + 1]} icon="right" onSelect={setPicked} />
          </nav>
        </div>
        {list}
      </section>
    </div>
  );
}
