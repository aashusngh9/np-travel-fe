# Design

How the website looks and speaks. What it must do is in `docs/product-spec.md` in the `airfare-app` repo.

## Idea

The page answers one question: which day is cheapest? The heading gives the fare, and that day is the one yellow
button. The traveller picks a flight, then a day. The calendar page (`?view=days`) works the other way round.
Everything around it stays quiet. When adding something, ask whether it helps answer that question.

## Colours

Defined at the top of `src/styles.css`. Use the names. A few pale tints are written out where they are used.

| Name | Used for |
|---|---|
| `--sky`, `--sky-deep`, `--mist` | Header, chosen places, days close to the lowest fare, soft backgrounds |
| `--ink`, `--ink-soft` | Text, and text that matters less |
| `--marigold` | **Only** the search button, the cheapest day and, as a pale tint, warnings about a trip. If it is everywhere it means nothing |
| `--leaf`, `--leaf-pale` | The "Lowest fare" label |
| `--alert` | Errors in the form |
| `--rule`, `--field` | Lines, and borders of controls |

The site has a light theme only.

## Type

One family, Archivo, included in the build. Headings, codes and the brand are wider and heavier
(`font-stretch`), not a different font. Numbers that line up use `tabular-nums`.

## Layout

- Results are a plain list with dividers, not cards.
- The calendar and the day's flights are side by side above 960 px. Below it, the calendar comes first.
- Widths change at 1080, 960, 820 and 640 px. Check 360, 375 and 1280 px after a visual change.
- New buttons on phones are at least 40 px high. Two older ones are smaller (GAP-12 in the spec).
- Motion only answers something the visitor did, and is off under `prefers-reduced-motion`.

## Words

- Plain and short, in sentence case. Say what the visitor gets, not how it works.
- A button says what it does, and keeps that name everywhere: "Search flights", "Change search".
- An error says what happened and what to do next. It does not apologise.
- Dates read "Sun 7 Feb", ranges "3 Feb to 16 Feb", prices "₹7,360", durations "1h 20m". Use `src/lib/format.js`
  and `src/lib/dates.js`.
- "Leave between" is the range of days to leave on. Never call it travel dates, which suggests a return.

## Accessibility

- Every control has a visible or screen reader label, and works from the keyboard.
- Results, errors and loading are announced (`role="status"`, `role="alert"`).
- Colour is never the only sign: the cheapest day is also named in the heading.
