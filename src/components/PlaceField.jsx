import { useEffect, useId, useRef, useState } from 'react';
import { suggestPlaces } from '../lib/api';
import { placeLabel, plural } from '../lib/format';
import Icon from './Icon';
import usePopover from './usePopover';

function describe(place, nested) {
  const area = [place.region !== place.city && place.region, place.country].filter(Boolean).join(', ');
  if (place.type === 'country') return { title: place.name, detail: 'Any airport in the country', code: place.iata };
  if (place.type === 'group') {
    return {
      title: `${place.name}, all airports`,
      detail: place.airports.map((a) => a.iata).join(', '),
      code: plural(place.airports.length, 'airport'),
    };
  }
  if (nested) return { title: place.name, detail: `${place.city}${area ? `, ${area}` : ''}`, code: place.iata };
  return { title: place.city, detail: `${place.name}${area ? `, ${area}` : ''}`, code: place.iata };
}

const covers = (group, place) =>
  group.type === 'group' && place.type === 'airport' && group.iata.split(',').includes(place.iata);

/** Search box that collects several airports, cities, states or countries. */
export default function PlaceField({ label, hint, places, onChange, invalid, inputRef }) {
  const id = useId();
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [state, setState] = useState({ query: null, options: [], failed: false });
  const localRef = useRef(null);
  const input = inputRef || localRef;
  const box = usePopover(open, () => setOpen(false));

  useEffect(() => {
    if (!open) return undefined;
    const query = text.trim();
    const abort = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const options = await suggestPlaces(query, abort.signal);
        setState({ query, options, failed: false });
        setActive(0);
      } catch (error) {
        if (error.name !== 'AbortError') setState({ query, options: [], failed: true });
      }
    }, query ? 140 : 0);
    // Aborting drops slow replies, so an old query can never replace a newer one.
    return () => { clearTimeout(timer); abort.abort(); };
  }, [text, open]);

  const chosen = new Set(places.map((p) => p.iata));
  const options = state.options.filter((p) => !chosen.has(p.iata));
  const groupsShown = options.filter((p) => p.type === 'group');

  const add = (place) => {
    // Picking "Goa, all airports" replaces a single Goa airport, and the other way round.
    onChange([...places.filter((p) => !covers(place, p) && !covers(p, place)), place]);
    setText('');
    setOpen(false);
    input.current?.focus();
  };
  const remove = (place) => {
    onChange(places.filter((p) => p !== place));
    input.current?.focus();
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) setOpen(true);
      else if (options.length) setActive((active + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length);
    } else if (e.key === 'Enter' && open) {
      // Never submit the form with half-typed text in the box.
      e.preventDefault();
      if (options[active] && state.query === text.trim()) add(options[active]);
    } else if (e.key === 'Backspace' && !text && places.length) {
      remove(places[places.length - 1]);
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  const waiting = state.query !== text.trim();
  let message = null;
  if (state.failed && !waiting) message = 'Could not load places. Check your connection and type again.';
  else if (!options.length && waiting) message = 'Looking up places';
  else if (!options.length && text.trim()) message = `No place matches “${text.trim()}”. Try a city, state, country or airport code.`;

  return (
    <div className={`field place${invalid ? ' is-invalid' : ''}${open ? ' is-open' : ''}`} ref={box}>
      <label htmlFor={id}>{label}</label>
      <div className="place-box" onClick={(e) => { if (!e.target.closest('button')) { input.current?.focus(); setOpen(true); } }}>
        {places.map((place) => (
          <span className="tag" key={place.iata}>
            {place.type === 'airport' && <b>{place.iata}</b>}
            <span>{placeLabel(place)}{place.type === 'group' && ', all airports'}</span>
            <button type="button" onClick={() => remove(place)} aria-label={`Remove ${placeLabel(place)}`}>
              <Icon name="close" size={14} />
            </button>
          </span>
        ))}
        <input id={id} ref={input} className={places.length ? 'is-extra' : undefined} value={text} autoComplete="off" autoCorrect="off" spellCheck="false"
          role="combobox" aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list"
          aria-invalid={invalid || undefined}
          aria-activedescendant={open && options[active] ? `${id}-${active}` : undefined}
          placeholder={places.length ? 'Add' : hint}
          onChange={(e) => { setText(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)} onKeyDown={onKeyDown} />
      </div>
      {open && (
        <div className="popover place-list">
          {!text.trim() && options.length > 0 && <p className="popover-title">Popular airports</p>}
          <ul role="listbox" id={`${id}-list`} aria-label={label}>
            {options.map((place, i) => {
              const nested = groupsShown.some((g) => covers(g, place));
              const { title, detail, code } = describe(place, nested);
              return (
                <li key={place.iata} id={`${id}-${i}`} role="option" aria-selected={i === active}
                  className={nested ? 'is-nested' : undefined}
                  ref={(el) => { if (i === active) el?.scrollIntoView?.({ block: 'nearest' }); }}
                  onPointerMove={() => i !== active && setActive(i)}
                  onMouseDown={(e) => e.preventDefault()} onClick={() => add(place)}>
                  <span className="place-title">{title}</span>
                  <span className="place-code">{code}</span>
                  <span className="place-detail">{detail}</span>
                </li>
              );
            })}
          </ul>
          {message && <p className="popover-note" role="status">{message}</p>}
        </div>
      )}
    </div>
  );
}
