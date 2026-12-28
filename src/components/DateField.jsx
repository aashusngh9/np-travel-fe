import { useRef, useState } from 'react';
import {
  addDays, addMonths, dateRange, dayOfMonth, daysBetween, longDate, monthGrid, monthName, today,
} from '../lib/dates';
import { plural } from '../lib/format';
import { MAX_WINDOW } from '../lib/search';
import Icon from './Icon';
import usePopover from './usePopover';

const HEAD = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

/** Picks the range of days the traveller could leave on. First press sets the start, second the end. */
export default function DateField({ from, to, onChange }) {
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState(null);
  const [hover, setHover] = useState(null);
  const [month, setMonth] = useState(from.slice(0, 7));
  const button = useRef(null);
  const min = today();
  const lastMonth = addMonths(min.slice(0, 7), 11);

  const close = (refocus) => {
    setOpen(false);
    setStart(null);
    if (refocus) button.current?.focus();
  };
  const box = usePopover(open, close);

  const toggle = () => {
    if (open) return close();
    setMonth(from.slice(0, 7));
    return setOpen(true);
  };
  const pick = (day) => {
    if (!start || day < start) {
      setStart(day);
      setHover(null);
    } else {
      onChange(start, day);
      close(true);
    }
  };
  const preset = (first, last) => { onChange(first, last); close(true); };

  const shownFrom = start || from;
  const shownTo = start ? (hover && hover > start ? hover : start) : to;
  const tooFar = (day) => start && daysBetween(start, day) > MAX_WINDOW;

  const move = (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    const day = e.target.dataset?.day;
    if (!step || !day) return;
    e.preventDefault();
    const next = addDays(day, step);
    if (next < min || next.slice(0, 7) > addMonths(lastMonth, 1)) return;
    const focus = () => box.current?.querySelector(`[data-day="${next}"]`)?.focus();
    if (next.slice(0, 7) < month) setMonth(next.slice(0, 7));
    else if (next.slice(0, 7) > addMonths(month, 1)) setMonth(addMonths(month, 1));
    if (start) setHover(next);
    requestAnimationFrame(focus);
  };

  return (
    <div className={`field dates${open ? ' is-open' : ''}`} ref={box}>
      <span className="field-label" id="dates-label">Leave between</span>
      <button type="button" className="field-button" ref={button} onClick={toggle} aria-expanded={open}
        aria-haspopup="dialog" aria-labelledby="dates-label dates-value">
        <span id="dates-value">{dateRange(from, to)}</span>
      </button>
      {open && (
        <div className="popover calendar" role="dialog" aria-label="Choose the days you could leave">
          <p className="calendar-help" role="status">
            {start ? 'Now choose the latest day you could leave. Press the same day again for one exact date.'
              : 'Choose the earliest day you could leave.'}
          </p>
          <div className="calendar-months" onKeyDown={move} onPointerLeave={() => setHover(null)}>
            <button type="button" className="icon-button prev" disabled={month <= min.slice(0, 7)}
              onClick={() => setMonth(addMonths(month, -1))} aria-label="Earlier month"><Icon name="left" /></button>
            <button type="button" className="icon-button next" disabled={month >= lastMonth}
              onClick={() => setMonth(addMonths(month, 1))} aria-label="Later month"><Icon name="right" /></button>
            {[month, addMonths(month, 1)].map((m) => (
              <div className="month" key={m}>
                <h3>{monthName(`${m}-01`)}</h3>
                <div className="month-grid">
                  {HEAD.map((d) => <span className="month-head" key={d} aria-hidden="true">{d}</span>)}
                  {monthGrid(m).map((day, i) => day ? (
                    <button type="button" key={day} data-day={day} disabled={day < min || tooFar(day)}
                      aria-label={longDate(day)} aria-pressed={day >= shownFrom && day <= shownTo}
                      className={[
                        day >= shownFrom && day <= shownTo && 'in-range',
                        day === shownFrom && 'range-start', day === shownTo && 'range-end',
                      ].filter(Boolean).join(' ')}
                      onPointerEnter={() => start && setHover(day)} onClick={() => pick(day)}>
                      {dayOfMonth(day)}
                    </button>
                  // eslint-disable-next-line react/no-array-index-key
                  ) : <span key={`pad${i}`} />)}
                </div>
              </div>
            ))}
          </div>
          <div className="calendar-presets">
            <button type="button" onClick={() => preset(addDays(min, 1), addDays(min, 14))}>Next 2 weeks</button>
            <button type="button" onClick={() => preset(addDays(min, 1), addDays(min, 30))}>Next 30 days</button>
            <button type="button" onClick={() => preset(addDays(min, 1), addDays(min, 90))}>Next 3 months</button>
            <span>{plural(daysBetween(shownFrom, shownTo) + 1, 'day')} selected</span>
          </div>
        </div>
      )}
    </div>
  );
}
