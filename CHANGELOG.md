# CHANGELOG — Cincinnati Civic Data Platform

> This file is the project's institutional memory for failures, decisions, and technical gotchas. Every session should begin by reading this file. `PROGRESS.md` is the narrative session log; this file is the *why-not* and *hard-won* reference. If you hit a dead end, document it here before pivoting — future sessions depend on it.

---

## Current Status

**Phase:** Go-live (pencils-down audit, December 2026)
**Last updated:** 2026-12-23
**Active focus:** Public launch. The audit's work was merged into `main` on 2026-12-04. Routine monthly refreshes publish themselves and unusual ones are held for review (MAINTENANCE.md §1); the 2 January 2027 run is the first to confirm the refresh works end to end. Licensed MIT (code) and CC BY 4.0 (text). The author is hands-off and looking for a new maintainer; the site says so. Hosting (Vercel) is interim.
**Live site:** https://www.cincycivicdata.org (since 4 December 2026; also https://cincinnati-civic-data.vercel.app)
**Build:** `npm run build` (tsc + Vite) passing

---

## 23 December 2026 — Recalculated the sensitive numbers from raw data

Each figure below was rebuilt with separate code, from the original source where one could be reached.

**Wrong, now fixed**
- **Police stops counted people twice.** The City's notes say one row is one person in one stop. In 2025, 5,109 of 24,020 rows are exact copies and 3,688 of 16,535 stops list two drivers. The page called rows "people". It now counts stops, once for each race recorded in them. 2025: 96 per 1,000 Black residents and 33 per 1,000 white residents, 2.9 times (was 142, 44 and 3.2). The gap shrank because stops of Black people list more people on average, not because of the exact copies: removing only those leaves it at 3.2. Both are shown.
- **Eviction rates mixed two weightings.** Filings were split by population and renters by housing units. Both now use housing units. East Westwood 15.0 → 17.2, North Avondale 9.0 → 12.1, Evanston 9.2 → 7.8. The city (9.1 → 9.2) and the highest neighborhood (Mt. Airy) hardly moved.
- **Income by race for very small groups.** Camp Washington showed a Black median income of $102,000 from 138 households, plus or minus 126. `build_acs.py` now also withholds a race figure when the standard error of its base is above 30%. That removes 4 of 40 Black medians, 4 of 47 white, and most Hispanic and Asian ones.
- **Police rates used a summed population.** They now use the Census Bureau's own city figures. The 2025 use-of-force gap goes from 7.4 to 7.3 times.
- **Building permits with several rows counted more than once** (about 3%) in the Displacement Index and Map & Compare. Each number now counts once. Zoning Reform Tracker still counts rows: repeats are spread evenly over its three years.

**Right:** Displacement Index scores matched the live page for all 43 neighborhoods before the permit fix, and the spot-checked ones after it. County mortgage approval by race matched the federal tool exactly. Neighborhood poverty, homeownership and population by race matched. Crime, fire/EMS and code enforcement files do not have the repeat problem.

**The Displacement Index groups are rough.** After the permit fix, three other reasonable versions (permits or abatements weighted two to one, or a minimum of 40 earlier permits instead of 20) moved 5, 8 and 3 of 43 neighborhoods to another group. The permit fix itself moved 5: Corryville and East Price Hill into "vulnerable and under pressure" (both at 51), Northside into pressure only, Pleasant Ridge and Sedamsville out of it. Sedamsville fell from 73 to 24 because it sits at the 20-permit minimum. The method note now says the groups are rough.

**Four claims reworded:** the survey does have six districts, which the City doesn't define; payroll is public (`55e3-bbia`); Medicare publishes readmissions by hospital and county; and we don't know what accessible-parking ticket records the City keeps. Never surface `wmj4-ygbf`, which lists employees by name with salaries.

**Not checked:** neighborhood-level mortgage rates were not rebuilt, only the county's. Most Disability Access gaps rest on searches; the City's ADA coordinator could confirm them.

---

## 22 December 2026 — Accuracy pass over the whole site

**We said the City didn't publish something it does.** The Police tab said use-of-force figures were unavailable and that the race of people force was used on was no longer public. Only the downloadable file is broken. The City's CincyInsights dashboard still shows yearly totals and race, as pictures of tables no script can read. The totals are now copied by hand (`src/data/forceDashboard.ts`), and only the map and neighborhood list are described as missing. **Lesson:** check insights.cincinnati-oh.gov before writing "the City does not publish".

**Meeting times were wrong.** Address Lookup listed City Council at 6:30 PM (it meets at 2:00 PM) and the Zoning Board of Appeals on third Mondays (third Thursdays). Dates were computed from a pattern, so they also fell on holidays: the next "first Friday" was New Year's Day. `CivicCalendar.tsx` now gives usual times and links to official schedules. The federal housing grant comment window was dropped because no City page confirmed it.

