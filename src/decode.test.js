import { expect, test } from "vitest";
import { fromRaw, fromEnriched } from "./decode.js";

test("fromRaw decodes numeric codes and computes derived fields", () => {
  const r = fromRaw({
    DateOfStop: "2015-06-15", TimeOfStop: "22:30:00", DriverRace: "2",
    DriverSex: "1", ReasonForStop: "1", TypeOfMovingViolation: "1", ResultOfStop: "1",
    DriversYearofBirth: "1990", BeatLocationOfStop: "O90", ZIP: "60302-1234", VehicleMake: "CHEVY",
    VehicleSearchConducted: "1", VehicleContrabandFound: "1", DurationOfStop: "15",
  });
  expect(r.y).toBe(2015);
  expect(r.race).toBe("Black or African American");
  expect(r.raceStd).toBe("Black");
  expect(r.sex).toBe("Male");
  expect(r.reason).toBe("Moving Violation");
  expect(r.mv).toBe("Speed");
  expect(r.res).toBe("Citation");
  expect(r.age).toBe("25-34");
  expect(r.beat).toBe("90");
  expect(r.op).toBe("Yes");
  expect(r.make).toBe("Chevrolet");
  expect(r.sc).toBe(true);
  expect(r.hit).toBe(true);
  expect(r.dur).toBe(15);
  expect(r.after).toBe("Yes"); // 22:30 in June is after sunset in Oak Park
});

test("fromEnriched passes through harmonized fields", () => {
  const r = fromEnriched({
    StopYear: "2010", StopMonth: "3", StopDayOfWeek: "Wed", StopHour: "8",
    DateOfStop: "2010-03-10", driver_race: "White", search_conducted: "True",
    search_hit: "False", AfterSunset: "No", DriverFromOakPark: "Unknown",
  });
  expect(r.y).toBe(2010);
  expect(r.mo).toBe(3);
  expect(r.hr).toBe(8);
  expect(r.raceStd).toBe("White");
  expect(r.sc).toBe(true);
  expect(r.hit).toBe(false);
  expect(r.after).toBe("No");
  expect(r.op).toBe("Unknown");
});
