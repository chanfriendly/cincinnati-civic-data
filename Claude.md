# Cincinnati Civic Data Platform — Claude Instructions

## What This Project Is

A React/TypeScript web application that puts public records about Cincinnati's 50 neighborhoods in one place, for residents, community councils, organizers, journalists and students.

**Live site:** <https://www.cincycivicdata.org> (the address is set once, in `src/config/site.ts` / `VITE_SITE_URL`; cincinnati-civic-data.vercel.app also still serves it)
**Stack:** Vite 5 + React 18 + TypeScript (strict) + Tailwind CSS + Leaflet. Charts are plain HTML and SVG; there is no chart library
**Backend:** none. A static build on Vercel; every data request goes from the browser straight to a public API, or reads a file in `public/data/`.
**Deploy:** Vercel builds production from the `main` branch.
**Optional, not deployed:** `worker/` is a Cloudflare Worker that counted presses of an "Email the Clerk" button. The button is gone, so nothing uses it.

## Quick Reference

- **Changelog (failures and decisions):** `CHANGELOG.md` — **read this first every session**
- Progress log: `PROGRESS.md` — narrative session history, newest first (older entries describe code that has since changed). It ends with the December 2026 pencils-down note.
- **Brand Bible:** `BRAND_BIBLE.md` — editorial voice, color meaning, visualization philosophy, things to avoid. **Read before adding any visualization or section.**
- **Design system:** `DESIGN_SYSTEM.md` — color tokens, typography, components. Read before touching any page's visuals.
- **Site 2.0:** `docs/REDESIGN_2.0.md` — who the site is for, why each page is the way it is, and what still needs a second opinion.
- **Neighborhoods:** `src/data/neighborhoods.ts` + `neighborhoods.json` — the 50 neighborhoods, every spelling the City's datasets use, and how well census tracts fit each one. Every neighborhood lookup goes through it.
- **Facts:** `src/facts/` — every figure about a neighborhood, with its source, method, limits and who decides. Pages never format a number or write a caveat of their own.
- API helpers: `src/utils/api.ts` (`fetchSODA`); loading hook: `src/utils/useLoad.ts`
- Pages: `src/pages/` and `src/tabs/`; links: `src/utils/route.ts`
- **Checks:** `npm run check` (types, the site's sentences, the data files)
- **Operational handoff:** `HANDOFF.md` — accounts and keys, maintenance calendar, what breaks first, transfer checklist
- **Maintenance runbook:** `MAINTENANCE.md` — the monthly data refresh, per-dataset rebuild commands, manual procedures, troubleshooting
- **Yearly updates:** `YEARLY_UPDATES.md` — everything no script keeps current, by month

## Starting a Session

1. Read `CHANGELOG.md`: known failures, design decisions and gotchas, so you don't repeat dead ends.
2. Run `npm install` and `npm run dev`, open <http://localhost:5173>, and check the browser console before changing anything.
3. **Ideas for later** (`src/tabs/Roadmap/index.tsx`, `GROUPS`): it lists only ideas that are *not* built, grouped by what stands in the way. When an idea ships or is dropped, remove it. Never mark items "completed" or "in progress" there: the public page is not a progress tracker.
4. After finishing work: add dead ends and decisions to `CHANGELOG.md`; update `MAINTENANCE.md`/`README.md` if a script, dataset or setting changed; update `SOURCE_ROWS` in `src/tabs/Limitations/sourceList.ts` if a data year changed. If you typed a figure into a page, add it to `TYPED` in `scripts/check_facts.mjs`.

## Architecture Principles

These guide every feature decision. When evaluating new work, run it through these before building:

- **Distill, don't display** — every data point should answer "what does this mean and what should I do?" not just "here's another chart." Fewer surfaces, more synthesis.
- **Data to action** — surface who made the decision, what civic opening exists, and which organization is already working on it. Awareness without a path to action is a dead end.
- **Cincinnati first, then portable** — deep local specificity (council members by name, Cincinnati orgs by mission, Cincinnati history) before any generic abstraction. Don't dilute with common denominators prematurely.
- **Permanent over band-aid** — before building a workaround, ask: will this be made obsolete when the real data source opens? If yes, skip it and invest in something that has permanent value. Example: copying ordinances off a web page is wasted work once a feed has them. A civic org directory never becomes useless.
- **Build the data model first** — for features waiting on data that isn't public yet, design the TypeScript interface first so wiring it in later is fast.
- **Measured vs modeled — disclose load-bearingly** — when a visualization combines primary-source data (e.g. ACS percentiles) with a model applied from outside the local geography (e.g. ITEP Ohio incidence), tag each with a visible badge. "Modeled" content needs its caveats and sourcing directly adjacent to the chart, not in a footnote. The tax page (`src/tabs/TaxRevenue/`) is the canonical implementation of this pattern.

## Known Failures (Quick Reference)

> Full detail and rationale in `CHANGELOG.md`.

- **City datasets get retired.** In June 2026 the City replaced every Police Department dataset the site used; the old IDs (`7aqy-xrv9`, `k59e-2pvf`, `ktgf-4sjh`, `jx3x-rh6i`, `748b-sht4`, `r6q4-muts` and others) now answer "authentication required". Don't reintroduce them.
- **A City dataset can be emptied and still answer HTTP 200.** Error handling alone does not catch that. Never show a count, or feed a score, from a file with no records for the period city-wide; say the data is unavailable.
- **Neighborhood spellings differ by dataset** ("MT. ADAMS", "Mount Adams", "OTR", joint labels such as "Hyde Park - Oakley"). Matching one spelling silently returns zero records. Always use `soqlIn()` / `resolveNeighborhoodKey()` from `src/data/neighborhoods.ts`.
- **Never assign a tract to the nearest neighborhood center.** That pulled suburban tracts (Norwood, St. Bernard…) into City neighborhoods. Tract figures go through the census-block crosswalk (`scripts/build_crosswalk.py`).
- **Some neighborhoods' census figures mostly describe other people** (California, Linwood, English Woods, South Cumminsville, Paddock Hills, Columbia-Tusculum, East Westwood). Use `tractFiguresFit()` / `tractShareNote()`; don't rank them on census measures.
- **CAGIS removes and renumbers layers without notice** (parks layer 34 → 46; voting precincts moved). If a map query returns HTTP 400, find the current layer first.
- **Socrata auth header:** an `X-App-Token` header causes a CORS 403. Send `$$app_token` as a query parameter.
- **SODA key encoding:** never percent-encode `$where`, `$limit` and other keys. Only values get `encodeURIComponent`.
- **Building permits derived view:** `tsjj-dcaf` has no queryable columns. Use `uhjb-xac9`.
- **The code enforcement file cuts house numbers.** `cncm-znd6` leaves out the first digit from 1 to 9 that has a zero after it, and the zero: 2408 is written "28", and 2000 RADCLIFF DR has no number. It happens to about three addresses in ten. Its points on the map are right. Never match its addresses directly: use `cutKey()` and `houseNumbers()` in `src/tabs/AddressLookup/cutNumbers.ts`.
- **Rows are not events.** Police contact cards repeat many people (22% of 2025 stops list the driver twice), so `stops.ts` counts stops per race, never rows. Permits: `count(distinct permitnum)`. Lot clean-ups: `distinct sr_number_key`. Crime reports: `distinct reportnumber`. Complaints: `unique_case_number`. Code enforcement repeats some cases word for word (use `uniqueBy()`); the incentives file repeats a deal's full value on every parcel it covers (count each deal once).
- **Residential tax breaks are in two files.** "Current" in the name of `tkp7-yf64` means since November 2023. Everything before is in `6ck4-ukva`. Neither has an end date. A break's value is what goes untaxed, which stops at the City's limit: never call it what the work added. The newer file runs months late, so an empty month isn't a drop: count up to its newest `date_added`. Some addresses in the older one are a mailing address, or sit on a default spot downtown, so look there by address and check the neighborhood (`oursOf()` in `Records.tsx`).
- **City spending is `55e3-bbia`.** `qmwc-pyt8` is only payments to vendors. Sort by the City's code numbers, never by the words in a line's name.
- **People's names are never shown.** The county's owner list, permits and complaint reports hold them. `src/utils/companies.ts` decides which names are companies; when in doubt a name is a person's. Never request `HMSD_FLAG`, `DELQ_TAXES` or `FORECL_FLAG` from the parcel layer.
- **The City assigns neighborhoods to new permits months late.** Permit comparisons stop three months back on purpose.
- **Check CincyInsights before saying the City doesn't publish something.** Its dashboards (insights.cincinnati-oh.gov) hold figures the downloadable files leave out, such as the race of people police used force on.
- **Never compute public meeting dates from a pattern.** The old calendar listed meetings on holidays and Council at the wrong hour. `CivicCalendar.tsx` gives usual times and links to official schedules.
- **EJScreen is offline** (since February 2025). Air toxics come from AirToxScreen via `scripts/build_ejscreen.py`. Do not query EJScreen live.
- **Community Perceptions Survey** (`gdf4-fqik`) has no neighborhood field, only six numbered districts the City doesn't define. City-wide only.
- **Council's feed is open, under the client name `cincinnatioh`,** not `cincinnati`. Browsers can't read it from another site and it refused a plain script. See "Council's records" in `CHANGELOG.md`.
- **Overdose deaths have four counts that don't follow on from each other** (CDC final, CDC early, the county's dashboard, the coroner). The chart is CDC only. The table in `CHANGELOG.md` says what each one counts.
- **Counts of police force don't all count the same thing.** The court monitor's counts for 2003 and 2006 leave out people hurt in an arrest, and the City's include them, so the police reform story leaves those years blank. Counts before September 2002 are too low. `CHANGELOG.md` lists what each source counts.
- **FEMA's risk ratings go by total dollars,** so any large county looks bad on them, and the total includes earthquakes. `build_climate.py` takes earthquakes out and divides by residents. Don't quote any FEMA rating.
- **FEMA's tornadoes a year (`TRND_AFREQ`) isn't a count.** It spreads each tornado over everything within 50 miles. Use `TRND_EVNTS` for how many a county has had, and `scripts/count_tornadoes.py` for how many came near a city.
- **One airport isn't Cincinnati.** Days at 95°F or hotter average four a year at the main airport, in Kentucky, and five at Lunken. Give both. They've been fewer lately, not more: the 14 to come are a projection.
- **The heat map was modeled partly from trees.** When you say heat and trees go together, say that, or use the thermometers' own readings (`driven`). Label the map Modeled.
- **Nobody forecasts heat by neighborhood.** The projections give the whole county one number. The survey of air conditioning covers the metro area, and CDC's sleep figures are modeled from who lives in a place. Don't map any of the three by neighborhood.
- **Heat calls are coded three ways** in `vnsz-a3wp`: "20A1H", "20A1" and, since August 2023, "HEAT/COLD - 20A1". Searching for one makes them seem to start or stop. A call shows where someone got sick, not where they live, so never use it to compare two neighborhoods' homes, and never say that the calls have gone up.
- **Income goes with central air, not with a cooler home.** Among homes with central air, about as many got too hot at any income. Don't write that money keeps people cool without saying how.
- **The sewer district's court reports print people's addresses.** Commit only the totals `build_backups.py` writes.
- **Murder arrests and murder convictions are two separate counts.** The Attorney General's dashboard doesn't link them, so never divide one by the other and call it a conviction rate.
- **The one-night homeless count hides the change.** It has been about 1,000 since 2015 while the number of people found outside over a year more than doubled from 2022 to 2024. Lead with the yearly count.
- **Don't use the Health Department's "excess years of life lost".** It adds up only the places and years that did worse than the city, so much of it is chance. Use counts of deaths over many years, from the same dashboard.
- **A bare `#id` link changes the page,** because the hash is the address. Scroll with a button.
- **Stroke by age is regional only.** `Citywide/StrokeTopic.tsx` covers five counties. Don't add neighborhood breakdowns: no public source supports them (`CHANGELOG.md` lists what was tried).
- **CDC PLACES rejects `$where`** (HTTP 400). Filter with plain parameters.

