import { YN } from "./decode.js";

/* ────────────────────────────────────────────────────────────────────────────
   COLUMN REGISTRY
   Claims every column of the 116-column enriched ITSS extract exactly once:
   - BASE_CLAIMS: consumed by fromEnriched/fromRaw into compact row fields
   - EXT_DIMS:    extended dimensions, stored columnar (Uint16 codes + value
                  tables) by ColumnStore to bound memory at ~142K rows
   - DETAIL_COLS: record-detail-only pooled columns
   - EXCLUDED:    not carried into the browser model, with the reason why
   The integrity test (columns.test.js) enforces exactly-once coverage.
──────────────────────────────────────────────────────────────────────────── */

export function durBand(v) {
  if (v == null || v === "") return "";
  const n = +v;
  if (!Number.isFinite(n)) return "";
  if (n < 0 || n > 180) return "Entry error";
  if (n <= 5) return "0-5";
  if (n <= 10) return "6-10";
  if (n <= 15) return "11-15";
  if (n <= 30) return "16-30";
  if (n <= 60) return "31-60";
  return "61-180";
}
export const DUR_BANDS = ["0-5", "6-10", "11-15", "16-30", "31-60", "61-180", "Entry error"];

export function vehAgeBand(v) {
  if (v == null || v === "") return "";
  const n = +v;
  if (!Number.isFinite(n) || n < 0 || n > 90) return "";
  if (n <= 2) return "0-2";
  if (n <= 5) return "3-5";
  if (n <= 10) return "6-10";
  if (n <= 15) return "11-15";
  if (n <= 25) return "16-25";
  return "26+";
}
export const VEH_AGE_BANDS = ["0-2", "3-5", "6-10", "11-15", "16-25", "26+"];

const G = {
  basics: "Stop basics",
  vehicle: "Vehicle",
  driver: "Driver",
  legacy: "Searches — legacy (2004–11)",
  consent: "Consent (2007–11)",
  modern: "Searches — modern (2012+)",
  dog: "Police dog (2012+)",
};

// Compact builder: [src, label, extra?]
const D = (group) => ([src, label, extra]) => ({ k: src, src, label, group, ...extra });

