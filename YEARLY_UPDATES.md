# Yearly Updates: what no script keeps current

The monthly refresh handles everything else (`MAINTENANCE.md` §1). This is the full list of
what a person has to update. Work through it in three sittings, and change the "On the site
now" column as you go, so the next person can see what is due.

A GitHub issue with the month's checklist opens on January 15, May 15 and October 15
(`.github/workflows/yearly-reminder.yml`). It is built from the tables below, so keep their
three columns and the month headings.

After each sitting:

1. Re-read the headline and text of every section you touched. They are written for the
   current numbers.
2. Update the matching row in `VINTAGE_ROWS` (`src/tabs/Limitations/index.tsx`), the public
   "How current is each dataset?" table.
3. Run `python3 scripts/validate_data.py` and `npm run build`, then look at the page.

## January

| What | On the site now | How |
|---|---|---|
| **Eviction filings** (Housing Justice) | 2021–2025, and 2026 to 19 December | Download the monthly Cincinnati census-tract file from <https://evictionlab.org/eviction-tracking/get-the-data/>, then run `python3 scripts/build_evictions.py <file>`. The site blocks scripts, so this cannot be automated. Don't commit the download. Also update the eviction figure in `FIGURES` in `src/tabs/Roadmap/index.tsx` |
| **Water tests** (Citywide) | December 2025 to November 2026 | Copy the newest 12 monthly PFOA and PFOS results for both plants from the [Water Works PFAS table](https://www.cincinnati-oh.gov/water/water-quality-and-treatment/water-your-health/pfas/pfas-table/) into `citywide_manual.json`. Check whether treatment at the Bolton plant or the federal deadline has changed |
| **Use of force, yearly totals and race** (Police Accountability) | 2020 to 22 December 2026 | Copy the yearly tables from the City's [Use of Force dashboard](https://insights.cincinnati-oh.gov/stories/s/Use-Of-Force/rvb3-v7gq/) into `src/data/forceDashboard.ts`, including the last year again now that it is complete. Each year's race counts must add up to `people` |
| **City Council** (Methodology) | Checked December 2026 | **January 2027:** Ashlee Young takes Meeka Owens's seat. Update the member and `change_note` in `cincinnati_council.json` from the City's [Council List](https://www.cincinnati-oh.gov/council/contact-us/council-list/) |
| **Public meeting times** (Address Lookup) | Checked December 2026 | Compare `src/components/ui/CivicCalendar.tsx` with the City's Council List, [Planning Commission](https://www.cincinnati-oh.gov/planning/cpc/) and [Zoning Board of Appeals](https://www.cincinnati-oh.gov/buildings/hearings-appeals/zoning-board-of-appeals/) pages |
| **Scheduled jobs still on** | Checked December 2026 | GitHub → Actions: the monthly refresh and the weekly dataset check should show recent runs, and none should say it is disabled. GitHub switches off scheduled jobs in public repositories after 60 days without activity |

## May

| What | On the site now | How |
|---|---|---|
| **Infant deaths** (Citywide) | 2025, provisional | Copy from [Cradle Cincinnati's](https://www.cradlecincinnati.org/) annual report into `citywide_manual.json`. The report also finalizes the year before |
| **Homelessness** (Citywide) | One-night count 2025; whole year 2025 | One-night: HUD's yearly report for area OH-500 (the 2025 link is on the page; change both years in it). Whole year: [Strategies to End Homelessness](https://strategiestoendhomelessness.org/central-access-point-cap-helpline/). Both go in `citywide_manual.json` |
| **County overdose counts** (Citywide text) | 2025, and January to September 2026 | Hamilton County's yearly count, from the county or local news, into `overdoseCounty` in `citywide_manual.json`. The CDC chart updates itself |

## October

| What | On the site now | How |
|---|---|---|
| **CDC PLACES** (Profiles) | 2025 release | Each release has a new dataset ID. Find it on data.cdc.gov and change `PLACES_DATASET` in `scripts/build_health_outcomes.py` |
| **Zoning Reform Tracker** (Housing Justice) | Through June 2026 | Add July 2026 to June 2027 to the periods in `ConnectedCommunitiesSection.tsx`. Wait until October because the City files permits late |
| **Lead figures** (Lead Safety, Future Work, equity section) | Health Department 2025 report; Water Works, August 2026 | Look for a newer [Lead Annual Report](https://www.cincinnati-oh.gov/health/). Update `src/tabs/LeadSafety/index.tsx` and `FIGURES` in `src/tabs/Roadmap/index.tsx` |
| **Organizations** (`cincinnati_orgs.json`) and the groups listed on Disability Access | Checked December 2026 | Check each phone number and website. Then change the "last checked" date in `src/tabs/NeighborhoodProfiles/index.tsx` |
| **Phone numbers on Citywide and Eviction Filings** | Checked December 2026 | Call or check each one listed under "What you can do" and "If you get an eviction notice" |
| **"The City doesn't publish this" claims** (Methodology, Disability Access, Police) | Checked December 2026 | Open the City's list of [dashboards](https://insights.cincinnati-oh.gov/browse) and [datasets](https://data.cincinnati-oh.gov/browse?sortBy=newest) and compare new ones with the gaps listed on Methodology & Limits and at the bottom of Disability Access. In 2026 the site said use-of-force figures were gone while a City dashboard still showed them |
| **Payroll total** (Tax & Revenue) | FY 2026: $761 million, 37% of spending | Dataset `55e3-bbia`: add up object codes starting 71 and 75 for the finished fiscal year, and divide by all spending that year. Update `src/tabs/TaxRevenue/index.tsx` |
| **Schools** (`schools.json`) | No script | Spot-check for schools that opened or closed |

## Sources that rarely publish

Check these each October. Most years there will be nothing new.

| What | On the site now | How |
|---|---|---|
| **Stroke in younger adults** (`regional_young_stroke.json`) | 1993/94–2020 | New study period about every 5 years. The file's `_from` keys name the table behind each value |
| **Ohio high blood pressure** (same file) | 2025 | Odd-numbered years only, CDC dataset `dttw-5yxu` |
| **EPA AirToxScreen** | 2019 | 2020 is out, but switching changes the method. See the notes in `scripts/build_ejscreen.py` |
| **USDA Food Access Research Atlas** | 2019 | New edition: update `scripts/build_food_access.py` |
| **ITEP *Who Pays?*** (`itep_ohio_incidence.json`) | 7th edition, 2024 | Copy the Ohio figures from the new edition |
| **State of Black Cincinnati** (Future Work, equity section) | 2024 | Update `FIGURES` in `src/tabs/Roadmap/index.tsx` and `UnifiedEquitySection.tsx` |
| **Community Perceptions Survey** (Profiles) | 2025 | A new survey will have a new dataset ID |

## When something happens

| Event | What to change |
|---|---|
| City election (odd years; next November 2027), resignation or new leadership | `cincinnati_council.json` (`MAINTENANCE.md` §4.1) |
| Income tax vote | `cincinnati_tax_rate_history.json`. **Never add a rate without a primary-source ordinance citation** |
| Neighborhood boundaries or census geography change (next: 2030 Census) | `python3 scripts/refresh_all.py --crosswalk`. Slow, and everything else depends on it, so review the diff closely |
| The Eviction Lab objects to how its data is used | Remove `neighborhood_evictions.json` and `EvictionsSection.tsx`, and the mentions in Methodology and Future Work |

## Updated by the monthly refresh, but a person must re-read the text

When one of these sources adds a year, the refresh waits in a pull request instead of publishing.
Update the text and `VINTAGE_ROWS` before merging (`MAINTENANCE.md` §4.2).

- Census ACS and income levels (usually December or January)
- HMDA mortgage applications (around mid-year)
- Citywide jail, bus, overdose and murder figures. The FBI year is picked up from September on,
  because the FBI shows zeros, not blanks, for months not yet reported.
