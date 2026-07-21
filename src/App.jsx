import { useState, useMemo, useRef, useEffect, useCallback } from "react";
import Papa from "papaparse";
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, Legend, Cell,
} from "recharts";

/* ────────────────────────────────────────────────────────────────────────────
   OAK PARK TRAFFIC STOP RECORD EXPLORER
   Loads the enriched ITSS extract (or a raw coded ITSS CSV, which it will
   decode + enrich in-browser, including solar/after-sunset calculation).
   No data leaves the browser. No storage APIs used.
──────────────────────────────────────────────────────────────────────────── */

/* ── design tokens: municipal-records surface, amber=daylight / indigo=dark ── */
const T = {
  paper: "#F6F4EE", panel: "#FFFFFF", ink: "#20242B", sub: "#6E6557",
  line: "#DAD4C8", faint: "#EFEBE1",
  amber: "#B96A1B", amberSoft: "#F2E3CE",
  indigo: "#37457F", indigoSoft: "#DDE1F0",
  oxide: "#9C3A2E", moss: "#5A6E4A",
};
const CAT_COLORS = ["#37457F", "#B96A1B", "#5A6E4A", "#9C3A2E", "#6B5B95", "#2E6E71", "#8A6D3B", "#555B63"];

/* ── glossary decode maps (ITSS_Field_Values) ── */
const YN = { "0": "Not applicable", "1": "Yes", "2": "No" };
const M_SEX = { "1": "Male", "2": "Female" };
const M_RACE = {
  "1": "White", "2": "Black or African American", "3": "American Indian or Alaska Native",
  "4": "Hispanic or Latino", "5": "Asian", "6": "Native Hawaiian or Other Pacific Islander",
  "African American": "Black or African American", "Caucasian": "White", "Hispanic": "Hispanic or Latino",
  "Asian/Pacific Islander": "Asian or Pacific Islander", "Native American/Alaskan": "American Indian or Alaska Native",
};
const M_REASON = { "1": "Moving Violation", "2": "Equipment", "3": "License Plate/Registration", "4": "Commercial Vehicle" };
const M_MV = {
  "0": "Not applicable", "1": "Speed", "2": "Lane Violation", "3": "Seat Belt",
  "4": "Traffic Sign or Signal", "5": "Follow too close", "6": "Other",
  "SeatBelt": "Seat Belt", "Follow too Close": "Follow too close",
};
const M_RESULT = { "1": "Citation", "2": "Written Warning", "3": "Verbal Warning", "Verbal Warning (stop card)": "Verbal Warning" };
const RACE_STD = {
  "White": "White", "Black or African American": "Black", "Hispanic or Latino": "Hispanic",
  "Asian": "Asian", "Asian or Pacific Islander": "Asian", "American Indian or Alaska Native": "Native American",
  "Native Hawaiian or Other Pacific Islander": "Native Hawaiian/Pacific Islander",
};
const MAKE_ALIAS = {
  CHEV: "Chevrolet", CHEVY: "Chevrolet", CHEY: "Chevrolet", CHEVORLET: "Chevrolet", CHEVEROLET: "Chevrolet", CHEVROLET: "Chevrolet",
  TOYT: "Toyota", TOYO: "Toyota", TOY: "Toyota", TOYOTA: "Toyota", HOND: "Honda", HONDA: "Honda", NISS: "Nissan", NISSAN: "Nissan",
  DODG: "Dodge", DODGE: "Dodge", RAM: "Ram", CHRY: "Chrysler", CHRYS: "Chrysler", CHRYSLER: "Chrysler",
  PLYM: "Plymouth", PLY: "Plymouth", PLYMOUTH: "Plymouth", PONT: "Pontiac", PONTIAC: "Pontiac",
  BUIC: "Buick", BUCIK: "Buick", BUICK: "Buick", OLDS: "Oldsmobile", OLDMOBILE: "Oldsmobile", OLDSMOBILE: "Oldsmobile",
  CADI: "Cadillac", CAD: "Cadillac", CADDY: "Cadillac", CADILAC: "Cadillac", CADILLAC: "Cadillac",
  GMC: "GMC", GM: "General Motors", "GENERAL MOTORS": "General Motors",
  MERCURY: "Mercury", MERC: "Mercury", MECURY: "Mercury", LINC: "Lincoln", LIN: "Lincoln", LINCOLN: "Lincoln", FORD: "Ford",
  HYUN: "Hyundai", HYUNDAI: "Hyundai", KIA: "Kia", DAEWOO: "Daewoo", MAZD: "Mazda", MAZDA: "Mazda",
  MITS: "Mitsubishi", MITSU: "Mitsubishi", MITSUBISHI: "Mitsubishi", SUBA: "Subaru", SUBARU: "Subaru",
  SUZI: "Suzuki", SUZU: "Suzuki", SUZUKI: "Suzuki", ISU: "Isuzu", ISUZ: "Isuzu", ISUZU: "Isuzu",
  ACUR: "Acura", ACURA: "Acura", INFI: "Infiniti", INFINITY: "Infiniti", INFINITI: "Infiniti",
  LEXU: "Lexus", LEXS: "Lexus", LEXUS: "Lexus", SCIO: "Scion", SCION: "Scion",
  VW: "Volkswagen", VOLK: "Volkswagen", VOLKS: "Volkswagen", VOLKSWAGON: "Volkswagen", VOLKSWAGEN: "Volkswagen",
  AUDI: "Audi", BMW: "BMW", PORS: "Porsche", PORSCHE: "Porsche",
  MERZ: "Mercedes-Benz", MERCEDES: "Mercedes-Benz", "MERCEDES BENZ": "Mercedes-Benz", "MERCEDES-BENZ": "Mercedes-Benz", BENZ: "Mercedes-Benz",
  VOLV: "Volvo", VOLVO: "Volvo", SAAB: "Saab", SAA: "Saab", JAGU: "Jaguar", JAGUAR: "Jaguar",
  LAND: "Land Rover", LNDR: "Land Rover", LANDROVER: "Land Rover", "LAND ROVER": "Land Rover", RNGR: "Land Rover",
  MINI: "Mini", COOP: "Mini", FIAT: "Fiat", TESL: "Tesla", TESLA: "Tesla", HUMM: "Hummer", HUMMER: "Hummer",
  SATU: "Saturn", SATR: "Saturn", STRN: "Saturn", SATURN: "Saturn", GEO: "Geo", EAGLE: "Eagle", MASE: "Maserati",
  JEEP: "Jeep", FRHT: "Freightliner", FREIGHTLINER: "Freightliner", INTL: "International", INTERNATIONAL: "International",
  MACK: "Mack", "HARLEY DAVIDSON": "Harley-Davidson", KAWASAKI: "Kawasaki", YAMAHA: "Yamaha", FERRARI: "Ferrari",
  OTHER: "Unknown/Other", OTHR: "Unknown/Other", UNK: "Unknown/Other", UNKNOWN: "Unknown/Other", NONE: "Unknown/Other",
};
const OP_ZIPS = new Set(["60301", "60302", "60303", "60304"]);
const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const AGE_BANDS = ["Under 21", "21-24", "25-34", "35-44", "45-54", "55-64", "65+"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/* ── NOAA-method solar times → local Chicago HH:MM (raw-file enrichment) ── */
function solarUTC(y, m, d, lat, lng, rising, zenith) {
  const rad = Math.PI / 180;
  const N = Math.floor(275 * m / 9) - (Math.floor((m + 9) / 12) * (1 + Math.floor((y - 4 * Math.floor(y / 4) + 2) / 3))) + d - 30;
  const lngHour = lng / 15;
  const t = N + ((rising ? 6 : 18) - lngHour) / 24;
  const M = 0.9856 * t - 3.289;
  let L = M + 1.916 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 282.634;
  L = ((L % 360) + 360) % 360;
  let RA = Math.atan(0.91764 * Math.tan(L * rad)) / rad;
  RA = ((RA % 360) + 360) % 360;
  RA = (RA + Math.floor(L / 90) * 90 - Math.floor(RA / 90) * 90) / 15;
  const sinDec = 0.39782 * Math.sin(L * rad);
  const cosDec = Math.cos(Math.asin(sinDec));
  const cosH = (Math.cos(zenith * rad) - sinDec * Math.sin(lat * rad)) / (cosDec * Math.cos(lat * rad));
  if (cosH > 1 || cosH < -1) return null;
  let H = (rising ? 360 - Math.acos(cosH) / rad : Math.acos(cosH) / rad) / 15;
  let UT = H + RA - 0.06571 * t - 6.622 - lngHour;
  return ((UT % 24) + 24) % 24;
}
const chiFmt = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Chicago", hour: "2-digit", minute: "2-digit", hour12: false });
function utcHoursToChi(y, m, d, ut) {
  if (ut == null) return null;
  const ms = Date.UTC(y, m - 1, d, Math.floor(ut), Math.round((ut % 1) * 60));
  return chiFmt.format(new Date(ms));
}
const solarCache = {};
function solarForDate(dateStr) {
  if (solarCache[dateStr]) return solarCache[dateStr];
  const [y, m, d] = dateStr.split("-").map(Number);
  const LAT = 41.885, LNG = -87.789;
  const out = {
    dawn: utcHoursToChi(y, m, d, solarUTC(y, m, d, LAT, LNG, true, 96)),
    rise: utcHoursToChi(y, m, d, solarUTC(y, m, d, LAT, LNG, true, 90.833)),
    set: utcHoursToChi(y, m, d, solarUTC(y, m, d, LAT, LNG, false, 90.833)),
    dusk: utcHoursToChi(y, m, d, solarUTC(y, m, d, LAT, LNG, false, 96)),
  };
  solarCache[dateStr] = out;
  return out;
}
const toSec = (s) => (s && s.length >= 5 ? +s.slice(0, 2) * 3600 + +s.slice(3, 5) * 60 : null);

/* ── row compaction ── */
function fromEnriched(r) {
  return {
    y: +r.StopYear || +String(r.DateOfStop || "").slice(0, 4) || null,
    mo: +r.StopMonth || null, dow: r.StopDayOfWeek || "", hr: r.StopHour === "" || r.StopHour == null ? null : +r.StopHour,
    date: r.DateOfStop || "", time: r.TimeOfStop || "",
    race: r.DriverRace || "", raceStd: r.driver_race || RACE_STD[r.DriverRace] || "", sex: r.DriverSex || "",
    age: r.DriverAgeBand || "", reason: r.ReasonForStop || "", mv: r.TypeOfMovingViolation || "",
    res: r.ResultOfStop || "", beat: r.Beat || "", make: r.VehicleMakeClean || "",
    after: r.AfterSunset || "", light: r.LightCondition || "", op: r.DriverFromOakPark || "",
    sunset: r.Sunset || "", dur: r.DurationOfStop === "" || r.DurationOfStop == null ? null : +r.DurationOfStop,
    sc: r.search_conducted === "True" || r.search_conducted === true,
    hit: r.search_hit === "True" || r.search_hit === true,
    csr: r.consent_search_requested === "True" || r.consent_search_requested === true,
    dog: r.dog_sniff === "True" || r.dog_sniff === true,
    lat: parseMaybe(r.Latitude ?? r.latitude ?? r.lat), lon: parseMaybe(r.Longitude ?? r.longitude ?? r.lon ?? r.lng),
  };
}
function parseMaybe(v) { const n = parseFloat(v); return Number.isFinite(n) ? n : null; }
const dec = (m, v) => (v == null || v === "" ? "" : (m[v] ?? v));
function fromRaw(r) {
  const date = r.DateOfStop || "", time = r.TimeOfStop || "";
  const y = +String(date).slice(0, 4) || null;
  const race = dec(M_RACE, r.DriverRace);
  const yob = +r.DriversYearofBirth; const ageN = y && yob ? y - yob : null;
  const band = ageN == null || ageN < 14 || ageN > 100 ? "" :
    ageN <= 20 ? "Under 21" : ageN <= 24 ? "21-24" : ageN <= 34 ? "25-34" : ageN <= 44 ? "35-44" : ageN <= 54 ? "45-54" : ageN <= 64 ? "55-64" : "65+";
  let beat = String(r.BeatLocationOfStop ?? "").trim().toUpperCase().replace(/^O(?=\d)/, "0").replace(/^0+(?=\d)/, "");
  const zraw = String(r.ZIP ?? "").trim();
  let zip = null; let mzip = zraw.match(/^(\d{5})(?:-\d+)?$/) || zraw.match(/^0(\d{5})$/); if (mzip) zip = mzip[1];
  const mk = String(r.VehicleMake ?? "").trim().toUpperCase();
  const make = MAKE_ALIAS[mk] || (mk ? mk.charAt(0) + mk.slice(1).toLowerCase() : "");
  let after = "", light = "", sunset = "";
  let dt = null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) { dt = new Date(date + "T12:00:00"); const s = solarForDate(date); sunset = s.set || ""; 
    const ts = toSec(time), sr = toSec(s.rise), ss = toSec(s.set), dw = toSec(s.dawn), dk = toSec(s.dusk);
    if (ts != null && sr != null && ss != null) {
      after = ts > ss || ts < sr ? "Yes" : "No";
      light = dw != null && ts >= dw && ts < sr ? "Dawn" : ts >= sr && ts < ss ? "Daylight" : dk != null && ts >= ss && ts < dk ? "Dusk" : "Dark";
    }
  }
  const yes = (v) => dec(YN, v) === "Yes";
  const sc = yes(r.VehicleSearchConducted) || yes(r.DriverSearchConducted) || yes(r.PassengerSearchConducted) || yes(r.SearchConducted) || r.SearchConducted === "Yes";
  const hit = yes(r.VehicleContrabandFound) || yes(r.DriverPassengerContrabandFound) || yes(r.ContrabandFound) || r.ContrabandFound === "Yes";
  const csr = yes(r.VehicleConsentSearchRequested) || yes(r.DriverConsentSearchRequested) || yes(r.PassengerConsentSearchRequested) || yes(r.ConsentSearchRequested) || r.ConsentSearchRequested === "Yes";
  const dog = yes(r.PoliceDogPerformSniffOfVehicle);
  return {
    y, mo: dt ? dt.getMonth() + 1 : null, dow: dt ? DOW[(dt.getDay() + 6) % 7] : "",
    hr: time ? +time.slice(0, 2) : null, date, time,
    race, raceStd: RACE_STD[race] || "", sex: dec(M_SEX, r.DriverSex), age: band,
    reason: dec(M_REASON, r.ReasonForStop), mv: dec(M_MV, r.TypeOfMovingViolation), res: dec(M_RESULT, r.ResultOfStop),
    beat, make, after, light, op: zip ? (OP_ZIPS.has(zip) ? "Yes" : "No") : "Unknown",
    sunset, dur: r.DurationOfStop ? +r.DurationOfStop : null, sc, hit, csr, dog,
    lat: parseMaybe(r.Latitude ?? r.latitude ?? r.lat), lon: parseMaybe(r.Longitude ?? r.longitude ?? r.lon ?? r.lng),
  };
}

