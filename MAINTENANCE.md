# Maintenance Runbook — How to Keep This Site's Data Fresh

> **Audience:** whoever maintains the site. No prior context assumed. `HANDOFF.md` says
> *when* things need attention and who holds the accounts; this document says *how* to do
> each task, command by command. If something here fails, check `CHANGELOG.md` first: most
> failures have happened before and the fix is written down.
>
> **Last updated:** December 2026

---

## 0. One-time setup (the automated loop cannot work without it)

1. **Let the workflow open pull requests.** GitHub → the repository → **Settings → Actions →
   General → Workflow permissions** → tick **"Allow GitHub Actions to create and approve pull
   requests"** → Save. Every monthly run from July to December 2026 built the data and then
   failed at this step with *"GitHub Actions is not permitted to create or approve pull
   requests."* It was on when checked on 25 December 2026.
2. **Check the Census key secret.** Settings → **Secrets and variables → Actions** should list
   `CENSUS_API_KEY`. (It worked in a CI build on 3 December 2026.) Free key:
   <https://api.census.gov/data/key_signup.html>.
3. **Leftover branches.** Deleted in December 2026. If a failed run leaves a `data/auto-refresh-N`
   branch behind again, delete it; don't merge it.

---

## 1. The automated loop (most months need no one)

Three automated pieces keep the data current, and a fourth reminds you about the rest. Otherwise a
person is needed only when something is held back, and even then the Claude routine does the work
and leaves a pull request. It works through the yearly lists too.

