# Cincinnati Civic Data Platform — Claude Instructions

## What This Project Is

A React/TypeScript web application that puts public records about Cincinnati's 50 neighborhoods in one place, for residents, community councils, organizers, journalists and students.

**Live site:** <https://www.cincycivicdata.org> (the address is set once, in `src/config/site.ts` / `VITE_SITE_URL`; cincinnati-civic-data.vercel.app also still serves it)
**Stack:** Vite 5 + React 18 + TypeScript (strict) + Tailwind CSS + Leaflet + Recharts + i18next
**Backend:** none. A static build on Vercel; every data request goes from the browser straight to a public API, or reads a file in `public/data/`.
**Deploy:** Vercel builds production from the `main` branch.
**Optional, not deployed:** `worker/` is a Cloudflare Worker that only counts presses of the "Email the Clerk" button.

## Quick Reference

- **Changelog (failures and decisions):** `CHANGELOG.md` — **read this first every session**
- Progress log: `PROGRESS.md` — narrative session history, newest first (older entries describe code that has since changed). It ends with the December 2026 pencils-down note.
- **Brand Bible:** `BRAND_BIBLE.md` — editorial voice, color meaning, visualization philosophy, things to avoid. **Read before adding any visualization or section.**
- **Design system:** `DESIGN_SYSTEM.md` — color tokens, typography, components. Read before touching any tab's visuals.
- **Neighborhoods:** `src/data/neighborhoods.ts` + `neighborhoods.json` — the 50 neighborhoods, every spelling the City's datasets use, and how well census tracts fit each one. Every neighborhood lookup goes through it.
- API helpers: `src/utils/api.ts`; query hook: `src/hooks/useSODA.ts`
- TypeScript interfaces: `src/types/index.ts`
- Tab components: `src/tabs/`
- **Operational handoff:** `HANDOFF.md` — accounts and keys, maintenance calendar, what breaks first, transfer checklist
- **Maintenance runbook:** `MAINTENANCE.md` — the monthly data refresh, per-dataset rebuild commands, manual procedures, troubleshooting
- **Yearly updates:** `YEARLY_UPDATES.md` — everything no script keeps current, by month

## Starting a Session

1. Read `CHANGELOG.md`: known failures, design decisions and gotchas, so you don't repeat dead ends.
2. Run `npm install` and `npm run dev`, open <http://localhost:5173>, and check the browser console before changing anything.
3. **Future Work page** (`src/tabs/Roadmap/index.tsx`, `SECTIONS`): it lists only ideas that are *not* built, each with a status of `idea`, `needs-data`, `needs-partner` or `open-question`. When an idea ships or is dropped, remove it. Never mark items "completed" or "in progress" there: the public page is not a progress tracker.
4. After finishing work: add dead ends and decisions to `CHANGELOG.md`; update `MAINTENANCE.md`/`README.md` if a script, dataset or setting changed; update `VINTAGE_ROWS` in `src/tabs/Limitations/index.tsx` if a data year changed.

## Architecture Principles

These guide every feature decision. When evaluating new work, run it through these before building:

- **Distill, don't display** — every data point should answer "what does this mean and what should I do?" not just "here's another chart." Fewer surfaces, more synthesis.
- **Data to action** — surface who made the decision, what civic opening exists, and which organization is already working on it. Awareness without a path to action is a dead end.
- **Cincinnati first, then portable** — deep local specificity (council members by name, Cincinnati orgs by mission, Cincinnati history) before any generic abstraction. Don't dilute with common denominators prematurely.
- **Permanent over band-aid** — before building a workaround, ask: will this be made obsolete when the real data source opens? If yes, skip it and invest in something that has permanent value. Example: a static ordinance scrape becomes useless the moment the Legistar API is enabled. A civic org directory never becomes useless.
- **Build the data model first** — for features blocked by a future API (Legistar voting records), design the TypeScript interface and UI shell now so wiring it in later is fast.
- **Measured vs modeled — disclose load-bearingly** — when a visualization combines primary-source data (e.g. ACS percentiles) with a model applied from outside the local geography (e.g. ITEP Ohio incidence), tag each with a visible badge. "Modeled" content needs its caveats and sourcing directly adjacent to the chart, not in a footnote. The Tax & Revenue tab is the canonical implementation of this pattern.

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
- **City files repeat rows.** Police contact cards repeat many people (22% of 2025 stops list the driver twice), so `StopsSection.tsx` counts stops per race, never rows. A building permit number can have several rows: use `count(distinct permitnum)`. Code enforcement repeats some cases word for word (use `uniqueBy()`); the incentives file repeats an incentive's full value on every parcel it covers (count each incentive once).
- **The City assigns neighborhoods to new permits months late.** Permit comparisons stop three months back on purpose.
- **Check CincyInsights before saying the City doesn't publish something.** Its dashboards (insights.cincinnati-oh.gov) hold figures the downloadable files leave out, such as the race of people police used force on.
- **Never compute public meeting dates from a pattern.** The old calendar listed meetings on holidays and Council at the wrong hour. `CivicCalendar.tsx` gives usual times and links to official schedules.
- **EJScreen is offline** (since February 2025). Air toxics come from AirToxScreen via `scripts/build_ejscreen.py`. Do not query EJScreen live.
- **Community Perceptions Survey** (`gdf4-fqik`) has no neighborhood field, only six numbered districts the City doesn't define. City-wide only.
- **Stroke by age is regional only.** `Citywide/StrokeTopic.tsx` covers five counties. Don't add neighborhood breakdowns: no public source supports them (`CHANGELOG.md` lists what was tried).
- **CDC PLACES rejects `$where`** (HTTP 400). Filter with plain parameters.

## Project Architecture

### The Tabs

| Nav label | Tab ID | Path | What it shows |
|-----------|--------|------|---------------|
| Address Lookup | `address` | `src/tabs/AddressLookup/` | Zoning, historic district, flood zone, lead line, crime within ¼ mile, precinct, property records, nearby places, meetings, optional OHGO traffic |
| Neighborhoods | `neighborhoods` (default) | `src/tabs/Neighborhoods/` | Sub-views **Profiles** (`NeighborhoodProfiles/`) and **Map & Compare** (`NeighborhoodExplorer/`) |
| Housing Justice | `displacement` | `src/tabs/Displacement/` | Sub-views **Displacement Index**, **Eviction Filings** (`EvictionsSection.tsx`), **Owner / Developer Search** (`OwnerActivity/`) and **Zoning Reform Tracker** (`ConnectedCommunitiesSection.tsx`) |
| Lead Safety | `lead` | `src/tabs/LeadSafety/` | GCWW replacement progress by neighborhood, address lookup, what residents can do |
| Police Accountability | `police` | `src/tabs/PoliceAccountability/` | Contact cards (stops), use of force, CCA closed complaints |
| Disability Access | `accessibility` | `src/tabs/Accessibility/` | Disability rates by type and neighborhood, paratransit coverage, support organizations |
| Tax & Revenue | `tax` | `src/tabs/TaxRevenue/` | Income tax rate history, income levels, ITEP modeled tax shares, City revenue and vendor spending. Uses **Measured vs Modeled** badges |
| Citywide | `citywide` | `src/tabs/Citywide/` | Eight topics that exist only for the whole city, county or region: overdoses, stroke, infant deaths, jail, murder cases closed, homelessness, Metro buses, drinking water. Inclusion rules are at the top of `index.tsx`; keep it to eight |
| Methodology & Limits | `about` | `src/tabs/About/` | Sub-views **Methodology & Limits** (`Limitations/`) and **Future Work** (`Roadmap/`) |

The tab and neighborhood live in the URL hash (`src/utils/route.ts`), so links can be shared.

### Key Files