/* ── dimensions ── */
const DIMS = [
  { k: "y", label: "Year", num: true },
  { k: "mo", label: "Month", fixed: MONTHS.map((_, i) => i + 1), fmt: (v) => MONTHS[v - 1] || v },
  { k: "dow", label: "Day of week", fixed: DOW },
  { k: "hr", label: "Hour of day", num: true, fmt: (v) => String(v).padStart(2, "0") + ":00" },
  { k: "raceStd", label: "Race (19-yr harmonized)" },
  { k: "race", label: "Race (as recorded)" },
  { k: "sex", label: "Sex" },
  { k: "age", label: "Age band", fixed: AGE_BANDS },
  { k: "reason", label: "Reason for stop" },
  { k: "mv", label: "Moving violation type" },
  { k: "res", label: "Result of stop" },
  { k: "after", label: "After sunset" },
  { k: "light", label: "Light condition", fixed: ["Daylight", "Dusk", "Dark", "Dawn"] },
  { k: "beat", label: "Beat", cap: 24 },
  { k: "op", label: "Driver from Oak Park" },
  { k: "make", label: "Vehicle make", cap: 20 },
  { k: "sc", label: "Search conducted", bool: true },
  { k: "hit", label: "Contraband found", bool: true },
  { k: "csr", label: "Consent search requested", bool: true },
  { k: "dog", label: "Dog sniff", bool: true },
];
const dimBy = Object.fromEntries(DIMS.map((d) => [d.k, d]));
const dval = (d, r) => { const v = r[d.k]; if (d.bool) return v ? "Yes" : "No"; return v == null || v === "" ? "—" : v; };