export const EXT_DIMS = [
  // Stop basics
  { k: "durBand", src: "DurationOfStop", label: "Duration band (min)", group: G.basics, fixed: DUR_BANDS,
    get: (raw, conv) => durBand(raw.DurationOfStop ?? conv.dur) },
  { k: "TypeOfRoadway", src: "TypeOfRoadway", label: "Type of roadway", group: G.basics },
  { k: "outcome", src: "outcome", label: "Outcome (harmonized)", group: G.basics },
  // Vehicle
  { k: "vehYear", src: "VehicleYear", label: "Vehicle model year", group: G.vehicle, num: true, cap: 25,
    get: (raw) => { const n = +String(raw.VehicleYear ?? "").trim(); return Number.isFinite(n) && n >= 1900 && n <= 2030 ? String(n) : ""; } },
  { k: "vehAgeBand", src: "VehicleAgeAtStop", label: "Vehicle age at stop", group: G.vehicle, fixed: VEH_AGE_BANDS,
    get: (raw, conv) => raw.VehicleAgeAtStop !== undefined ? vehAgeBand(raw.VehicleAgeAtStop)
      : (conv.y && raw.VehicleYear ? vehAgeBand(conv.y - +raw.VehicleYear) : "") },
  // Driver
  { k: "zip", src: "DriverZipClean", label: "Driver home ZIP", group: G.driver, cap: 20,
    get: (raw, conv) => raw.DriverZipClean ?? conv.zip ?? "" },
  // Searches — legacy (2004–11)
  ...[
    ["SearchConducted", "Search conducted (legacy)"],
    ["VehicleSearchType", "Vehicle search type"],
    ["DriverSearchType", "Driver search type"],
    ["PassengersSearchType", "Passengers search type"],
    ["Passenger1SearchType", "Passenger 1 search type"],
    ["Passenger2SearchType", "Passenger 2 search type"],
    ["Passenger3SearchType", "Passenger 3 search type"],
    ["Passenger4SearchType", "Passenger 4 search type"],
    ["Passenger5SearchType", "Passenger 5 search type"],
    ["Passenger6SearchType", "Passenger 6 search type"],
    ["ContrabandFound", "Contraband found (legacy)"],
    ["DrugsFound", "Drugs found (legacy)"],
    ["AlcoholFound", "Alcohol found (legacy)"],
    ["ParaphernaliaFound", "Paraphernalia found (legacy)"],
    ["WeaponFound", "Weapon found (legacy)"],
    ["StolenPropertyFound", "Stolen property found (legacy)"],
    ["OtherContrabandFound", "Other contraband found (legacy)"],
    ["DrugQuantity", "Drug quantity (legacy)"],
  ].map(D(G.legacy)),
  // Consent (2007–11)
  ...[
    ["ConsentSearchRequested", "Consent requested (legacy)"],
    ["WasConsentGranted", "Consent granted"],
    ["WasConsentSearchPerformed", "Consent search performed"],
    ["WasConsentContrabandFound", "Consent contraband found"],
    ["ConsentDrugsFound", "Consent: drugs found"],
    ["ConsentAlcoholFound", "Consent: alcohol found"],
    ["ConsentParaphernaliaFound", "Consent: paraphernalia found"],
    ["ConsentWeaponFound", "Consent: weapon found"],
    ["ConsentStolenPropertyFound", "Consent: stolen property found"],
    ["ConsentOtherContrabandFound", "Consent: other contraband"],
    ["ConsentDrugQuantity", "Consent: drug quantity"],
  ].map(D(G.consent)),
  // Searches — modern (2012+)
  ...[
    ["VehicleConsentSearchRequested", "Vehicle: consent requested"],
    ["VehicleConsentGiven", "Vehicle: consent given"],
    ["VehicleSearchConducted", "Vehicle: search conducted"],
    ["VehicleSearchConductedBy", "Vehicle: search authority"],
    ["VehicleContrabandFound", "Vehicle: contraband found"],
    ["VehicleDrugsFound", "Vehicle: drugs found"],
    ["VehicleDrugParaphernaliaFound", "Vehicle: paraphernalia found"],
    ["VehicleAlcoholFound", "Vehicle: alcohol found"],
    ["VehicleWeaponFound", "Vehicle: weapon found"],
    ["VehicleStolenPropertyFound", "Vehicle: stolen property found"],
    ["VehicleOtherContrabandFound", "Vehicle: other contraband"],
    ["VehicleDrugAmount", "Vehicle: drug amount"],
    ["DriverConsentSearchRequested", "Driver: consent requested"],
    ["DriverConsentGiven", "Driver: consent given"],
    ["DriverSearchConducted", "Driver: search conducted"],
    ["DriverSearchConductedBy", "Driver: search authority"],
    ["PassengerConsentSearchRequested", "Passenger: consent requested"],
    ["PassengerConsentGiven", "Passenger: consent given"],
    ["PassengerSearchConducted", "Passenger: search conducted"],
    ["PassengerSearchConductedBy", "Passenger: search authority"],
    ["DriverPassengerContrabandFound", "Driver/passenger: contraband found"],
    ["DriverPassengerDrugsFound", "Driver/passenger: drugs found"],
    ["DriverPassengerDrugParaphernaliaFound", "Driver/passenger: paraphernalia"],
    ["DriverPassengerAlcoholFound", "Driver/passenger: alcohol found"],
    ["DriverPassengerWeaponFound", "Driver/passenger: weapon found"],
    ["DriverPassengerStolenPropertyFound", "Driver/passenger: stolen property"],
    ["DriverPassengerOtherContrabandFound", "Driver/passenger: other contraband"],
    ["DriverPassengerDrugAmount", "Driver/passenger: drug amount"],
    ["consent_search_conducted", "Consent search conducted (harmonized)"],
  ].map(D(G.modern)),
  // Police dog (2012+)
  ...[
    ["PoliceDogPerformSniffOfVehicle", "Dog: sniff performed"],
    ["PoliceDogAlertIfSniffed", "Dog: alerted"],
    ["PoliceDogVehicleSearched", "Dog: vehicle searched"],
    ["PoliceDogContrabandFound", "Dog: contraband found"],
    ["PoliceDogDrugsFound", "Dog: drugs found"],
    ["PoliceDogDrugParaphernaliaFound", "Dog: paraphernalia found"],
    ["PoliceDogAlcoholFound", "Dog: alcohol found"],
    ["PoliceDogWeaponFound", "Dog: weapon found"],
    ["PoliceDogStolenPropertyFound", "Dog: stolen property found"],
    ["PoliceDogOtherContrabandFound", "Dog: other contraband"],
    ["PoliceDogDrugAmount", "Dog: drug amount"],
    ["dog_search_conducted", "Dog search conducted (harmonized)"],
    ["dog_search_hit", "Dog search hit (harmonized)"],
  ].map(D(G.dog)),
];

