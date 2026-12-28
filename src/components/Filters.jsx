import { useEffect, useId, useState } from 'react';
import { money } from '../lib/format';
import { facet, mostStops, noFilters, TIMES, timeSlot } from '../lib/search';

const PHONE = '(max-width: 640px)';
function usePhone() {
  const [phone, setPhone] = useState(() => Boolean(window.matchMedia?.(PHONE).matches));
  useEffect(() => {
    const media = window.matchMedia?.(PHONE);
    if (!media) return undefined;
    const update = () => setPhone(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return phone;
}

/** One choice out of a few: buttons side by side, or a menu on phones where they would not fit. */
function Choice({ title, options, value, onChange, phone }) {
  const name = useId();
  if (phone) {
    return (
      <select className="filter-select" aria-label={title} value={String(value)}
        onChange={(e) => onChange(options.find((o) => String(o.value) === e.target.value).value)}>
        {options.map((o) => <option key={o.label} value={String(o.value)}>{o.label}</option>)}
      </select>
    );
  }
  return (
    <fieldset className="segmented">
      <legend className="sr-only">{title}</legend>
      {options.map((o) => (
        <label key={o.label}>
          <input type="radio" name={name} checked={value === o.value} onChange={() => onChange(o.value)} />
          <span>{o.label}</span>
        </label>
      ))}
    </fieldset>
  );
}

/** Filters apply to every day, so they change the fares by day as well as the flights. */
export default function Filters({ flights, filters, onChange }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const phone = usePhone();
  const toggle = (key, value) => onChange({
    ...filters,
    [key]: filters[key].includes(value) ? filters[key].filter((v) => v !== value) : [...filters[key], value],
  });

  const stops = new Set(flights.map(mostStops));
  const most = Math.max(...stops);
  const stopOptions = [
    { value: null, label: 'Any stops' },
    most > 1 && Math.min(...stops) <= 1 && { value: 1, label: '1 stop at most' },
    most > 0 && stops.has(0) && { value: 0, label: 'Nonstop' },
  ].filter(Boolean);
  const slots = new Set(flights.map(timeSlot));
  const lists = [
    { key: 'airlines', title: 'Airlines', options: facet(flights, (f) => f.airline).slice(0, 12) },
    {
      key: 'destinations', title: 'Airports',
      options: facet(flights, (f) => [f.destination_iata], (code, f) => `${f.destination_city} (${code})`).slice(0, 10),
    },
  ].filter((l) => l.options.length > 1);
  const picked = filters.airlines.length + filters.destinations.length;
  const changed = JSON.stringify(filters) !== JSON.stringify(noFilters);

  return (
    <div className="filters">
      <div className="filters-bar">
        {stopOptions.length > 1 && (
          <Choice title="Stops each way" phone={phone} options={stopOptions} value={filters.stops}
            onChange={(value) => onChange({ ...filters, stops: value })} />
        )}
        {slots.size > 1 && (
          <Choice title="Time you leave" phone={phone} value={filters.time}
            options={[{ value: null, label: 'Any time' }, ...TIMES.map((t) => ({ value: t.id, label: t.label }))]}
            onChange={(time) => onChange({ ...filters, time })} />
        )}
        {lists.length > 0 && (
          <button type="button" className="filters-more" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)}>
            {lists.map((l, i) => (i ? l.title.toLowerCase() : l.title)).join(' and ')}{picked > 0 && ` (${picked})`}
          </button>
        )}
        {changed && <button type="button" className="link" onClick={() => onChange(noFilters)}>Clear filters</button>}
      </div>
      {open && (
        <div className="filters-panel" id={panelId}>
          {lists.map(({ key, title, options }) => (
            <fieldset key={key}>
              <legend>{title}</legend>
              {options.map((o) => (
                <label className="option" key={o.value}>
                  <input type="checkbox" checked={filters[key].includes(o.value)} onChange={() => toggle(key, o.value)} />
                  <span>{o.label}</span>
                  <span className="option-price">{money(o.price)}</span>
                </label>
              ))}
            </fieldset>
          ))}
        </div>
      )}
    </div>
  );
}
