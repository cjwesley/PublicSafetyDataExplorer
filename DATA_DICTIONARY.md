# Oak Park Traffic Stops 2004–2022 — Data Dictionary

**File:** `OAK_PARK_TRAFFIC_STOPS_2004_2022_ENRICHED.csv` · 142,262 stops · 116 columns
**Source data:** Illinois Traffic and Pedestrian Stop Study (ITSS), agency-reported by Oak Park Police (IDOT agency code 13014). The study was created by SB30 (2003), began collecting Jan 1, 2004 — which is why the data starts in 2004 — and was made permanent by PA 101-0024 (2019). Data is officer-reported per stop; IDOT publishes it annually.
**What was done to it:** All numeric ITSS codes were replaced with their glossary labels, text-era labels were normalized to a single canonical vocabulary, and 20 derived columns were appended (marked **[NEW]** below). No source rows were dropped or altered beyond decoding.

---

## Read this first: the three data eras

The ITSS form changed over 19 years. Field coverage follows the form, not the analyst.

| Era | Years | What it means |
|---|---|---|
| **Legacy text** | 2004–2006 | Values entered as text. Search data lives in the legacy `SearchConducted` / `ContrabandFound` / `…SearchType` columns. `TypeOfRoadway` exists only here. No duration, no ZIP. |
| **Legacy coded** | 2007–2011 | 2007 adds `DurationOfStop` and the `Consent…` block. 2010 adds `ZIP` and switches data entry to numeric codes (now decoded). 2010–11 beats were zero-padded ("01") — normalized in `Beat`. |
| **Modern form** | 2012–2022 | IDOT's redesigned sheet: the granular `Vehicle…` / `Driver…` / `Passenger…` / `PoliceDog…` blocks replace the legacy search columns entirely. |

The lowercase columns (`driver_race`, `search_conducted`, `search_hit`, `consent_search_requested`, `consent_search_conducted`, `dog_sniff`, `dog_search_conducted`, `dog_search_hit`, `outcome`) were built by whoever compiled the source CSV to bridge the eras — they are populated for **all 19 years** and are the safest fields for cross-era trend analysis. `dog_*` values before 2012 are `False` by construction, not observation: dog data simply wasn't collected before 2012.

---

## Identity & stop basics

| Column | Meaning |
|---|---|
| `id`, `record_ref`, `year` | Compiler's record identifiers. `id` is unique. |
| `AgencyCode`, `AgencyName`, `agency_id` | 13014 / OAK PARK POLICE throughout. `agency_id` is empty. |
| `DateOfStop`, `TimeOfStop` | Date (ISO) and 24-hour time of the stop. 41 rows are missing time. |
| `DurationOfStop` | Length of stop in minutes. **2007+ only.** Contains entry errors (a −25 and values up to 8,116); filter to a sane range (e.g., 0–180) before averaging. |
| `ZIP` | **The driver's home ZIP code**, per the IDOT data sheet instructions — not the stop location. That's why Indiana ZIPs appear. Collected **2010+**. |
| `VehicleMake`, `VehicleYear` | As entered. 953 raw spellings of make — use `VehicleMakeClean`. |
| `DriversYearofBirth` | Driver's birth year. |
| `DriverSex` | Male / Female (ITSS offered only these two through 2022). |
| `DriverRace` | Officer-perceived race per the glossary. **Category change in 2010:** 2004–09 used a combined "Asian or Pacific Islander"; 2010+ splits "Asian" and "Native Hawaiian or Other Pacific Islander." Use `driver_race` for a consistent 19-year series. |
| `ReasonForStop` | The **initial** reason for the stop (per IDOT: a speeding stop that ends in a no-insurance citation is still "Moving Violation"). Values: Moving Violation, Equipment, License Plate/Registration, Commercial Vehicle. Seat belt counts as a moving violation. |
| `TypeOfMovingViolation` | Speed, Lane Violation, Seat Belt, Traffic Sign or Signal, Follow too close, Other, Not applicable. Quirk: 2004–06 rows sometimes carry "Other" here even for non-moving stops; left as reported. |
| `ResultOfStop` / `outcome` | The **most severe** outcome of the stop (Citation > Written Warning > Verbal Warning). One record per stop regardless of ticket count. |
| `BeatLocationOfStop` | Agency-defined location code, as entered. **This is the only location field ITSS collects — there is no street address.** See `Beat` and Known Limitations. |
| `TypeOfRoadway` | City Road / State Highway. **2004–2006 only.** |

## Search & contraband — legacy columns (2004–2011)

`SearchConducted`, `VehicleSearchType`, `DriverSearchType`, `PassengersSearchType`, `Passenger1–6SearchType`, `ContrabandFound`, `DrugsFound`, `AlcoholFound`, `ParaphernaliaFound`, `WeaponFound`, `StolenPropertyFound`, `OtherContrabandFound`, `DrugQuantity`, and the `Consent…` block (`ConsentSearchRequested`, `WasConsentGranted`, `WasConsentSearchPerformed`, `WasConsentContrabandFound`, `Consent…Found`, `ConsentDrugQuantity`, 2007–2011).

Search types in the text years: Consent, Custodial Arrest, Incident to Arrest, Probable Cause, Reasonable Suspicion, Other. In 2010–11 these arrived as retired numeric codes; `0` decodes to "Not applicable" (consistent with every ITSS field), and the ~120 rows with codes 1–7 are labeled `Legacy code N (unmapped)` because IDOT's current file spec no longer documents that retired code list — see Punch List.