**Other corrections**
- Council: Gabe Davis replaced Seth Walsh; Ashlee Young is due to replace Meeka Owens in January. Missing office phones added. The Clerk's address was `councilclerk@`; the City publishes `clerkofcouncil@`.
- Lead: moved to the Health Department's 2025 report (30,995 lines, 40.5% resolved, as of 3 June 2026).
- Taxes: ITEP's totals predate Ohio's 2026 flat income tax. The page now says so. No newer Ohio set was found.
- Organizations: four phone numbers replaced with the ones on each group's own site. LISC lists no local number, so ours was removed. Communities Act Now was removed because its website is disconnected.
- Fourteen dead links replaced, mostly from the City's and Metro's site redesigns.
- Methodology said a maintainer approves every refresh. Routine ones publish automatically.
- Methodology's jump links (`#gaps` and so on) sent readers to the Neighborhoods tab, because the app reads the hash as a tab name. They now scroll. Never use a bare `#id` link on this site.

**Checked and still right:** all 19 live City datasets answer; CDC PLACES (2025), HMDA (2025), ACS 2020–2024, ITEP 7th edition and USALEEP are the newest editions. ACS 2021–2025 is due in January 2027. The city income tax is still 1.8% (a 2026 increase was proposed and shelved).

**New City data, not used yet**
- Reported traffic crashes `7iz8-ecuw` (2012 on, with neighborhood, severity and pedestrians). Future Work's street-safety idea now points to it.
- Deaths by neighborhood and cause `ispn-jcx7` and `is66-d39q` (2010–2023). Counts under 10 are hidden: 132 of 152 neighborhood overdose rows for 2020–2023. The Citywide tab's reason for not splitting overdoses holds.

---

## 22 December 2026 — Citywide tab and eviction filings

**Eviction claim corrected.** The site said tract-level eviction data needed a partner. The Eviction Lab publishes it: monthly filings for all 226 Hamilton County tracts from 2020. The new Housing Justice sub-view splits filings between neighborhoods the way `renterHouseholds` is split (corrected 23 December).
- evictionlab.org answers 403 to scripts, so `build_evictions.py` takes a hand-downloaded file and is not in `refresh_all.py`.
- 2020 is left out: 3,133 of 7,829 filings have the tract `bad_address`. From 2021 on it is 1–3%.
- Reuse terms were not found. The owner decided to publish neighborhood estimates with full credit; the downloaded tract file is not in the repository.

**Refresh.** `build_citywide.py` runs monthly. Two traps, both handled:
- **FBI zeros:** its API answers 0, not null, for months nobody has reported. "Last calendar year" would have read 2026 as complete on 2 January. The script waits until September for a new year.
- **`compare_data.py` missed new years:** it only noticed a year that *changed*, not one *added* to a series, so a headline could have gone stale with no review. An added year now holds the refresh.
Everything updated by hand is now in one list, `YEARLY_UPDATES.md`.

**Citywide tab.** Rules for what belongs there are at the top of `src/tabs/Citywide/index.tsx`. Stroke moved there from the 50 profiles.
- **Water:** the PFAS table has two plants. Miller's treated water shows none; Bolton's averages above the federal limit. Reading only the first page gives the wrong story. The table dates the August 2026 samples 2011.
- **Buses:** National Transit Database totals include paratransit and the streetcar. Filter `mode='MB'`.
- **Overdoses:** CDC's sub-county file (`4day-mt2f`) has 49 areas in the county; only 9 are entirely inside the city, and most counts are shown as "1-9".
- **Murders closed:** clearances can belong to earlier years' murders, so never draw them as a part of that year's total.
- **Left out:** jobs and wages (the Cincinnati Chamber has a dashboard), turnout (available by precinct), pension (belongs on Tax & Revenue), power shutoffs (no current local figure).

---

## 22 December 2026 — A stuck City file would have made 2026 look complete

**Problem (caught before it showed):** The Police tab opens on last year, and only the current calendar year was labelled "so far". The City's contact card file (`unm9-wj3w`) has had no stops after 8 December 2026, so from 1 January the tab would have shown 2026 as a full year.
**Fix:** `isPartialYear()` in `PoliceAccountability/shared.tsx` compares the year with the file's last record, not only with today's date. A past year that the file stops partway through is labelled "through Dec 8, 2026" and its bar is faded. Stops and use of force both use it.
**Limit:** It only sees where the file ends. If the City resumes with January records and never fills in December, 2026 will read as complete.

---

## 21 December 2026 — An emptied City file read as "0 uses of force"