const METRICS = [
  { k: "count", label: "Stop count" },
  { k: "rowPct", label: "% of row" },
  { k: "colPct", label: "% of column" },
  { k: "totPct", label: "% of total" },
  { k: "searchRate", label: "Search rate %" },
  { k: "hitRate", label: "Hit rate % (of searches)" },
  { k: "citRate", label: "Citation rate %" },
  { k: "afterPct", label: "% after sunset" },
  { k: "avgDur", label: "Avg duration (min, 0–180)" },
];

/* ── filter registry (subset of dims that make good filters) ── */
const FILTER_KEYS = ["raceStd", "sex", "age", "reason", "res", "after", "light", "dow", "op", "beat", "make", "sc", "hit"];

const fmtN = (n) => n.toLocaleString("en-US");
const pct = (n, d) => (d ? (100 * n / d).toFixed(1) + "%" : "–");

/* ════════════════════════════════════════════════════════════════════════ */
export default function App() {
  const [rows, setRows] = useState(null);
  const [meta, setMeta] = useState({ mode: null, name: "", skipped: 0 });
  const [progress, setProgress] = useState(null);
  const [err, setErr] = useState("");
  const [tab, setTab] = useState("overview");
  const [yr, setYr] = useState([2004, 2022]);
  const [hrRange, setHrRange] = useState([0, 23]);
  const [sel, setSel] = useState({});           // {dimKey: Set(values)}
  const [pivot, setPivot] = useState({ row: "raceStd", col: "res", metric: "rowPct" });
  const [trendDim, setTrendDim] = useState("raceStd");
  const [trendShare, setTrendShare] = useState(true);
  const [vodOnly, setVodOnly] = useState(false);
  const [page, setPage] = useState(0);
  const fileRef = useRef(null);

  useEffect(() => {
    const l1 = document.createElement("link"); l1.rel = "stylesheet";
    l1.href = "https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700&family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap";
    document.head.appendChild(l1);
    return () => l1.remove();
  }, []);

  const yearBounds = useMemo(() => {
    if (!rows || !rows.length) return [2004, 2022];
    let lo = 9999, hi = 0; for (const r of rows) { if (r.y) { if (r.y < lo) lo = r.y; if (r.y > hi) hi = r.y; } }
    return [lo, hi];
  }, [rows]);
  useEffect(() => { setYr(yearBounds); }, [yearBounds]);

  /* ── load ── */
  const loadFile = useCallback((file) => {
    setErr(""); setRows(null); setProgress(0);
    const out = []; let mode = null; let skipped = 0;
    Papa.parse(file, {
      header: true, skipEmptyLines: "greedy", worker: false,
      chunk: (res) => {
        if (!mode) {
          const f = res.meta.fields || [];
          mode = f.includes("AfterSunset") ? "enriched" : f.includes("DriverRace") && f.includes("DateOfStop") ? "raw" : "unknown";
          if (mode === "unknown") { setErr("This CSV doesn't look like an ITSS extract (need DriverRace + DateOfStop columns)."); return; }
        }
        const conv = mode === "enriched" ? fromEnriched : fromRaw;
        for (const r of res.data) { const c = conv(r); if (c.y) out.push(c); else skipped++; }
        if (res.meta.cursor) setProgress(Math.min(99, Math.round(100 * res.meta.cursor / file.size)));
      },
      complete: () => {
        if (mode === "unknown") { setProgress(null); return; }
        setRows(out); setMeta({ mode, name: file.name, skipped }); setProgress(null); setTab("overview"); setSel({}); 
      },
      error: (e) => { setErr("Parse failed: " + e.message); setProgress(null); },
    });
  }, []);

  /* ── filtering ── */
  const filtered = useMemo(() => {
    if (!rows) return [];
    const active = FILTER_KEYS.filter((k) => sel[k] && sel[k].size);
    const [y0, y1] = yr, [h0, h1] = hrRange;
    const hourAll = h0 === 0 && h1 === 23;
    return rows.filter((r) => {
      if (r.y < y0 || r.y > y1) return false;
      if (!hourAll) { if (r.hr == null || r.hr < h0 || r.hr > h1) return false; }
      for (const k of active) { const d = dimBy[k]; if (!sel[k].has(dval(d, r))) return false; }
      return true;
    });
  }, [rows, sel, yr, hrRange]);

  const optionCounts = useMemo(() => {
    if (!rows) return {};
    const o = {};
    for (const k of FILTER_KEYS) o[k] = new Map();
    for (const r of rows) for (const k of FILTER_KEYS) { const v = dval(dimBy[k], r); o[k].set(v, (o[k].get(v) || 0) + 1); }
    return o;
  }, [rows]);

  const toggle = (k, v) => setSel((s) => {
    const n = { ...s }; const set = new Set(n[k] || []);
    set.has(v) ? set.delete(v) : set.add(v); n[k] = set; return n;
  });
  const clearAll = () => { setSel({}); setYr(yearBounds); setHrRange([0, 23]); };
  const activeFilterCount = FILTER_KEYS.reduce((a, k) => a + (sel[k]?.size || 0), 0) +
    (yr[0] !== yearBounds[0] || yr[1] !== yearBounds[1] ? 1 : 0) + (hrRange[0] !== 0 || hrRange[1] !== 23 ? 1 : 0);

  /* ── shared aggregates ── */
  const agg = useMemo(() => {
    const a = { n: 0, sc: 0, hit: 0, cit: 0, aY: 0, aN: 0, opY: 0, opKnown: 0 };
    for (const r of filtered) {
      a.n++; if (r.sc) a.sc++; if (r.hit) a.hit++; if (r.res === "Citation") a.cit++;
      if (r.after === "Yes") a.aY++; else if (r.after === "No") a.aN++;
      if (r.op === "Yes") { a.opY++; a.opKnown++; } else if (r.op === "No") a.opKnown++;
    }
    return a;
  }, [filtered]);

  const hasGeo = useMemo(() => rows && rows.some((r) => r.lat != null && r.lon != null), [rows]);

  if (!rows) return <LoadScreen loadFile={loadFile} progress={progress} err={err} fileRef={fileRef} />;

  const tabs = [
    ["overview", "Overview"], ["explore", "Explore"], ["trends", "Trends"],
    ["dark", "Darkness"], ["beats", "Beats"], ["records", "Records"], ["notes", "Field notes"],
  ];

  return (
    <div style={{ background: T.paper, color: T.ink, minHeight: "100vh", fontFamily: "'IBM Plex Sans', system-ui, sans-serif" }}>
      <Header meta={meta} agg={agg} total={rows.length} onNew={() => { setRows(null); setMeta({ mode: null, name: "", skipped: 0 }); }} />
      <div className="flex" style={{ alignItems: "stretch" }}>
        <FilterRail sel={sel} toggle={toggle} clearAll={clearAll} counts={optionCounts}
          yr={yr} setYr={setYr} bounds={yearBounds} hrRange={hrRange} setHrRange={setHrRange} activeCount={activeFilterCount} />
        <main className="flex-1 px-5 py-4" style={{ minWidth: 0 }}>
          <nav className="flex flex-wrap gap-1 mb-4" role="tablist">
            {tabs.map(([k, l]) => (
              <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
                className="px-3 py-1 text-sm font-semibold"
                style={{
                  fontFamily: "'Barlow Condensed', sans-serif", letterSpacing: "0.04em", textTransform: "uppercase",
                  background: tab === k ? T.ink : "transparent", color: tab === k ? T.paper : T.sub,
                  border: `1px solid ${tab === k ? T.ink : T.line}`, cursor: "pointer",
                }}>{l}</button>
            ))}
          </nav>
          {tab === "overview" && <Overview filtered={filtered} agg={agg} />}
          {tab === "explore" && <Explore filtered={filtered} pivot={pivot} setPivot={setPivot} />}
          {tab === "trends" && <Trends filtered={filtered} dim={trendDim} setDim={setTrendDim} share={trendShare} setShare={setTrendShare} />}
          {tab === "dark" && <Darkness filtered={filtered} vodOnly={vodOnly} setVodOnly={setVodOnly} />}
          {tab === "beats" && <Beats filtered={filtered} hasGeo={hasGeo} rows={rows} />}
          {tab === "records" && <Records filtered={filtered} page={page} setPage={setPage} />}
          {tab === "notes" && <FieldNotes meta={meta} />}
        </main>
      </div>
    </div>
  );
}