```
src/data/neighborhoods.ts/.json   The 50 neighborhoods, spellings, populations, tract fit
src/utils/api.ts                  Socrata, CAGIS, FEMA, OHGO helpers; static-file loaders
src/hooks/useSODA.ts              React hook around fetchSODA()
src/utils/route.ts                Tab and neighborhood in the URL hash
src/config/site.ts                Site address (VITE_SITE_URL) and the Clerk of Council email
src/tabs/NeighborhoodExplorer/    Map & Compare: dimensions.ts (measures), scoring.ts (ranks)
src/tabs/Displacement/scoring.ts  Displacement Index
src/types/index.ts                Shared interfaces
src/i18n/en.json, es.json         UI strings (Spanish is hidden until reviewed)
scripts/                          Data build scripts; refresh_all.py runs them, validate_data.py checks them
public/data/                      Files the scripts write (see README "Saved data files")
```

### Data Sources

#### City of Cincinnati open data (Socrata) — data.cincinnati-oh.gov

For field names, read the code that queries a dataset (`grep -rn '<id>' src`) and the dataset's page; the City has renamed fields before.

| Dataset | ID | Used in |
|---------|-----|---------|
| CPD Reported Crime | `t9kw-3jfx` | Address Lookup, Profiles, Map & Compare |
| CPD Contact Cards | `unm9-wj3w` | Police |
| CPD Use of Force Incidents | `7mnm-yh6m` | Police (**unusable since 8 December 2026**: 7 records, no dates; yearly totals and race are copied by hand from the City's dashboard into `src/data/forceDashboard.ts`) |
| CCA Closed Complaints | `ii65-eyg6` | Police |
| Building Permits | `uhjb-xac9` | Housing Justice, Profiles, Map & Compare |
| Residential Tax Abatements (Current) | `tkp7-yf64` | Housing Justice, Address Lookup, Profiles |
| Private Lot Abatement Program | `pk9w-99n6` | Address Lookup, Owner Search, Profiles, Map & Compare. **Always describe as "City lot clean-ups"; never "blight", "problem properties" or "problem landlords".** |
| Code Enforcement | `cncm-znd6` | Address Lookup, Owner Search, Housing Justice |
| Inspections & Certificates | `ivda-umw7` | Address Lookup |
| Housing Unit Activity | `xedz-tk7q` | Housing Justice, Owner Search (far fewer permits listed after mid-2025) |
| Commercial Economic Incentives | `m76i-p5p9` | Housing Justice, Owner Search |
| 311 Service Requests | `gcej-gmiw` | Profiles |
| Community Perceptions Survey 2025 | `gdf4-fqik` | Profiles (city-wide only) |
| Community Council Information | `h68y-9f7w` | Profiles (officers' personal contacts are deliberately not shown) |
| Fire Incidents (including EMS) | `vnsz-a3wp` | Profiles |
| Food Safety Program | `rg6p-b3h3` | Profiles |
| GCWW Lead Service Line Replacement | `b4xq-u3su` | Lead Safety, Address Lookup |
| City Revenue | `a9hy-bv25` | Tax & Revenue. Revenue is recorded as **negative** amounts: sum and negate, never filter `amount > 0`. `classifyRevenue()` in `api.ts` is a deterministic string match — **do not add AI/LLM classification** |
| Vendor payments ("Non negative amount data") | `qmwc-pyt8` | Tax & Revenue. Vendor/procurement only; payroll is not in this dataset |

#### Other live sources

| Source | Purpose | Auth |
|--------|---------|------|
| Mapbox Geocoding | Address → coordinates (Address Lookup, Owner Search) | `VITE_GEOCODING_API_KEY` (public token, domain-restricted) |
| Hamilton County CAGIS | Zoning, historic districts, precincts, parks | None. Both ArcGIS Online and `cagisonline.hamilton-co.org` allow browser requests |
| FEMA NFHL | Flood zone (falls back to CAGIS's copy) | None |
| OHGO | Traffic incidents and work zones (optional) | `VITE_OHGO_API_KEY` |
| CARTO basemap | Map tiles | None |

Static sources (Census ACS, CDC PLACES and USALEEP, HMDA, HUD, EPA AirToxScreen, USDA, Metro GTFS, HRSA, CRC) are rebuilt into `public/data/` by `scripts/`. `README.md` lists every file with its source and script.

## Data Maintenance & Automated Refresh

`MAINTENANCE.md` is the operator runbook; keep it in sync with any script change. In short: `.github/workflows/refresh-data.yml` runs on the 2nd of each month, runs `scripts/refresh_all.py` (every build script, continuing past failures), checks the output with `scripts/validate_data.py`, and opens or updates one pull request, "data: monthly refresh". It needs the `CENSUS_API_KEY` Actions secret and the repository setting "Allow GitHub Actions to create and approve pull requests". `build_crosswalk.py` runs only with `--crosswalk`.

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

### Map & Compare scoring

Ten measures defined in `src/tabs/NeighborhoodExplorer/dimensions.ts`, all from static files or aggregated City queries. Each score is a percentile rank among the 50 neighborhoods (80 = as good as or better than 80% of the others); the user chooses which measures count and how much. Selecting a neighborhood shows the value behind each rank. Census measures are not ranked for neighborhoods whose tracts don't fit (see above).

## Environment Variables

| Variable | Notes |
|----------|-------|
| `VITE_GEOCODING_API_KEY` | Mapbox public token (`pk.…`), restricted to the site's domain. Without it, the address searches are disabled |
| `VITE_SITE_URL` | Public address of the site; defaults to `https://www.cincycivicdata.org` |
| `VITE_OHGO_API_KEY` | Optional; enables the traffic card |
| `VITE_SOCRATA_APP_TOKEN` | Optional; raises rate limits only |
| `VITE_WORKER_URL` | Optional; the click counter in `worker/` (not deployed) |
| `CENSUS_API_KEY` | Data scripts only (GitHub Actions secret). Not a site setting; never `VITE_`-prefix it |

## Vercel

`vercel.json` sends every path to `index.html` (the app routes with the URL hash) and adds security headers (`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`). There are no serverless functions; the old `api/proxy.js` was removed in December 2026.

## Open Items (as of December 2026)

The detailed history of completed work is in `CHANGELOG.md` and the git history.

- **License** — MIT for code (`LICENSE`), CC BY 4.0 for the site's text (`LICENSE-CONTENT.md`), chosen by the author in December 2026. Data stays under each source's terms.
- **Refresh workflow setting** — must be turned on once (`MAINTENANCE.md` §0).
- **Air toxics** — EPA has published AirToxScreen 2020 (block level); the site still uses 2019. A method change, not a URL change (`scripts/build_ejscreen.py`).
- **Spanish** — translation is partial and machine-made; the switch stays hidden until a native speaker reviews it.
- **Eviction data** — filings by neighborhood come from the Eviction Lab's tract file (`scripts/build_evictions.py`, run by hand; the site blocks automated downloads). Published at the owner's decision (December 2026); no reuse terms were found, so keep the full credit line. By building or landlord still needs a partner.
- **Account transfer** — per `HANDOFF.md` §3, pending an adoption decision.

## Known Issues & Workarounds

- **Use-of-force data is unusable upstream** — on 8 December 2026 the City cut `7mnm-yh6m` to 7 records with no `eventdate`. The Police tab shows yearly totals and race copied from the City's CincyInsights dashboard (`src/data/forceDashboard.ts`, updated each January); the map and neighborhood list return on their own if the file is restored (`MIN_DATED_INCIDENTS` in `ForceSection.tsx`).
- **Community Perceptions Survey** — no neighborhood field; shown as city-wide figures with a disclaimer.
- **OHGO** covers interstates and state routes only, not City streets; the card says so.
- **Crime locations are block-level** ("8XX POPLAR ST") by City policy; map points are approximate.
- **`cagis_neighborhood_parks.json`** is built and validated monthly but not shown on the site (Map & Compare uses `neighborhood_proximity.json`).