**Symptom:** The Police tab said there were 0 use-of-force incidents, 0 involving a firearm, in every year, with no warning.
**Cause:** On 8 December 2026 the City cut `7mnm-yh6m` to 7 records, none with an `eventdate`. The file still answers HTTP 200, so every dated query succeeded with no rows. The 45-day staleness notice depends on the latest date, so with no dates it never appeared. The weekly check passed too: it only asks whether any row comes back.
**Fix:** An empty answer is now treated as missing data, not zero:
- Use of force: fewer than 100 dated incidents since 2020 shows "not available right now"; a single year with no records says so; a failed map no longer reports "0 incidents have a location".
- Stops, Profiles crime, Address Lookup crime: no records city-wide for the period shows "not available".
- Map & Compare: `loadCrime()` throws when the file has no offenses, so crime drops out of the ranking.
- `fetchSODA()` gives a plain sentence when the portal answers "must be logged in", instead of raw JSON. A bad app token is also a 403, so it checks the wording, not just the status.

**Checked the same day:** the six retired police datasets still answer 403. Reported crime `t9kw-3jfx` is current (2020 on; every neighborhood label matches the table). Contact cards `unm9-wj3w` run from 2009 to 8 December 2026.
**Not used:** Reported Shootings `dazd-t2f3` (2010 on, victims of any shooting) has no field for whether an officer fired, so it cannot replace the retired police-shootings file. Police Calls for Service `y8vb-stgi` is calls and self-initiated activity, not stops.

---

## December 2026 — Stroke in younger adults

### Stroke by age: what does and does not work (Dec 2026)
Checked while building the stroke section (now `Citywide/StrokeTopic.tsx`). Do not repeat these:
- **CDC BRFSS (`dttw-5yxu`), Ohio stroke by age:** ages 18–24 are suppressed in every year from 2011 to 2025, and ages 25–34 in all but 2022. Not usable for young-adult stroke. High blood pressure by age **is** usable (odd-numbered years).
- **CDC SMART BRFSS metro data (`j32a-sa6u`):** Cincinnati metro stroke prevalence has an overall figure only, with no age breakdown.
- **CDC county stroke mortality (`7b9s-s8ck`):** starts at age 35 and measures deaths, not strokes.
- **CDC PLACES `STROKE`:** all adults, no age split.
- **Cincinnati Fire/EMS (`vnsz-a3wp`):** no patient age field. Dispatch codes are also not diagnoses.

### Fire/EMS coding changed in August 2023
`cfd_incident_type_group` and `incident_type_desc` are empty on most rows after August 2023, and `incident_type_id` changed format (`28C1` became `STROKE - 28C1 NOT ALERT`). A query on the old fields shows a **false drop**. For a continuous series, match both formats: `incident_type_id like '28%' or incident_type_id like 'STROKE - 28%'`.

### Unresolved figure in Fisher et al. 2026
The text gives the 2020 rate for ages 20–54 as 62.18 per 100,000, but Figure 1A plots about 64 and the Table 2 subtypes sum to 64.04. The site does **not** use this number: the headline uses ages 20–39 and the trend chart uses the ischemic rates in Table 2. Ask the authors before adding an all-stroke rate for ages 20–54.

### `CompareBar` gained `baselineLabel`
The caption under the thin bar was hardcoded to "city". It still defaults to "city" but can be overridden, e.g. `baselineLabel="was"` for then-versus-now comparisons.

---

## December 2026 — Go-live audit: failures and decisions

### The City retired every police dataset the site used (June 2026)
Crime STARS `7aqy-xrv9`, crime PDI `k59e-2pvf`, traffic stops `ktgf-4sjh`, pedestrian stops `jx3x-rh6i`, use of force `748b-sht4`, force subjects `4gu6-tz3f`, firearm discharges `n625-s9aa` and shootings `r6q4-muts` all answer "authentication required", so the Police tab, crime cards and Explorer crime measure showed errors or zeros. Replacements: reported crime `t9kw-3jfx` (2020 on, updated weekly), contact cards `unm9-wj3w`, use of force `7mnm-yh6m`, CCA closed complaints `ii65-eyg6`. The use-of-force file stopped updating in September 2026 and no longer says who force was used on; the tab shows a notice after 45 days. Contact-card rows are people, not stops; count stops by report number.

### Neighborhood names silently returned zero records
City datasets use at least four spellings for the same place ("MT. ADAMS", "MOUNT ADAMS", "Mount Adams", "OTR", joint labels like "Hyde Park - Oakley", "Lower Price Hill_Queensgate"). Matching one spelling returned zero rows for the others, with no error. Fix: `src/data/neighborhoods.json` lists every spelling for the City's 50 SNAs; `soqlIn()` matches all of them; the Python scripts read the same table. Several tabs also kept their own neighborhood lists (Disability Access had 52 names, 12 matching nothing); all now use the canonical table.

