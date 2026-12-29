import { useCallback, useEffect, useRef, useState } from 'react';
import Results from './components/Results';
import SearchForm from './components/SearchForm';
import { cheapestByDay, resolvePlaces, searchFlights } from './lib/api';
import { dateRange } from './lib/dates';
import { nightsLabel, placeList, plural, stopsLabel } from './lib/format';
import { readRecent, saveRecent } from './lib/recent';
import { ANY_STOPS, defaultSearch, fromQuery, poolFlights, readView, toQuery, toRequest, validate } from './lib/search';

const HOME_TITLE = document.title;

const describeSearch = (s) => [
  `Leave ${dateRange(s.dateFrom, s.dateTo)}`,
  s.trip === 'return' ? `stay ${nightsLabel(s.nights)}` : 'one way',
  plural(s.adults, 'adult'),
  s.maxStops < ANY_STOPS && (s.maxStops ? `up to ${stopsLabel(s.maxStops)}` : 'nonstop only'),
].filter(Boolean).join(', ');

export default function App() {
  const [search, setSearch] = useState(defaultSearch);
  const [run, setRun] = useState(null); // the search on screen, kept apart from edits in the form
  const [editing, setEditing] = useState(false); // the form is open above results
  const [view, setView] = useState(() => readView(window.location.search));
  const [recent, setRecent] = useState(readRecent);
  const calendarAbort = useRef(null);
  const dayAbort = useRef(null);
  const topRef = useRef(null);
  const mainRef = useRef(null);
  const runId = useRef(0);

  /** Every flight on one day. A one-day search is only this. */
  const loadDay = useCallback(async (target, day) => {
    dayAbort.current?.abort();
    const abort = new AbortController();
    dayAbort.current = abort;
    const oneDay = target.dateFrom === target.dateTo;
    setRun((r) => {
      // A day whose loading was just cancelled is loaded again when it is opened again.
      const kept = Object.entries(r.days).filter(([, status]) => status !== 'loading');
      return { ...r, days: { ...Object.fromEntries(kept), [day]: 'loading' }, dayError: null };
    });
    try {
      const flights = await searchFlights({ ...toRequest(target), dateFrom: day, dateTo: day }, abort.signal);
      setRun((r) => ({ ...r, pool: poolFlights(r.pool, flights), status: 'done', days: { ...r.days, [day]: 'done' }, unchecked: r.unchecked.filter((d) => d !== day) }));
    } catch (error) {
      if (error.name === 'AbortError') return;
      setRun((r) => ({
        ...r, days: { ...r.days, [day]: 'failed' }, dayError: error.message, ...(oneDay && { status: 'failed', error: error.message }),
      }));
    }
  }, []);

  /**
   * A few flights for every day in the range, enough for the fares by day and the filters. A long range shows
   * rough fares first, then changes once its best days are checked.
   */
  const loadCalendar = useCallback(async (target) => {
    const abort = new AbortController();
    calendarAbort.current = abort;
    // Flights already on screen stay, so nothing disappears while it is being read.
    const show = (days, refining) => setRun((r) => ({
      ...r, pool: poolFlights(r.pool, days.flatMap((d) => d.flights)), status: 'done', refining,
      unchecked: days.filter((d) => !d.checked).map((d) => d.date),
    }));
    let rough = [];
    try {
      const first = await cheapestByDay(toRequest(target), abort.signal, true);
      if (first.some((d) => d.checked)) return show(first, false);
      rough = first;
      if (rough.length) show(rough, true);
      show(await cheapestByDay(toRequest(target), abort.signal), false);
    } catch (error) {
      if (error.name === 'AbortError') return;
      if (rough.length) setRun((r) => ({ ...r, refining: false })); // the rough fares stay, marked as unchecked
      else setRun((r) => ({ ...r, status: 'failed', error: error.message }));
    }
  }, []);

  const stop = useCallback(() => {
    calendarAbort.current?.abort();
    dayAbort.current?.abort();
  }, []);

  const start = useCallback((target, { push = true } = {}) => {
    const shownView = readView(window.location.search);
    const query = toQuery(target, shownView);
    if (push && query !== window.location.search) window.history.pushState(null, '', query);
    document.title = `${placeList(target.origins)} to ${placeList(target.destinations)} | FareCompare`;
    saveRecent(target);
    setRecent(readRecent());
    setSearch(target);
    setEditing(false);
    setView(shownView);
    stop();
    runId.current += 1;
    setRun({ id: runId.current, search: target, pool: [], days: {}, unchecked: [], refining: false, status: 'loading' });
    if (target.dateFrom === target.dateTo) loadDay(target, target.dateFrom);
    else loadCalendar(target);
    requestAnimationFrame(() => {
      topRef.current?.scrollIntoView?.({ block: 'start' });
      // The form that had the focus is gone, so continue from the results.
      if (document.activeElement === document.body) mainRef.current?.focus({ preventScroll: true });
    });
  }, [loadDay, loadCalendar, stop]);

  const target = run?.search;
  const showDay = useCallback((day) => loadDay(target, day), [loadDay, target]);

  // Open shared links, and follow the browser's back and forward buttons.
  useEffect(() => {
    let current = 0;
    const open = async () => {
      current += 1;
      const mine = current;
      const link = fromQuery(window.location.search);
      if (!link) {
        stop();
        document.title = HOME_TITLE;
        setView(readView(window.location.search));
        setEditing(false);
        setRun(null);
        return;
      }
      try {
        const [origins, destinations] = await Promise.all([resolvePlaces(link.originCodes), resolvePlaces(link.destinationCodes)]);
        if (mine !== current) return;
        const linked = { ...link.search, origins, destinations };
        if (validate(linked)) setSearch(linked);
        else start(linked, { push: false });
      } catch {
        // The form still works; the traveller can type the places again.
      }
    };
    open();
    window.addEventListener('popstate', open);
    return () => { current = -1; window.removeEventListener('popstate', open); };
  }, [start, stop]);

  return (
    <>
      <header className={`top${run && !editing ? ' is-compact' : ''}`} ref={topRef}>
        <div className="wrap">
          <a className="brand" href="/">
            <img src="/favicon.svg" alt="" width="28" height="28" />FareCompare
          </a>
          {run && !editing ? (
            <div className="search-summary">
              <div>
                <h1>{placeList(target.origins)} to {placeList(target.destinations)}</h1>
                <p>{describeSearch(target)}</p>
              </div>
              <button type="button" className="secondary" aria-label="Change search" onClick={() => setEditing(true)}>
                Change<span className="not-phone">&nbsp;search</span>
              </button>
            </div>
          ) : (
            <>
              <h1>{run ? 'Change your search' : 'Find the cheapest day to fly'}</h1>
              <SearchForm search={search} onChange={setSearch} onSubmit={start} />
              {run && (
                <button type="button" className="link" onClick={() => { setSearch(target); setEditing(false); }}>Keep the search below</button>
              )}
            </>
          )}
        </div>
      </header>
      <main className="wrap" ref={mainRef} tabIndex={-1}>
        {run ? (
          <Results key={run.id} run={run} view={view} onShowDay={showDay}
            onRetry={() => start(run.search, { push: false })} />
        ) : (
          <div className="home">
            {recent.length > 0 && (
              <section aria-labelledby="recent-title">
                <h2 id="recent-title">Your recent searches</h2>
                <ul className="recent">
                  {recent.map((s) => (
                    <li key={toQuery(s)}>
                      <button type="button" onClick={() => {
                        const fresh = fromQuery(toQuery(s)).search; // moves dates that have passed
                        start({ ...fresh, origins: s.origins, destinations: s.destinations });
                      }}>
                        <strong>{placeList(s.origins)} to {placeList(s.destinations)}</strong>
                        <span>{dateRange(s.dateFrom, s.dateTo)}{s.trip === 'return' ? `, ${nightsLabel(s.nights)}` : ', one way'}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <section className="tips" aria-labelledby="tips-title">
              <h2 id="tips-title">Three ways to pay less</h2>
              <dl>
                <div><dt>Give a range of days</dt><dd>You will see the lowest fare for each day you could leave.</dd></div>
                <div><dt>Search a whole place</dt><dd>Type “Goa” for both its airports, “Kerala” for all four, or “Vietnam” for the country.</dd></div>
                <div><dt>Compare destinations</dt><dd>Add Bali, Phuket and Da Nang together and let the price decide.</dd></div>
              </dl>
            </section>
          </div>
        )}
      </main>
      <footer className="wrap">
        <p>Fares come from Kiwi.com in Indian rupees and can change until you book. You book and pay on Kiwi.com.</p>
      </footer>
    </>
  );
}