/* ── header: agency stamp ── */
function Header({ meta, agg, total, onNew }) {
  return (
    <header className="px-5 py-3 flex flex-wrap items-end gap-x-6 gap-y-2" style={{ borderBottom: `3px solid ${T.ink}`, background: T.panel }}>
      <div>
        <div style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: 26, lineHeight: 1, letterSpacing: "0.02em" }}>
          TRAFFIC STOP RECORD EXPLORER
        </div>
        <div className="text-xs mt-1" style={{ color: T.sub, fontFamily: "'IBM Plex Mono', monospace" }}>
          OAK PARK POLICE · ITSS AGENCY 13014 · SOURCE: {meta.name || "—"} ({meta.mode === "raw" ? "raw, decoded in-browser" : "enriched"})
        </div>
      </div>
      <div className="ml-auto flex items-end gap-5">
        <Stamp label="IN VIEW" value={fmtN(agg.n)} />
        <Stamp label="OF RECORDS" value={fmtN(total)} />
        <button onClick={onNew} className="text-xs px-2 py-1" style={{ border: `1px solid ${T.line}`, color: T.sub, background: T.paper, cursor: "pointer" }}>
          Load different file
        </button>
      </div>
    </header>
  );
}
const Stamp = ({ label, value }) => (
  <div style={{ textAlign: "right" }}>
    <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 20, fontWeight: 500, lineHeight: 1 }}>{value}</div>
    <div className="text-xs" style={{ color: T.sub, letterSpacing: "0.08em" }}>{label}</div>
  </div>
);

/* ── filter rail ── */
function FilterRail({ sel, toggle, clearAll, counts, yr, setYr, bounds, hrRange, setHrRange, activeCount }) {
  const [open, setOpen] = useState({ raceStd: true, res: true, after: true });
  const groups = FILTER_KEYS.map((k) => dimBy[k]);
  return (
    <aside className="shrink-0 px-3 py-4" style={{ width: 236, background: T.panel, borderRight: `1px solid ${T.line}` }}>
      <div className="flex items-center justify-between mb-3">
        <span style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 600, fontSize: 15, letterSpacing: "0.06em" }}>FILTERS</span>
        <button onClick={clearAll} disabled={!activeCount} className="text-xs"
          style={{ color: activeCount ? T.oxide : T.line, background: "none", border: "none", cursor: activeCount ? "pointer" : "default" }}>
          Clear {activeCount ? `(${activeCount})` : ""}
        </button>
      </div>

      <RangeBlock label="Years" lo={yr[0]} hi={yr[1]} min={bounds[0]} max={bounds[1]}
        onLo={(v) => setYr([Math.min(v, yr[1]), yr[1]])} onHi={(v) => setYr([yr[0], Math.max(v, yr[0])])} />
      <RangeBlock label="Hour of day" lo={hrRange[0]} hi={hrRange[1]} min={0} max={23}
        onLo={(v) => setHrRange([Math.min(v, hrRange[1]), hrRange[1]])} onHi={(v) => setHrRange([hrRange[0], Math.max(v, hrRange[0])])} />

      {groups.map((d) => {
        const m = counts[d.k] || new Map();
        let opts = [...m.entries()];
        if (d.fixed) { const order = new Map(d.fixed.map((v, i) => [String(v), i])); opts.sort((a, b) => (order.get(a[0]) ?? 99) - (order.get(b[0]) ?? 99)); }
        else opts.sort((a, b) => b[1] - a[1]);
        const cap = d.cap || 12; const shown = opts.slice(0, cap); const extra = opts.length - shown.length;
        const isOpen = !!open[d.k]; const nSel = sel[d.k]?.size || 0;
        return (
          <div key={d.k} className="mb-2" style={{ borderTop: `1px solid ${T.faint}` }}>
            <button onClick={() => setOpen((o) => ({ ...o, [d.k]: !o[d.k] }))} className="w-full flex justify-between items-center py-2 text-left"
              style={{ background: "none", border: "none", cursor: "pointer", color: T.ink }}>
              <span className="text-xs font-semibold" style={{ letterSpacing: "0.03em" }}>{d.label}{nSel ? ` · ${nSel}` : ""}</span>
              <span className="text-xs" style={{ color: T.sub }}>{isOpen ? "–" : "+"}</span>
            </button>
            {isOpen && (
              <div className="pb-2" style={{ maxHeight: 210, overflowY: "auto" }}>
                {shown.map(([v, n]) => (
                  <label key={v} className="flex items-center gap-2 py-0.5 text-xs" style={{ cursor: "pointer" }}>
                    <input type="checkbox" checked={sel[d.k]?.has(v) || false} onChange={() => toggle(d.k, v)} style={{ accentColor: T.indigo }} />
                    <span className="flex-1 truncate" title={v}>{v}</span>
                    <span style={{ color: T.sub, fontFamily: "'IBM Plex Mono', monospace" }}>{fmtN(n)}</span>
                  </label>
                ))}
                {extra > 0 && <div className="text-xs pt-1" style={{ color: T.sub }}>+{extra} more (use Explore tab)</div>}
              </div>
            )}
          </div>
        );
      })}
      <p className="text-xs mt-3" style={{ color: T.sub, lineHeight: 1.5 }}>
        Filters apply to every tab. Counts beside options are unfiltered totals.
      </p>
    </aside>
  );
}
function RangeBlock({ label, lo, hi, min, max, onLo, onHi }) {
  return (
    <div className="mb-3">
      <div className="text-xs font-semibold mb-1" style={{ letterSpacing: "0.03em" }}>{label}</div>
      <div className="flex items-center gap-2">
        <input type="number" value={lo} min={min} max={max} onChange={(e) => onLo(+e.target.value)}
          className="w-16 px-1 py-0.5 text-xs" style={{ border: `1px solid ${T.line}`, fontFamily: "'IBM Plex Mono', monospace" }} />
        <span style={{ color: T.sub }}>–</span>
        <input type="number" value={hi} min={min} max={max} onChange={(e) => onHi(+e.target.value)}
          className="w-16 px-1 py-0.5 text-xs" style={{ border: `1px solid ${T.line}`, fontFamily: "'IBM Plex Mono', monospace" }} />
      </div>
    </div>
  );
}

