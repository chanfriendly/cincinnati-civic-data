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
   requests."*
2. **Check the Census key secret.** Settings → **Secrets and variables → Actions** should list
   `CENSUS_API_KEY`. (It worked in a CI build on 3 December 2026.) Free key:
   <https://api.census.gov/data/key_signup.html>.
3. **Leftover branches.** Deleted in December 2026. If a failed run leaves a `data/auto-refresh-N`
   branch behind again, delete it; don't merge it.

---

## 1. The automated loop (most months need no one)

Three automated pieces keep the data current. A person is needed only when one of them holds
something back, and even then the Claude routine does the work and leaves a pull request.

| What | When | Does |
|---|---|---|
| **Refresh static data** (`.github/workflows/refresh-data.yml`) | 2nd of each month, 09:17 UTC | Rebuilds `public/data`, checks it, publishes routine changes to `main` by itself, holds anything unusual in a pull request |
| **Check live City datasets** (`.github/workflows/check-live-sources.yml`) | Mondays, 13:41 UTC | Asks every City dataset the site reads live whether it still answers and still updates; opens a `dataset-down` issue if not |
| **Claude routine** "Civic data: handle held updates" (a scheduled task in the owner's Claude account, run in a standing session) | Tuesdays, 14:37 Cincinnati time | If a held data pull request or a `dataset-down` issue is open, reviews it, does the fix on a branch and opens a pull request for the owner to merge. Otherwise stops at once |

### What the monthly refresh does

1. Runs `scripts/refresh_all.py`, which runs every build script in turn (list in §3). One
   script failing does not stop the others.
2. Runs `scripts/validate_data.py`, which stops the run if any file looks broken: missing
   neighborhoods, impossible percentages, empty downloads and similar.
3. Runs `scripts/compare_data.py`, which compares the new files with what is live and decides:
   - **none**: only the build dates (`asOf`) changed. Nothing happens.
   - **publish**: routine change. Same data year, record counts steady, values moved modestly.
     The workflow commits the files to `main` itself ("data: monthly refresh (published
     automatically)"), and Vercel redeploys.
   - **review**: a file is new or gone, its data year changed, it lost more than 5% of its
     records or of its filled-in values, or more than 10% of its numbers moved over 30%. The
     workflow opens or updates **one** pull request, **"data: monthly refresh"** (branch
     `data/auto-refresh`, label `data-refresh`), whose description lists every reason.
4. If any build script failed, the files from the scripts that worked go to the pull request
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

### When a `dataset-down` issue opens

The issue lists the dataset and what is wrong. A dataset that "no longer answers" was
retired or renamed by the City: follow §4.3. One that "has not updated" may be a pause at the
City's end: check data.cincinnati-oh.gov, and if it is a lasting stop, say so on the page
(as the Police tab does for use of force) and add it to `KNOWN_STALE` in
`scripts/check_live_sources.py`. Close the issue when the check passes again. When the
City adds a dataset the site uses, add its ID to `DATASETS` in that script; the weekly report
lists any ID in the code that the check does not cover.

### The Claude routine

A scheduled task in the owner's Claude account, named "Civic data: handle held updates". Each
Tuesday it sends its instructions to one standing cloud session, "Civic data: weekly
maintenance (scheduled)", which has this repository attached. (A task that starts a fresh
session each week was tried first: those sessions had no access to the repository.) The
session:

- stops at once if no `data-refresh` pull request and no `dataset-down` issue is open;
- for a held data pull request: checks the flagged changes against this section, compares
  a few figures with their sources, comments with a verdict, and for a new data year makes the
  §4.2 changes on a branch and opens a pull request;
- for a `dataset-down` issue: finds the replacement dataset and makes the §4.3 changes on a
  branch, then opens a pull request;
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

`refresh_all.py` runs these in this order (`build_transit` needs incomes from `build_acs`):

