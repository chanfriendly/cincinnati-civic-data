# Cincinnati Civic Data Platform

![The Avondale neighborhood profile: population, and median income, rent burden and poverty compared with the city](docs/screenshot.png)


## Project Overview

The Cincinnati Civic Data Platform puts public records about Cincinnati's 50 neighborhoods in one place: housing, lead service lines, policing, health, transit, disability access and taxes. It is written for residents, community councils, organizers, journalists and students, and it explains what each number can and cannot tell you.

The data comes from the City of Cincinnati's open data portal, Hamilton County (CAGIS), and federal sources such as the Census Bureau, CDC, HUD, FEMA, EPA and USDA. City records are fetched live each time a page loads. Census and other federal figures are saved in this repository and rebuilt by a monthly job (see [Data](#data)).

The site is a static React app. It has no server of its own, no accounts and no analytics, and it does not use AI to generate any content.

**Live site:** [cincycivicdata.org](https://www.cincycivicdata.org)

---

## What's on the site

| Tab | What it shows | Main sources |
|-----|---------------|--------------|
| **Address Lookup** | For any Cincinnati address: zoning district, historic district, FEMA flood zone, lead service line record, reported crime within ¼ mile, voting precinct, property records (code enforcement, inspections, City lot clean-ups, tax abatements), nearby schools, health care, bus stops and parks, upcoming public meetings, and (if an OHGO key is set) traffic incidents and work zones | City open data, CAGIS, FEMA, Metro (SORTA), HRSA, OpenStreetMap, OHGO |
| **Neighborhoods** | **Profiles**: one printable page per neighborhood covering health, life expectancy, income and race, housing, public safety, 311 and City services, transit, development, food safety, community council and recreation centers. **Map & Compare**: a map that ranks neighborhoods on the measures *you* choose and weight, plus side-by-side comparison | Census ACS, CDC PLACES, CDC USALEEP, HMDA, HUD, City open data, Metro GTFS, USDA, EPA AirToxScreen, FEMA |
| **Housing Justice** | **Displacement Index**: where housing pressure is building, by neighborhood. **Eviction Filings**: cases filed per 100 renter households. **Owner / Developer Search**: by address (code enforcement cases, permits and nearby City lot clean-ups) or by a company or organization name as it appears on building permits and City records. **Zoning Reform Tracker**: building permits before and after the Connected Communities zoning changes | City open data (permits, abatements, code enforcement, housing units, incentives), Census ACS |
| **Lead Safety** | Lead service line replacement progress by neighborhood, an address lookup, and what residents can do | Greater Cincinnati Water Works (GCWW), through City open data |
| **Police Accountability** | Police contact cards (stops), use-of-force incidents, and closed Citizen Complaint Authority investigations | City open data (Cincinnati Police Department, CCA) |
| **Disability Access** | Disability rates by type and neighborhood, paratransit coverage, and local support organizations | Census ACS, Metro (SORTA) |
| **Tax & Revenue** | City income tax rate history, household income levels over time, who pays Ohio state and local taxes (modeled), and City revenue and vendor spending | City Finance, Census ACS, ITEP *Who Pays?*, City open data |
| **Citywide** | Eight topics that exist only for the whole city, county or region: overdose deaths, stroke in younger adults, infant deaths, the jail, murder cases closed, homelessness, Metro buses and drinking water | Cradle Cincinnati, CDC, Vera Institute, FBI, HUD, FTA, GCWW |
| **Methodology & Limits** | How each number is made, how current each dataset is, known gaps, guidance for students and researchers, how to report a problem, and ideas for future work | — |

---

## Quick start

You need **Node.js 18 or newer** and **npm**.

```bash
git clone https://github.com/chanfriendly/cincinnati-civic-data.git
cd cincinnati-civic-data
npm install
cp .env.example .env.local     # then fill in what you need (see below)
npm run dev                    # opens at http://localhost:5173
```

The site runs with no keys at all. Without a Mapbox token, the two address searches (Address Lookup and Owner Search) are switched off; everything else works.

To check a change the way Vercel will build it:

```bash
npm run build      # runs the TypeScript check (tsc), then the Vite build; both must pass
npm run preview    # serves the built site at http://localhost:4173
```

---

## Settings and keys

All settings are build-time variables. Every `VITE_` value is compiled into the JavaScript that visitors download, so **anyone can read it**. Use only keys that are meant to be public, and restrict each one to the site's address in the provider's dashboard.

| Variable | Needed? | What it does |
|----------|---------|--------------|
| `VITE_GEOCODING_API_KEY` | Recommended | Mapbox public token (`pk.…`) for the address searches. Add a URL restriction for the site's domain at [account.mapbox.com](https://account.mapbox.com/access-tokens). |
| `VITE_CARTO_BASEMAPS_KEY` | Recommended | Free CARTO key for the light background map ([carto.com/basemaps](https://carto.com/basemaps)). Without it the maps fall back to OpenStreetMap's standard tiles. |
| `VITE_SITE_URL` | Only if the address changes | The site's public address, used in the citation, share links and the Clerk of Council email. Defaults to `https://www.cincycivicdata.org`. |
| `VITE_OHGO_API_KEY` | Optional | OHGO key for live traffic incidents and work zones near an address. OHGO covers interstates and state routes only. |
| `VITE_SOCRATA_APP_TOKEN` | Optional | Raises rate limits on data.cincinnati-oh.gov. Every dataset the site uses is public and works without one. |
| `VITE_WORKER_URL` | Optional, unused | Address of the click counter in `worker/` (not deployed). See [worker/README.md](worker/README.md). |
| `CENSUS_API_KEY` | For the data scripts only | Used by the monthly data rebuild, not by the website. Store it as a **GitHub Actions secret**, not in Vercel. Free key: [api.census.gov/data/key_signup.html](https://api.census.gov/data/key_signup.html). |

---

## Deployment (Vercel)

The site is a static build. Vercel builds the production site from the `main` branch on every push (`npm run build`, output in `dist/`) and serves it with the settings in `vercel.json`: every path falls back to `index.html`, and a few security headers are added. There are no serverless functions.

1. In the Vercel project, open **Settings → Environment Variables** and set the `VITE_` variables above.
2. A change to a variable takes effect only after the next deploy.

**Domain**

The site's address is **www.cincycivicdata.org**, registered through Vercel in December 2026 (auto-renews yearly; Vercel runs its DNS). The bare `cincycivicdata.org` redirects to `www`, and `cincinnati-civic-data.vercel.app` still serves the site too. The address the site uses for itself is set in `src/config/site.ts`.

To move to a different address:

1. Add the domain under **Settings → Domains** and follow Vercel's DNS steps.
2. Set `VITE_SITE_URL` to the new address and redeploy, or change the default in `src/config/site.ts`, plus the canonical and `og:url` tags in `index.html`.
3. If the Mapbox token has URL restrictions, add the new domain to them, or address search will stop working on it.
4. Update the "Live site" link at the top of this README.

---

## Data

The site uses two kinds of data.

**Live City records** (crime, police, permits, 311, code enforcement, lead lines, finances and more) are queried in the visitor's browser from [data.cincinnati-oh.gov](https://data.cincinnati-oh.gov) each time a page loads. They need no maintenance unless the City renames a dataset or a field.

**Saved files** in `public/data/` hold figures that are slow or impossible to fetch live, mostly Census-tract statistics re-expressed for the City's 50 neighborhoods. A GitHub Action rebuilds them every month and publishes routine changes by itself; anything unusual (a new data year, a big swing, lost records) is held in a pull request for review. A second Action checks every Monday that the City's live datasets still answer. **[MAINTENANCE.md](MAINTENANCE.md)** is the step-by-step runbook, and **[YEARLY_UPDATES.md](YEARLY_UPDATES.md)** lists everything a person has to update by hand.

### How tract figures become neighborhood figures

Census and CDC figures are published for census tracts, which don't line up with neighborhood borders. `scripts/build_crosswalk.py` splits each tract between neighborhoods in proportion to where its residents live, using 2020 census-block populations (2010 blocks for sources still on 2010 tracts). Where a neighborhood's figures mostly describe people who live elsewhere, the site says so next to the number. The Methodology & Limits page explains this in plain language.

### Saved data files

| File in `public/data/` | Source | Built by | Contents |
|------|--------|--------|-------|
| `sna_boundaries.geojson`, `tract_sna_crosswalk.json` | City SNA boundaries, Census 2020 blocks | `build_crosswalk.py` (only with `--crosswalk`) | The 50 neighborhood shapes and the tract-to-neighborhood weights |
| `neighborhood_acs.json`, `neighborhood_demographics.json`, `neighborhood_disability.json`, `neighborhood_racial_equity.json` | Census ACS 5-year, 2020–2024 | `build_acs.py` | Income, housing costs, age, language, education, disability and outcomes by race, for each neighborhood |
| `cincinnati_income_percentiles.json` | Census ACS table B19080 | `build_income_percentiles.py` | Citywide household income levels, 2012–2024 |
| `neighborhood_health_outcomes.json` | CDC PLACES, 2025 release | `build_health_outcomes.py` | Modeled health estimates per neighborhood |
| `neighborhood_life_expectancy.json` | CDC USALEEP, 2010–2015 | `build_life_expectancy.py` | Life expectancy at birth (45 neighborhoods; CDC published no estimate for the tracts where the other five's residents live) |
| `neighborhood_hmda.json` | FFIEC HMDA (newest year available) | `build_hmda.py` | Mortgage applications and denials by race |
| `hud_affordable_housing.json` | HUD Multifamily Assisted Properties | `build_hud.py` | 110 subsidized properties, 8,113 assisted units, in 33 neighborhoods |
| `neighborhood_ejscreen.json` | EPA AirToxScreen 2019 | `build_ejscreen.py` | Air-toxics indicators (the file name is historical; EPA's EJScreen tool went offline in 2025). EPA has since published 2020 estimates; see the script's notes |
| `cagis_neighborhood_parks.json` | CAGIS Parks and Green Spaces | `build_parks.py` | Park count and acreage per neighborhood (built and checked, but not shown on the site; Map & Compare uses `neighborhood_proximity.json`) |
| `neighborhood_proximity.json` | Census blocks, CAGIS parks, FEMA flood map | `build_proximity.py` | Share of residents near a park and inside the 1% annual-chance floodplain |
| `neighborhood_food_access.json` | USDA Food Access Research Atlas 2019 | `build_food_access.py` | Share of residents in low-income, low-supermarket-access tracts |
| `lead_service_lines.json` | GCWW lead line replacements (City open data) | `build_lead.py` | Replacement progress per neighborhood |
| `sorta_stops.json`, `neighborhood_transit_equity.json` | Metro (SORTA) GTFS feed | `build_transit.py` | 3,498 bus stops with routes and weekday trips; transit access per neighborhood |
| `healthcare_facilities.json` | HRSA health center sites, OpenStreetMap | `build_healthcare_facilities.py` | 238 health care locations |
| `recreation_centers.json` | Cincinnati Recreation Commission website | `build_recreation_centers.py` | 22 recreation centers |
| `schools.json` | CAGIS schools layer | — (no script) | 309 schools in Hamilton County |
| `cincinnati_council.json` | Hand-curated from the City's website | — | Current City Council members |
| `cincinnati_orgs.json` | Hand-curated | — | Civic and legal-aid organizations |
| `cincinnati_tax_rate_history.json` | City Finance; ordinances | — | City income tax rates. **Never add a rate without a primary-source citation.** |
| `regional_young_stroke.json` | Greater Cincinnati/N. Kentucky Stroke Study; CDC BRFSS | — | Regional stroke rates for ages 20–54, 1993/94–2020 (copied by hand) |
| `neighborhood_evictions.json` | Eviction Lab, Eviction Tracking System | `build_evictions.py` (by hand, yearly) | Eviction cases filed per year and per 100 renter households |
| `citywide_trends.json` | Vera Institute, FTA, CDC, FBI | `build_citywide.py` | Jail population, bus ridership, overdose deaths, murder cases closed |
| `citywide_manual.json` | Cradle Cincinnati, HUD, Strategies to End Homelessness, GCWW | — | Infant deaths, homelessness, PFAS tests (copied by hand) |
| `itep_ohio_incidence.json` | ITEP *Who Pays?*, 7th edition | — | Modeled Ohio state and local tax shares by income group |

`scripts/refresh_all.py` runs every build script and keeps going past failures; `scripts/validate_data.py` checks the results before anything reaches the site.

### City datasets queried live (data.cincinnati-oh.gov)

| Dataset | ID | Used in |
|---------|-----|---------|
| Cincinnati Police Department Reported Crime | `t9kw-3jfx` | Address Lookup, Neighborhood Profiles, Map & Compare |
| Cincinnati Police Department Contact Cards | `unm9-wj3w` | Police Accountability |
| Cincinnati Police Department Use of Force Incidents | `7mnm-yh6m` | Police Accountability |
| Citizen Complaint Authority (CCA) Closed Complaints | `ii65-eyg6` | Police Accountability |
| Cincinnati Building Permits | `uhjb-xac9` | Housing Justice, Neighborhood Profiles, Map & Compare |
| Residential Tax Abatements (Current) | `tkp7-yf64` | Housing Justice, Address Lookup, Neighborhood Profiles |
| Private Lot Abatement Program (City lot clean-ups) | `pk9w-99n6` | Address Lookup, Owner Search, Neighborhood Profiles, Map & Compare |
| Code Enforcement | `cncm-znd6` | Address Lookup, Owner Search, Housing Justice |
| Inspections & Certificates | `ivda-umw7` | Address Lookup |
| Housing Unit Activity | `xedz-tk7q` | Housing Justice, Owner Search |
| Commercial Economic Incentives | `m76i-p5p9` | Housing Justice, Owner Search |
| Cincinnati 311 (Non-Emergency) Service Requests | `gcej-gmiw` | Neighborhood Profiles |
| Community Perceptions Survey 2025 | `gdf4-fqik` | Neighborhood Profiles (citywide only; the survey has no neighborhood field) |
| Community Council Information | `h68y-9f7w` | Neighborhood Profiles |
| Cincinnati Fire Incidents (including EMS) | `vnsz-a3wp` | Neighborhood Profiles |
| Cincinnati Food Safety Program | `rg6p-b3h3` | Neighborhood Profiles |
| GCWW Private-Side Lead Service Line Replacement | `b4xq-u3su` | Lead Safety, Address Lookup |
| City revenue; vendor spending ("Non negative amount data") | `a9hy-bv25`, `qmwc-pyt8` | Tax & Revenue |

### Other live sources

| Source | Used in |
|--------|---------|
| Hamilton County CAGIS map services (zoning, historic districts, parks) | Address Lookup |
| FEMA National Flood Hazard Layer | Address Lookup |
| Mapbox geocoding | Address Lookup, Owner Search |
| OHGO (Ohio Department of Transportation), optional | Address Lookup |
| CARTO basemap tiles, or OpenStreetMap tiles when no CARTO key is set | All maps |

---

## Development notes

**Neighborhoods.** The site uses the City's 50 Statistical Neighborhood Approximations (SNAs). City datasets spell neighborhood names differently ("MT. ADAMS", "Mount Adams", "OTR"), so every lookup goes through `src/data/neighborhoods.ts`, which maps every known spelling to one key. The build scripts read the same table (`src/data/neighborhoods.json`) through `scripts/sna_common.py`. Don't match neighborhood names any other way: a missed spelling silently returns zero records.

**CAGIS.** Hamilton County publishes map layers on ArcGIS Online and on its own server (`cagisonline.hamilton-co.org`). Both allow requests from a browser (checked December 2026). CAGIS has renumbered layers without notice before; if a card in Address Lookup starts failing, check the layer number first.

**TypeScript.** The project uses strict settings, including errors for unused variables. `npm run build` fails if `tsc` reports anything.

**History.** `CHANGELOG.md` records what was tried, what failed and why. Read it before debugging a data source from scratch.

---

## Known limitations

The full, public list is on the site's **Methodology & Limits** page. The most important:

- **Neighborhood figures from Census and CDC data are estimates.** They are built from tracts that cross neighborhood lines, and small neighborhoods have wide margins of error.
- **Some sources are old.** Life expectancy is from 2010–2015, still the only neighborhood-level edition CDC has published. Air toxics are from 2019; EPA has since published 2020 estimates, which the site has not switched to yet (see `scripts/build_ejscreen.py`). Food access is from 2019.
- **Police data shows what was recorded, not everything that happened.** Crime reports depend on what people report; stops and force reflect police activity. The City's use-of-force file has been unusable since 8 December 2026 (7 records, no dates); the Police tab shows yearly totals and race copied by hand from the City's dashboard instead.
- **Address-level crime locations are approximate.** The City publishes block-level addresses ("8XX POPLAR ST") to protect privacy.
- **English only.** A partial Spanish translation exists in the code but is switched off until a native speaker can review it.

---

## Contributing

**Looking for a maintainer.** The author keeps the site running as best they can but is no longer actively developing it. If you'd like to take the project over, [open an issue](https://github.com/chanfriendly/cincinnati-civic-data/issues).

Corrections and contributions are welcome:

- **Report a data problem** with the form on the Methodology & Limits page, or open a [GitHub issue](https://github.com/chanfriendly/cincinnati-civic-data/issues).
- **Code:** bug fixes, accessibility and mobile improvements are the priorities.
- **Translation:** a native Spanish speaker's review is the only thing standing between the existing translation and a Spanish version of the site.

**License:** the code is under the [MIT License](LICENSE); the site's written content is under [CC BY 4.0](LICENSE-CONTENT.md). The data belongs to its publishers, and each source's terms apply.
