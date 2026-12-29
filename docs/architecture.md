# Architecture

A single page. `src/App.jsx` holds the search and its flights, `Results.jsx` the filters and the chosen day. There is no router or state library.

## Files

| Path | What it does |
|---|---|
| `src/App.jsx` | Runs searches, and keeps the address bar in step so results can be shared |
| `src/components/SearchForm.jsx` | The form. Uses `PlaceField`, `DateField` and `Stepper` |
| `src/components/PlaceField.jsx` | Airport, city, state and country picker |
| `src/components/DateField.jsx` | Range of days to leave on |
| `src/components/Results.jsx` | The answer, and which layout to show. Uses `Filters` |
| `src/components/FareCalendar.jsx` | Lowest fare for each day. Only on the calendar page, `?view=days` |
| `src/components/DayFlights.jsx` | One day's flights: sorting and page size. Uses `FlightRow` |
| `src/components/FlightFirst.jsx` | The normal page for a range of days: flights with their cheapest days |
| `src/lib/api.js` | Every API call, and the messages shown when one fails |
| `src/lib/search.js` | Search rules, shareable links, filters, and merging results |
| `src/lib/trips.js` | Grouping flights by day and by way out, trips worth comparing, days of the calendar |
| `src/lib/dates.js`, `format.js`, `recent.js` | Dates, prices and durations, recent searches (kept in the browser) |
| `src/styles.css` | All styles; colours are at the top |

## How a search runs

1. The form is checked by `validate`, then the search is written to the address bar.
2. `/search/calendar` brings the lowest fare and a few flights for every day. It is asked with `quick` first. When no
   day in the reply was checked, those rough fares are shown (`run.refining`) and it is asked again without `quick`.
   A one-day search calls `/search` instead.
3. The normal page shows what step 2 found. On the calendar page (`&view=days`) the cheapest day opens once
   fares are checked, and `/search` for that day alone brings the rest of its flights. Opening another day does the
   same. Days already loaded are not asked for again.
4. `poolFlights` puts everything in one list without duplicates. The heading, the fares by day and the
   flights are read from that pool after the same filters, so their prices always agree.

`readView` reads the page to show from the address, and `toQuery` keeps it there.

Opening a shared link does the same, after `/places` turns its codes back into names.

## Serving

- `Dockerfile` tests the site and builds the static files.
- `docker/Dockerfile` is the nginx image that runs on the server. It serves HTTPS when `DOMAIN` is set and
  a certificate is mounted, and HTTP otherwise.

The site calls `/api` on its own address, so one image works for any domain. To use an API elsewhere,
build with `VITE_API_BASE_URL`, and allow that address in `docker/headers.conf`.