## Search & contraband — modern blocks (2012–2022)

Four parallel blocks, each Yes / No / Not applicable per the glossary:

- **Vehicle:** `VehicleConsentSearchRequested`, `VehicleConsentGiven`, `VehicleSearchConducted`, `VehicleSearchConductedBy` (Consent / Other), `VehicleContrabandFound`, `Vehicle{Drugs,DrugParaphernalia,Alcohol,Weapon,StolenProperty,OtherContraband}Found`, `VehicleDrugAmount` (< 2 g … > 100 g).
- **Driver:** same pattern (`Driver…`).
- **Passenger:** same pattern (`Passenger…`).
- **Driver+Passenger contraband rollup:** `DriverPassenger…Found`, `DriverPassengerDrugAmount`.
- **Police dog:** `PoliceDogPerformSniffOfVehicle`, `PoliceDogAlertIfSniffed`, `PoliceDogVehicleSearched`, `PoliceDog…Found`, `PoliceDogDrugAmount`.

Per IDOT instructions, "Not applicable" is a real state (e.g., consent-given is N/A when consent was never requested) — don't treat it as missing.

## Cross-era harmonized columns (compiler-built, all years)

| Column | Meaning |
|---|---|
| `driver_race` | 6-value harmonized race: White, Black, Hispanic, Asian, Native American, Native Hawaiian/Pacific Islander. Best for 19-year trends. |
| `search_conducted` | True if any search (any era's definition) occurred. |
| `search_hit` | True if a search found contraband. Compute hit rate as hits ÷ searches, never hits ÷ stops. |
| `consent_search_requested`, `consent_search_conducted` | Consent-search flags bridged across eras. |
| `dog_sniff`, `dog_search_conducted`, `dog_search_hit` | Dog activity. **False before 2012 means "not collected," not "didn't happen."** |

## [NEW] Enrichment columns (appended)

| Column | Definition |
|---|---|
| `StopYear`, `StopMonth`, `StopMonthName`, `StopDayOfWeek`, `StopHour`, `StopDateTime` | Calendar decompositions of date/time. `StopHour` is blank where time is missing. |
| `DriverAge` | StopYear − DriversYearofBirth. **Accurate to ±1 year** (ITSS records birth year only). Blanked outside 14–100. |
| `DriverAgeBand` | Under 21 / 21–24 / 25–34 / 35–44 / 45–54 / 55–64 / 65+. |
| `VehicleAgeAtStop` | StopYear − VehicleYear; blanked when implausible. |
| `VehicleMakeClean` | Make normalized through an alias table built from this file's 953 raw spellings (CHEV/CHEVY→Chevrolet, NISS→Nissan, MERZ→Mercedes-Benz, MERC→Mercury, etc.); unrecognized values title-cased; OTHER/UNK→Unknown/Other. |
| `Beat` | `BeatLocationOfStop` normalized: uppercased, leading zeros stripped ("01"→"1"), leading letter-O-before-digits fixed ("O90"→"90"). No renumbering across eras — see Known Limitations. |
| `DriverZipClean` | ZIP reduced to a valid 5-digit form (handles ZIP+4 and a stray leading zero); unrecoverable entries blank. |
| `DriverFromOakPark` | Yes if `DriverZipClean` ∈ {60301, 60302, 60303, 60304}; No if another valid ZIP; Unknown if blank (all of 2004–09 is Unknown since ZIP wasn't collected). |
| `CivilDawn`, `Sunrise`, `Sunset`, `CivilDusk` | Local (America/Chicago, DST-aware) solar times for the stop date at Oak Park's centroid (41.885, −87.789), computed astronomically (astral/NOAA method). |
| `AfterSunset` | **Yes when the sun was below the horizon at the time of stop** — i.e., time > that day's sunset **or** time < that day's sunrise (a 1:00 AM stop is "after sunset"). Blank for the 41 missing-time rows. Split: 58,072 Yes / 84,149 No. |
| `LightCondition` | Finer 4-way split: Daylight (sunrise→sunset), Dusk (sunset→end of civil twilight), Dark, Dawn (civil dawn→sunrise). Dusk/Dawn are the ~30-minute ambiguous-light windows — useful for veil-of-darkness–style analysis. |

## Known limitations (honest edges)

1. **No GPS is possible from this file.** ITSS collects a beat code, not an address. Any lat/long column would be fiction. The query tool is built to light up a heat map automatically if you later obtain a CAD/RMS export with stop addresses.
2. **Beat codes are not comparable across eras.** ~2004–2018 uses beats 1–18; ~2016–2022 switches to 10/20…90 plus unit-style codes (51A, 53D, OD). These are different agency schemes, and some late-era values look like squad call signs rather than geography. No public document maps either scheme to the 8 community-policing zones, so none was invented.
3. **Race categories changed in 2010** (combined API → split Asian / NHPI). Use `driver_race` for cross-era race trends.
4. **ZIP is the driver's home ZIP** (confirmed against IDOT's data sheet instructions), so residency analysis is valid but stop-location analysis from ZIP is not.
5. **Officer-reported data.** Race is officer-perceived; IDOT's own reports note agencies are responsible for their data accuracy.
6. `DurationOfStop` has entry errors at both tails; 2020–2022 volumes reflect COVID-era enforcement changes.