## Project Architecture

### The Pages

A link is a hash: `#neighborhoods/avondale/home`. `src/utils/route.ts` lists every form and handles Back.

| Menu | Link | Code | What it shows |
|------|------|------|---------------|
| (front door) | none | `src/pages/Home.tsx`, `HomeFacts.tsx` | One question, the map, the six stories, and findings from around the city |
| Address | `#address` | `src/tabs/AddressLookup/` | Seven questions about one address: City records, lead pipe, flood zone, zoning, what's nearby, crime reports, where to vote. Traffic too, with an OHGO key |
| Neighborhoods | `#neighborhoods` | `src/pages/Neighborhoods.tsx` | Choose one of the 50 |
| | `#neighborhoods/<key>` | `src/pages/neighborhood/` | What stands out, five questions (`src/facts/questions.ts`), who to talk to |
| | `#neighborhoods/<key>/all` | `src/pages/record/` | Every number, City records for chosen dates, a spreadsheet |
| | `#neighborhoods/compare` | `src/pages/compare/` | Tick what matters; all 50 in order, and why |
| City | `#topics` | `src/pages/Topics.tsx`, `src/data/topics.ts` | Every question about the whole city, each with its answer |
| | `#displacement`, `/evictions`, `/zoning`, `/incentives`, `/owners` | `src/pages/Housing.tsx`, `src/tabs/Displacement/`, `src/tabs/OwnerActivity/` | Rising costs, evictions, zoning reform, tax breaks and grants, who owns a building |
| | `#police`, `/force`, `/complaints` | `src/tabs/PoliceAccountability/` | Stops, use of force, complaints |
| | `#tax` | `src/tabs/TaxRevenue/` | Who pays (modeled), the City's income tax, the City's money. Uses **Measured** and **Modeled** labels |
| | `#lead`, `#accessibility` | `src/tabs/LeadSafety/`, `src/tabs/Accessibility/` | Lead pipes; disability |
| | `#citywide/<topic>` | `src/tabs/Citywide/` | Eight topics that exist only for the whole city, county or region. The rules for what belongs are at the top of `index.tsx`; keep it to eight |
| | `#story` | `src/pages/Story.tsx` | How long people live, told as you scroll. It ends with what people die of early in Avondale and Hyde Park (`story/early.ts`) and what research says may be behind it (`story/LifeResearch.tsx`). **Never say what causes the gap, or how much of it one thing explains** |
| | `#story/tax-breaks` | `src/pages/TaxBreakStory.tsx` | Who gets a tax break for fixing up a house or building one, told the same way |
| | `#story/company-houses` | `src/pages/CompanyStory.tsx` | Who owns the city's houses, what companies own, and how that compares with eight other cities and the country (`src/data/housesElsewhere.ts`) |
| | `#story/evictions` | `src/pages/EvictionStory.tsx` | Where eviction cases come from. **Never name a private landlord, an address or a tenant there** |
| | `#story/police-reform` | `src/pages/PoliceStory.tsx` | Whether the 2002 police reform lasted: force, arrests, race, stops and deaths since 1995. Figures and their sources are in `story/policeReform.ts`. **Name nobody but Timothy Thomas, and never say why force fell or rose** |
| | `#climate/heat`, `/basements` | `src/tabs/Climate/` | The hottest neighborhoods with their trees drawn on the same map, how much warmer mornings may get and what cools people's homes (`HeatHomes.tsx`), and where sewers backed up in two storms. **Totals for a neighborhood only, never an address** |
| | `#story/climate-haven` | `src/pages/ClimateStory.tsx` | Whether the City is right that disasters are less of a risk here: weather costs by county, a warmer and wetter record, heat, sewers, and who has moved. Figures for all three climate pages are in `story/climate.ts`. It ends with what experts recommend and how far Cincinnati has gotten (`story/ClimateAdvice.tsx`): **add nothing there without a named body that recommends it, and a link**. Write temperatures with °F. **Never say climate change caused a storm, or why anyone moved** |
| (button) | `#sheet` | `src/pages/MeetingSheet.tsx`, `src/sheet/` | Up to four findings on one page to print. Kept in the visitor's browser |
| About | `#about`, `#about/future` | `src/tabs/About/`, `Limitations/`, `Roadmap/` | How the site works, every source, ideas for later |