### Nearest-centroid tract mapping counted suburbs as City neighborhoods
"Nearest neighborhood centroid within 5 miles" pulled Norwood, Cheviot, St. Bernard and other suburban tracts into City neighborhoods and averaged tract medians. Replaced by a population-weighted crosswalk from 2020 (and 2010) census blocks inside the SNA boundaries (`scripts/build_crosswalk.py`). Medians are recomputed from distribution bins. Some neighborhoods' tracts still mostly hold other people (California's one tract has 2,924 residents, 389 of them in California), so `tractFiguresFit()` keeps those 7 neighborhoods out of census-based rankings and the site says why.

### Routine data refreshes now publish themselves (December 2026)
The author stepped back to hands-off maintenance, so the monthly refresh pull request would have sat unmerged and the saved data would have aged. `scripts/compare_data.py` now compares each rebuild with what is live: build-date-only changes are dropped, routine changes are committed to `main` by the workflow, and anything unusual (new data year or bus-schedule period, records or filled-in values lost, many numbers moving over 30%, a failed script) is held in the pull request with its reasons. Tested on a real rebuild and on four simulated failures. A weekly workflow (`scripts/check_live_sources.py`) opens a `dataset-down` issue when a City dataset stops answering or updating; a retired dataset answers 403. A weekly Claude scheduled task works on held pull requests and `dataset-down` issues and opens pull requests, but never merges: AI-written code changes get one human look before they go public. The checks catch breakage, not plausible wrong numbers.

### Profiles equity chart no longer uses White residents as the baseline
The old default view drew every group as a gap from White residents and colored "worse" in red. That framing makes White outcomes the norm and reads deficits into groups (Urban Institute, *Do No Harm Guide*). The "Compare groups" view now places each group's own value on one scale, with a solid line for all residents of the neighborhood and a dashed line for the whole city (`neighborhood_acs.json`, same ACS tables as the race figures). The Black–White income ratio is kept as one sentence because the Urban League's *State of Black Cincinnati* reports it that way and local readers know it. The Police tab still compares with White residents, because the question there is whether police treat groups differently.

### Formula errors found in the rebuild
- Disability: "any disability" and "disability and poverty" used under-18 rows; rent burden counted the 25–29.9% bracket.
- Parks: the layer's square feet were read as square meters.
- Lead: completed replacements were counted as "confirmed copper" (the material field shows the new pipe), so about 4,900 replacements showed as 66.
- CDC PLACES dental measure was inverted ("no visit" was really the visit rate).
- City incentives: the City's file repeats an incentive's full value on every parcel it covers ($196.8M double-counted).
- Displacement quadrant labels had the axes swapped. Explorer scores used min–max scaling, so one outlier squeezed most neighborhoods together; now percentile ranks.
- **City revenue (`a9hy-bv25`) records money coming in as negative amounts** (accounting credits); refunds and corrections are positive. The Tax & Revenue tab kept only `amount > 0`, so it charted the refunds and corrections (about $160M of a $2.3B year in FY2026) and said income tax was 3% of revenue. `fetchCityRevenue()` now sums every amount and flips the sign. Bond and note proceeds (borrowing) and transfers or charges between City funds are their own categories and are left out of the totals; the tab says how much it left out. With that, income tax is about a quarter of revenue (24% in FY2026). `INCOME TAX-REAL PROPERTY` (resource code 8517) posts to the funds that receive property tax, so it is grouped with property tax, not income tax.
- Tax & Revenue: the Census API returns `250001` for household incomes above $250,000 (a cap, not a value), so the 2024 top-5% threshold now reads "$250,000 or more". The tax-rate note credited the 2020 cut to "Issue 7 (the 'Permanent Improvements' measure)"; the 0.3% was the transit earnings tax, ended by Issue 22 (Nov 2019) once Issue 7 (the county transit sales tax, May 2020) passed. The Ohio EITC box was removed: its rate (10%), its "refundable since 2023" claim and its mixed-year federal amounts could not be verified and conflict with what we understand of current law: Ohio's credit has been 30% of the federal credit, and not refundable, since tax year 2019 (House Bill 166). Confirm on tax.ohio.gov before re-adding anything like it.
- `pk9w-99n6` is the **Private Lot Abatement Program** (City clean-ups of overgrown or littered lots), not a "problem landlord" list. Describe it as lot clean-ups everywhere.