export const DETAIL_COLS = [
  { k: "record_ref", src: "record_ref", label: "Record ref" },
  { k: "CivilDawn", src: "CivilDawn", label: "Civil dawn" },
  { k: "Sunrise", src: "Sunrise", label: "Sunrise" },
  { k: "CivilDusk", src: "CivilDusk", label: "Civil dusk" },
];

// Columns consumed into the compact base row by fromEnriched/fromRaw.
export const BASE_CLAIMS = [
  "DateOfStop", "TimeOfStop", "ZIP", "VehicleMake", "DriversYearofBirth",
  "DriverSex", "DriverRace", "ReasonForStop", "TypeOfMovingViolation",
  "ResultOfStop", "BeatLocationOfStop", "driver_race", "search_conducted",
  "search_hit", "consent_search_requested", "dog_sniff", "StopYear",
  "StopMonth", "StopDayOfWeek", "StopHour", "DriverAgeBand",
  "VehicleMakeClean", "Beat", "DriverFromOakPark", "Sunset", "AfterSunset",
  "LightCondition",
];

export const EXCLUDED = {
  id: "unique per-row identifier; no analytic value, unbounded memory if pooled",
  year: "duplicate of StopYear",
  AgencyCode: "constant (13014)",
  AgencyName: "constant (OAK PARK POLICE)",
  agency_id: "empty in source",
  StopMonthName: "duplicate of StopMonth",
  StopDateTime: "derivable from DateOfStop + TimeOfStop",
  DriverAge: "represented by DriverAgeBand (base row)",
};

/* ── columnar store: per-dim Uint16 codes + string value tables ── */
export class ColumnStore {
  constructor(dims = EXT_DIMS, details = DETAIL_COLS, maxValues = 65534) {
    this.maxValues = maxValues;
    this.byK = {};
    for (const d of dims) this.byK[d.k] = this._entry(d, false);
    for (const d of details) this.byK[d.k] = this._entry(d, true);
  }
  _entry(d, detail) {
    return { d, detail, codes: new Map([["", 0]]), values: [""], data: [], overflow: null, n: 0, y0: null, y1: null };
  }
  addRow(raw, conv) {
    for (const k in this.byK) {
      const e = this.byK[k];
      let v = e.d.get ? e.d.get(raw, conv) : raw[e.d.src];
      v = String(v ?? "").trim();
      v = YN[v] ?? v;
      let code = e.codes.get(v);
      if (code == null) {
        if (e.values.length > this.maxValues) {
          if (e.overflow == null) { e.overflow = e.values.length; e.values.push("Other (overflow)"); }
          code = e.overflow;
        } else {
          code = e.values.length;
          e.codes.set(v, code);
          e.values.push(v);
        }
      }
      e.data.push(code);
      if (v !== "") {
        e.n++;
        const y = conv.y;
        if (y) { if (e.y0 == null || y < e.y0) e.y0 = y; if (e.y1 == null || y > e.y1) e.y1 = y; }
      }
    }
  }
  finalize() {
    for (const k in this.byK) { const e = this.byK[k]; e.data = Uint16Array.from(e.data); e.codes = null; }
    return this;
  }
  get(k, i) { const e = this.byK[k]; return e ? e.values[e.data[i]] : ""; }
  coverage(k) { const e = this.byK[k]; return { n: e.n, y0: e.y0, y1: e.y1 }; }
  populated() {
    const s = new Set();
    for (const k in this.byK) if (this.byK[k].n > 0 && !this.byK[k].detail) s.add(k);
    return s;
  }
}