/* ── overview ── */
function Overview({ filtered, agg }) {
  const byYear = useMemo(() => {
    const m = new Map();
    for (const r of filtered) if (r.y) { const o = m.get(r.y) || { y: r.y, n: 0, night: 0 }; o.n++; if (r.after === "Yes") o.night++; m.set(r.y, o); }
    return [...m.values()].sort((a, b) => a.y - b.y).map((o) => ({ ...o, day: o.n - o.night }));
  }, [filtered]);
  const raceMix = useMemo(() => topCounts(filtered, dimBy.raceStd, 8), [filtered]);
  const resMix = useMemo(() => topCounts(filtered, dimBy.res, 5), [filtered]);
  return (
    <div>
      <div className="grid gap-3 mb-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
        <Card k="Stops in view" v={fmtN(agg.n)} />
        <Card k="Search rate" v={pct(agg.sc, agg.n)} sub={`${fmtN(agg.sc)} searches`} />
        <Card k="Hit rate (of searches)" v={pct(agg.hit, agg.sc)} sub={`${fmtN(agg.hit)} with contraband`} accent={T.oxide} />
        <Card k="Citation rate" v={pct(agg.cit, agg.n)} />
        <Card k="After sunset" v={pct(agg.aY, agg.aY + agg.aN)} sub="sun below horizon" accent={T.indigo} />
        <Card k="Oak Park drivers" v={pct(agg.opY, agg.opKnown)} sub="of known ZIPs (2010+)" />
      </div>
      <Panel title="Stops by year — daylight vs after sunset">
        <ResponsiveContainer width="100%" height={230}>
          <BarChart data={byYear} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
            <CartesianGrid stroke={T.faint} vertical={false} />
            <XAxis dataKey="y" tick={{ fontSize: 11 }} /><YAxis tick={{ fontSize: 11 }} />
            <Tooltip formatter={(v, n) => [fmtN(v), n === "day" ? "Daylight" : "After sunset"]} />
            <Bar dataKey="day" stackId="a" fill={T.amber} name="day" />
            <Bar dataKey="night" stackId="a" fill={T.indigo} name="night" />
          </BarChart>
        </ResponsiveContainer>
      </Panel>
      <div className="grid gap-4 mt-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))" }}>
        <Panel title="Driver race (harmonized)"><HBars data={raceMix} total={agg.n} /></Panel>
        <Panel title="Result of stop"><HBars data={resMix} total={agg.n} /></Panel>
      </div>
    </div>
  );
}
function topCounts(rows, dim, cap) {
  const m = new Map();
  for (const r of rows) { const v = dval(dim, r); m.set(v, (m.get(v) || 0) + 1); }
  const arr = [...m.entries()].sort((a, b) => b[1] - a[1]);
  const top = arr.slice(0, cap); const rest = arr.slice(cap).reduce((a, [, n]) => a + n, 0);
  if (rest) top.push(["All other", rest]);
  return top.map(([label, n]) => ({ label, n }));
}
const Card = ({ k, v, sub, accent }) => (
  <div className="px-3 py-2" style={{ background: T.panel, borderLeft: `3px solid ${accent || T.ink}`, border: `1px solid ${T.line}`, borderLeftWidth: 3, borderLeftColor: accent || T.ink }}>
    <div className="text-xs" style={{ color: T.sub }}>{k}</div>
    <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 22, fontWeight: 500 }}>{v}</div>
    {sub && <div className="text-xs" style={{ color: T.sub }}>{sub}</div>}
  </div>
);
const Panel = ({ title, children, note }) => (
  <section className="p-3" style={{ background: T.panel, border: `1px solid ${T.line}` }}>
    <h3 className="text-sm font-semibold mb-2" style={{ fontFamily: "'Barlow Condensed', sans-serif", letterSpacing: "0.05em", textTransform: "uppercase" }}>{title}</h3>
    {children}
    {note && <p className="text-xs mt-2" style={{ color: T.sub, lineHeight: 1.5 }}>{note}</p>}
  </section>
);
function HBars({ data, total }) {
  const max = Math.max(...data.map((d) => d.n), 1);
  return (
    <div className="flex flex-col gap-1">
      {data.map((d, i) => (
        <div key={d.label} className="flex items-center gap-2 text-xs">
          <span className="truncate" style={{ width: 150 }} title={d.label}>{d.label}</span>
          <div className="flex-1" style={{ background: T.faint, height: 14 }}>
            <div style={{ width: `${(100 * d.n) / max}%`, height: "100%", background: CAT_COLORS[i % CAT_COLORS.length] }} />
          </div>
          <span style={{ fontFamily: "'IBM Plex Mono', monospace", width: 108, textAlign: "right" }}>{fmtN(d.n)} · {pct(d.n, total)}</span>
        </div>
      ))}
    </div>
  );
}

