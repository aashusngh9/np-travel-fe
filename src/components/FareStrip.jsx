import { useEffect, useRef } from 'react';
import { dayOfMonth, eachDay, longDate, shortDate, weekday, weekdayDate } from '../lib/dates';
import { money, shortMoney } from '../lib/format';

/** Lowest fare for every day in the window. Taller bar, higher fare; press a day to see its flights. */
export default function FareStrip({ from, to, fares, status, selected, onSelect }) {
  const scroller = useRef(null);
  const days = eachDay(from, to);
  const byDay = new Map(fares.map((f) => [f.date, f.price]));
  const prices = fares.map((f) => f.price);
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  const cheapest = fares.find((f) => f.price === low)?.date;
  const ties = prices.filter((p) => p === low).length;

  // On narrow screens the best day may be out of view.
  useEffect(() => {
    const bar = scroller.current?.querySelector('.is-lowest');
    if (bar) scroller.current.scrollLeft = bar.offsetLeft - scroller.current.clientWidth / 2;
  }, [cheapest]);

  if (status === 'failed' || (status === 'done' && !fares.length)) return null;
  const loading = status === 'loading';

  let summary = 'Checking every day in your range';
  if (!loading) {
    if (low === high) summary = `${money(low)} on every day with flights`;
    else if (ties > 1) summary = `${money(low)} is the lowest fare, on ${ties} days from ${weekdayDate(cheapest)}`;
    else summary = `${weekdayDate(cheapest)} is cheapest at ${money(low)}`;
  }

  return (
    <section className="fares" aria-labelledby="fares-title" aria-busy={loading}>
      <div className="fares-head">
        <h2 id="fares-title">{summary}</h2>
        {selected && (
          <button type="button" className="link" onClick={() => onSelect(null)}>Show all days</button>
        )}
      </div>
      <div className="fares-scroll" ref={scroller}>
        <ol className={`fares-days${loading ? ' is-loading' : ''}`} style={{ '--days': days.length }}>
          {days.map((day, i) => {
            const price = byDay.get(day);
            const share = high === low ? 0.4 : (price - low) / (high - low);
            const newMonth = i === 0 || dayOfMonth(day) === 1;
            return (
              <li key={day}>
                <button type="button" disabled={!price} aria-pressed={selected === day}
                  className={price === low ? 'is-lowest' : undefined} onClick={() => onSelect(selected === day ? null : day)}
                  aria-label={`${longDate(day)}, ${price ? `from ${money(price)}` : 'no fare found'}`}>
                  <span className="fare-price">{price ? shortMoney(price) : ''}</span>
                  <span className="fare-bar" style={{ '--h': price ? 0.24 + share * 0.76 : 0.06 }} />
                  <span className="fare-weekday">{weekday(day)}</span>
                  <span className="fare-day">{newMonth ? shortDate(day) : dayOfMonth(day)}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
