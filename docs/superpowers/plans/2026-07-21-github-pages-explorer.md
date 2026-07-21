# Public Safety Data Explorer — GitHub Pages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deploy the Oak Park traffic-stops explorer as a static site at `https://cjwesley.github.io/PublicSafetyDataExplorer`, auto-loading the full 116-column dataset from a committed 6.3 MB gzip, with every column exposed in the UI and unpopulated columns automatically suppressed.

**Architecture:** Vite + React 18 SPA at repo root. The existing `oak-park-stops-explorer.jsx` becomes `src/App.jsx`, with the solar math and decode/convert logic extracted to modules. A column registry (`src/columns.js`) claims every CSV column as a base row field, an extended dimension (stored columnar as Uint16 codes + string tables to bound memory), a detail field, or an explicit exclusion. GitHub Actions builds and deploys to Pages.

**Tech Stack:** Vite 6, React 18, Tailwind CSS v4 (`@tailwindcss/vite`), PapaParse, Recharts, Vitest, GitHub Actions (`actions/deploy-pages`), gh CLI.

## Global Constraints

- Vite `base: '/PublicSafetyDataExplorer/'` (repo name, exact case).
- Repo: public, `cjwesley/PublicSafetyDataExplorer`, default branch `main`.
- Node 20 in CI; local Node 24 is fine.
- "Populated" = non-blank string; `"Not applicable"` **counts as populated** (IDOT semantics).
- A dimension appears in the filter rail / pivot pickers / trends picker only if its populated count > 0 in the loaded file.
- No visitor data leaves the browser; site is fully static.
- The 87 MB source CSV lives at `data/OAK_PARK_TRAFFIC_STOPS_2004_2022_ENRICHED.csv` and IS committed (public ITSS data, user-approved).
- Existing visual design, 7 tabs, metrics, and pivot behavior are preserved.

---

### Task 1: Scaffold Vite app with the component ported verbatim

**Files:**
- Create: `package.json`, `vite.config.js`, `index.html`, `.gitignore`, `src/main.jsx`, `src/index.css`
- Move: `oak-park-stops-explorer.jsx` → `src/App.jsx` (git mv; content unchanged except nothing — imports already valid)
- Move: `OAK_PARK_TRAFFIC_STOPS_2004_2022_ENRICHED.csv` → `data/`

**Steps:**

- [ ] `npm init -y` equivalent package.json with deps react@18, react-dom@18, papaparse, recharts; dev deps vite, @vitejs/plugin-react, tailwindcss@4, @tailwindcss/vite, vitest. Scripts: `dev`, `build`, `preview`, `test: vitest run`, `pack-data: node scripts/pack-data.mjs`.
- [ ] `vite.config.js`: react + tailwindcss plugins, `base: '/PublicSafetyDataExplorer/'`, `test: { environment: 'node' }`.
- [ ] `index.html` with `<div id="root">` and module script `src/main.jsx`; title "Oak Park Traffic Stop Explorer".
- [ ] `src/index.css`: `@import "tailwindcss";`
- [ ] `src/main.jsx`: createRoot render `<App/>`, import index.css.
- [ ] `git mv` the jsx and csv; `.gitignore`: node_modules, dist.
- [ ] `npm install`, `npm run build` → succeeds; `npm run dev` + browser check: upload screen renders, drag-dropping `data/*.csv` loads the dashboard.
- [ ] Commit: `feat: scaffold Vite app around existing explorer`.

### Task 2: Data packaging script + committed gzip

**Files:**
- Create: `scripts/pack-data.mjs`, `public/data/stops.csv.gz`

**Steps:**

- [ ] `scripts/pack-data.mjs`:

```js
import { createReadStream, createWriteStream, mkdirSync, statSync } from "node:fs";
import { createGzip } from "node:zlib";
import { pipeline } from "node:stream/promises";

const SRC = "data/OAK_PARK_TRAFFIC_STOPS_2004_2022_ENRICHED.csv";
const OUT = "public/data/stops.csv.gz";
mkdirSync("public/data", { recursive: true });
await pipeline(createReadStream(SRC), createGzip({ level: 9 }), createWriteStream(OUT));
console.log(`${SRC} (${(statSync(SRC).size / 1e6).toFixed(1)} MB) -> ${OUT} (${(statSync(OUT).size / 1e6).toFixed(1)} MB)`);
```

