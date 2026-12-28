# FareCompare website

Search flights across a range of days and airports, and see the cheapest day to fly. React 19 and Vite,
served by nginx. The API is in the `airfare-app` repo.

## Develop

Node 22.12 or newer. Start the API on port 8081 first (see its README), then:

```bash
npm install
```

```bash
npm run dev
```

The site runs on http://localhost:5173 and passes `/api` to `http://localhost:8081`. Set `API_TARGET`
to use another address.

```bash
npm test
```

## Deploy

`deploy/release.sh` in the `airfare-app` repo builds and packages both apps. See its `docs/deploy.md`.

## Layout

```
src/        The site: App.jsx, components/, lib/ (no React in here), styles.css, test/
public/     Files served as they are
docker/     The nginx image that runs on the server
docs/       Documentation
AGENTS.md   Instructions for AI tools (CLAUDE.md points to it)
legacy/     Old scripts, settings and docs, kept for reference. Nothing here is used
```

[docs/architecture.md](docs/architecture.md) explains how the parts work together, and
[docs/design.md](docs/design.md) how the site looks and reads. What the product must do is in
`docs/product-spec.md` in the `airfare-app` repo.
