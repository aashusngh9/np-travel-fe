import { money, stopsLabel } from '../lib/format';
import { facet, mostStops, noFilters, TIMES, timeSlot } from '../lib/search';

function Option({ type, name, checked, onChange, label, price }) {
  return (
    <label className="option">
      <input type={type} name={name} checked={checked} onChange={onChange} />
      <span>{label}</span>
      {price !== undefined && <span className="option-price">{money(price)}</span>}
    </label>
  );
}

export default function Filters({ flights, filters, onChange }) {
  const toggle = (key, value) => onChange({
    ...filters,
    [key]: filters[key].includes(value) ? filters[key].filter((v) => v !== value) : [...filters[key], value],
  });
  const group = (key, title, options) => options.length > 1 && (
    <fieldset>
      <legend>{title}</legend>
      {options.map((o) => (
        <Option key={o.value} type="checkbox" label={o.label} price={o.price}
          checked={filters[key].includes(o.value)} onChange={() => toggle(key, o.value)} />
      ))}
    </fieldset>
  );

  const stops = facet(flights, (f) => [mostStops(f)]).sort((a, b) => a.value - b.value);
  const times = facet(flights, (f) => [timeSlot(f)]);
  const changed = JSON.stringify(filters) !== JSON.stringify(noFilters);

  return (
    <div className="filters">
      <div className="filters-head">
        <h2>Filters</h2>
        {changed && <button type="button" className="link" onClick={() => onChange(noFilters)}>Clear filters</button>}
      </div>
      {stops.length > 1 && (
        <fieldset>
          <legend>Stops each way</legend>
          <Option type="radio" name="stops" label="Any" checked={filters.stops === null}
            onChange={() => onChange({ ...filters, stops: null })} />
          {stops.slice(0, -1).map((o) => (
            <Option key={o.value} type="radio" name="stops" price={Math.min(...stops.filter((s) => s.value <= o.value).map((s) => s.price))}
              label={o.value === 0 ? stopsLabel(0) : `Up to ${stopsLabel(o.value)}`}
              checked={filters.stops === o.value} onChange={() => onChange({ ...filters, stops: o.value })} />
          ))}
        </fieldset>
      )}
      {group('destinations', 'Flying to', facet(flights, (f) => [f.destination_iata], (code, f) => `${f.destination_city} (${code})`).slice(0, 10))}
      {group('times', 'Departure time', TIMES.map((t) => ({ ...times.find((o) => o.value === t.id), label: t.label })).filter((o) => o.value))}
      {group('airlines', 'Airlines', facet(flights, (f) => f.airline).slice(0, 12))}
    </div>
  );
}