### Key Files

```
src/facts/                        Every neighborhood figure: measures.ts (saved files), live.ts (City files),
                                  facts.ts (compare, certainty, what stands out), answers.ts, sources.ts,
                                  deciders.ts (who decides), words.ts (how numbers are written)
src/data/topics.ts                Every citywide question and its answer in a line
src/data/topicNotes.ts            What stands behind each answer: caveat, certainty, sources, method, limits
src/data/neighborhoods.ts/.json   The 50 neighborhoods, spellings, populations, tract fit
src/components/v2/                Shared parts: map, line of fifty, bars, evidence panel, search
src/pages/story/                  How a story is told (Telling.tsx), the drawing parts they share (drawing.tsx, shapes.ts, Trees.tsx),
                                  and each one's picture and figures
src/components/ui/                Groups that can help, council, meeting times, error and waiting states
src/v2.css                        Styles for every page, and for print
src/utils/api.ts                  Socrata, CAGIS, FEMA and OHGO helpers
src/utils/route.ts                Links, Back and page titles
src/config/site.ts                Site name and address (VITE_SITE_URL)
src/config/correction.ts          "Tell us if we're wrong": the form, already filled in
src/tabs/Limitations/sourceList.ts  The public list of every source
src/tabs/Displacement/costs.ts, scoring.ts   The rising-costs scores
src/tabs/OwnerActivity/county.ts  The county's owner list, and the rules for asking it
scripts/                          Data build scripts; refresh_all.py runs them. validate_data.py checks the files,
                                  check_facts.mjs the site's sentences, check_links.py its links
public/data/                      Files the scripts write (see README "Saved data files")
```

