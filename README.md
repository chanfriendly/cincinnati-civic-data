# Cincinnati Civic Data Platform

![The front page: the question “What do you want to know about Cincinnati?” beside a map of the 50 neighborhoods along the Ohio River](docs/screenshot.png)

## Project Overview

The Cincinnati Civic Data Platform answers questions about Cincinnati from public records: about an address, about one of its 50 neighborhoods, or about the whole city. It covers housing, lead pipes, policing, health, buses, disability and taxes. It is written for residents, community councils, organizers, journalists and students, and every number says where it comes from, how sure it is and who decides.

The data comes from the City of Cincinnati's open data portal, Hamilton County (CAGIS), and federal sources such as the Census Bureau, CDC, HUD, FEMA, EPA and USDA. Most City records are fetched live as you look. Census and other federal figures are saved in this repository and rebuilt by a monthly job (see [Data](#data)).

The site is a static React app. It has no server of its own, no accounts and no analytics. Claude, an AI made by Anthropic, helped write the code and the text. No AI runs while you use the site: every score and ranking is a fixed calculation, and the numbers come from the public files.

**Live site:** [cincycivicdata.org](https://www.cincycivicdata.org)

---

## What's on the site

| Page | What it answers | Main sources |
|-----|---------------|--------------|
| **Address** | For any address in Cincinnati: City records on the building, lead pipe, flood zone, what the zoning allows, what's nearby, crime reports within ¼ mile, and where you vote. Traffic too, if an OHGO key is set | City open data, CAGIS, FEMA, Metro (SORTA), HRSA, OpenStreetMap, OHGO |
| **Neighborhoods** | What stands out about each of the 50, then five questions: who lives there, how healthy it is, whether people can afford to stay, what they can reach without a car, and what they call the City about. Behind that, every number we have, with a spreadsheet to download | Census, CDC, HUD, Eviction Lab, City open data, Metro, USDA, EPA, FEMA |
| **Compare** | Tick what matters to you, and all 50 neighborhoods go in order, with the reasons | The same |
| **City** | 28 questions about the whole city, each with its answer: overdoses, stroke, infant deaths, disability, how long people live, evictions, rising costs, homelessness, taxes, zoning reform, tax breaks, police reform, police stops, use of force, complaints, the jail, murders, heat and trees, flooded basements, the cost of bad weather, lead pipes, drinking water, buses, and who owns a building | Listed on each page |
| **Six stories** | How long people live, who gets a tax break for a house, who owns the city's houses, where eviction cases come from, whether police reform lasted, and whether Cincinnati is a climate haven. Each is told as you scroll, and ends in your neighborhood | CDC, Census, City open data, Hamilton County Auditor, Eviction Lab, court filings and police reports, FEMA, NOAA |
| **Your meeting sheet** | Pick up to four findings, add what you want to ask for, and print one page with sources and who decides. It stays in your browser | — |
| **About** | How each number is made, every source and how current it is, known gaps, how to report a mistake, and ideas nobody has built yet | — |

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

The site runs with no keys at all. Without a Mapbox token, looking up an address is switched off; everything else works.

To check a change the way Vercel will build it:

```bash
npm run check      # the TypeScript check, the site's own sentences and the data files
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
| `VITE_SITE_URL` | Only if the address changes | The site's public address, used in the citation and share links. Defaults to `https://www.cincycivicdata.org`. |
| `VITE_OHGO_API_KEY` | Optional | OHGO key for live traffic incidents and work zones near an address. OHGO covers interstates and state routes only. |
| `VITE_SOCRATA_APP_TOKEN` | Optional | Raises rate limits on data.cincinnati-oh.gov. Every dataset the site uses is public and works without one. |
| `VITE_WORKER_URL` | Unused | Address of the click counter in `worker/`, for a button the site no longer has. See [worker/README.md](worker/README.md). |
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
2. Set `VITE_SITE_URL` to the new address and redeploy, or change the default in `src/config/site.ts`, plus the canonical, `og:url` and `og:image` tags in `index.html`.
3. If the Mapbox token has URL restrictions, add the new domain to them, or address search will stop working on it.
4. Update the "Live site" link at the top of this README.

---

## Data

The site uses two kinds of data.

**Live City records** (crime, police stops, permits, 311, code enforcement, lead lines and more) are queried in the visitor's browser from [data.cincinnati-oh.gov](https://data.cincinnati-oh.gov). So is the county's list of property owners. They need no maintenance unless the City renames a dataset or a field.

**Saved files** in `public/data/` hold figures that are slow or impossible to fetch live, mostly Census-tract statistics re-expressed for the City's 50 neighborhoods. A GitHub Action rebuilds them every month and publishes routine changes by itself; anything unusual (a new data year, a big swing, lost records) is held in a pull request for review. A second Action checks every Monday that the City's live datasets still answer. **[MAINTENANCE.md](MAINTENANCE.md)** is the step-by-step runbook, and **[YEARLY_UPDATES.md](YEARLY_UPDATES.md)** lists everything a person has to update by hand.

### How tract figures become neighborhood figures

Census and CDC figures are published for census tracts, which don't line up with neighborhood borders. `scripts/build_crosswalk.py` splits each tract between neighborhoods in proportion to where its residents live, using 2020 census-block populations (2010 blocks for sources still on 2010 tracts). Where a neighborhood's figures mostly describe people who live elsewhere, the site says so next to the number. The About page explains this.

### Saved data files

| File in `public/data/` | Source | Built by | Contents |
|------|--------|--------|-------|
| `sna_boundaries.geojson`, `tract_sna_crosswalk.json` | City SNA boundaries, Census 2020 blocks | `build_crosswalk.py` (only with `--crosswalk`) | The 50 neighborhood shapes and the tract-to-neighborhood weights |
| `neighborhood_acs.json`, `neighborhood_demographics.json`, `neighborhood_disability.json`, `neighborhood_racial_equity.json` | Census ACS 5-year, 2020–2024 | `build_acs.py` | Income, housing costs, age, language, education, disability and outcomes by race, for each neighborhood and the city, with 90% ranges |
| `neighborhood_census2020.json` | 2020 census, by block | `build_census2020.py` (once a decade) | Age, race, renters and people living alone. A count, so it has no margin of error |
| `neighborhood_income_2015.json` | Census ACS 5-year, 2011–2015 | `build_income_2015.py` (once) | Household income in the years the life expectancy figures cover |
| `cincinnati_income_percentiles.json` | Census ACS table B19080; BLS consumer prices | `build_income_percentiles.py` | Citywide household income levels, 2012–2024, and how much prices rose |
| `neighborhood_health_outcomes.json`, `city_health_outcomes.json` | CDC PLACES, 2025 release | `build_health_outcomes.py` | Modeled health estimates per neighborhood, and CDC's own for the city |
| `neighborhood_life_expectancy.json` | CDC USALEEP, 2010–2015 | `build_life_expectancy.py` | Life expectancy at birth (45 neighborhoods; CDC published no estimate for the tracts where the other five's residents live) |
| `neighborhood_hmda.json` | FFIEC HMDA (newest year available) | `build_hmda.py` | Mortgage applications and denials by race |
| `hud_affordable_housing.json` | HUD Multifamily Assisted Properties | `build_hud.py` | 110 subsidized properties, 8,113 assisted units, in 33 neighborhoods, and contracts ending within five years |
| `house_owners.json` | Hamilton County Auditor's records, through CAGIS | `build_house_owners.py` | How many one- to three-family houses are listed under a company or an organization. No person's name is in it |
| `company_houses.json` | The same records; City code enforcement cases (City open data) | `build_company_houses.py` | Who owns the city's houses: a company, someone who lives there, or someone who doesn't, by neighborhood and by value. Only totals |
| `company_cities.json` | Public property lists of nine cities, Cincinnati among them | `build_company_cities.py` (by hand, each October) | The share of one-family houses that belong to a company or an organization, counted the same way in each city. Only totals |
| `tax_breaks.json` | City tax breaks and building permits (City open data); Hamilton County Auditor's records, through CAGIS | `build_tax_breaks.py` | Tax breaks for building or fixing up a house, by neighborhood, 2012 to October 2023, and counts since then. No address or person's name is in it |
| `city_money.json` | City expenses and revenue (City open data) | `build_city_money.py` | What the City took in and spent in each finished fiscal year since 2015 |
| `neighborhood_ejscreen.json` | EPA AirToxScreen 2019 | `build_ejscreen.py` | Air-toxics indicators (the file name is historical; EPA's EJScreen tool went offline in 2025). EPA has since published 2020 estimates; see the script's notes |
| `cagis_neighborhood_parks.json` | CAGIS Parks and Green Spaces | `build_parks.py` | Park count and acreage per neighborhood (built and checked, but not shown on the site; the park figures use `neighborhood_proximity.json`) |
| `neighborhood_proximity.json` | Census blocks, CAGIS parks, FEMA flood map | `build_proximity.py` | Share of residents near a park and inside the 1% annual-chance floodplain |
| `neighborhood_food_access.json` | USDA Food Access Research Atlas 2019 | `build_food_access.py` | Share of residents within half a mile of a supermarket, and in the tracts the USDA marks |
| `lead_service_lines.json` | GCWW lead line replacements (City open data) | `build_lead.py` | Replacement progress per neighborhood |
| `sorta_stops.json`, `neighborhood_transit_equity.json` | Metro (SORTA) GTFS feed | `build_transit.py` | 3,498 bus stops with routes and weekday trips; who lives near a frequent bus and inside the Access area |
| `healthcare_facilities.json` | HRSA health center sites, OpenStreetMap | `build_healthcare_facilities.py` | 238 health care locations |
| `recreation_centers.json` | Cincinnati Recreation Commission website | `build_recreation_centers.py` | 22 recreation centers |
| `schools.json` | CAGIS schools layer | — (no script) | 309 schools in Hamilton County |
| `cincinnati_council.json` | Hand-curated from the City's website | — | Current City Council members |
| `cincinnati_orgs.json` | Hand-curated from each group's own site | — | Civic and legal-aid organizations |
| `cincinnati_tax_rate_history.json` | City Finance; ordinances | — | City income tax rates. **Never add a rate without a primary-source citation.** |
| `regional_young_stroke.json` | Greater Cincinnati/N. Kentucky Stroke Study; CDC BRFSS | — | Regional stroke rates for ages 20–54, 1993/94–2020 (copied by hand) |
| `neighborhood_evictions.json` | Eviction Lab, Eviction Tracking System | `build_evictions.py` (by hand, yearly) | Eviction cases filed per year and per 100 renter households |
| `eviction_addresses.json` | Eviction Lab, the 100 buildings in the county with the most cases | `build_eviction_addresses.py` (by hand, once or twice a year) | How many of each neighborhood's cases came from those addresses. No address, landlord or tenant is in it |
| `climate.json` | FEMA National Risk Index; NOAA; Regional Climate Centers; Fifth National Climate Assessment; Census population estimates | `build_climate.py` | What weather is expected to cost for each person in 142 large counties, the county's temperature and rain since 1895, hot days so far at three airports and to come in eight cities, and who moved in and out |
| `heat_calls.json` | City of Cincinnati Fire Incidents; Regional Climate Centers | `build_heat_calls.py` | Ambulance calls for heat illness on days of 80°F or hotter, by neighborhood. One to four is left blank |
| `home_cooling.json` | Census American Housing Survey, Cincinnati metro area, 2023 | `build_cooling.py` (by hand, about every four years) | How homes are cooled, by income and by renting or owning, and how many got too hot for a day or more |
| `neighborhood_heat.json` | Heat Watch Cincinnati, 2020; Cincinnati Park Board tree surveys | `build_heat.py` (by hand, if the city is measured again) | Temperature at three times on August 10, 2020, and the share of land under trees in 2011 and 2020 |
| `sewer_backups.json` | Metropolitan Sewer District reports to a federal court | `build_backups.py` (by hand) | How many addresses had a sewer backup after storms in 2016 and 2026, by neighborhood, and calls by year. No address is in it |
| `citywide_trends.json` | Vera Institute, FTA, CDC, FBI | `build_citywide.py` | Jail population, bus ridership, overdose deaths (with early counts for the latest months), murder cases closed |
| `citywide_manual.json` | Cradle Cincinnati, HUD, Strategies to End Homelessness, GCWW, Hamilton County, Ohio Attorney General, FBI, Cincinnati police | — | Infant deaths, homelessness, murder arrests and convictions, PFAS tests, the county's own overdose counts (copied by hand) |
| `itep_ohio_incidence.json` | ITEP *Who Pays?*, 7th edition | — | Modeled Ohio state and local tax shares by income group and kind of tax |

The drawn map of the city is `src/data/cityMap.json`, built by `scripts/build_city_map.py` from the City's boundaries. The map of who gets which plant's water is `src/data/waterMap.json`, built by `scripts/build_water_map.py` from `scripts/water_areas_2005.json`, which was traced by hand from the Water Works' 2005 report. FEMA's flood zones, drawn to fit the same map, are `src/data/floodZones.json`, built by `scripts/build_backups.py`.

`scripts/refresh_all.py` runs every build script and keeps going past failures; `scripts/validate_data.py` checks the results before anything reaches the site. `scripts/check_facts.mjs` then checks that the sentences people typed still match the numbers, and `scripts/check_links.py` tests every outside link.

### City datasets queried live (data.cincinnati-oh.gov)

| Dataset | ID | Used in |
|---------|-----|---------|
| Cincinnati Police Department Reported Crime | `t9kw-3jfx` | Address, neighborhood pages, Compare |
| Cincinnati Police Department Contact Cards | `unm9-wj3w` | Stops |
| Cincinnati Police Department Use of Force Incidents | `7mnm-yh6m` | Use of force |
| Citizen Complaint Authority (CCA) Closed Complaints | `ii65-eyg6` | Complaints |
| Cincinnati Building Permits | `uhjb-xac9` | Rising costs, Zoning reform, Who owns a building, every number for a neighborhood |
| Residential Tax Abatements (Current), since November 2023 | `tkp7-yf64` | Address, Who owns a building, Rising costs, every number for a neighborhood |
| Residential Tax Abatements, 2012 to October 2023 | `6ck4-ukva` | Address, Who owns a building |
| Private Lot Abatement Program (City lot clean-ups) | `pk9w-99n6` | Address, Who owns a building, neighborhood pages |
| Code Enforcement (about three house numbers in ten are cut short, see `src/tabs/AddressLookup/cutNumbers.ts`) | `cncm-znd6` | Address, Who owns a building, Rising costs |
| Inspections & Certificates | `ivda-umw7` | Address, Who owns a building |
| Housing Unit Activity | `xedz-tk7q` | Rising costs, Who owns a building |
| Commercial Economic Incentives | `m76i-p5p9` | Tax breaks and grants, Who owns a building |
| Cincinnati 311 (Non-Emergency) Service Requests | `gcej-gmiw` | Neighborhood pages |
| Community Perceptions Survey 2025 | `gdf4-fqik` | Every number for a neighborhood (citywide only; the survey has no neighborhood field) |
| Community Council Information | `h68y-9f7w` | Neighborhood pages |
| Cincinnati Fire Incidents (including EMS) | `vnsz-a3wp` | Neighborhood pages, Heat and trees |
| Cincinnati Food Safety Program | `rg6p-b3h3` | Every number for a neighborhood |
| GCWW Private-Side Lead Service Line Replacement | `b4xq-u3su` | Lead pipes, Address |

The tax page reads the City's revenue (`a9hy-bv25`) and expenses (`55e3-bbia`) from a saved file, because adding them up live took too long. The stories about tax breaks and about who owns the city's houses read saved files too, for the same reason.

### Other live sources

| Source | Used in |
|--------|---------|
| Hamilton County CAGIS map services (zoning, historic districts, parks) | Address |
| Hamilton County Auditor's property records, through CAGIS | Who owns a building |
| FEMA National Flood Hazard Layer | Address |
| Mapbox geocoding | Address, Who owns a building |
| OHGO (Ohio Department of Transportation), optional | Address |
| CARTO basemap tiles, or OpenStreetMap tiles when no CARTO key is set | All maps |

---

## Development notes

**Where things are.** Every figure about a neighborhood comes from `src/facts/`, with its source, method, limits and who decides. Pages never format a number or write a caveat of their own. Citywide questions and their answers are in `src/data/topics.ts`. `src/utils/route.ts` lists every link. `Claude.md` has the full map, and `DESIGN_SYSTEM.md` the styles.

**Neighborhoods.** The site uses the City's 50 Statistical Neighborhood Approximations (SNAs). City datasets spell neighborhood names differently ("MT. ADAMS", "Mount Adams", "OTR"), so every lookup goes through `src/data/neighborhoods.ts`, which maps every known spelling to one key. The build scripts read the same table (`src/data/neighborhoods.json`) through `scripts/sna_common.py`. Don't match neighborhood names any other way: a missed spelling silently returns zero records.

**CAGIS.** Hamilton County publishes map layers on ArcGIS Online and on its own server (`cagisonline.hamilton-co.org`). Both allow requests from a browser (checked December 2026). CAGIS has renumbered layers without notice before; if a question on the address page stops loading, check the layer number first.

**TypeScript.** The project uses strict settings, including errors for unused variables. `npm run build` fails if `tsc` reports anything.

**History.** `CHANGELOG.md` records what was tried, what failed and why. Read it before debugging a data source from scratch.

---

## Known limitations

The full, public list is on the site's **About** page. The most important:

- **Neighborhood figures from Census and CDC data are estimates.** They are built from tracts that cross neighborhood lines, and small neighborhoods have wide margins of error.
- **Some sources are old.** Life expectancy is from 2010–2015, still the only neighborhood-level edition CDC has published. Air toxics are from 2019; EPA has since published 2020 estimates, which the site has not switched to yet (see `scripts/build_ejscreen.py`). Food access is from 2019.
- **Police data shows what was recorded, not everything that happened.** Crime reports depend on what people report; stops and force reflect police activity. The City's use-of-force file has been unusable since 8 December 2026 (7 records, no dates); the use-of-force page shows yearly totals and race copied by hand from the City's dashboard instead.
- **Address-level crime locations are approximate.** The City publishes block-level addresses ("8XX POPLAR ST") to protect privacy.
- **English only.** The code still holds a partial Spanish translation of the earlier site, but no page uses it.

---

## Contributing

**Looking for a maintainer.** The author keeps the site running as best they can but is no longer actively developing it. If you'd like to take the project over, [open an issue](https://github.com/chanfriendly/cincinnati-civic-data/issues).

Corrections and contributions are welcome:

- **Report a data problem** with "Tell us if we're wrong", which is beside every number, or open a [GitHub issue](https://github.com/chanfriendly/cincinnati-civic-data/issues).
- **Code:** bug fixes, accessibility and mobile improvements are the priorities.
- **Translation:** the site needs a native Spanish speaker to translate the new pages. Machine translation isn't good enough for pages about evictions and lead.

**License:** the code is under the [MIT License](LICENSE); the site's written content is under [CC BY 4.0](LICENSE-CONTENT.md). The data belongs to its publishers, and each source's terms apply.
