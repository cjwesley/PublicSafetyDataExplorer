# Public Safety Data Explorer — GitHub Pages Design

**Date:** 2026-07-21
**Status:** Approved by user
**Goal:** Turn `oak-park-stops-explorer.jsx` into a public webpage at `https://cjwesley.github.io/PublicSafetyDataExplorer`, auto-loading the full Oak Park traffic stops dataset, upgraded to expose all 116 columns with automatic UI suppression of unpopulated columns.

## Context

The repo contains:

- `oak-park-stops-explorer.jsx` — a self-contained React explorer (PapaParse + Recharts). Today it requires the visitor to upload an ITSS CSV; it compacts each row to ~25 fields and offers 7 tabs (Overview, Explore, Trends, Darkness, Beats, Records, Field notes), a filter rail, and a pivot engine.
- `OAK_PARK_TRAFFIC_STOPS_2004_2022_ENRICHED.csv` — 142,262 stops × 116 columns, 83.5 MB (gzips to 6.3 MB — measured).
- `DATA_DICTIONARY.md` — authoritative column documentation, including the three data eras (2004–06 legacy text, 2007–11 legacy coded, 2012–22 modern form).

User decisions:

1. The page pulls data from the repo on load (no visitor upload required, though upload remains as a fallback).
2. The app is upgraded to use **all** columns, with UI suppression for columns that have no data.
3. Full source CSV and data dictionary are committed to the public repo.
4. Repo name: `PublicSafetyDataExplorer` under the `cjwesley` account.

## Architecture

**Stack:** Vite + React 18 SPA at the repo root. Dependencies: `react`, `react-dom`, `papaparse`, `recharts`. Dev: `vitest`, `@vitejs/plugin-react`.

**Repo layout:**

```
/
├── index.html                  # Vite entry
├── package.json / vite.config.js
├── src/
│   ├── main.jsx                # mounts App
│   ├── App.jsx                 # ported explorer (from oak-park-stops-explorer.jsx)
│   ├── columns.js              # column registry (see below)
│   ├── decode.js               # glossary decode maps + row conversion + string pool
│   ├── solar.js                # NOAA solar calc (extracted from the JSX)
│   └── *.test.js               # vitest tests
├── public/data/stops.csv.gz    # gzipped full CSV (6.3 MB, committed)
├── scripts/pack-data.mjs       # regenerates stops.csv.gz from the source CSV
├── data/OAK_PARK_TRAFFIC_STOPS_2004_2022_ENRICHED.csv   # full source (87 MB)
├── DATA_DICTIONARY.md
├── README.md
├── docs/superpowers/specs|plans/
└── .github/workflows/deploy.yml
```

**Vite config:** `base: '/PublicSafetyDataExplorer/'` so assets resolve under the project-pages path.

## Data pipeline

- `scripts/pack-data.mjs` (run via `npm run pack-data`) reads the source CSV from `data/` and writes `public/data/stops.csv.gz` with zlib gzip (level 9). The .gz is committed so deploys don't need the 87 MB file processed in CI.
- **Load flow:** on mount, the app `fetch()`es `stops.csv.gz`, pipes `response.body` through native `DecompressionStream('gzip')`, materializes a `Blob`, and hands it to the existing PapaParse chunked loader (`Papa.parse(blob, {chunk…})`) — preserving the progress bar and both `enriched`/`raw` code paths.
- **Fallbacks:** if the fetch fails or `DecompressionStream` is unavailable, the app shows the existing upload screen with an explanatory note. The "Load different file" button continues to work for user-supplied ITSS CSVs.

## All-columns upgrade

**Column registry (`src/columns.js`):** every column from the data dictionary is declared with `{key, label, role, group, kind}` where:

- `role: 'dimension'` — categorical/bandable columns usable in the filter rail, pivot row/col pickers, and trends dimension picker. New dimensions beyond the current set include: `StopMonthName`, `DurationOfStop` (banded: 0–5, 6–10, 11–15, 16–30, 31–60, 61–180, entry-error), `VehicleYear`/`VehicleAgeAtStop` (banded), `TypeOfRoadway`, `DriverZipClean` (top-N + Other), legacy `SearchConducted`/`VehicleSearchType`/`DriverSearchType`/`PassengersSearchType`/`ContrabandFound` + per-type contraband flags, the `Consent…` block, the modern `Vehicle…`/`Driver…`/`Passenger…`/`DriverPassenger…`/`PoliceDog…` blocks including drug amounts, and harmonized `consent_search_conducted`, `dog_search_conducted`, `dog_search_hit`.
- `role: 'detail'` — identifier/free-text columns (e.g., `id`, `record_ref`, `VehicleMake` raw, `BeatLocationOfStop` raw, solar timestamps) shown only in an expandable per-record detail view on the Records tab.
- Rows keep a compact representation: dimension values stored per-row under short keys; a shared **string pool** (Map) interns repeated values during conversion to bound memory (142K × 116 would otherwise balloon).

**Coverage & suppression:** at load time compute, per dimension, the populated-row count and populated-year range ("populated" = non-blank; "Not applicable" counts as populated per IDOT semantics). A dimension is rendered in pickers/filter rail **only if populated count > 0** in the loaded file. Era-limited dimensions get a coverage badge (e.g., "2007–2011") derived from the observed year range, not hardcoded. The filter rail groups dimensions by registry `group` (Stop basics, Driver, Vehicle, Location & light, Searches — legacy, Searches — modern, Consent, Police dog, Contraband) with collapsible sections so ~60 dimensions stay navigable.

**Existing behavior preserved:** the 7 tabs, metrics list, pivot engine, year/hour range filters, and visual design are unchanged except where pickers now read from the registry.

## Deploy

`.github/workflows/deploy.yml`: on push to `main` → checkout, setup-node 20, `npm ci`, `npm test`, `npm run build`, upload `dist/` via `actions/upload-pages-artifact`, deploy with `actions/deploy-pages` (Pages "GitHub Actions" source). Repo created public via `gh repo create`; Pages build type set to `workflow` via `gh api`.

## Error handling

- Fetch/decompress failure → upload screen + note (no blank page).
- Unknown CSV shape → existing "doesn't look like an ITSS extract" error retained.
- Rows without a parsable year are skipped and counted (existing behavior).

## Testing

- Vitest: decode maps, duration/vehicle-age banding, string pool, registry integrity (every dictionary column claimed exactly once), coverage computation and suppression rule (a column absent from a synthetic CSV disappears from pickers).
- Manual: local `vite build && vite preview` checked in the browser before pushing; post-deploy smoke check of the live URL.

## Out of scope

- No slimmed dataset (full file compresses to 6.3 MB; unnecessary).
- No geo/heat map (no GPS in ITSS data — see Known Limitations in the dictionary).
- No server-side anything; the site is fully static.