### Data Sources

#### City of Cincinnati open data (Socrata) — data.cincinnati-oh.gov

For field names, read the code that queries a dataset (`grep -rn '<id>' src`) and the dataset's page; the City has renamed fields before.

| Dataset | ID | Used in |
|---------|-----|---------|
| CPD Reported Crime | `t9kw-3jfx` | Address, neighborhood pages, Compare |
| CPD Contact Cards | `unm9-wj3w` | Stops |
| CPD Use of Force Incidents | `7mnm-yh6m` | Use of force (**unusable since 8 December 2026**: 7 records, no dates; yearly totals and race are copied by hand from the City's dashboard into `src/data/forceDashboard.ts`) |
| CCA Closed Complaints | `ii65-eyg6` | Complaints |
| Building Permits | `uhjb-xac9` | Rising costs, Zoning reform, Who owns a building, every number for a neighborhood |
| Residential Tax Abatements (Current) | `tkp7-yf64` | Approvals since November 2023: Address, Who owns a building, Rising costs, every number for a neighborhood, and the tax break story through `scripts/build_tax_breaks.py` |
| Residential Tax Abatements, earlier | `6ck4-ukva` | Applications from 2012 to October 2023: Address, Who owns a building, and the tax break story through the same script |
| Private Lot Abatement Program | `pk9w-99n6` | Address, Who owns a building, neighborhood pages. **Always describe as "City lot clean-ups"; never "blight", "problem properties" or "problem landlords".** |
| Code Enforcement | `cncm-znd6` | Address, Who owns a building, Rising costs, and the story of who owns the city's houses through `scripts/build_company_houses.py` (**about three house numbers in ten are cut short**, see Known Failures) |
| Inspections & Certificates | `ivda-umw7` | Address, Who owns a building |
| Housing Unit Activity | `xedz-tk7q` | Rising costs, Who owns a building (far fewer permits listed after mid-2025) |
| Commercial Economic Incentives | `m76i-p5p9` | Tax breaks and grants, Who owns a building |
| 311 Service Requests | `gcej-gmiw` | Neighborhood pages |
| Community Perceptions Survey 2025 | `gdf4-fqik` | Every number for a neighborhood (city-wide only) |
| Community Council Information | `h68y-9f7w` | Neighborhood pages (officers' personal contacts are deliberately not shown) |
| Fire Incidents (including EMS) | `vnsz-a3wp` | Neighborhood pages, and heat calls through `scripts/build_heat_calls.py` |
| Food Safety Program | `rg6p-b3h3` | Every number for a neighborhood |
| GCWW Lead Service Line Replacement | `b4xq-u3su` | Lead pipes, Address |
| City Revenue | `a9hy-bv25` | Taxes, through `scripts/build_city_money.py`. Revenue is recorded as **negative** amounts: sum and negate, never filter `amount > 0` |
| Expenses by Object Code | `55e3-bbia` | Taxes, through the same script. Every dollar spent, payroll included. Sorted by the City's code numbers: **do not add AI/LLM classification** |

#### Other live sources

| Source | Purpose | Auth |
|--------|---------|------|
| Mapbox Geocoding | Address → coordinates (Address, Who owns a building) | `VITE_GEOCODING_API_KEY` (public token, domain-restricted) |
| Hamilton County CAGIS | Zoning, historic districts, precincts, parks | None. Both ArcGIS Online and `cagisonline.hamilton-co.org` allow browser requests |
| Hamilton County parcels | Who owns a building: the Auditor's records, published by CAGIS each quarter (`src/tabs/OwnerActivity/county.ts`) | None |
| FEMA NFHL | Flood zone (falls back to CAGIS's copy) | None |
| OHGO | Traffic incidents and work zones (optional) | `VITE_OHGO_API_KEY` |
| CARTO basemap | Map tiles (OpenStreetMap's own, drained of color, when there is no key) | `VITE_CARTO_BASEMAPS_KEY` |

Static sources (Census ACS, CDC PLACES and USALEEP, HMDA, HUD, EPA AirToxScreen, USDA, Metro GTFS, HRSA, CRC, the county's owner list, the City's accounts, tax breaks on houses, who owns the city's houses, eviction cases, weather costs and records, heat and trees, sewer backups) are rebuilt into `public/data/` by `scripts/`. `README.md` lists every file with its source and script.

## Data Maintenance & Automated Refresh

`MAINTENANCE.md` is the operator runbook; keep it in sync with any script change. In short: `.github/workflows/refresh-data.yml` runs on the 2nd of each month, runs `scripts/refresh_all.py` (every build script, continuing past failures), checks the output with `scripts/validate_data.py`, recalculates the numbers behind typed sentences with `scripts/check_facts.mjs`, and then publishes a routine refresh to `main` or holds an unusual one in a pull request, "data: monthly refresh". It needs the `CENSUS_API_KEY` Actions secret and the repository setting "Allow GitHub Actions to create and approve pull requests" (both in place on 25 December 2026). `build_crosswalk.py` runs only with `--crosswalk`. `build_evictions.py` and `build_eviction_addresses.py` run by hand, because the Eviction Lab blocks automated downloads. `build_company_cities.py` runs by hand each October, because it depends on eight other cities' servers. `build_cooling.py` runs by hand about every four years, when the American Housing Survey includes Cincinnati. `build_water_map.py` runs by hand, only if the Water Works publishes a newer map of its two plants. `build_heat.py` (then `build_tree_marks.py`) and `build_backups.py` run by hand on files you download, only if the city is measured again or another storm is worth adding. `us_map.py` never needs to run again.

## Critical Patterns — Do Not Break

### SODA Query Encoding

SODA parameter **keys** (`$where`, `$limit`, etc.) must be passed **literally** — never percent-encode them. **Values** are URL-encoded by `encodeURIComponent`. See `fetchSODA()` in `src/utils/api.ts`.

```
CORRECT:   $where=neighborhood='OVER-THE-RHINE'
INCORRECT: %24where=neighborhood='OVER-THE-RHINE'   ← breaks Socrata parser
```

### Socrata App Token

Optional (all datasets used are public). If set, it is passed as the `$$app_token` query parameter — never as an `X-App-Token` header, which triggers a CORS preflight the City's portal rejects with 403.

### Neighborhoods

Everything uses the City's 50 Statistical Neighborhood Approximations. `resolveNeighborhoodKey()` maps any spelling to the canonical key; `soqlIn(field, n)` builds a `$where` that matches every spelling a dataset might use; `deptPopulation()` gives the right denominator when a department combines two neighborhoods into one label. The Python scripts read the same table through `scripts/sna_common.py`.

### Census figures for neighborhoods

Tract values are apportioned to neighborhoods by where residents live (2020 census blocks; 2010 blocks for sources on 2010 tracts). Medians are recomputed from distribution bins, not averaged. Small samples are suppressed, and so are race figures whose base has a standard error above 30% (`MAX_REL_ERROR` in `build_acs.py`). When a rate has a filing or event count on top and households below, split both with the same weights (`'hu'`). When a neighborhood's tracts mostly hold people who live elsewhere, say so next to the figure and don't rank it.

### Wording on sensitive data

Follow what the site already does: rates per 1,000 residents next to the city rate, not raw counts; no red/green "good/bad" coloring of crime, disability or demographic rates; notes on reporting bias, daytime population and small neighborhoods; no causal claims the data can't support; never label a person or owner from administrative records.

### AI — REMOVED (July 2026)

All AI features (Address Lookup summary, Police Q&A, Explorer blurbs via OpenRouter) were removed: no funding or maintainer for them. Code and prompts are in git history (CHANGELOG Session 36). Do not re-add AI calls without a funded plan and a named quality reviewer; the Future Work page states the conditions.

### CAGIS Queries

Point-in-polygon: `queryCAGISPoint(serviceUrl, lat, lng)` — 8-second timeout, one retry, throws on error.

### Compare

`src/pages/compare/`: the visitor ticks what matters (`choices.ts`), and all 50 neighborhoods go in order (`rank.ts`). A neighborhood's score is the share of the others it does as well as or better than. A gap smaller than the measure's `minGap` counts as no difference. A neighborhood without a fair figure on anything chosen isn't placed, and the page says why. What is chosen lives in the link, so an answer can be shared. Left out on purpose: who lives somewhere (income, race, age), lot clean-ups, air toxics, building permits and schools.

### Certainty

`facts.ts` labels every figure counted, estimated or rough. Rough means any one of: the census areas don't fit the neighborhood (`tractFiguresFit`), half of the 90% range is wider than the typical spread between neighborhoods, or the measure has its own reason. Rough figures are shown with their label. Neighborhoods whose tracts don't fit are never ranked.

### Print

Every page prints. `src/v2.css` ends with the print rules. Give buttons, searches and menus `no-print`, and a part that waits for a choice `picks-one`. Phone rules are `@media screen`, so paper gets the wide layout.

## Environment Variables

| Variable | Notes |
|----------|-------|
| `VITE_GEOCODING_API_KEY` | Mapbox public token (`pk.…`), restricted to the site's domain. Without it, the address searches are disabled |
| `VITE_SITE_URL` | Public address of the site; defaults to `https://www.cincycivicdata.org` |
| `VITE_CARTO_BASEMAPS_KEY` | Free key for the light street map. Without it the maps use OpenStreetMap's tiles |
| `VITE_OHGO_API_KEY` | Optional; enables traffic on the address page |
| `VITE_SOCRATA_APP_TOKEN` | Optional; raises rate limits only |
| `VITE_WORKER_URL` | Unused since 27 December 2026; the click counter in `worker/` |
| `CENSUS_API_KEY` | Data scripts only (GitHub Actions secret). Not a site setting; never `VITE_`-prefix it |

## Vercel

`vercel.json` sends every path to `index.html` (the app routes with the URL hash) and adds security headers (`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`). There are no serverless functions; the old `api/proxy.js` was removed in December 2026.

## Open Items (as of December 2026)

The detailed history of completed work is in `CHANGELOG.md` and the git history.

- **License** — MIT for code (`LICENSE`), CC BY 4.0 for the site's text (`LICENSE-CONTENT.md`), chosen by the author in December 2026. Data stays under each source's terms.
- **Air toxics** — EPA has published AirToxScreen 2020 (block level); the site still uses 2019. A method change, not a URL change (`scripts/build_ejscreen.py`).
- **Site 2.0** — merged 25 December 2026. Not yet tested with residents or with a screen reader. See `docs/REDESIGN_2.0.md`, "Where this stands".
- **Spanish** — the 2.0 pages are in English only. The old partial, machine-made translation is still in `src/i18n/`, but no page uses it. Remove it, or start again from the new pages with a native speaker.
- **Eviction data** — filings by neighborhood come from the Eviction Lab's tract file (`scripts/build_evictions.py`, run by hand; the site blocks automated downloads). Published at the owner's decision (December 2026); no reuse terms were found, so keep the full credit line. The Lab also lists the 100 buildings in the county with the most cases. `#story/evictions` uses that list. Its page says "All rights reserved", and nobody has asked the Lab yet. Publishing it was the owner's decision too, so keep that credit line as well. Commit only counts from it, never the list. If the Lab objects, `YEARLY_UPDATES.md` says what to take down. All buildings, or any count by landlord, still need a partner.
- **Account transfer** — per `HANDOFF.md` §3, pending an adoption decision.

## Known Issues & Workarounds

- **Use-of-force data is unusable upstream** — on 8 December 2026 the City cut `7mnm-yh6m` to 7 records with no `eventdate`. The use-of-force page shows yearly totals and race copied from the City's CincyInsights dashboard (`src/data/forceDashboard.ts`, updated each January); the map and neighborhood list return on their own if the file is restored (`MIN_DATED` in `ForceDetail.tsx`).
- **Community Perceptions Survey** — no neighborhood field; shown as city-wide figures with a disclaimer.
- **OHGO** covers interstates and state routes only, not City streets; the card says so.
- **Crime locations are block-level** ("8XX POPLAR ST") by City policy; map points are approximate.
- **`cagis_neighborhood_parks.json`** is built and validated monthly but not shown on the site (the park figures use `neighborhood_proximity.json`).