/* ── explore: pivot builder ── */
function Explore({ filtered, pivot, setPivot }) {
  const { row, col, metric } = pivot;
  const rd = dimBy[row], cd = col === "none" ? null : dimBy[col];
  const table = useMemo(() => buildPivot(filtered, rd, cd), [filtered, rd, cd]);
  const cellVal = (c, rowTot, colTot, grand) => {
    switch (metric) {
      case "count": return fmtN(c.n);
      case "rowPct": return pct(c.n, rowTot.n);
      case "colPct": return pct(c.n, colTot.n);
      case "totPct": return pct(c.n, grand.n);
      case "searchRate": return pct(c.sc, c.n);
      case "hitRate": return pct(c.hit, c.sc);
      case "citRate": return pct(c.cit, c.n);
      case "afterPct": return pct(c.aY, c.aY + c.aN);
      case "avgDur": return c.durN ? (c.durSum / c.durN).toFixed(1) : "–";
      default: return "";
    }
  };
  const shade = (c, rowTot) => {
    let x = 0;
    if (metric === "count") x = c.n / Math.max(table.maxCell, 1);
    else if (metric === "rowPct") x = c.n / Math.max(rowTot.n, 1);
    else if (metric === "searchRate") x = c.n ? c.sc / c.n / 0.25 : 0;
    else if (metric === "hitRate") x = c.sc ? c.hit / c.sc : 0;
    else if (metric === "citRate") x = c.n ? c.cit / c.n : 0;
    else if (metric === "afterPct") x = (c.aY + c.aN) ? c.aY / (c.aY + c.aN) : 0;
    x = Math.max(0, Math.min(1, x));
    return `rgba(55, 69, 127, ${(0.14 * x).toFixed(3)})`;
  };
  const download = () => {
    const head = [rd.label, ...(cd ? table.cols : ["Value"]), cd ? "Row total" : ""].filter(Boolean);
    const lines = [head.join(",")];
    for (const r of table.rows) {
      const cells = (cd ? table.cols : ["Value"]).map((_, i) => cellVal(r.cells[i], r.tot, table.colTots[i], table.grand).replace("%", ""));
      lines.push([csvq(r.label), ...cells, cd ? cellVal(r.tot, r.tot, table.grand, table.grand).replace("%", "") : ""].filter((x) => x !== "").join(","));
    }
    saveText(lines.join("\n"), `pivot_${row}_by_${col}_${metric}.csv`);
  };
  return (
    <div>
      <div className="flex flex-wrap gap-3 items-end mb-3">
        <Sel label="Rows" value={row} onChange={(v) => setPivot({ ...pivot, row: v })} opts={DIMS.map((d) => [d.k, d.label])} />
        <Sel label="Columns" value={col} onChange={(v) => setPivot({ ...pivot, col: v })} opts={[["none", "(none)"], ...DIMS.map((d) => [d.k, d.label])]} />
        <Sel label="Metric" value={metric} onChange={(v) => setPivot({ ...pivot, metric: v })} opts={METRICS.map((m) => [m.k, m.label])} />
        <button onClick={download} className="text-xs px-2 py-1 ml-auto" style={{ border: `1px solid ${T.line}`, background: T.paper, cursor: "pointer" }}>
          Download table CSV
        </button>
      </div>
      <div style={{ overflowX: "auto", background: T.panel, border: `1px solid ${T.line}` }}>
        <table className="text-xs" style={{ borderCollapse: "collapse", width: "100%" }}>
          <thead>
            <tr style={{ borderBottom: `2px solid ${T.ink}` }}>
              <th className="text-left px-2 py-1.5 sticky left-0" style={{ background: T.panel }}>{rd.label}</th>
              {(cd ? table.cols : ["Value"]).map((c) => <th key={c} className="text-right px-2 py-1.5" style={{ whiteSpace: "nowrap" }}>{c}</th>)}
              {cd && <th className="text-right px-2 py-1.5 font-semibold">Row total</th>}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((r) => (
              <tr key={r.label} style={{ borderBottom: `1px solid ${T.faint}` }}>
                <td className="px-2 py-1 sticky left-0" style={{ background: T.panel, whiteSpace: "nowrap" }}>{r.label}</td>
                {r.cells.map((c, i) => (
                  <td key={i} className="text-right px-2 py-1" style={{ fontFamily: "'IBM Plex Mono', monospace", background: shade(c, r.tot) }}>
                    {cellVal(c, r.tot, table.colTots[i], table.grand)}
                  </td>
                ))}
                {cd && <td className="text-right px-2 py-1 font-semibold" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
                  {cellVal(r.tot, r.tot, table.grand, table.grand)}
                </td>}
              </tr>
            ))}
            <tr style={{ borderTop: `2px solid ${T.ink}` }}>
              <td className="px-2 py-1 font-semibold sticky left-0" style={{ background: T.panel }}>All</td>
              {table.colTots.map((c, i) => (
                <td key={i} className="text-right px-2 py-1 font-semibold" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
                  {cellVal(c, table.grand, c, table.grand)}
                </td>
              ))}
              {cd && <td className="text-right px-2 py-1 font-semibold" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
                {cellVal(table.grand, table.grand, table.grand, table.grand)}
              </td>}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="text-xs mt-2" style={{ color: T.sub }}>
        Hit rate divides by searches, not stops. "% after sunset" excludes the 41 records with no stop time. Long category lists are capped with an "All other" row.
      </p>
    </div>
  );
}
function buildPivot(rows, rd, cd) {
  const mk = () => ({ n: 0, sc: 0, hit: 0, cit: 0, aY: 0, aN: 0, durSum: 0, durN: 0 });
  const add = (o, r) => {
    o.n++; if (r.sc) o.sc++; if (r.hit) o.hit++; if (r.res === "Citation") o.cit++;
    if (r.after === "Yes") o.aY++; else if (r.after === "No") o.aN++;
    if (r.dur != null && r.dur >= 0 && r.dur <= 180) { o.durSum += r.dur; o.durN++; }
  };
  const rowKeys = orderedKeys(rows, rd), colKeys = cd ? orderedKeys(rows, cd) : ["Value"];
  const rSet = new Set(rowKeys), cSet = new Set(colKeys);
  const grid = new Map(); const rowTots = new Map(); const colTots = colKeys.map(mk); const grand = mk();
  for (const k of rowKeys) { grid.set(k, colKeys.map(mk)); rowTots.set(k, mk()); }
  const ci = new Map(colKeys.map((k, i) => [k, i]));
  for (const r of rows) {
    let rk = dval(rd, r); if (!rSet.has(rk)) rk = "All other"; 
    let ck = cd ? dval(cd, r) : "Value"; if (cd && !cSet.has(ck)) ck = "All other";
    const cells = grid.get(rk); if (!cells) continue;
    const i = ci.get(ck); if (i == null) continue;
    add(cells[i], r); add(rowTots.get(rk), r); add(colTots[i], r); add(grand, r);
  }
  let maxCell = 1; for (const cells of grid.values()) for (const c of cells) if (c.n > maxCell) maxCell = c.n;
  return { cols: colKeys, rows: rowKeys.map((k) => ({ label: String(k), cells: grid.get(k), tot: rowTots.get(k) })), colTots, grand, maxCell };
}
function orderedKeys(rows, d) {
  const m = new Map();
  for (const r of rows) { const v = dval(d, r); m.set(v, (m.get(v) || 0) + 1); }
  let keys = [...m.keys()];
  if (d.fixed) { const order = new Map(d.fixed.map((v, i) => [String(v), i])); keys.sort((a, b) => (order.get(String(a)) ?? 99) - (order.get(String(b)) ?? 99)); }
  else if (d.num) keys.sort((a, b) => a - b);
  else keys.sort((a, b) => m.get(b) - m.get(a));
  const cap = d.cap || 30;
  if (keys.length > cap) { keys = keys.slice(0, cap); keys.push("All other"); }
  if (d.fmt) return keys.map((k) => (k === "All other" ? k : d.fmt(k)));
  return keys;
}

