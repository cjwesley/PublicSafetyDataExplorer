import { solarForDate, toSec } from "./solar.js";

/* ── glossary decode maps (ITSS_Field_Values) ── */
export const YN = { "0": "Not applicable", "1": "Yes", "2": "No" };
export const M_SEX = { "1": "Male", "2": "Female" };
export const M_RACE = {
  "1": "White", "2": "Black or African American", "3": "American Indian or Alaska Native",
  "4": "Hispanic or Latino", "5": "Asian", "6": "Native Hawaiian or Other Pacific Islander",
  "African American": "Black or African American", "Caucasian": "White", "Hispanic": "Hispanic or Latino",
  "Asian/Pacific Islander": "Asian or Pacific Islander", "Native American/Alaskan": "American Indian or Alaska Native",
};
export const M_REASON = { "1": "Moving Violation", "2": "Equipment", "3": "License Plate/Registration", "4": "Commercial Vehicle" };
export const M_MV = {
  "0": "Not applicable", "1": "Speed", "2": "Lane Violation", "3": "Seat Belt",
  "4": "Traffic Sign or Signal", "5": "Follow too close", "6": "Other",
  "SeatBelt": "Seat Belt", "Follow too Close": "Follow too close",
};
export const M_RESULT = { "1": "Citation", "2": "Written Warning", "3": "Verbal Warning", "Verbal Warning (stop card)": "Verbal Warning" };
export const RACE_STD = {
  "White": "White", "Black or African American": "Black", "Hispanic or Latino": "Hispanic",
  "Asian": "Asian", "Asian or Pacific Islander": "Asian", "American Indian or Alaska Native": "Native American",
  "Native Hawaiian or Other Pacific Islander": "Native Hawaiian/Pacific Islander",
};
export const MAKE_ALIAS = {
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
export const OP_ZIPS = new Set(["60301", "60302", "60303", "60304"]);
export const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const AGE_BANDS = ["Under 21", "21-24", "25-34", "35-44", "45-54", "55-64", "65+"];
export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/* ── row compaction ── */
export function fromEnriched(r) {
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
export function parseMaybe(v) { const n = parseFloat(v); return Number.isFinite(n) ? n : null; }
export const dec = (m, v) => (v == null || v === "" ? "" : (m[v] ?? v));
export function fromRaw(r) {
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
    zip: zip || "",
  };
}
