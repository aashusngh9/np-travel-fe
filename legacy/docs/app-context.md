# Airfare App — Context Reference

> **Out of date.** Describes the site before December 2026. See [docs/architecture.md](../../docs/architecture.md) for the current one.

> Use this document as context when making changes to this codebase. It describes the app's purpose, architecture, data contracts, component structure, and deployment setup.

---

## Overview

**airfare-app** is a React 18 SPA for comparing international flight fares. Users select multiple origin airports, destination cities, date ranges, and layover limits — then see ranked results with expandable route details and direct booking links.

- **Domain**: [farecompare.site](https://farecompare.site)
- **Hosting**: AWS EC2 `eu-north-1` (13.62.28.33), Docker container
- **Backend**: Separate service running on the same host at `:8081` — this repo contains only the frontend
- **Stack**: React 18, Bootstrap 5, Tailwind CSS, NGINX, Docker, Let's Encrypt TLS

---

## Repository Structure

```
airfare-app/
├── src/
│   ├── index.js                  # React 18 DOM mount; bootstraps Bootstrap CSS
│   ├── App.js                    # Root component; owns flightData state; calls /search
│   ├── App.test.js
│   ├── index.css                 # Global font/touch-action resets
│   ├── SearchForm.css            # Autosuggest dropdown & tag styles
│   └── components/
│       ├── SearchForm.js         # Search form (origins, destinations, dates, filters)
│       └── FlightResults.js      # Expandable result cards with booking links
├── public/
│   ├── index.html                # HTML shell with <div id="root"> mount point
│   └── manifest.json             # PWA manifest
├── docs/
│   ├── infrastructure.md         # EC2 / DNS / cert setup reference
│   └── app-context.md            # ← this file
├── Dockerfile                    # Multi-stage: node:18-alpine build → nginx:alpine serve
├── nginx.conf                    # HTTP→HTTPS redirect; SPA fallback; TLS config
├── build.sh                      # Local: build Docker image, scp to EC2
├── deploy.sh                     # EC2: load image, restart container
├── certbot-setup.sh              # EC2: one-time Let's Encrypt setup + cron renewal
├── postcss.config.js             # Tailwind + autoprefixer
└── package.json
```

---

## Component Tree

```
App
├── SearchForm          — all search inputs; emits onSearch(params)
│   ├── Origins         — multi-select airports (autosuggest /airports/autosuggest)
│   ├── Destinations    — multi-select cities (autosuggest /autosuggest)
│   ├── DateFrom        — react-datepicker departure date
│   ├── DateTo          — react-datepicker return date
│   ├── MaxStops        — number input (0 = direct flights only)
│   ├── ReturnToggle    — checkbox; shows Nights input when checked
│   └── Nights          — number input; only rendered for return trips
└── FlightResults       — receives flightData[]; renders one card per result
    └── FlightResult    — accordion card; toggles expanded route details
        ├── Header      — airline · route · price (₹)
        ├── Body        — departure/arrival times · layover count · Book Now link
        └── Routes      — per-leg details for onward (isReturn=0) and return (isReturn=1)
```

---

## State Management

All state is local React (`useState`, `useCallback`, `useRef`) — no Redux or external store.

| Component | State | Purpose |
|-----------|-------|---------|
| `App` | `flightData[]` | Current search results |
| `SearchForm` | `origins[]`, `destinations[]` | Selected multi-value tags |
| `SearchForm` | `dateFrom`, `dateTo`, `nights`, `maxStops` | Form field values |
| `SearchForm` | `originValue`, `destValue` | Autosuggest input text |
| `SearchForm` | `originSuggestions[]`, `destSuggestions[]` | Dropdown lists |
| `SearchForm` | `isLoading` | Disables submit during API call |
| `FlightResults` | `expandedId` | Which card is expanded |

Autosuggest calls are debounced 300 ms via `useRef` timer; minimum 3 characters triggers a fetch.

---

## API Contract

The frontend calls a backend at the URL from `process.env.REACT_APP_API_BASE_URL` (injected at Docker build time). All endpoints are relative to that base URL.

### `GET /airports/autosuggest?search_text=<query>`

Returns origin airport suggestions when the user types in the Origins field.

**Response** (array of suggestion objects — structure inferred from `react-autosuggest` usage):
```json
[{ "name": "London Heathrow", "code": "LHR", ... }]
```

### `GET /autosuggest?search_text=<query>`

Returns destination city/airport suggestions.

### `POST /search`

Submits a flight search. Called from `App.handleSearch()`.

**Request body:**
```json
{
  "origins":      ["LHR", "LGW"],
  "destinations": ["JFK"],
  "dateFrom":     "2026-06-01",
  "dateTo":       "2026-06-15",
  "nights":       7,
  "maxStops":     1
}
```

- `nights`: duration of stay for return trips; `0` for one-way
- `maxStops`: `0` = direct only; `1` = up to one layover; etc.

**Response** (array of flight result objects):
```json
[
  {
    "id": 123,
    "airline": "British Airways",
    "origin_city": "London",
    "destination_city": "New York",
    "destination_country": "United States",
    "price": 45000,
    "date": "2026-06-01",
    "departure_time": "09:00",
    "arrival_time": "12:30",
    "link": "https://booking-partner.com/...",
    "routes": [
      {
        "id": 1,
        "isReturn": 0,
        "cityFrom": "London",
        "cityTo": "New York",
        "airline": "British Airways",
        "local_departure_date": "2026-06-01",
        "local_departure": "09:00",
        "local_arrival": "12:30"
      }
    ]
  }
]
```

- `price` is in INR (₹)
- `airline` may be a `string` or `string[]` (multi-leg flights)
- `routes[].isReturn`: `0` = outbound leg, `1` = return leg

---

## Environment Variables

| Variable | Where set | Purpose |
|----------|-----------|---------|
| `REACT_APP_API_BASE_URL` | Docker `--build-arg` → `ENV` | Backend API base URL (e.g. `https://farecompare.site:8081`) |
| `NODE_OPTIONS` | `package.json` scripts | `--openssl-legacy-provider` for Node 18 + react-scripts 5 compatibility |

No `.env` file is committed. The API URL is baked into the static build at image-build time.

---

## Key Dependencies

| Package | Version | Role |
|---------|---------|------|
| `react` | 18.3.1 | UI framework |
| `react-dom` | 18.3.1 | DOM rendering |
| `react-scripts` | 5.0.1 | CRA build tooling |
| `bootstrap` | 5.3.3 | CSS utility classes |
| `react-bootstrap` | 2.10.5 | Bootstrap React components |
| `react-autosuggest` | 10.1.0 | Autocomplete inputs |
| `react-datepicker` | 7.4.0 | Date pickers |
| `moment` | 2.30.1 | Date formatting |
| `tailwindcss` | 3.4.13 | Additional utility classes (dev) |

Both Bootstrap and Tailwind are active simultaneously. Bootstrap covers layout/components; Tailwind fills gaps with utility classes.

---

## Build & Deployment Pipeline

### Local → EC2

```
1. bash build.sh
   └─ docker build --platform linux/amd64
      --build-arg REACT_APP_API_BASE_URL=https://farecompare.site:8081
   └─ docker save → airfare-fe.tar
   └─ scp tar + deploy.sh → EC2 (~/)

2. SSH into EC2, then: bash ~/deploy.sh
   └─ docker load < airfare-fe.tar
   └─ docker stop/rm old container
   └─ docker run -d -p 80:80 -p 443:443
      -v /etc/letsencrypt:/etc/letsencrypt:ro
      --restart unless-stopped airfare-fe
```

SSH key: `/Users/singhas/projects/personal/aws/default.pem`  
EC2 host: `ec2-user@ec2-13-62-28-33.eu-north-1.compute.amazonaws.com`

### Docker Image

- **Stage 1** (`node:18-alpine`): installs deps, runs `npm run build`, outputs `/app/build`
- **Stage 2** (`nginx:alpine`): copies `nginx.conf` + compiled build, exposes 80/443

### NGINX Routing

- `farecompare.site:80` → redirect to HTTPS
- `www.farecompare.site:443` → redirect to apex domain
- `farecompare.site:443` → serve SPA; `try_files $uri /index.html` handles client-side routing

### TLS Certificates

Let's Encrypt via certbot. Certs live at `/etc/letsencrypt/live/farecompare.site/` on the EC2 host and are bind-mounted read-only into the container. Auto-renewal cron runs daily at 03:00 and uses pre/post hooks to stop and restart the container around the renewal.

---

## Infrastructure

| Resource | Detail |
|----------|--------|
| Cloud | AWS EC2 `t3.micro` (or similar), region `eu-north-1` |
| Public IP | `13.62.28.33` |
| DNS Provider | Hostinger |
| DNS A record | `@` → `13.62.28.33` (TTL 14400) |
| DNS CNAME | `www` → `farecompare.site` (TTL 300) |
| Open ports | 22 (SSH), 80 (HTTP), 443 (HTTPS), 8081 (backend API) |

See [infrastructure.md](infrastructure.md) for full EC2 setup steps.

---

## Common Tasks

### Add a new search filter
1. Add state + input element to `SearchForm.js`
2. Include the new field in the `params` object passed to `onSearch()`
3. Update the request body schema in this document

### Change the API base URL
Update the `--build-arg` value in `build.sh`:
```bash
--build-arg REACT_APP_API_BASE_URL='https://new-url:port'
```

### Add a new page / route
Install `react-router-dom`, wrap `<App>` in `<BrowserRouter>`, add `<Routes>`. NGINX `try_files` already handles client-side routing correctly.

### Styling conventions
- Bootstrap 5 classes for layout, buttons, cards, badges
- Tailwind utility classes for one-off spacing/color overrides
- Component-specific overrides in `SearchForm.css` or inline styles

### Running locally
```bash
npm install
REACT_APP_API_BASE_URL=http://localhost:8081 npm start
```
Uses `NODE_OPTIONS=--openssl-legacy-provider` automatically via the `start` script.