| What | When | Does |
|---|---|---|
| **Refresh static data** (`.github/workflows/refresh-data.yml`) | 2nd of each month, 09:17 UTC | Rebuilds `public/data`, checks it, publishes routine changes to `main` by itself, holds anything unusual in a pull request |
| **Check live City datasets** (`.github/workflows/check-live-sources.yml`) | Mondays, 13:41 UTC | Asks every City dataset the site reads live whether it still answers and still updates; opens a `dataset-down` issue if not |
| **Claude routine** "Civic data: handle held updates" (a scheduled task in the owner's Claude account, run in a standing session) | Tuesdays, 14:37 Cincinnati time | Looks for a held data pull request, a monthly refresh that failed or stopped running, a `dataset-down` issue or a `yearly-update` issue. Does the work on a branch and opens a pull request for the owner to merge. Otherwise stops at once |
| **Remind about yearly updates** (`.github/workflows/yearly-reminder.yml`) | January 15, May 15 and October 15 | Opens a `yearly-update` issue with that month's checklist from `YEARLY_UPDATES.md`, assigned to the repository owner |

### What the monthly refresh does

1. Runs `scripts/refresh_all.py`, which runs every build script in turn (list in §3). One
   script failing does not stop the others.
2. Runs `scripts/validate_data.py`, which stops the run if any file looks broken: missing
   neighborhoods, impossible percentages, empty downloads and similar.
3. Runs `scripts/check_facts.mjs --live`, which recalculates the numbers behind the sentences people typed ("They fell by
   more than half in four years") and reads every sentence about all 50 neighborhoods for broken or repeated ones. If the new data
   would make a sentence wrong, nothing is published: see "When a sentence no longer holds" below.
4. Runs `scripts/compare_data.py`, which compares the new files with what is live and decides:
   - **none**: only the build dates (`asOf`) changed. Nothing happens.
   - **publish**: routine change. Same data year, record counts steady, values moved modestly.
     The workflow commits the files to `main` itself ("data: monthly refresh (published
     automatically)"), and Vercel redeploys.
   - **review**: a file is new or gone, its data year changed, a series gained a year, it lost more than 5% of its
     records or of its filled-in values, or more than 10% of its numbers moved over 30%. The
     workflow opens or updates **one** pull request, **"data: monthly refresh"** (branch
     `data/auto-refresh`, label `data-refresh`), whose description lists every reason.
5. If any build script failed, the files from the scripts that worked go to the pull request
   (never straight to `main`), and the run is marked failed (red X).

The thresholds are at the top of `scripts/compare_data.py`. They were tested against a real
rebuild (only build dates and a day of lead-line work changed, rated routine) and against
simulated failures: half the bus stops vanishing, a third of a file turning to nulls, values
doubling, and a new Census year. All four were held.

**What automation cannot do.** The checks catch broken files and big swings. They cannot
tell a plausible wrong number from a right one: that takes a person comparing one figure
with its source.

### Reviewing a held pull request (about 5 minutes)

The Claude routine normally does this first and leaves its findings as a comment, plus a
second pull request if page text must change. To do it yourself:

1. Read the pull request's description: it says which files were held and why.
2. Open **Files changed**. Check that the flagged changes are plausible. You are guarding
   against upstream breakage, not re-auditing the data:
   - Values shift modestly (a new Census year moves incomes a few percent): fine.
   - A file went to `[]` or `{}`, became mostly `null`, or lost most of its neighborhoods
     (there should be 50): **do not merge.** An upstream source broke or changed. See §6.
3. Open the workflow run linked in the description and check which scripts succeeded.
4. **If a data year rolled over** (for example, Census 2020–2024 became 2021–2025), do §4.2
   on the same branch, or merge the routine's companion pull request, before or with this one.
5. Merge. Vercel redeploys `main` automatically; the site updates within a few minutes.

### When a sentence no longer holds

The run's report quotes the sentence, the file it is in and what the data says now.

1. Open the page and read the sentence in place. Usually the number moved past the words: "half" became a third.
2. Change the words in the file named in the report. Often that is `src/data/topics.ts`; read the topic's note in
   `src/data/topicNotes.ts` too.
3. If the sentence is still fair, widen its range in `scripts/check_facts.mjs` instead.
4. Run `npm run check`, and put the change in the same pull request as the data.

A City server that doesn't answer is noted in the report and doesn't hold anything back.

### When a `dataset-down` issue opens

The issue lists the dataset and what is wrong. A dataset that "no longer answers" was
retired or renamed by the City: follow §4.3. One that "has not updated" may be a pause at the
City's end: check data.cincinnati-oh.gov, and if it is a lasting stop, say so on the page
(as the use-of-force page does) and add it to `KNOWN_STALE` in
`scripts/check_live_sources.py`. Close the issue when the check passes again. When the
City adds a dataset the site uses, add its ID to `DATASETS` in that script; the weekly report
lists any ID in the code that the check does not cover.

### The Claude routine

A scheduled task in the owner's Claude account, named "Civic data: handle held updates". Each
Tuesday it sends its instructions to one standing cloud session, "Civic data: weekly
maintenance (scheduled)", which has this repository attached. (A task that starts a fresh
session each week was tried first: those sessions had no access to the repository.) The
session:

- stops at once if there is no held data pull request, no failed or missing refresh, no `dataset-down` issue and
  no `yearly-update` issue left to work on;
- for a held data pull request: checks the flagged changes against this section, compares
  a few figures with their sources, comments with a verdict, and for a new data year makes the
  §4.2 changes on a branch and opens a pull request;
- for a `dataset-down` issue: finds the replacement dataset and makes the §4.3 changes on a
  branch, then opens a pull request;
- for a refresh that failed before it could open a pull request, or hasn't run in 35 days: reads the log, and fixes
  our code or says which source is down;
- for a `yearly-update` issue: works through that month's list in `YEARLY_UPDATES.md`, puts what it can finish in one
  pull request with every old and new figure, and lists on the issue what only the owner can do (the two Eviction Lab
  files, phone calls, pages that turn it away);
- never merges and never pushes to `main`. The owner merges, so every code change gets one
  human look before it is public.

Its reports appear in that session; GitHub emails the owner about the pull requests and
comments it creates. The task can be paused, edited or deleted from the owner's scheduled
tasks. If the standing session is ever archived, the task stops working: create a new session
with this repository and point the task at it. Its runs use the owner's Claude plan. If the project changes hands, the new maintainer sets up their own (the
instructions it follows are this section and §4).

### Running the refresh by hand

