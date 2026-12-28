import { useId, useState } from 'react';
import { daysBetween, weekdayDate } from '../lib/dates';
import { duration, money, nightsLabel, stopsLabel } from '../lib/format';
import Icon from './Icon';

const via = (segments) => segments.slice(1).map((s) => s.cityFrom).join(', ');

/** Return trips can leave from, or land at, another airport than the way out. Lists each difference. */
function airportChanges(out, back) {
  if (!back.length) return [];
  const [start, arrive] = [out[0], out[out.length - 1]];
  const [leave, end] = [back[0], back[back.length - 1]];
  return [
    leave.iataFrom !== arrive.iataTo
      && `Returns from ${leave.cityFrom} (${leave.iataFrom}), not ${arrive.cityTo} (${arrive.iataTo})`,
    end.iataTo !== start.iataFrom
      && `Lands back at ${end.cityTo} (${end.iataTo}), not ${start.cityFrom} (${start.iataFrom})`,
  ].filter(Boolean);
}

function Leg({ segments, minutes }) {
  const first = segments[0];
  const last = segments[segments.length - 1];
  const later = daysBetween(first.local_departure_date, last.local_arrival_date);
  return (
    <div className="leg">
      <span className="leg-date">{weekdayDate(first.local_departure_date)}</span>
      <span className="leg-end">
        <strong>{first.local_departure}</strong>
        <span title={first.cityFrom}>{first.iataFrom}</span>
      </span>
      <span className="leg-path">
        <span>{duration(minutes)}</span>
        <span className="leg-line" aria-hidden="true">
          {segments.slice(1).map((s) => <i key={s.id} />)}
        </span>
        <span>{stopsLabel(segments.length - 1)}{segments.length > 1 && ` in ${via(segments)}`}</span>
      </span>
      <span className="leg-end">
        <strong>
          {last.local_arrival}
          {later > 0 && <sup title={`Arrives ${weekdayDate(last.local_arrival_date)}`}>+{later}</sup>}
        </strong>
        <span title={last.cityTo}>{last.iataTo}</span>
      </span>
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

export default function FlightRow({ flight, lowest }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const out = flight.routes.filter((r) => !r.isReturn);
  const back = flight.routes.filter((r) => r.isReturn);
  const recheck = flight.routes.some((r) => r.bags_recheck_required);

  return (
    <li className="flight">
      <div className="flight-main">
        <div className="flight-legs">
          <p className="flight-title">
            <strong>{flight.origin_city} to {flight.destination_city}</strong>
            <span>{flight.airline.join(', ')}</span>
          </p>
          <Leg segments={out} minutes={flight.duration_minutes} />
          {back.length > 0 && <Leg segments={back} minutes={flight.return_duration_minutes} />}
          {airportChanges(out, back).map((text) => (
            <p className="airport-change" key={text}><Icon name="swap" size={16} />{text}</p>
          ))}
          <div className="flight-foot">
            <button type="button" className="link" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
              {open ? 'Hide details' : 'Flight details'}
            </button>
            {recheck && <span className="recheck"><Icon name="bag" size={16} />Bags need re-checking at a stop</span>}
          </div>
        </div>
        <div className="flight-price">
          {lowest && <span className="lowest">Lowest fare</span>}
          <strong>{money(flight.price)}</strong>
          <span>{flight.adults > 1 ? `${money(flight.price_per_adult)} per adult` : back.length ? 'return, 1 adult' : 'one way, 1 adult'}</span>
          {flight.link && (
            <a className="book" href={flight.link} target="_blank" rel="noopener noreferrer">
              Book on Kiwi.com<span className="sr-only"> (opens in a new tab)</span>
            </a>
          )}
        </div>
      </div>
      {open && (
        <div className="flight-details" id={id}>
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