- [ ] Run `npm run pack-data`; verify output ~6.3 MB.
- [ ] Verify round-trip: gunzip first line equals the CSV header (PowerShell or node one-liner).
- [ ] Commit CSV move + gz + script: `feat: pack full dataset as gzip for static serving`.

### Task 3: Extract solar.js and decode.js with tests (TDD)

**Files:**
- Create: `src/solar.js` (move `solarUTC`, `utcHoursToChi`, `solarForDate`, `toSec` from App.jsx)
- Create: `src/decode.js` (move decode maps `YN,M_SEX,M_RACE,M_REASON,M_MV,M_RESULT,RACE_STD,MAKE_ALIAS,OP_ZIPS,DOW,AGE_BANDS,MONTHS`, `fromEnriched`, `fromRaw`, `parseMaybe`, `dec`)
- Create: `src/solar.test.js`, `src/decode.test.js`
- Modify: `src/App.jsx` (delete moved code, import from modules)

**Tests (write first, watch fail, then move code):**

```js
// solar.test.js — ground truth from row 1 of the enriched CSV (2004-01-02)
import { solarForDate, toSec } from "./solar.js";
test("solar times match enriched CSV for 2004-01-02", () => {
  const s = solarForDate("2004-01-02");
  expect(s.dawn).toBe("06:47"); expect(s.rise).toBe("07:19");
  expect(s.set).toBe("16:31"); expect(s.dusk).toBe("17:03");
});
test("toSec", () => { expect(toSec("09:05:00")).toBe(9*3600+300); expect(toSec("")).toBeNull(); });

// decode.test.js
import { fromRaw, fromEnriched } from "./decode.js";
test("fromRaw decodes numeric codes and computes bands", () => {
  const r = fromRaw({ DateOfStop: "2015-06-15", TimeOfStop: "22:30:00", DriverRace: "2",
    DriverSex: "1", ReasonForStop: "1", TypeOfMovingViolation: "1", ResultOfStop: "1",
    DriversYearofBirth: "1990", BeatLocationOfStop: "O90", ZIP: "60302-1234", VehicleMake: "CHEVY",
    VehicleSearchConducted: "1", VehicleContrabandFound: "1", DurationOfStop: "15" });
  expect(r.race).toBe("Black or African American"); expect(r.raceStd).toBe("Black");
  expect(r.sex).toBe("Male"); expect(r.reason).toBe("Moving Violation");
  expect(r.age).toBe("25-34"); expect(r.beat).toBe("90"); expect(r.op).toBe("Yes");
  expect(r.make).toBe("Chevrolet"); expect(r.sc).toBe(true); expect(r.hit).toBe(true);
  expect(r.after).toBe("Yes"); // 22:30 in June is after sunset in Oak Park
});
test("fromEnriched passes through harmonized fields", () => {
  const r = fromEnriched({ StopYear: "2010", StopMonth: "3", StopDayOfWeek: "Wed", StopHour: "8",
    DateOfStop: "2010-03-10", driver_race: "White", search_conducted: "True", search_hit: "False",
    AfterSunset: "No", DriverFromOakPark: "Unknown" });
  expect(r.y).toBe(2010); expect(r.raceStd).toBe("White"); expect(r.sc).toBe(true); expect(r.hit).toBe(false);
});
```

- [ ] Write tests → `npx vitest run` fails (modules missing) → move code → tests pass.
- [ ] `npm run build` still succeeds; commit `refactor: extract solar and decode modules with tests`.

### Task 4: Column registry + columnar store + coverage (TDD)

**Files:**
- Create: `src/columns.js`, `src/columns.test.js`, `src/header-fixture.js` (the 116 column names, verbatim)

**Design (Produces — later tasks rely on these exact names):**

