# Public Safety Data Explorer — Oak Park Traffic Stops

**Live site: https://cjwesley.github.io/PublicSafetyDataExplorer/**

An interactive, entirely client-side explorer for 19 years of Oak Park (IL) Police
traffic stop records — 142,262 stops, 2004–2022, reported under the Illinois
Traffic and Pedestrian Stop Study (ITSS, IDOT agency code 13014).

The page auto-loads the full 116-column dataset (shipped as a 6 MB gzip,
decompressed in your browser). Nothing you do on the site is sent anywhere:
filtering, pivoting, and exports all run locally.

## What you can do

- **Overview** — stop volume by year, day/night split, race and outcome mix
- **Explore** — pivot any two of ~90 dimensions with nine metrics (counts,
  shares, search rate, hit rate, citation rate, average duration…)
- **Trends** — any dimension over time, as counts or shares
- **Darkness** — daylight vs after-sunset composition, including a rough
  veil-of-darkness (intertwilight window) cut
- **Beats / Records / Field notes** — beat counts, row-level records with a
  full-field detail view, and the dataset's honest caveats

Dimensions appear only when the loaded file actually has data for them, and
era-limited fields (the ITSS form changed in 2007, 2010, and 2012) carry a
year-range badge computed from the data itself. You can also drag-and-drop a
different ITSS CSV — enriched extracts load as-is; raw coded exports are
decoded and solar-enriched in the browser.

## Data

- `data/OAK_PARK_TRAFFIC_STOPS_2004_2022_ENRICHED.csv` — the full source
  (87 MB, 116 columns). Provenance and every column definition, including known
  limitations, are documented in [DATA_DICTIONARY.md](DATA_DICTIONARY.md).
- `public/data/stops.csv.gz` — the same file, gzipped for the site. Regenerate
  after changing the source with `npm run pack-data`.

The data is officer-reported public data published annually by IDOT. Race is
officer-perceived; ZIP is the driver's *home* ZIP; no street addresses exist in
ITSS (beat codes only). Read the Field Notes tab (or the data dictionary)
before drawing conclusions.

## Development

```bash
npm install
npm run dev        # local dev server
npm test           # vitest unit tests
npm run build      # production build (dist/)
npm run pack-data  # regenerate public/data/stops.csv.gz from data/
```

The site is served by GitHub Pages from the `gh-pages` branch. To deploy:
build (`npm run build`), then publish the `dist/` folder to `gh-pages`.
An Actions workflow that automates this on every push exists locally
(`.github/workflows/deploy.yml`) and can be committed once the pushing
token has the `workflow` scope (`gh auth refresh -s workflow`).