### Upstream changes
- Metro's old GTFS URL stopped working; `build_transit.py` replaces `convert_gtfs.py` and now records routes per stop.
- CAGIS removed the voting-precinct layer the site used; precincts come from `cagisonline.hamilton-co.org` Other_Districts layer 12. The zoning layer used before gave only a broad category; layer 13 gives the district (e.g. SF-2).
- HMDA's CSV endpoint now redirects and may gzip; `build_hmda.py` follows both and fails instead of writing an all-zero file.
- The City assigns neighborhoods to new permits months late, and Housing Unit Activity lists far fewer permits after mid-2025. Permit comparisons stop three months back.
- EPA published AirToxScreen 2020 (block-level, ArcGIS `Cancer_Risk_2020`); the site still uses 2019 and now says so. Switching is a method change (see `scripts/build_ejscreen.py`).

### The monthly refresh had been failing silently since at least July 2026
The old workflow ran every script under `set +e`, so script failures were hidden, and its last step failed every month with "GitHub Actions is not permitted to create or approve pull requests", leaving branches `data/auto-refresh-1`…`-7`. New: `refresh_all.py` reports each script and fails the run if any failed; `validate_data.py` blocks bad files; one rolling pull request. The repository setting still has to be turned on (`MAINTENANCE.md` §0).

### Removed
- `api/proxy.js` (unused, and it attached the project's Census and OHGO keys to any caller's request); the Worker's matching routes, including OpenRouter. `worker/` is now an optional click counter only.
- Public mockup pages, dead code (`useCensus.ts`, `src/utils/scoring.ts`, unused racial-equity sections), a traffic-camera card that contradicted the site's own "no surveillance feeds" commitment, unsourced neighborhood descriptions, an unsupported "senior vulnerability" score, red/green coloring of crime and disability rates.
- `public/data/community_councils.json`: a 2012 snapshot nothing read any more, which published volunteers' personal phone numbers and email addresses. Profiles read the City's live directory and show no officers' personal contacts.

### Decisions
- Spanish is hidden until a native speaker reviews the translation; partial machine translation is worse than none for a public civic site.
- The Future Work page lists only unbuilt ideas; it is not a progress tracker.
- The site address lives in one place (`src/config/site.ts`, `VITE_SITE_URL`).
- The source-line date reads "retrieved", because it is when this site's copy was made, not when the source published.

---

## Session 36 — Handoff Audit Gotchas

### Documented-but-nonexistent GTFS script (Jul 2026)
README instructed maintainers to run `node scripts/convert-gtfs.js` to refresh SORTA stop data. **That file never existed in the repo** — the documented procedure was impossible to follow, and nobody noticed because the seed data hadn't needed refreshing. Replaced with `scripts/convert_gtfs.py` (stdlib-only, matches the other build scripts' language, guards against truncated downloads by refusing to write <1,000 stops). Lesson: procedures in docs that were never executed are unverified claims — the handoff audit is the right time to actually run them.

### AI features removed (Jul 2026) — restoration pointer
All AI features were removed at Christian's direction: no funding for OpenRouter API costs, no maintainer to audit output quality. Removed: the Address Lookup "Plain English Summary" (including its carefully-tuned system prompt), the Police "Ask a Question" sub-tab, the Explorer top-5 AI blurbs, `callAI`/`callClaude` + `AI_ENDPOINT`/`AI_MODEL` in `src/utils/api.ts`, and the `/api/openrouter/` branch of `api/proxy.js`. `OPENROUTER_API_KEY` is no longer needed anywhere.
**To restore:** check out the commit tagged in this entry's git history (the last commit before "Remove AI features") — the prompts and UI are intact there. The public Roadmap lists the feature as `needs-partner` with three restoration conditions: sustained API funding, a named output-quality reviewer, and visible AI-generated disclosures. The dormant `worker/api-proxy.js` still contains an OpenRouter branch — intentionally left as reference; it is not deployed.

### Documentation drift caught in audit (Jul 2026)
- **USALEEP vintage:** the Limitations tab `VINTAGE_ROWS` said "2015–2019" — the actual data (and script, and UI section) is **2010–2015**, the only USALEEP release to date. Fixed. Lesson: `VINTAGE_ROWS` is hand-maintained and must be bumped whenever a data file's vintage changes.
- **OIS dataset UID:** README said `r6qu-muts`; the code (and CLAUDE.md) use **`r6q4-muts`**. Fixed in README.
- **License (resolved December 2026).** There was no LICENSE until December 2026; the author then chose MIT for code and CC BY 4.0 for text (`HANDOFF.md` §2).

---

## Session 30 — API Gotchas