```js
// columns.js exports:
export const EXT_DIMS;         // [{k, src, label, group, get?, num?}] — extended dimensions
export const DETAIL_COLS;      // [{k, src, label}] — record-detail-only pooled columns (CivilDawn, Sunrise, CivilDusk, record_ref)
export const EXCLUDED;         // {colName: reason} — every column not otherwise claimed
export const BASE_CLAIMS;      // [colName] — columns consumed by fromEnriched/fromRaw base row fields
export function durBand(v);    // "" | "0-5" | "6-10" | "11-15" | "16-30" | "31-60" | "61-180" | "Entry error"
export function vehAgeBand(v); // "" | "0-2" | "3-5" | "6-10" | "11-15" | "16-25" | "26+"
export class ColumnStore;      // addRow(rawRecord, convRow), finalize(), get(k, i) -> string, coverage(k) -> {n, y0, y1}, populated() -> Set<k>
```

`ColumnStore`: per dim, a value table `["", ...uniques]` (Map value→code) and a growing code array; `finalize()` converts arrays to `Uint16Array`. If uniques exceed 65534, further values collapse to code for `"Other (overflow)"`. `addRow` also tracks per-dim populated count and min/max year (from `convRow.y`). Values are normalized with `const norm = v => { const s = String(v ?? "").trim(); return YN[s] ?? s; }` so raw coded files decode Yes/No/NA. Default extractor `r => r[src]`; custom `get(raw, conv)` for: `durBand` (from DurationOfStop), `vehAgeBand` (enriched `VehicleAgeAtStop`, raw computed `StopYear-VehicleYear` when plausible 0–90), `zip` (enriched `DriverZipClean`, raw falls back to conv-normalized zip), `vehYear` (`VehicleYear`, num).

**EXT_DIMS enumeration (group → dims):**
- *Stop basics:* durBand(DurationOfStop, "Duration band (min)"), roadway(TypeOfRoadway), outcome(outcome, "Outcome (harmonized)")
- *Vehicle:* vehYear(VehicleYear, num), vehAgeBand(VehicleAgeAtStop)
- *Driver:* zip(DriverZipClean, "Driver home ZIP", cap 20)
- *Searches — legacy 2004–11:* SearchConducted→"Search conducted (legacy)", VehicleSearchType, DriverSearchType, PassengersSearchType, Passenger1SearchType…Passenger6SearchType, ContrabandFound→"Contraband found (legacy)", DrugsFound, AlcoholFound, ParaphernaliaFound, WeaponFound, StolenPropertyFound, OtherContrabandFound, DrugQuantity
- *Consent 2007–11:* ConsentSearchRequested→"Consent requested (legacy)", WasConsentGranted, WasConsentSearchPerformed, WasConsentContrabandFound, ConsentDrugsFound, ConsentAlcoholFound, ConsentParaphernaliaFound, ConsentWeaponFound, ConsentStolenPropertyFound, ConsentOtherContrabandFound, ConsentDrugQuantity
- *Searches — modern 2012+:* VehicleConsentSearchRequested, VehicleConsentGiven, VehicleSearchConducted, VehicleSearchConductedBy, VehicleContrabandFound, VehicleDrugsFound, VehicleDrugParaphernaliaFound, VehicleAlcoholFound, VehicleWeaponFound, VehicleStolenPropertyFound, VehicleOtherContrabandFound, VehicleDrugAmount, DriverConsentSearchRequested, DriverConsentGiven, DriverSearchConducted, DriverSearchConductedBy, PassengerConsentSearchRequested, PassengerConsentGiven, PassengerSearchConducted, PassengerSearchConductedBy, DriverPassengerContrabandFound, DriverPassengerDrugsFound, DriverPassengerDrugParaphernaliaFound, DriverPassengerAlcoholFound, DriverPassengerWeaponFound, DriverPassengerStolenPropertyFound, DriverPassengerOtherContrabandFound, DriverPassengerDrugAmount, consent_search_conducted→"Consent search conducted (harmonized)"
- *Police dog 2012+:* PoliceDogPerformSniffOfVehicle, PoliceDogAlertIfSniffed, PoliceDogVehicleSearched, PoliceDogContrabandFound, PoliceDogDrugsFound, PoliceDogDrugParaphernaliaFound, PoliceDogAlcoholFound, PoliceDogWeaponFound, PoliceDogStolenPropertyFound, PoliceDogOtherContrabandFound, PoliceDogDrugAmount, dog_search_conducted, dog_search_hit

