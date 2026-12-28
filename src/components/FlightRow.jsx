import { useId, useState } from 'react';
import { daysBetween, weekdayDate } from '../lib/dates';
import { duration, money, nightsLabel, plural, stopsLabel } from '../lib/format';
import { backDate, landDate, legsOf } from '../lib/trips';
import Icon from './Icon';

const describe = (segments, minutes) => [
  stopsLabel(segments.length - 1) + (segments.length > 1 ? ` in ${segments.slice(1).map((s) => s.cityFrom).join(', ')}` : ''),
  duration(minutes),
  [...new Set(segments.map((s) => s.airline))].join(', '),
].join(', ');

const daysLater = (segments) => daysBetween(segments[0].local_departure_date, segments.at(-1).local_arrival_date);

/** Return trips can leave from, or land at, another airport than the way out. Lists each difference. */
function airportChanges(out, back) {
  if (!back.length) return [];
  const [start, arrive, leave, end] = [out[0], out.at(-1), back[0], back.at(-1)];
  return [
    leave.iataFrom !== arrive.iataTo
      && `Returns from ${leave.cityFrom} (${leave.iataFrom}), not ${arrive.cityTo} (${arrive.iataTo})`,
    end.iataTo !== start.iataFrom
      && `Lands back at ${end.cityTo} (${end.iataTo}), not ${start.cityFrom} (${start.iataFrom})`,
  ].filter(Boolean);
}

function Leg({ way, segments, minutes }) {
  const [first, last] = [segments[0], segments.at(-1)];
  const later = daysLater(segments);
  return (
    <div className="leg">
      <p className="leg-date"><span>{way}</span><strong>{weekdayDate(first.local_departure_date)}</strong></p>
      <div>
        <p className="leg-times">
          {first.local_departure} <span title={first.cityFrom}>{first.iataFrom}</span> to {last.local_arrival}
          {later > 0 && <sup title={`Arrives ${weekdayDate(last.local_arrival_date)}`}>+{later}</sup>}
          {' '}<span title={last.cityTo}>{last.iataTo}</span>
        </p>
        <p className="leg-info">{describe(segments, minutes)}</p>
      </div>
    </div>
  );
}

function Segments({ title, segments }) {
  return (
    <div className="segments">
      <h4>{title}</h4>
      <ol>
        {segments.map((s) => (
          <li key={s.id}>
            {s.layover_minutes !== null && (
              <p className={`layover${s.bags_recheck_required || s.layover_minutes < 60 ? ' is-warning' : ''}`}>
                {duration(s.layover_minutes)} wait in {s.cityFrom}.
                {s.bags_recheck_required && ' Collect your bags and check in again.'}
              </p>
            )}
            <p className="segment-times">
              <strong>{s.local_departure}</strong> {s.cityFrom} ({s.iataFrom})
              {' to '}
              <strong>{s.local_arrival}</strong> {s.cityTo} ({s.iataTo})
            </p>
            <p className="segment-meta">
              {s.airline} {s.flight_number}, {duration(s.duration_minutes)}, {weekdayDate(s.local_departure_date)}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}

function OtherReturns({ id, flights, chosen, onChoose }) {
  const base = Math.min(...flights.map((f) => f.price));
  return (
    <fieldset className="returns" id={id}>
      <legend className="sr-only">Choose a flight back</legend>
      {flights.map((f) => {
        const { back } = legsOf(f);
        const later = daysLater(back);
        return (
          <label key={f.id}>
            <input type="radio" name={id} checked={f === chosen} onChange={() => onChoose(f)} />
            <span>
              <strong>
                {weekdayDate(backDate(f))}, {back[0].local_departure} {back[0].iataFrom} to {back.at(-1).local_arrival}
                {later > 0 && <sup>+{later}</sup>} {back.at(-1).iataTo}
              </strong>
              <span>{describe(back, f.return_duration_minutes)}</span>
            </span>
            <b>{f.price === base ? money(f.price) : `+${money(f.price - base)}`}</b>
          </label>
        );
      })}
    </fieldset>
  );
}

/** A way out with the flights back that go with it. `flights` has the one to show first. */
export default function FlightRow({ flights, lowest, showRoute, children }) {
  const [open, setOpen] = useState(null); // 'details', 'returns' or null
  const [chosenId, setChosenId] = useState(null);
  const id = useId();
  const flight = flights.find((f) => f.id === chosenId) || flights[0];
  const { out, back } = legsOf(flight);
  const others = back.length ? flights.length - 1 : 0;
  const extra = others && [...flights].map((f) => f.price).sort((a, b) => a - b)[1] - Math.min(...flights.map((f) => f.price));
  const toggle = (what) => setOpen(open === what ? null : what);

  return (
    <li className="flight">
      <div className="flight-main">
        <div className="flight-legs">
          {showRoute && <p className="flight-title">{flight.origin_city} to {flight.destination_city}</p>}
          <Leg way="Out" segments={out} minutes={flight.duration_minutes} />
          {back.length > 0 && <Leg way="Back" segments={back} minutes={flight.return_duration_minutes} />}
          {back.length > 0 && daysLater(out) > 0 && (
            <p className="flight-late">
              Lands on {weekdayDate(landDate(flight))}, so {nightsLabel(flight.nights)} {flight.nights === 1 ? 'ends' : 'end'} on {weekdayDate(backDate(flight))}.
            </p>
          )}
          {airportChanges(out, back).map((text) => (
            <p className="airport-change" key={text}><Icon name="swap" size={16} />{text}</p>
          ))}
        </div>
        <div className="flight-price">
          {flight.price === lowest && <span className="lowest">Lowest fare</span>}
          <strong>{money(flight.price)}</strong>
          <span>{flight.adults > 1 ? `${money(flight.price_per_adult)} per adult` : back.length ? 'return, 1 adult' : 'one way, 1 adult'}</span>
          {flight.link && (
            <a className="book" href={flight.link} target="_blank" rel="noopener noreferrer">
              Book on Kiwi.com<span className="sr-only"> (opens in a new tab)</span>
            </a>
          )}
        </div>
      </div>
      {children}
      <div className="flight-foot">
        <button type="button" className="link" aria-expanded={open === 'details'} aria-controls={`${id}d`} onClick={() => toggle('details')}>
          {open === 'details' ? 'Hide details' : 'Flight details'}
        </button>
        {others > 0 && (
          <button type="button" className="link" aria-expanded={open === 'returns'} aria-controls={`${id}r`} onClick={() => toggle('returns')}>
            {open === 'returns' ? 'Hide other flights back'
              : `${plural(others, 'other flight')} back, ${extra ? `${others > 1 ? 'from ' : ''}${money(extra)} more` : others > 1 ? 'from the same fare' : 'same fare'}`}
          </button>
        )}
        {flight.routes.some((r) => r.bags_recheck_required) && (
          <span className="recheck"><Icon name="bag" size={16} />Bags need re-checking at a stop</span>
        )}
      </div>
      {open === 'returns' && <OtherReturns id={`${id}r`} flights={flights} chosen={flight} onChoose={(f) => setChosenId(f.id)} />}
      {open === 'details' && (
        <div className="flight-details" id={`${id}d`}>
          <Segments title={`Out, ${duration(flight.duration_minutes)}`} segments={out} />
          {back.length > 0 && (
            <Segments title={`Back after ${nightsLabel(flight.nights)}, ${duration(flight.return_duration_minutes)}`} segments={back} />
          )}
          <p className="details-note">All times are local to each airport.</p>
        </div>
      )}
    </li>
  );
}