### ACS B16001 — suppressed at census tract level
**Symptom:** `build_demographics.py` queried `B16001_001E` and `B16001_002E` (Language Spoken at Home). All 226 Hamilton County tracts returned `null` for both fields.  
**Fix:** Use `C16001_001E` (total population 5+) and `C16001_002E` (English only) — the collapsed table, which IS available at tract level. `B16001` is a highly detailed 120-column table that the Census Bureau suppresses at small geographies.  
**Pattern:** Always use `C16001` for tract-level language-at-home data. `B16001` is county/place only.

### ACS B01002_001E — median age returns decimal string, not integer
**Symptom:** `safe_int('31.6')` returns `None`, causing `medianAge: null` in output.  
**Fix:** Added `safe_float()` function alongside `safe_int()`. All median-type fields (and any ACS value that can be a decimal) must use `safe_float()` rather than `safe_int()`.

---

## Session 29 — API Gotchas

### CDC PLACES API — `$where` approach causes HTTP 400
**Symptom:** `build_health_outcomes.py` original query using `geographiclevel='Census Tract' AND stateabbr='OH'` in a `$where` param returns HTTP 400 Bad Request.  
**Fix:** Use `countyfips=39061` as a direct column filter (no `$where` needed). The API returns all measures for all Hamilton County census tracts without any further filtering needed. Then filter `measureid` in Python post-fetch.  
**Pattern:** `https://data.cdc.gov/resource/cwsq-ngmh.json?countyfips=39061&$limit=50000`

### HRSA ArcGIS FeatureServer URL — 400 from sandbox
**Symptom:** HRSA Health Center Finder ArcGIS URL returns HTTP 400 from the build environment.  
**Fix:** Not resolved. OSM Overpass data used as sole source. HRSA FQHCs are partially captured via OSM name keyword matching (e.g. "health center", "community health"). To fully populate FQHCs, run the script in an environment with access to `services1.arcgis.com`.

### SAMHSA Treatment Locator — unreachable from sandbox
**Symptom:** `https://findtreatment.gov/locator/v1/facilities` returns no data.  
**Fix:** Not resolved. Substance use treatment centers in the data come from OSM tags only (8 facilities). To enrich, run the script with network access to the SAMHSA API.

### `neighborhood_acs.json` structure — list, not dict
**Pattern note:** `public/data/neighborhood_acs.json` is a flat **list** of 226 census tract objects (each with `geoid`, `lat`, `lon`, etc.), NOT a dict keyed by geoid. Any script that reads this file must load it as a list and build its own index. `build_health_outcomes.py` was updated to handle this correctly.

---

## Failed Approaches

*Things tried that didn't work. Read this before attempting any of these again.*

| Date | Area | What Was Tried | What Happened | Lesson |
|------|------|---------------|---------------|--------|
| Early 2026 | Socrata auth | Passed app token as `X-App-Token` request header | Cincinnati's Socrata portal rejects with HTTP 403 — the header triggers a CORS preflight that the server won't allow | Always pass as `$$app_token` query param, never as a header |
| Early 2026 | SODA queries | Percent-encoded the `$where` key as `%24where` | Socrata parser silently fails or returns wrong results | Never percent-encode SODA parameter *keys*. Only values get `encodeURIComponent`. See `buildSODAQuery()` in `api.ts` |
| Early 2026 | Building permits | Used derived view `tsjj-dcaf` | No queryable columns — all queries return empty | Only use canonical dataset `uhjb-xac9` for building permits |
| Apr 2026 | CAGIS Parks | Queried layer 34 (Hamilton County Parks) | HTTP 400 — CAGIS silently removed that layer | Use layer 46 (`Cincinnati_Parks_and_Greenspace`). Field names also changed: `NAME` → `PARK_NAME`, `PARKTYPE` → `PARK_DESIGNATION`, `SHAPE__Area` → `PARK_SIZE_ACRES` |
| Apr 2026 | HUD program colors | Fuzzy string matching on raw HUD codes (e.g. "LMSA", "Sec 8 NC") against terms like "section 8" | Matchers never fire — raw codes don't contain plain-English substrings | Must use an explicit `PROGRAM_LABELS` map keyed to exact codes. Map lives in `HousingInventorySection.tsx` |
| Apr 2026 | AI judge arithmetic | Had AI model (LLM) compute composite scores from its own sub-scores | Model reported composites inconsistent with sub-scores (off by 20–30 pts) | Never trust LLM-computed arithmetic. Always recompute composites externally from the raw sub-scores |
| Ongoing | SORTA route data | Expected `routes` field in `sorta_stops.json` to be populated | All stops have `routes: []` — the GTFS static export doesn't include route assignments at stop level | Transit scoring uses stop *count*, not route count. Do not rebuild on assumption of route data |
| Ongoing | EJScreen live API | Planned to query EPA EJScreen API live | EJScreen has been offline since Feb 2025 | Use pre-built `public/data/neighborhood_ejscreen.json` (2019 vintage). Disclose offline status in UI tooltip. Do not attempt live queries |
| Ongoing | Community Perceptions by neighborhood | Tried to filter `gdf4-fqik` by neighborhood | Dataset has no neighborhood column — it's a city-wide resident survey | Show city-wide averages with clear disclaimer. Cannot be broken out per neighborhood with current data |
| Apr 2026 | Cincinnati FIPS place code | First attempt used `place:14000` for Cincinnati in Census ACS B19080 query | All 12 years returned HTTP 204 (no data) | The correct FIPS place code for Cincinnati city, Ohio is **`15000`**, not `14000`. Verified by listing all Ohio places in a single ACS query. Documented in `scripts/build_income_percentiles.py` |
| Apr 2026 | Pre-1989 Cincinnati income tax rate history | Attempted to source rate history earlier than 2.1% → 1.8% change (2020-10-02) | Cincinnati Finance Dept page only documents current + immediately prior rate. Pre-1989 rates widely cited anecdotally (2.1% since late 1980s) but no primary-source ordinance citation | **Do not fabricate dates.** `cincinnati_tax_rate_history.json` ships with only verified entries and an open invitation (GitHub issue) for primary-source contributions |

