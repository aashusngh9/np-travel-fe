# Architecture

A single page. `src/App.jsx` holds the search and its flights, `Results.jsx` the filters, sorting and page size. There is no router or state library.

## Files

| Path | What it does |
|---|---|
| `src/App.jsx` | Runs searches, and keeps the address bar in step so results can be shared |
| `src/components/SearchForm.jsx` | The form. Uses `PlaceField`, `DateField` and `Stepper` |
| `src/components/PlaceField.jsx` | Airport, city, state and country picker |
| `src/components/DateField.jsx` | Range of days to leave on |
| `src/components/FareStrip.jsx` | Lowest fare for each day |
| `src/components/Results.jsx` | Sorting, filters and the list. Uses `Filters` and `FlightRow` |
| `src/lib/api.js` | Every API call, and the messages shown when one fails |
| `src/lib/search.js` | Search rules, shareable links, filters, and merging results |
| `src/lib/dates.js`, `format.js`, `recent.js` | Dates, prices and durations, recent searches (kept in the browser) |
| `src/styles.css` | All styles; colours are at the top |

## How a search runs

1. The form is checked by `validate`, then the search is written to the address bar.
2. Two requests go out together: `/search` for the list, `/search/calendar` for the cheapest flight on
   each day. A search for one day skips the second.
3. `poolFlights` merges both into one list without duplicates. The fares by day and the list below are
   read from that same pool, so their prices always agree.
4. Pressing a day searches that day alone and adds the flights to the pool.

Opening a shared link does the same, after `/places` turns its codes back into names.

## Serving

- `Dockerfile` tests the site and builds the static files.
- `docker/Dockerfile` is the nginx image that runs on the server. It serves HTTPS when `DOMAIN` is set and
  a certificate is mounted, and HTTP otherwise.

The site calls `/api` on its own address, so one image works for any domain. To use an API elsewhere,
build with `VITE_API_BASE_URL`, and allow that address in `docker/headers.conf`.
