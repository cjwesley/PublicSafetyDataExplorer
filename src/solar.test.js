import { expect, test } from "vitest";
import { solarForDate, toSec } from "./solar.js";

test("solar times match enriched CSV ground truth for 2004-01-02 within 1 minute", () => {
  // Ground truth from the astral-computed enriched CSV; the in-browser NOAA
  // method (used only for raw uploads) may differ by up to a minute.
  const s = solarForDate("2004-01-02");
  const min = (t) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
  expect(Math.abs(min(s.dawn) - min("06:47"))).toBeLessThanOrEqual(1);
  expect(Math.abs(min(s.rise) - min("07:19"))).toBeLessThanOrEqual(1);
  expect(Math.abs(min(s.set) - min("16:31"))).toBeLessThanOrEqual(1);
  expect(Math.abs(min(s.dusk) - min("17:03"))).toBeLessThanOrEqual(1);
});

test("toSec parses HH:MM(:SS) and rejects blanks", () => {
  expect(toSec("09:05:00")).toBe(9 * 3600 + 5 * 60);
  expect(toSec("22:30")).toBe(22 * 3600 + 30 * 60);
  expect(toSec("")).toBeNull();
  expect(toSec(null)).toBeNull();
});