---

## Known Limitations

*Ongoing constraints that aren't bugs — just the reality of the data.*

- **Census tract → neighborhood figures are apportioned estimates** (census-block crosswalk since December 2026; the earlier nearest-centroid method is retired). For 7 neighborhoods the tracts mostly hold people who live elsewhere; the site says so and does not rank them.
- **OHGO traffic** only covers Ohio-managed roads (interstates, state routes). Cincinnati city streets are not in this dataset. Coverage note is shown in the UI.
- **Neighborhood outlines** are a static file (`public/data/sna_boundaries.geojson`, from `build_crosswalk.py`) since December 2026; the old live CAGIS URLs no longer exist.
- **AI features removed (Jul 2026)** — the AI summary, Police Q&A, and Explorer blurbs no longer exist in the app. Code and prompts preserved in git history; see Session 36 entry for the restoration pointer and conditions.
- **Spanish translations** are machine-generated and incomplete. The language switch is hidden (December 2026) until a native speaker reviews them.
- **Eviction data** by neighborhood comes from the Eviction Lab's monthly tract file, downloaded by hand (December 2026). Data by building or landlord still needs a partner.
- **First Street Foundation** (property-level flood probability) is a paid API — deferred indefinitely.

---

## Design Decisions

*Why things are the way they are. Read before proposing changes to architecture.*

| Date | Decision | Rationale |
|------|----------|-----------|
| Early 2026 | `$$app_token` as query param, not header | CORS preflight on header causes 403 from Cincinnati's Socrata portal |
| Early 2026 | `stripNeighborhoodName()` normalizes all neighborhood names to lowercase-alphanumeric | CPD datasets use UPPER CASE, GeoJSON uses Title Case — must normalize to match across sources. **Superseded Dec 2026:** normalizing case wasn't enough (datasets use different words, not just different case); all lookups go through `src/data/neighborhoods.ts` |
| Early 2026 | Pre-build static JSON files for slow data (parks, schools, transit equity, HMDA, HUD) | Live CAGIS/ArcGIS queries for 52 neighborhoods take 30–60 seconds. Static files load instantly. Build scripts live in `scripts/` |
| Early 2026 | Nearest-centroid mapping for Census tract → neighborhood | True spatial join requires PostGIS or a server-side process. Centroid approximation is good enough at neighborhood granularity. **Superseded Dec 2026:** it was not good enough (it counted suburban tracts); replaced by a census-block crosswalk built in Python, no server needed |
| Early 2026 | Vercel serverless function (`api/proxy.js`) for key injection | OpenRouter and Census keys must never be in the browser bundle. Proxy injects them server-side. **Superseded Dec 2026:** removed; nothing called it after the AI removal and Census pre-building, and an open key-attaching relay lets anyone spend the keys' quotas |
| Early 2026 | `minimax/minimax-m2.5` via OpenRouter for AI summaries | Cost-effective for summarization tasks; uses OpenAI-compatible message format. **Superseded Jul 2026: all AI features removed** (see Session 36) |
| Apr 2026 | SODA `count(*)` query for permit totals, not just fetching 500 rows | Without a separate count query, the total would be capped at the pagination limit, producing misleading numbers |
| Apr 2026 | Explicit `PROGRAM_LABELS` map for HUD codes | HUD's internal codes (e.g. "PD/8 SR", "RAD PH Conv") are not human-readable. Residents need plain English |
| Apr 2026 | `NeighborhoodExplorer` scoring runs schools dimension as disabled | No open, reliable school quality data source exists. Placeholder exists in code but does not score |
| Apr 2026 | Park Access and Flood Risk scores use pre-computed static files, not live CAGIS | 52 async CAGIS/FEMA queries took 30–60s on map load; replaced with `cagis_neighborhood_parks.json` (parks) and centroid-based FEMA lookup. **Superseded Dec 2026:** one center point can't describe a neighborhood's flood or park exposure; both now come from where residents live (`neighborhood_proximity.json`) |
| Apr 2026 | "Measured vs Modeled" badge convention | Introduced on the Tax & Revenue tab to separate primary-source facts (rate history, ACS income percentiles, city revenue ledgers) from modeled estimates (ITEP Ohio incidence applied to Cincinnati percentiles). Any future tab presenting modeled or imputed data should reuse the same badge + disclosure pattern so "this is a measurement" vs "this is a model" is load-bearing in the UI, not buried in footnotes |
| Apr 2026 | ITEP Who Pays? sourced statewide, disclosed as Ohio-wide proxy | ITEP does not publish a Cincinnati-specific incidence model. Using Ohio statewide incidence is the best available public source. The tab and the Limitations page both disclose that Cincinnati's tax mix (flat 1.8% municipal income tax) differs from the Ohio average — the model is a reasonable *pattern*, not a household measurement |
| Apr 2026 | New dedicated "Limitations & Methodology" tab rather than per-tab disclosures | Boundary ambiguity (SNA vs Community Council), nearest-centroid mapping, AI-generated-content disclosures, data vintages, and Legistar blockage each recur across many tabs. Consolidating them in one public page lets advocates and journalists cite one URL instead of digging through per-feature tooltips. Per-tab tooltips remain where they aid immediate interpretation; the Limitations tab is the authoritative long-form record |

