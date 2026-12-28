import { useCallback, useEffect, useRef, useState } from 'react';
import Results from './components/Results';
import SearchForm from './components/SearchForm';
import { cheapestByDay, resolvePlaces, searchFlights } from './lib/api';
import { dateRange } from './lib/dates';
import { nightsLabel, placeList } from './lib/format';
import { readRecent, saveRecent } from './lib/recent';
import { defaultSearch, fromQuery, poolFlights, toQuery, toRequest, validate } from './lib/search';

const HOME_TITLE = document.title;

export default function App() {
  const [search, setSearch] = useState(defaultSearch);
  const [run, setRun] = useState(null); // the search on screen, kept apart from edits in the form
  const [recent, setRecent] = useState(readRecent);
  const flightsAbort = useRef(null);
  const calendarAbort = useRef(null);
  const resultsRef = useRef(null);
  const runId = useRef(0);

  const loadFlights = useCallback(async (target, day) => {
    flightsAbort.current?.abort();
    const abort = new AbortController();
    flightsAbort.current = abort;
    setRun((r) => ({ ...r, day, status: 'loading', error: null }));
    const body = toRequest(target);
    if (day) Object.assign(body, { dateFrom: day, dateTo: day });
    try {
      const flights = await searchFlights(body, abort.signal);
      setRun((r) => ({ ...r, pool: poolFlights(r.pool, flights), status: 'done' }));
    } catch (error) {
      if (error.name !== 'AbortError') setRun((r) => ({ ...r, status: 'failed', error: error.message }));
    }
  }, []);

  const loadCalendar = useCallback(async (target) => {
    calendarAbort.current?.abort();
    if (target.dateFrom === target.dateTo) return;
    const abort = new AbortController();
    calendarAbort.current = abort;
    try {
      const days = await cheapestByDay(toRequest(target), abort.signal);
      setRun((r) => ({ ...r, pool: poolFlights(r.pool, days.map((d) => d.flight)), calendar: 'done' }));
    } catch (error) {
      if (error.name !== 'AbortError') setRun((r) => ({ ...r, calendar: 'failed' }));
    }
  }, []);

  const start = useCallback((target, { push = true } = {}) => {
    const query = toQuery(target);
    if (push && query !== window.location.search) window.history.pushState(null, '', query);
    document.title = `${placeList(target.origins)} to ${placeList(target.destinations)} | FareCompare`;
    saveRecent(target);
    setRecent(readRecent());
    setSearch(target);
    runId.current += 1;
    setRun({
      id: runId.current, search: target, pool: [], status: 'loading',
      calendar: target.dateFrom === target.dateTo ? 'done' : 'loading',
    });
    loadFlights(target, null);
    loadCalendar(target);
    requestAnimationFrame(() => resultsRef.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' }));
  }, [loadFlights, loadCalendar]);

  // Open shared links, and follow the browser's back and forward buttons.
  useEffect(() => {
    let current = 0;
    const open = async () => {
      current += 1;
      const mine = current;
      const link = fromQuery(window.location.search);
      if (!link) {
        flightsAbort.current?.abort();
        calendarAbort.current?.abort();
        document.title = HOME_TITLE;
        setRun(null);
        return;
      }
      try {
        const [origins, destinations] = await Promise.all([resolvePlaces(link.originCodes), resolvePlaces(link.destinationCodes)]);
        if (mine !== current) return;
        const target = { ...link.search, origins, destinations };
        if (validate(target)) setSearch(target);
        else start(target, { push: false });
      } catch {
        // The form still works; the traveller can type the places again.
      }
    };
    open();
    window.addEventListener('popstate', open);
    return () => { current = -1; window.removeEventListener('popstate', open); };
  }, [start]);

  return (
    <>
      <header className="top">
        <div className="wrap">
          <a className="brand" href="/">
            <img src="/favicon.svg" alt="" width="28" height="28" />FareCompare
          </a>
          <h1>Find the cheapest day to fly</h1>
          <SearchForm search={search} onChange={setSearch} onSubmit={start} busy={run?.status === 'loading'} />
        </div>
      </header>
      <main className="wrap" ref={resultsRef}>
        {run ? (
          <Results key={run.id} run={run} onSelectDay={(day) => loadFlights(run.search, day)}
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