GitHub → **Actions** → **Refresh static data** → **Run workflow**. Useful right after a
source publishes (the Census Bureau's December or January release, for example) instead of
waiting for the 2nd.

### If the Action fails

Open the run: its summary page has a table of every script with ✅ or ❌ (the same table is
at the end of the **Rebuild data** step's log). Re-run one script locally (§2) to see the full error. A failure in
**Validate data** lists each problem it found. A failure in **Open or update the data pull
request** almost always means the §0 setting is off.

---

## 2. Running build scripts locally

```bash
pip install requests
export CENSUS_API_KEY=your_key          # needed by build_acs and build_income_percentiles
python3 scripts/refresh_all.py          # everything, as the Action does
python3 scripts/refresh_all.py --only build_lead build_parks   # just these
python3 scripts/validate_data.py        # the same checks the Action runs
npm run check                           # those, plus the type check and the site's own sentences
```

Every script writes to `public/data/`, prints a summary and is safe to re-run. Review the
result with `git diff public/data/`, then commit. The site reads the files directly; there is
nothing else to connect.

Some sources (HRSA, OpenStreetMap) refuse requests from some networks. If a script fails
locally with a connection error, run it through the Action instead (§1, "Running the refresh
by hand"); GitHub's runners can reach every source.

---

## 3. Per-dataset reference

### Rebuilt monthly by the Action

`refresh_all.py` runs these in this order (`build_transit` needs incomes from `build_acs`, `build_tax_breaks` needs houses from
`build_house_owners`, and `build_company_houses` has to count the same houses as `build_house_owners`):

| Script | Writes (`public/data/`) | Source | How often the source changes |
|---|---|---|---|
| `build_acs.py` | `neighborhood_acs.json`, `neighborhood_demographics.json`, `neighborhood_disability.json`, `neighborhood_racial_equity.json` | Census ACS 5-year | Once a year, usually December or January. Needs `CENSUS_API_KEY` |
| `build_income_percentiles.py` | `cincinnati_income_percentiles.json` | Census ACS table B19080; consumer prices from the Bureau of Labor Statistics | Once a year (adds a year to the series). Needs `CENSUS_API_KEY` |
| `build_health_outcomes.py` | `neighborhood_health_outcomes.json`, `city_health_outcomes.json` | CDC PLACES | Once a year, usually late summer or fall. A new release has two new dataset IDs, one for tracts and one for cities: change both in the script |
| `build_life_expectancy.py` | `neighborhood_life_expectancy.json` | CDC USALEEP 2010–2015 | No new edition since 2018. Kept in the loop to prove the source still answers |
| `build_hmda.py` | `neighborhood_hmda.json` | FFIEC HMDA | Once a year, around mid-year, for the year before. The script picks the newest year itself |
| `build_ejscreen.py` | `neighborhood_ejscreen.json` | EPA AirToxScreen 2019 | EPA has published 2020; switching is a method change (see the script's notes) |
| `build_hud.py` | `hud_affordable_housing.json` | HUD Multifamily Assisted Properties | Whenever HUD updates its file; small changes are normal. It stops if HUD changes how it writes dates |
| `build_parks.py` | `cagis_neighborhood_parks.json` | CAGIS Parks and Green Spaces | Rarely. (Not shown on the site at present.) |
| `build_proximity.py` | `neighborhood_proximity.json` | Census blocks, CAGIS parks, FEMA flood map | Rarely |
| `build_food_access.py` | `neighborhood_food_access.json` | USDA Food Access Research Atlas 2019 | Check USDA occasionally for a newer edition |
| `build_house_owners.py` | `house_owners.json` | Hamilton County Auditor's records, published by CAGIS | Every quarter. Writes counts and company names, never a person's name |
| `build_company_houses.py` | `company_houses.json` | The same records, and City code enforcement cases (`cncm-znd6`) | A little every month, because it counts cases over the last three years. Behind the story of who owns the city's houses. Only totals. Its figures from outside are updated each October (`YEARLY_UPDATES.md`) |
| `build_company_cities.py` | `company_cities.json` | The property lists of Detroit, Cleveland, Columbus, Indianapolis, Milwaukee, Philadelphia, Buffalo and Minneapolis, and the county's for Cincinnati | **By hand, each October** (`YEARLY_UPDATES.md`), because it depends on eight other cities' servers. Takes about 80 seconds. It compares the number of rows it read with the number each city reports, and stops if they differ |
| `build_tax_breaks.py` | `tax_breaks.json` | City tax breaks (`6ck4-ukva`, `tkp7-yf64`) and building permits (`uhjb-xac9`); condos from the Auditor's records | The older file is closed, so the story's main figures should hardly move. Approvals since November 2023 arrive in batches, months late. Totals under the 2023 rules are typed in each January (`YEARLY_UPDATES.md`) |
| `build_city_money.py` | `city_money.json` | City expenses (`55e3-bbia`) and revenue (`a9hy-bv25`) | Adds a fiscal year each September. The new year is held for review, because the tax page is about the newest year |
| `build_lead.py` | `lead_service_lines.json` | GCWW lead line replacements (City open data) | Continuously: small changes most months |
| `build_transit.py` | `sorta_stops.json`, `neighborhood_transit_equity.json` | Metro (SORTA) GTFS feed | With each service change, a few times a year |
| `build_healthcare_facilities.py` | `healthcare_facilities.json` | HRSA health center sites, OpenStreetMap | Continuously |
| `build_recreation_centers.py` | `recreation_centers.json` | Cincinnati Recreation Commission website | Rarely |
| `build_heat_calls.py` | `heat_calls.json` | City Fire Incidents (`vnsz-a3wp`), Regional Climate Centers (daily highs at Lunken) | A new summer each October. It stops with an error if a summer has no heat calls, which means that the City changed its codes again |
| `build_climate.py` | `climate.json` | FEMA National Risk Index, NOAA, Regional Climate Centers (hot days at three airports), Fifth National Climate Assessment, Census population estimates | A year of weather each winter, a year of population each March, and FEMA's costs whenever it puts out a new edition. A new year is held for review, because the climate story is written for the current values |
| `build_citywide.py` | `citywide_trends.json` | Vera Institute (jail), FTA (buses), CDC (overdoses), FBI (murders) | Each adds a year once a year. The CDC's early overdose counts also move every quarter; the page says which columns are early. A new year is always held for review, because the Citywide headlines are written for the current values. If the FBI refuses the request, the saved murder figures are kept and the run shows a warning; an optional `FBI_API_KEY` secret (free, api.data.gov/signup) prevents that |

### Run only when something changes

| Script | Writes | When |
|---|---|---|
| `build_census2020.py` | `neighborhood_census2020.json` | After the 2030 census. Needs `CENSUS_API_KEY` |
| `build_income_2015.py` | `neighborhood_income_2015.json` | Never, unless the method in `build_acs.py` changes. Needs `CENSUS_API_KEY` |
| `build_city_map.py` | `src/data/cityMap.json`, the drawn map | After `build_crosswalk.py` changes the neighborhood boundaries |
| `build_water_map.py` | `src/data/waterMap.json`, the map on the drinking water page | The Water Works publishes a newer map of its two plants. Trace it into `scripts/water_areas_2005.json` first, and rename that file for the new year |
| `build_heat.py` | `neighborhood_heat.json` | Someone measures the city's heat again, or the Park Board surveys its trees again. Needs Pillow, numpy and a 76 MB file from [OSF](https://osf.io/xvmbg/) |
| `build_cooling.py` | `home_cooling.json`, how homes in the metro area are cooled | The American Housing Survey includes Cincinnati again, likely in 2027 and published in late 2028. It was in the survey in 2019 and 2023. Downloads a 23 MB file from the Census Bureau; change `YEAR` and `URL` |
| `build_tree_marks.py` | `src/data/treeMarks.json`, where the little trees go on the heat map | After `build_heat.py`, if the tree survey changes, or after `build_city_map.py`. Needs Pillow and numpy |
| `us_map.py` | `src/data/usMap.json`, the states behind the climate story's first pictures | Never. `build_climate.py` uses its `on_map()` to place each county |
| `count_tornadoes.py` | Nothing. It prints the counts typed in `NEARBY` (`src/pages/story/climate.ts`) | Someone questions them, or you want other years or cities |
| `build_backups.py` | `sewer_backups.json`, `src/data/floodZones.json` | Another storm is worth adding, and each January for the calls by year (`YEARLY_UPDATES.md`). Needs `pdftotext` and the district's two court reports, which **hold addresses: never commit them** |

### Updated by hand

Everything no script keeps current is in **`YEARLY_UPDATES.md`**, by month: eviction filings and the
addresses with the most (`build_evictions.py` and `build_eviction_addresses.py`, run on files you download),
the hand-copied Citywide figures, council members, organizations, tax rates, sources whose new
editions need a script change, and the neighborhood boundaries.

### Live City data needs no refresh

Crime, police stops, permits, 311, code enforcement, lead lines and the other City datasets are
queried in the visitor's browser. So is the county's list of property owners. If one breaks, the City
renamed a dataset or a field (§6). It is not a refresh problem.

---

## 4. Manual procedures

### 4.1 After a City election (odd-year Novembers)

Edit `public/data/cincinnati_council.json` by hand: names, titles (Mayor, Vice Mayor,
President Pro Tem), emails (pattern `first.last@cincinnati-oh.gov`; confirm on each member's
City page), published office phone numbers, and the `_meta` term fields. All nine members
are elected at large, so there are no districts to update.

### 4.2 When a data year rolls over (any source)

Three places must move together:

1. The data file (the monthly pull request does this for automated sources).
2. `SOURCE_ROWS` in `src/tabs/Limitations/sourceList.ts`, the public list of every source. It is
   maintained by hand and goes stale silently.
3. Any page text that names the year. Search for the old year, for example
   `grep -rn "2020–2024" src/`, and update what it says. The topic pages' notes are in
   `src/data/topicNotes.ts`.

### 4.3 When the City retires a dataset

It happened in June 2026, when the Police Department's datasets were replaced. Symptom: a
section shows an error or "authentication required". Find the replacement on
data.cincinnati-oh.gov, compare its fields, then update the dataset ID and field names where
`grep -rn "<old-id>" src/` finds them. Record the change in `CHANGELOG.md`.

---

## 5. Checking the site after any change

Data-only pull requests need no code check. What matters is how the site looks:

```bash
npm install
npm run dev
```

Open <http://localhost:5173> and check the pages fed by what changed. Pick one familiar
neighborhood and confirm the values appear and look plausible. `node scripts/check_facts.mjs --print avondale` lists every
sentence the site says about a place. Open the browser console: it
should show no red errors. For code changes, look at the page at phone width too, run `npm run check`, and run `npm run build` (the TypeScript check
plus the Vite build); both must pass, because Vercel runs the same build.

---

## 6. When something breaks

| Symptom | Likely cause | What to do |
|---|---|---|
| A question on the address page can't load (an HTTP 400 from a map server) | CAGIS removed or renumbered a layer. **Has happened several times** (parks, voting precincts) | Find the layer on the CAGIS map server and update the layer number and field names in `src/utils/api.ts` |
| A live City chart is empty or shows an error | The City renamed a field or retired the dataset | §4.3. Test queries in the browser at `data.cincinnati-oh.gov/resource/<id>.json` |
| A neighborhood shows zero City records when it shouldn't | That dataset spells the neighborhood differently | Add the spelling to `src/data/neighborhoods.json`; never match names any other way |
| The use-of-force page says neighborhood figures and the map are not available | On 8 December 2026 the City cut the file (`7mnm-yh6m`) to 7 records with no dates | Nothing to fix on the site; the map and neighborhood list return on their own once the file has at least 100 dated incidents. Yearly totals and race are copied by hand each January (`src/data/forceDashboard.ts`). Check the dataset's page for news |
| The stops page has a year's total but no figures by race | The City took the race column out of `unm9-wj3w`. Its own notes already say the column isn't there | Ask the Police Department's records office for it. Until then, say on the page that the City stopped publishing it |
| The owner search finds nothing for a known address | CAGIS renamed a field in its parcel layer, or the layer moved | Compare the layer's fields with the list at the top of `src/tabs/OwnerActivity/county.ts` |
| Every map shows "API KEY REQUIRED" or a busy street map | The CARTO key is missing or lapsed | Get a free key (README, "Settings and keys") and set `VITE_CARTO_BASEMAPS_KEY` |
| Recent months look low on permit-based charts | The City assigns neighborhoods to new permits months late | Already handled: those comparisons stop three months back. Don't "fix" it by including recent months |
| The refresh run fails at "Open or update the data pull request" | The §0 repository setting is off | §0, step 1 |
| A Census script fails or returns empty data | Key missing or invalid, or a table suppressed at tract level | Check the `CENSUS_API_KEY` secret; see CHANGELOG (Cincinnati's place code is `15000`, not `14000`; use `C16001`, not `B16001`, at tract level) |
| The CDC PLACES script fails with HTTP 400 | A `$where` clause (PLACES rejects it) | Filter with plain parameters such as `countyfips=39061` (CHANGELOG) |
| The refresh pull request shows a file collapsed to `[]` or nulls | An upstream API broke during the run | Don't merge. Re-run that one script locally (§2) to see the real error |
| City data requests fail with 403 | Someone sent the Socrata token as an `X-App-Token` header | Always send it as the `$$app_token` query parameter (CHANGELOG) |

General rule, from the project's history: **when a script or query fails, someone has
probably hit it before. Read `CHANGELOG.md` before debugging from scratch, and add your own
dead ends to it when you are done.**

## 7. Open work worth knowing about

- **Address to community council lookups.** Some blocks are claimed by more than one community council,
  so any feature that maps an address to its council needs a point-in-polygon test that can return several
  councils, not a match on one name. Nothing on the site does this yet. (This note used to sit on the
  About page.)
