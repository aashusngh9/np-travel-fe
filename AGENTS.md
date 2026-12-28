# FareCompare website

React 19 and Vite, served by nginx. The API is in the `airfare-app` repo, next to this one.

## Read first

| Before | Read |
|---|---|
| Any change in behaviour | `../airfare-app/docs/product-spec.md`. It decides what is correct, for both repos |
| Changing how something works | [docs/architecture.md](docs/architecture.md), `../airfare-app/docs/decisions.md` |
| Changing how something looks or reads | [docs/design.md](docs/design.md) |
| Using or changing an API field | `../airfare-app/docs/api.md` |

If `../airfare-app` is missing, ask for it. Do not guess the rules.

## Commands

```bash
npm install
npm test
npm run build
npm run dev      # http://localhost:5173, needs the API on port 8081
```

## Rules

- If a request goes against the spec, or touches its "Questions for the owner", ask before writing code.
- Change the spec, code and test together. Give a new rule an ID and name its test in the spec.
- A fare shown for a day must be in the list. Both read from `poolFlights`; do not give them separate data.
- A failed request must never look like "no flights found".
- Links people have shared must keep working (`toQuery`, `fromQuery`).
- Logic goes in `src/lib/`, without React. Every API call goes in `src/lib/api.js`.
- Ask before adding a dependency. Load nothing from other sites: the headers in `docker/headers.conf` block it.
- Leave `legacy/` alone. Do not copy from it.

## Done means

1. `npm test` and `npm run build` pass, with a test for each new rule.
2. You looked at it in a browser at 360 and 1280 px, with no console errors.
3. The spec, `docs/` and README still tell the truth.
4. You said what you did not check.
