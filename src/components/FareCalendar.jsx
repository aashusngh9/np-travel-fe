import { cellMoney, money, nightsLabel, plural } from '../lib/format';
import { longDate } from '../lib/dates';
import { backDate, calendarDays } from '../lib/trips';

export const NEAR = 1.05; // fares up to 5% above the lowest are tinted as good days too

export const fareTone = (price, low) => (price === low ? ' is-lowest' : price <= low * NEAR ? ' is-near' : '');

/** Lowest fare for every day in the window, as weeks. Press a day to see its flights. */
export default function FareCalendar({ search, fares, day, back, onSelect, note }) {
  const low = Math.min(...[...fares.values()].map((f) => f.price));
  const isReturn = search.trip === 'return';
  return (
    <section className="fares" aria-labelledby="fares-title">
      <h3 id="fares-title">Choose the day you leave</h3>
      <p className="fares-note">
        Lowest {isReturn ? 'return' : 'one-way'} fare in ₹ for {plural(search.adults, 'adult')}
        {isReturn && `, staying ${nightsLabel(search.nights)}`}
      </p>
      <div className="fares-weekdays" aria-hidden="true">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d}>{d}</span>)}
      </div>
      <ol className="fares-grid">
        {calendarDays(search).map(({ day: date, label, inWindow }) => {
          const flight = fares.get(date);
          const tag = date === day ? 'Out' : date === back ? 'Back' : '';
          const className = `fare-day${flight ? fareTone(flight.price, low) : ''}${tag ? ` is-${tag.toLowerCase()}` : ''}`;
          const inside = <><span className="fare-date">{label}{tag && <b>{tag}</b>}</span><span className="fare-price">{flight && cellMoney(flight.price)}</span></>;
          if (!inWindow) return <li key={date}><span className={`${className} is-outside`}>{inside}</span></li>;
          return (
            <li key={date}>
              <button type="button" className={className} disabled={!flight} aria-pressed={date === day} onClick={() => onSelect(date)}
                aria-label={`${longDate(date)}, ${flight ? `from ${money(flight.price)}${flight.price === low ? ', lowest fare' : ''}${backDate(flight) ? `, back ${longDate(backDate(flight))}` : ''}` : 'no fare found'}`}>
                {inside}
              </button>
            </li>
          );
        })}
      </ol>
      <p className="fares-key" aria-hidden="true">
        <span><i className="is-lowest" />Lowest</span>
        <span><i className="is-near" />Within 5% of it</span>
        {isReturn && <span><i className="is-back" />Day you come back</span>}
      </p>
      {note}
    </section>
  );
}