**EXCLUDED (with reasons):** id, year, record_ref? (record_ref → DETAIL), AgencyCode/AgencyName/agency_id (constant/empty), DateOfStop/TimeOfStop/StopYear/StopMonth/StopMonthName/StopDayOfWeek/StopHour/StopDateTime (base row), ZIP raw & BeatLocationOfStop raw & VehicleMake raw (superseded by cleaned), DriversYearofBirth/DriverAge (represented by DriverAgeBand), DriverSex/DriverRace/driver_race/DriverAgeBand/ReasonForStop/TypeOfMovingViolation/ResultOfStop/VehicleMakeClean/Beat/DriverFromOakPark/AfterSunset/LightCondition/Sunset (base row), search_conducted/search_hit/consent_search_requested/dog_sniff (base row flags), DurationOfStop/VehicleYear/VehicleAgeAtStop/DriverZipClean/TypeOfRoadway/outcome (consumed by ext dims — claim via EXT src). CivilDawn/Sunrise/CivilDusk (DETAIL). id excluded (unique identifier, no analytic value, memory cost).

**Tests (write first):**
- Registry integrity: every name in header fixture is claimed exactly once across BASE_CLAIMS ∪ EXT_DIMS[].src ∪ DETAIL_COLS[].src ∪ keys(EXCLUDED); no unknown names.
- `durBand`: (""→"", 0→"0-5", 5→"0-5", 6→"6-10", 15→"11-15", 30→"16-30", 60→"31-60", 180→"61-180", -25→"Entry error", 8116→"Entry error").
- `ColumnStore`: add 3 rows, finalize; `get` returns values; blank rows don't count toward coverage; `"Not applicable"` does; coverage year range tracks conv.y; `populated()` omits an all-blank dim.
- YN normalization: raw "1" stores "Yes".

- [ ] Tests → fail → implement → pass → commit `feat: column registry with columnar store and coverage`.

### Task 5: Wire registry into the app UI

**Files:**
- Modify: `src/App.jsx`

**Changes:**

- [ ] `loadFile`: create `const store = new ColumnStore()`; in chunk loop after `conv(r)` succeeds: `store.addRow(r, c); c.i = out.length;` then push. On complete: `store.finalize(); setCols(store)` (new state).
- [ ] Generalize `dval(d, r, cols)`: ext dims (`d.ext`) read `cols.get(d.k, r.i)`, returning "—" for blank. Thread `cols` through `filtered` deps, `optionCounts`, `topCounts`, `buildPivot`, `orderedKeys`, Trends, Darkness (unchanged semantics for base dims).
- [ ] Build `allDims = [...DIMS, ...EXT_DIMS.filter(d => cols.populated().has(d.k))]`; coverage badge: for ext dims where `y0 > yearBounds[0] || y1 < yearBounds[1]`, label suffix ` · ${y0}–${y1}`.
- [ ] Filter rail: render base dims under current behavior, then populated ext dims grouped into collapsible group sections (group header toggles; per-dim collapse as today). FILTER_KEYS becomes dynamic: base FILTER_KEYS + populated ext keys.
- [ ] Explore/Trends pickers: `<Sel>` gains `groups` support via `<optgroup>` — base dims under "Core", ext dims under their registry group.
- [ ] Records tab: each row gets an expand toggle (▸) revealing a detail grid of all populated ext-dim values + DETAIL_COLS (dawn/sunrise/dusk, record_ref) for that record.
- [ ] Manual verification (dev server + browser): load full CSV via drag-drop; confirm ~60 new dims appear grouped, era badges correct (e.g., Duration band "2007–2022", TypeOfRoadway "2004–2006"), pivot on VehicleSearchConducted × raceStd works, filters on ext dims filter all tabs, record expansion shows detail.
- [ ] Suppression check: upload a tiny CSV missing modern columns → modern groups absent from rail and pickers.
- [ ] Commit `feat: expose all columns as grouped, auto-suppressed dimensions`.