/* ── trends ── */
function Trends({ filtered, dim, setDim, share, setShare }) {
  const d = dimBy[dim];
  const data = useMemo(() => {
    const years = new Map();
    const catCount = new Map();
    for (const r of filtered) if (r.y) {
      const v = dval(d, r); catCount.set(v, (catCount.get(v) || 0) + 1);
      const y = years.get(r.y) || { y: r.y, _n: 0 }; y._n++; y[v] = (y[v] || 0) + 1; years.set(r.y, y);
    }
    const cats = [...catCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k]) => k);
    const rows = [...years.values()].sort((a, b) => a.y - b.y).map((y) => {
      const o = { y: y.y };
      for (const c of cats) o[c] = share ? +(100 * (y[c] || 0) / y._n).toFixed(2) : (y[c] || 0);
      return o;
    });
    return { rows, cats };
  }, [filtered, d, share]);
  return (
    <Panel title={`${d.label} by year — top ${data.cats.length} categories`}
      note="Reading shares (toggle) removes the effect of total stop volume, which fell sharply in 2020–22.">
      <div className="flex gap-3 items-end mb-2">
        <Sel label="Dimension" value={dim} onChange={setDim} opts={DIMS.map((x) => [x.k, x.label])} />
        <label className="text-xs flex items-center gap-1" style={{ cursor: "pointer" }}>
          <input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} style={{ accentColor: T.indigo }} />
          Show as % of year's stops
        </label>
      </div>
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={data.rows} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
          <CartesianGrid stroke={T.faint} vertical={false} />
          <XAxis dataKey="y" tick={{ fontSize: 11 }} />
          <YAxis tick={{ fontSize: 11 }} unit={share ? "%" : ""} />
          <Tooltip /><Legend wrapperStyle={{ fontSize: 11 }} />
          {data.cats.map((c, i) => (
            <Line key={c} dataKey={c} stroke={CAT_COLORS[i % CAT_COLORS.length]} dot={false} strokeWidth={2} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </Panel>
  );
}

/* ── darkness: the signature view ── */
function Darkness({ filtered, vodOnly, setVodOnly }) {
  const hourData = useMemo(() => {
    const h = Array.from({ length: 24 }, (_, i) => ({ hr: i, day: 0, night: 0 }));
    for (const r of filtered) if (r.hr != null) { if (r.after === "Yes") h[r.hr].night++; else if (r.after === "No") h[r.hr].day++; }
    return h;
  }, [filtered]);

  const window_ = useMemo(() => {
    let lo = null, hi = null;
    for (const r of filtered) { const s = toSec(r.sunset); if (s != null) { if (lo == null || s < lo) lo = s; if (hi == null || s > hi) hi = s; } }
    return lo != null ? [lo, hi] : null;
  }, [filtered]);
  const fmtS = (s) => `${String(Math.floor(s / 3600)).padStart(2, "0")}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}`;

  const raceTable = useMemo(() => {
    const cats = new Map();
    for (const r of filtered) {
      if (vodOnly && window_) { const t = toSec(r.time); if (t == null || t < window_[0] || t > window_[1]) continue; }
      const v = r.raceStd || "—";
      const o = cats.get(v) || { day: 0, dark: 0 };
      if (r.light === "Daylight") o.day++; else if (r.light === "Dark") o.dark++;
      cats.set(v, o);
    }
    let dayT = 0, darkT = 0; for (const o of cats.values()) { dayT += o.day; darkT += o.dark; }
    const rows = [...cats.entries()].sort((a, b) => (b[1].day + b[1].dark) - (a[1].day + a[1].dark))
      .map(([label, o]) => ({ label, ...o, dayPct: dayT ? 100 * o.day / dayT : 0, darkPct: darkT ? 100 * o.dark / darkT : 0 }));
    return { rows, dayT, darkT };
  }, [filtered, vodOnly, window_]);

  return (
    <div className="flex flex-col gap-4">
      <Panel title="Stops by hour — amber is daylight, indigo is after sunset"
        note="The two-tone split within the 16:00–21:00 hours is the seasonal swing of sunset itself: a 6 PM stop is daylight in June and dark in December.">
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={hourData} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
            <CartesianGrid stroke={T.faint} vertical={false} />
            <XAxis dataKey="hr" tick={{ fontSize: 10 }} tickFormatter={(v) => String(v).padStart(2, "0")} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip formatter={(v, n) => [fmtN(v), n === "day" ? "Daylight" : "After sunset"]} labelFormatter={(v) => `${String(v).padStart(2, "0")}:00–${String(v).padStart(2, "0")}:59`} />
            <Bar dataKey="day" stackId="a" fill={T.amber} />
            <Bar dataKey="night" stackId="a" fill={T.indigo} />
          </BarChart>
        </ResponsiveContainer>
      </Panel>

      <Panel title="Who gets stopped in daylight vs in the dark"
        note={vodOnly && window_
          ? `Restricted to clock times ${fmtS(window_[0])}–${fmtS(window_[1])} — the sunset swing across the filtered dates. Within this window the same clock hours are light part of the year and dark the rest, so composition differences are less confounded by who drives when. This is a rough cut of the veil-of-darkness method, not the full matched version.`
          : "Composition of stops made in full daylight vs full dark (civil-twilight stops excluded). Differences here can reflect who is on the road at night, not only officer behavior — use the intertwilight toggle for a fairer comparison."}>
        <label className="text-xs flex items-center gap-1 mb-2" style={{ cursor: "pointer" }}>
          <input type="checkbox" checked={vodOnly} onChange={(e) => setVodOnly(e.target.checked)} style={{ accentColor: T.indigo }} />
          Intertwilight window only (veil-of-darkness style)
        </label>
        <table className="text-xs w-full" style={{ borderCollapse: "collapse" }}>
          <thead><tr style={{ borderBottom: `2px solid ${T.ink}` }}>
            <th className="text-left px-2 py-1">Race (harmonized)</th>
            <th className="text-right px-2 py-1" style={{ color: T.amber }}>Daylight n</th>
            <th className="text-right px-2 py-1" style={{ color: T.amber }}>Daylight %</th>
            <th className="text-right px-2 py-1" style={{ color: T.indigo }}>Dark n</th>
            <th className="text-right px-2 py-1" style={{ color: T.indigo }}>Dark %</th>
            <th className="text-right px-2 py-1">Δ (pp)</th>
          </tr></thead>
          <tbody>
            {raceTable.rows.map((r) => (
              <tr key={r.label} style={{ borderBottom: `1px solid ${T.faint}` }}>
                <td className="px-2 py-1">{r.label}</td>
                <td className="text-right px-2 py-1" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>{fmtN(r.day)}</td>
                <td className="text-right px-2 py-1" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>{r.dayPct.toFixed(1)}%</td>
                <td className="text-right px-2 py-1" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>{fmtN(r.dark)}</td>
                <td className="text-right px-2 py-1" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>{r.darkPct.toFixed(1)}%</td>
                <td className="text-right px-2 py-1 font-semibold" style={{ fontFamily: "'IBM Plex Mono', monospace", color: r.darkPct - r.dayPct > 0 ? T.oxide : T.moss }}>
                  {(r.darkPct - r.dayPct >= 0 ? "+" : "") + (r.darkPct - r.dayPct).toFixed(1)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="text-xs mt-2" style={{ color: T.sub, fontFamily: "'IBM Plex Mono', monospace" }}>
          Daylight stops: {fmtN(raceTable.dayT)} · Dark stops: {fmtN(raceTable.darkT)}
        </div>
      </Panel>
    </div>
  );
}

/* ── beats ── */
function Beats({ filtered, hasGeo, rows }) {
  const beatData = useMemo(() => topCounts(filtered, dimBy.beat, 20), [filtered]);
  return (
    <div className="flex flex-col gap-4">
      <Panel title="Stops by beat code (top 20 in view)"
        note="Beat is the only location ITSS collects, and Oak Park's coding changed schemes: beats 1–18 through ~2018, then 10/20…90 plus unit-style codes (51A, 53D, OD) from ~2016 on. Compare beats within an era, not across eras — set the year filter first.">
        <HBars data={beatData} total={filtered.length} />
      </Panel>
      {hasGeo ? <GeoMap rows={rows} filtered={filtered} /> : (
        <Panel title="Heat map — waiting on coordinates">
          <p className="text-sm" style={{ lineHeight: 1.6 }}>
            This file has no street addresses (ITSS never collects them), so there is nothing to geocode. The moment a CSV loaded here
            contains <span style={{ fontFamily: "'IBM Plex Mono', monospace" }}>Latitude</span> / <span style={{ fontFamily: "'IBM Plex Mono', monospace" }}>Longitude</span> columns —
            for example a CAD/RMS export with stop addresses, geocoded — a point-density map renders in this panel automatically. No other change needed.
          </p>
        </Panel>
      )}
    </div>
  );
}
function GeoMap({ filtered }) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const pts = filtered.filter((r) => r.lat != null && r.lon != null);
    const ctx = cv.getContext("2d");
    const W = cv.width = cv.clientWidth * 2, H = cv.height = 640;
    ctx.fillStyle = T.panel; ctx.fillRect(0, 0, W, H);
    if (!pts.length) return;
    let x0 = 999, x1 = -999, y0 = 999, y1 = -999;
    for (const p of pts) { if (p.lon < x0) x0 = p.lon; if (p.lon > x1) x1 = p.lon; if (p.lat < y0) y0 = p.lat; if (p.lat > y1) y1 = p.lat; }
    const pad = 0.002; x0 -= pad; x1 += pad; y0 -= pad; y1 += pad;
    ctx.globalAlpha = 0.18;
    for (const p of pts) {
      const x = ((p.lon - x0) / (x1 - x0)) * W, y = H - ((p.lat - y0) / (y1 - y0)) * H;
      ctx.fillStyle = p.after === "Yes" ? T.indigo : T.amber;
      ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }, [filtered]);
  return (
    <Panel title="Stop density (amber daylight · indigo after sunset)" note="Unprojected point plot over the data's own bounding box — indicative, not survey-grade.">
      <canvas ref={ref} style={{ width: "100%", height: 320, border: `1px solid ${T.line}` }} />
    </Panel>
  );
}

/* ── records ── */
function Records({ filtered, page, setPage }) {
  const PER = 50;
  const pages = Math.max(1, Math.ceil(filtered.length / PER));
  const p = Math.min(page, pages - 1);
  const slice = filtered.slice(p * PER, p * PER + PER);
  const exportCSV = () => {
    const head = ["DateOfStop", "TimeOfStop", "Year", "DayOfWeek", "Hour", "DriverRace", "RaceHarmonized", "Sex", "AgeBand", "Reason", "MovingViolation", "Result", "Beat", "AfterSunset", "LightCondition", "Sunset", "DriverFromOakPark", "VehicleMake", "DurationMin", "SearchConducted", "ContrabandFound", "ConsentRequested", "DogSniff"];
    const lines = [head.join(",")];
    for (const r of filtered) lines.push([r.date, r.time, r.y, r.dow, r.hr ?? "", csvq(r.race), csvq(r.raceStd), r.sex, csvq(r.age), csvq(r.reason), csvq(r.mv), csvq(r.res), csvq(r.beat), r.after, r.light, r.sunset, r.op, csvq(r.make), r.dur ?? "", r.sc ? "Yes" : "No", r.hit ? "Yes" : "No", r.csr ? "Yes" : "No", r.dog ? "Yes" : "No"].join(","));
    saveText(lines.join("\n"), `oak_park_stops_filtered_${filtered.length}.csv`);
  };
  const cols = [["date", "Date"], ["time", "Time"], ["raceStd", "Race"], ["sex", "Sex"], ["age", "Age"], ["reason", "Reason"], ["res", "Result"], ["beat", "Beat"], ["after", "After sunset"], ["make", "Make"]];
  return (
    <div>
      <div className="flex items-center gap-3 mb-2">
        <span className="text-xs" style={{ color: T.sub }}>{fmtN(filtered.length)} records match the filters</span>
        <button onClick={exportCSV} className="text-xs px-2 py-1 ml-auto" style={{ border: `1px solid ${T.line}`, background: T.paper, cursor: "pointer" }}>
          Export filtered CSV ({fmtN(filtered.length)} rows, 23 columns)
        </button>
      </div>
      <div style={{ overflowX: "auto", background: T.panel, border: `1px solid ${T.line}` }}>
        <table className="text-xs w-full" style={{ borderCollapse: "collapse" }}>
          <thead><tr style={{ borderBottom: `2px solid ${T.ink}` }}>
            {cols.map(([k, l]) => <th key={k} className="text-left px-2 py-1.5" style={{ whiteSpace: "nowrap" }}>{l}</th>)}
            <th className="text-left px-2 py-1.5">Search</th>
          </tr></thead>
          <tbody>
            {slice.map((r, i) => (
              <tr key={i} style={{ borderBottom: `1px solid ${T.faint}` }}>
                {cols.map(([k]) => <td key={k} className="px-2 py-1" style={{ whiteSpace: "nowrap", fontFamily: k === "date" || k === "time" ? "'IBM Plex Mono', monospace" : undefined }}>{k === "after" && r[k] === "Yes" ? <Tag c={T.indigo}>Yes</Tag> : String(r[k] ?? "")}</td>)}
                <td className="px-2 py-1">{r.sc ? <Tag c={r.hit ? T.oxide : T.sub}>{r.hit ? "Search · hit" : "Search"}</Tag> : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center gap-2 mt-2 text-xs">
        <button disabled={p === 0} onClick={() => setPage(p - 1)} className="px-2 py-1" style={{ border: `1px solid ${T.line}`, background: T.paper, cursor: p ? "pointer" : "default", color: p ? T.ink : T.line }}>Prev</button>
        <span style={{ fontFamily: "'IBM Plex Mono', monospace" }}>{p + 1} / {fmtN(pages)}</span>
        <button disabled={p >= pages - 1} onClick={() => setPage(p + 1)} className="px-2 py-1" style={{ border: `1px solid ${T.line}`, background: T.paper, cursor: p < pages - 1 ? "pointer" : "default", color: p < pages - 1 ? T.ink : T.line }}>Next</button>
      </div>
    </div>
  );
}
const Tag = ({ c, children }) => (
  <span className="px-1.5 py-0.5" style={{ background: c, color: "#fff", fontSize: 10, fontWeight: 600 }}>{children}</span>
);

/* ── field notes ── */
function FieldNotes({ meta }) {
  const N = ({ t, children }) => (
    <div className="mb-3">
      <div className="text-sm font-semibold" style={{ fontFamily: "'Barlow Condensed', sans-serif", letterSpacing: "0.04em" }}>{t}</div>
      <p className="text-sm" style={{ lineHeight: 1.6, color: "#3A3F47" }}>{children}</p>
    </div>
  );
  return (
    <Panel title="Field notes — the honest edges of this dataset">
      <N t="What this data is">Officer-reported records under the Illinois Traffic and Pedestrian Stop Study (created by SB30 in 2003, collecting since Jan 1 2004, made permanent by PA 101-0024 in 2019). Race is officer-perceived. One record per stop; Result is the most severe outcome.</N>
      <N t="ZIP is the driver's home ZIP">Confirmed against IDOT's data sheet instructions. Good for resident vs non-resident analysis (2010+ only); useless for stop location.</N>
      <N t="No addresses exist">ITSS collects only an agency-defined beat code. Beat numbering changed schemes (~1–18, then tens plus unit-style codes), so compare beats within an era. GPS requires a CAD/RMS export.</N>
      <N t="After sunset / light condition">Computed astronomically for Oak Park (41.885, −87.789), DST-aware. "After sunset" means the sun was below the horizon — a 1 AM stop counts. Dawn/Dusk are the civil-twilight bands. Full details in the companion DATA_DICTIONARY.md.</N>
      <N t="Cross-era analysis">Use the harmonized race field and the search/hit flags for 19-year trends; the granular consent, passenger, and dog fields follow the form eras (dog data begins 2012). Race categories changed in 2010 (combined Asian/Pacific Islander split into two).</N>
      <N t="Hit rate discipline">Hit rate = contraband finds ÷ searches. Comparing hit rates across groups (the outcome test) is more informative than comparing search rates alone.</N>
      {meta.mode === "raw" && <N t="This session decoded a raw file">Codes were translated with the ITSS glossary and solar fields computed in-browser. For the authoritative enriched file, use the Python-produced CSV.</N>}
    </Panel>
  );
}

/* ── load screen ── */
function LoadScreen({ loadFile, progress, err, fileRef }) {
  const [drag, setDrag] = useState(false);
  return (
    <div style={{ background: T.paper, minHeight: "100vh", fontFamily: "'IBM Plex Sans', system-ui, sans-serif", color: T.ink }} className="flex items-center justify-center p-6">
      <div style={{ maxWidth: 620, width: "100%" }}>
        <div style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: 34, lineHeight: 1 }}>TRAFFIC STOP RECORD EXPLORER</div>
        <div className="text-xs mt-1 mb-5" style={{ color: T.sub, fontFamily: "'IBM Plex Mono', monospace" }}>OAK PARK POLICE · ITSS AGENCY 13014 · 2004–2022 · RUNS ENTIRELY IN YOUR BROWSER</div>
        <div
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files?.[0]; if (f) loadFile(f); }}
          onClick={() => fileRef.current?.click()}
          role="button" tabIndex={0}
          onKeyDown={(e) => { if (e.key === "Enter") fileRef.current?.click(); }}
          className="p-8 text-center"
          style={{ border: `2px dashed ${drag ? T.indigo : T.line}`, background: drag ? T.indigoSoft : T.panel, cursor: "pointer" }}>
          {progress != null ? (
            <div>
              <div className="text-sm mb-2">Parsing… {progress}%</div>
              <div style={{ height: 6, background: T.faint }}><div style={{ width: `${progress}%`, height: "100%", background: T.indigo }} /></div>
            </div>
          ) : (
            <div>
              <div className="text-sm font-semibold">Drop the CSV here, or click to choose</div>
              <div className="text-xs mt-2" style={{ color: T.sub, lineHeight: 1.6 }}>
                Best: <span style={{ fontFamily: "'IBM Plex Mono', monospace" }}>OAK_PARK_TRAFFIC_STOPS_2004_2022_ENRICHED.csv</span> (loads as-is).<br />
                Also accepted: a raw coded ITSS export — it will be decoded with the glossary and the after-sunset
                fields computed right here, so next year's file works too.
              </div>
            </div>
          )}
          <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) loadFile(f); }} />
        </div>
        {err && <div className="text-sm mt-3" style={{ color: T.oxide }}>{err}</div>}
        <p className="text-xs mt-4" style={{ color: T.sub, lineHeight: 1.6 }}>
          142k rows parse in a few seconds on a desktop browser. Nothing is uploaded anywhere; close the tab and it's gone.
        </p>
      </div>
    </div>
  );
}

/* ── shared bits ── */
function Sel({ label, value, onChange, opts }) {
  return (
    <label className="text-xs">
      <span className="block mb-0.5 font-semibold" style={{ letterSpacing: "0.03em" }}>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="px-1 py-1 text-xs"
        style={{ border: `1px solid ${T.line}`, background: T.panel, minWidth: 150 }}>
        {opts.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </select>
    </label>
  );
}
function csvq(s) { const v = String(s ?? ""); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
function saveText(text, name) {
  const blob = new Blob([text], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
