import { useRef, useState } from 'react';
import { addDays, dateRange } from '../lib/dates';
import { nightsLabel, plural } from '../lib/format';
import { ANY_STOPS, validate } from '../lib/search';
import DateField from './DateField';
import Icon from './Icon';
import PlaceField from './PlaceField';
import Stepper from './Stepper';

export default function SearchForm({ search, onChange, onSubmit, busy }) {
  const [error, setError] = useState(null);
  const refs = { origins: useRef(null), destinations: useRef(null) };
  const set = (changes) => { setError(null); onChange({ ...search, ...changes }); };
  const isReturn = search.trip === 'return';

  const submit = (e) => {
    e.preventDefault();
    const problem = validate(search);
    setError(problem);
    if (problem) refs[problem.field].current?.focus();
    else onSubmit(search);
  };

  return (
    <form className="search" onSubmit={submit} noValidate aria-label="Search flights">
      <div className="search-options">
        <fieldset className="segmented">
          <legend className="sr-only">Trip type</legend>
          {[['return', 'Return'], ['oneway', 'One way']].map(([value, label]) => (
            <label key={value}>
              <input type="radio" name="trip" value={value} checked={search.trip === value}
                onChange={() => set({ trip: value })} />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>
        <Stepper label="adults" value={search.adults} min={1} max={9} unit={(n) => plural(n, 'adult')}
          onChange={(adults) => set({ adults })} />
        <label className="select">
          <span className="sr-only">Stops</span>
          <select value={search.maxStops} onChange={(e) => set({ maxStops: Number(e.target.value) })}>
            <option value={ANY_STOPS}>Any stops</option>
            <option value={2}>Up to 2 stops</option>
            <option value={1}>Up to 1 stop</option>
            <option value={0}>Nonstop only</option>
          </select>
          <Icon name="down" size={16} />
        </label>
      </div>

      <div className={`search-fields${isReturn ? ' has-stay' : ''}`}>
        <PlaceField label="From" hint="City or airport" places={search.origins} inputRef={refs.origins}
          invalid={error?.field === 'origins'} onChange={(origins) => set({ origins })} />
        <button type="button" className="swap" aria-label="Swap from and to"
          onClick={() => set({ origins: search.destinations, destinations: search.origins })}>
          <Icon name="swap" />
        </button>
        <PlaceField label="To" hint="City, state or country" places={search.destinations} inputRef={refs.destinations}
          invalid={error?.field === 'destinations'} onChange={(destinations) => set({ destinations })} />
        <DateField from={search.dateFrom} to={search.dateTo}
          onChange={(dateFrom, dateTo) => set({ dateFrom, dateTo })} />
        {isReturn && (
          <div className="field stay">
            <span className="field-label">Stay for</span>
            <Stepper label="nights away" value={search.nights} min={1} max={90} unit={nightsLabel}
              onChange={(nights) => set({ nights })} />
          </div>
        )}
        <button type="submit" className="primary" disabled={busy}>{busy ? 'Searching' : 'Search flights'}</button>
      </div>

      <p className={`search-note${error ? ' is-error' : ''}`} role={error ? 'alert' : undefined}>
        {error ? error.message : isReturn
          ? `Back ${dateRange(addDays(search.dateFrom, search.nights), addDays(search.dateTo, search.nights))}, after ${nightsLabel(search.nights)}.`
          : 'Add several places to compare them in one search.'}
      </p>
    </form>
  );
}