### Task 6: Auto-load the gzipped dataset (TDD for helper)

**Files:**
- Create: `src/load.js`, `src/load.test.js`
- Modify: `src/App.jsx`

```js
// load.js
export async function fetchDataBlob(url) {
  if (typeof DecompressionStream === "undefined") throw new Error("DecompressionStream unavailable");
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const ds = new DecompressionStream("gzip");
  return await new Response(res.body.pipeThrough(ds)).blob();
}
```

- [ ] Test: gzip a small CSV string with node:zlib `gzipSync`, mock `fetch` returning `new Response(buf)`; assert `await (await fetchDataBlob(u)).text()` round-trips. Also: non-OK response rejects.
- [ ] App integration: `useEffect` on mount (once): set `auto: 'fetching'`; `fetchDataBlob(import.meta.env.BASE_URL + "data/stops.csv.gz")` → `loadFile(new File([blob], "OAK_PARK_TRAFFIC_STOPS_2004_2022_ENRICHED.csv"))`; catch → `auto: 'failed'`.
- [ ] LoadScreen states: while fetching/parsing show "Loading the Oak Park dataset (6 MB)…" + existing progress bar; on failure show the upload UI plus note "Automatic download failed — you can still load a CSV manually." Keep drag-drop always available after failure; "Load different file" unchanged.
- [ ] Browser verify on `npm run preview` (BASE path matters): page auto-loads to dashboard with no interaction; DevTools network shows stops.csv.gz ~6.3 MB.
- [ ] Commit `feat: auto-load gzipped dataset from repo`.

### Task 7: README, CI deploy, repo creation, go live

**Files:**
- Create: `README.md`, `.github/workflows/deploy.yml`

```yaml
name: Deploy to GitHub Pages
on: { push: { branches: [main] }, workflow_dispatch: {} }
permissions: { contents: read, pages: write, id-token: write }
concurrency: { group: pages, cancel-in-progress: true }
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: npm }
      - run: npm ci
      - run: npm test
      - run: npm run build
      - uses: actions/upload-pages-artifact@v3
        with: { path: dist }
  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment: { name: github-pages, url: "${{ steps.deployment.outputs.page_url }}" }
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

- [ ] README: what the site is, live URL, data source/provenance (ITSS, agency 13014), pointer to DATA_DICTIONARY.md, local dev commands, `npm run pack-data` regeneration note, privacy note (all client-side).
- [ ] `npm test && npm run build` green locally.
- [ ] `gh repo create PublicSafetyDataExplorer --public --source . --push` (push includes the 87 MB CSV; expect a size warning, not an error).
- [ ] Enable workflow-based Pages: `gh api -X POST repos/cjwesley/PublicSafetyDataExplorer/pages -f build_type=workflow` (fall back to PUT if already exists).
- [ ] Watch the Actions run to success: `gh run watch`.
- [ ] Live smoke test in browser: `https://cjwesley.github.io/PublicSafetyDataExplorer/` auto-loads the dashboard; spot-check one pivot and one ext-dim filter.
- [ ] Commit any fixes; final state pushed.

## Self-Review Notes

- Spec coverage: repo layout (T1–T2), data pipeline (T2), load flow + fallbacks (T6), registry/suppression/badges/grouped rail/detail view (T4–T5), string-pool memory bound (T4 columnar Uint16 — stronger than spec's Map pooling), deploy (T7), tests (T3, T4, T6), README (T7). Deviation from spec: `id` is excluded from the in-browser model (unique per row; columnar pooling can't bound it) — `record_ref` kept as the visible identifier in record detail. Spec's "string pool" realized as code tables, same intent.
- No placeholders; exact names in Interfaces blocks; `dval(d, r, cols)` signature consistent across T5 consumers.
