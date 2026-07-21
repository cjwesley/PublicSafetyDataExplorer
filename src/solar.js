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
export function solarForDate(dateStr) {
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
export const toSec = (s) => (s && s.length >= 5 ? +s.slice(0, 2) * 3600 + +s.slice(3, 5) * 60 : null);