---

## Data Source Quick Reference

*Field names and gotchas that have burned us before. The current dataset list, with where each is used, is in `README.md` and `Claude.md`.*

| Dataset | UID | Gotcha |
|---------|-----|--------|
| Crime STARS, Crime PDI, Traffic Stops (and all other pre-June-2026 CPD datasets) | `7aqy-xrv9`, `k59e-2pvf`, `ktgf-4sjh`, … | **Retired June 2026** ("authentication required"). Use `t9kw-3jfx`, `unm9-wj3w`, `7mnm-yh6m`, `ii65-eyg6` |
| Building Permits | `uhjb-xac9` | Use THIS, not `tsjj-dcaf`. Neighborhood is assigned months late |
| Food Safety | `rg6p-b3h3` | Per-violation rows; read statuses carefully ("Not In Compliance" is a violation) |
| Private Lot Abatement Program | `pk9w-99n6` | Lot clean-ups, **not** "problem landlords". Date field `sr_recd_date`; no generic `date` |
| Fire & EMS | `vnsz-a3wp` | Dispatch codes need grouping into plain call types |
| Tax Abatements | `tkp7-yf64` | Its own spellings ("Mount Adams", "OTR"); starts late 2023 |
| Code Enforcement | `cncm-znd6` | Repeats some cases word for word: de-duplicate |
| Commercial Economic Incentives | `m76i-p5p9` | Repeats an incentive's full value on every parcel: count each incentive once |
| Community Perceptions | `gdf4-fqik` | No neighborhood field: city-wide only |
| CAGIS Parks | layer 46 | Layer 34 was removed; use 46. Area field is in square feet |
---

## Legistar Integration (Phase 2) — Blocked

**Discovered:** 2026-04-10  
**Status:** Cincinnati's Legistar instance is NOT configured for API access.

Attempting `https://webapi.legistar.com/v1/cincinnati/bodies` returns:
```
LegistarConnectionString setting is not set up in InSite for client: cincinnati
```

The API infrastructure exists but the city has not enabled it. **Do not attempt live Legistar API calls** — they will return an error for all endpoints.

**Workarounds for Phase 2 (voting records / legislation):**
1. Cincinnati's Legistar *web interface* is public at `https://cincinnatioh.legistar.com/`. Deep links work for surfacing relevant legislation — consider linking directly into Legistar search results.
2. A one-time static scrape of recent ordinances (housing, police, infrastructure budgets) could power a pre-built JSON — lower fidelity than a live API but doesn't require the API to work.
3. Cincinnati Open Data portal (`data.cincinnati-oh.gov`) — check if any legislative/ordinance datasets exist there.

**At-large structure note:** Cincinnati City Council has no geographic districts. All 9 members are elected citywide. "Who represents me" cannot be address→district mapping — all 9 members represent every address. The feature should surface all 9 council members with contact info, framed as "these are your 9 representatives."
