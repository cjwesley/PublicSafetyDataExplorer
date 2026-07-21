import { expect, test } from "vitest";
import { EXT_DIMS, DETAIL_COLS, EXCLUDED, BASE_CLAIMS, durBand, vehAgeBand, ColumnStore } from "./columns.js";
import { HEADER } from "./header-fixture.js";

test("every CSV column is claimed exactly once", () => {
  const claims = new Map();
  const claim = (name, role) => claims.set(name, (claims.get(name) || []).concat(role));
  BASE_CLAIMS.forEach((n) => claim(n, "base"));
  EXT_DIMS.forEach((d) => claim(d.src, "ext"));
  DETAIL_COLS.forEach((d) => claim(d.src, "detail"));
  Object.keys(EXCLUDED).forEach((n) => claim(n, "excluded"));
  for (const h of HEADER) {
    expect(claims.get(h), `column ${h} should be claimed exactly once, got ${JSON.stringify(claims.get(h))}`).toHaveLength(1);
  }
  for (const name of claims.keys()) {
    expect(HEADER, `claim ${name} is not a real column`).toContain(name);
  }
  expect(HEADER).toHaveLength(116);
});

test("ext dim keys are unique and don't collide with base row keys", () => {
  const baseKeys = ["y", "mo", "dow", "hr", "raceStd", "race", "sex", "age", "reason", "mv", "res", "after", "light", "beat", "op", "make", "sc", "hit", "csr", "dog"];
  const seen = new Set(baseKeys);
  for (const d of EXT_DIMS) {
    expect(seen.has(d.k), `duplicate dim key ${d.k}`).toBe(false);
    seen.add(d.k);
  }
});

test("durBand edges", () => {
  expect(durBand("")).toBe("");
  expect(durBand(null)).toBe("");
  expect(durBand("0")).toBe("0-5");
  expect(durBand("5")).toBe("0-5");
  expect(durBand("6")).toBe("6-10");
  expect(durBand("15")).toBe("11-15");
  expect(durBand("30")).toBe("16-30");
  expect(durBand("60")).toBe("31-60");
  expect(durBand("180")).toBe("61-180");
  expect(durBand("-25")).toBe("Entry error");
  expect(durBand("8116")).toBe("Entry error");
});

test("vehAgeBand edges", () => {
  expect(vehAgeBand("")).toBe("");
  expect(vehAgeBand("0")).toBe("0-2");
  expect(vehAgeBand("3")).toBe("3-5");
  expect(vehAgeBand("10")).toBe("6-10");
  expect(vehAgeBand("26")).toBe("26+");
  expect(vehAgeBand("-3")).toBe("");
  expect(vehAgeBand("95")).toBe("");
});

test("ColumnStore pools values, normalizes YN codes, tracks coverage", () => {
  const dims = [{ k: "a", src: "A" }, { k: "b", src: "B" }];
  const store = new ColumnStore(dims, []);
  store.addRow({ A: "1", B: "" }, { y: 2010 });
  store.addRow({ A: "Not applicable", B: "" }, { y: 2015 });
  store.addRow({ A: "", B: "" }, { y: 2020 });
  store.finalize();
  expect(store.get("a", 0)).toBe("Yes"); // raw code "1" decodes
  expect(store.get("a", 1)).toBe("Not applicable");
  expect(store.get("a", 2)).toBe("");
  expect(store.coverage("a")).toEqual({ n: 2, y0: 2010, y1: 2015 }); // "Not applicable" counts, blank doesn't
  expect(store.populated().has("a")).toBe(true);
  expect(store.populated().has("b")).toBe(false);
});

test("ColumnStore collapses values beyond the code limit to overflow", () => {
  const store = new ColumnStore([{ k: "a", src: "A" }], [], 3);
  ["v1", "v2", "v3", "v4", "v5"].forEach((v, i) => store.addRow({ A: v }, { y: 2010 + i }));
  store.finalize();
  expect(store.get("a", 0)).toBe("v1");
  expect(store.get("a", 1)).toBe("v2");
  expect(store.get("a", 3)).toBe("Other (overflow)");
  expect(store.get("a", 4)).toBe("Other (overflow)");
});

test("custom extractors read from raw or converted row", () => {
  const store = new ColumnStore(EXT_DIMS, []);
  store.addRow({ DurationOfStop: "12", VehicleAgeAtStop: "4", DriverZipClean: "60302" }, { y: 2015 });
  store.addRow({ DurationOfStop: "", VehicleYear: "2000" }, { y: 2010, zip: "60304" });
  store.finalize();
  expect(store.get("durBand", 0)).toBe("11-15");
  expect(store.get("vehAgeBand", 0)).toBe("3-5");
  expect(store.get("zip", 0)).toBe("60302");
  expect(store.get("durBand", 1)).toBe("");
  expect(store.get("vehAgeBand", 1)).toBe("6-10"); // raw fallback: 2010 - 2000
  expect(store.get("zip", 1)).toBe("60304"); // raw fallback: conv.zip
});