| Script | Writes (`public/data/`) | Source | How often the source changes |
|---|---|---|---|
| `build_acs.py` | `neighborhood_acs.json`, `neighborhood_demographics.json`, `neighborhood_disability.json`, `neighborhood_racial_equity.json` | Census ACS 5-year | Once a year, usually December or January. Needs `CENSUS_API_KEY` |
| `build_income_percentiles.py` | `cincinnati_income_percentiles.json` | Census ACS table B19080 | Once a year (adds a year to the series). Needs `CENSUS_API_KEY` |
| `build_health_outcomes.py` | `neighborhood_health_outcomes.json` | CDC PLACES | Once a year, usually late summer or fall. A new release has a new dataset ID: update the script |
| `build_life_expectancy.py` | `neighborhood_life_expectancy.json` | CDC USALEEP 2010–2015 | No new edition since 2018. Kept in the loop to prove the source still answers |
| `build_hmda.py` | `neighborhood_hmda.json` | FFIEC HMDA | Once a year, around mid-year, for the year before. The script picks the newest year itself |
| `build_ejscreen.py` | `neighborhood_ejscreen.json` | EPA AirToxScreen 2019 | EPA has published 2020; switching is a method change (see the script's notes) |
| `build_hud.py` | `hud_affordable_housing.json` | HUD Multifamily Assisted Properties | Whenever HUD updates its file; small changes are normal |
| `build_parks.py` | `cagis_neighborhood_parks.json` | CAGIS Parks and Green Spaces | Rarely. (Not shown on the site at present.) |
| `build_proximity.py` | `neighborhood_proximity.json` | Census blocks, CAGIS parks, FEMA flood map | Rarely |
| `build_food_access.py` | `neighborhood_food_access.json` | USDA Food Access Research Atlas 2019 | Check USDA occasionally for a newer edition |
| `build_lead.py` | `lead_service_lines.json` | GCWW lead line replacements (City open data) | Continuously: small changes most months |
| `build_transit.py` | `sorta_stops.json`, `neighborhood_transit_equity.json` | Metro (SORTA) GTFS feed | With each service change, a few times a year |
| `build_healthcare_facilities.py` | `healthcare_facilities.json` | HRSA health center sites, OpenStreetMap | Continuously |
| `build_recreation_centers.py` | `recreation_centers.json` | Cincinnati Recreation Commission website | Rarely |

### Rebuilt only by hand

| What | How | When |
|---|---|---|
| `sna_boundaries.geojson`, `tract_sna_crosswalk.json` (and the tract-fit figures in `src/data/neighborhoods.json`) | `python3 scripts/refresh_all.py --crosswalk` | Only when neighborhood boundaries or census geography change (next: 2030 Census). Slow. Everything else depends on it, so review the diff closely |
| `schools.json` | No script. Built once from the CAGIS schools layer | Spot-check yearly. Writing a build script is a good first contribution |

### Hand-curated (a person edits the JSON)

| File | Update when | Source of truth |
|---|---|---|
| `cincinnati_council.json` | City elections (odd-year Novembers; next November 2027), resignations, leadership changes | cincinnati-oh.gov council pages |
| `cincinnati_orgs.json` | Yearly spot-check (organizations close, numbers change) | Each organization's own site |
| `cincinnati_tax_rate_history.json` | Only after a council vote and referendum (it will be news). **Never add a rate without a primary-source ordinance citation** | City Finance Department |
| `regional_young_stroke.json` | When the Greater Cincinnati/Northern Kentucky Stroke Study publishes a new period (about every 5 years; latest is 2020). Ohio blood pressure figures: each new odd-numbered BRFSS year. **The headings in `YoungStrokeSection.tsx` are written for the current values, so re-read them after any change** | Fisher et al., Neurology 2026 (the file's `_from` keys name the table behind each value); CDC `dttw-5yxu` |
| `itep_ohio_incidence.json` | When ITEP publishes a new *Who Pays?* edition | ITEP |

### Live City data needs no refresh

Crime, police, permits, 311, code enforcement, lead lines, revenue and the other City
datasets are queried in the visitor's browser on every page load. If one breaks, the City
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
2. `VINTAGE_ROWS` in `src/tabs/Limitations/index.tsx`, the public "How current is each
   dataset?" table. It is maintained by hand and goes stale silently.
3. Any page text that names the year. Search for the old year, for example
   `grep -rn "2020–2024" src/`, and update what it says.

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

Open <http://localhost:5173> and check the tab or tabs fed by what changed. Pick one familiar
neighborhood and confirm the values appear and look plausible. Open the browser console: it
should show no red errors. For code changes, also run `npm run build` (the TypeScript check
plus the Vite build); both must pass, because Vercel runs the same build.

---

## 6. When something breaks

| Symptom | Likely cause | What to do |
|---|---|---|
| A card in Address Lookup errors (an HTTP 400 from a map server) | CAGIS removed or renumbered a layer. **Has happened several times** (parks, voting precincts) | Find the layer on the CAGIS map server and update the layer number and field names in `src/utils/api.ts` |
| A live City chart is empty or shows an error | The City renamed a field or retired the dataset | §4.3. Test queries in the browser at `data.cincinnati-oh.gov/resource/<id>.json` |
| A neighborhood shows zero City records when it shouldn't | That dataset spells the neighborhood differently | Add the spelling to `src/data/neighborhoods.json`; never match names any other way |
| The Police tab's use-of-force section says figures are "not available right now" | On 8 December 2026 the City cut the file (`7mnm-yh6m`) to 7 records with no dates | Nothing to fix on the site; the figures return on their own once the file has at least 100 dated incidents. Check the dataset's page for news |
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
  Methodology page.)
