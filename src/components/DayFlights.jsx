import { useState } from 'react';
import { plural } from '../lib/format';
import { sortFlights } from '../lib/search';
import { groupByOutbound } from '../lib/trips';
import FlightRow from './FlightRow';

const FIRST = 5;
const MORE = 10;

/** The flights of one day, one row for each way out. `status` is how far loading this day's flights has got. */
export default function DayFlights({ flights, lowest, status, error, onRetry, showRoute }) {
  const [shown, setShown] = useState(FIRST);
  const [sort, setSort] = useState('price');
  const groups = groupByOutbound(sortFlights(flights, sort));
  const left = groups.length - shown;

  return (
    <div aria-busy={status === 'loading'}>
      <div className="day-tools">
        <p role="status">{status === 'loading' ? 'Looking for more flights' : `${plural(groups.length, 'way')} out`}</p>
        {groups.length > 1 && (
          <label className="sort">
            Sort by
            <select value={sort} onChange={(e) => { setSort(e.target.value); setShown(FIRST); }}>
              <option value="price">Lowest price</option>
              <option value="duration">Shortest travel time</option>
              <option value="departure">Earliest departure</option>
            </select>
          </label>
        )}
      </div>
      {status === 'failed' && (
        <p className="day-failed" role="alert">
          Some flights on this day could not be loaded. {error}{' '}
          <button type="button" className="link" onClick={onRetry}>Try again</button>
        </p>
      )}
      <ul className="flights">
        {groups.slice(0, shown).map((g) => <FlightRow key={g.key} flights={g.flights} lowest={lowest} showRoute={showRoute} />)}
      </ul>
      {left > 0 && (
        <button type="button" className="secondary more" onClick={() => setShown(shown + MORE)}>Show {Math.min(MORE, left)} more</button>
      )}
    </div>
  );
}
