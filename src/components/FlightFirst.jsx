import { useState } from 'react';
import { weekdayDate } from '../lib/dates';
import { money, plural } from '../lib/format';
import { groupBySchedule } from '../lib/trips';
import { fareTone } from './FareCalendar';
import FlightRow from './FlightRow';

const PAGE = 10;
const DAYS = 5;

function Schedule({ days, low, lowest, showRoute }) {
  const [date, setDate] = useState(null); // null until a day is pressed, so a cheaper day found later is shown
  const [all, setAll] = useState(false);
  const flight = days.find((f) => f.date === date) || days[0];
  return (
    <FlightRow flights={[flight]} lowest={lowest} showRoute={showRoute}>
      <div className="day-chips" role="group" aria-label="Day you leave">
        {(all ? days : days.slice(0, DAYS)).map((f) => (
          <button type="button" key={f.date} aria-pressed={f === flight} className={fareTone(f.price, low).trim()} onClick={() => setDate(f.date)}>
            <span>{weekdayDate(f.date)}</span><strong>{money(f.price)}</strong>
          </button>
        ))}
        {!all && days.length > DAYS && (
          <button type="button" className="link" onClick={() => setAll(true)}>{plural(days.length - DAYS, 'more day')}</button>
        )}
      </div>
    </FlightRow>
  );
}

/** The normal results page: one row for each flight out, with the days it is cheapest on. */
export default function FlightFirst({ flights, lowest, showRoute }) {
  const [shown, setShown] = useState(PAGE);
  const schedules = groupBySchedule(flights);
  const left = schedules.length - shown;
  return (
    <section aria-label="Flights and their cheapest days">
      <ul className="flights is-first">
        {schedules.slice(0, shown).map((s) => (
          <Schedule key={s.key} days={s.days} low={schedules[0].days[0].price} lowest={lowest} showRoute={showRoute} />
        ))}
      </ul>
      {left > 0 && (
        <button type="button" className="secondary more" onClick={() => setShown(shown + PAGE)}>Show {Math.min(PAGE, left)} more</button>
      )}
    </section>
  );
}
