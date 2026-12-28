# Yearly Updates: what no script keeps current

The monthly refresh handles everything else (`MAINTENANCE.md` §1). This is the full list of
what a person has to update. Work through it in three sittings, and change the "On the site
now" column as you go, so the next person can see what is due.

A GitHub issue with the month's checklist opens on January 15, May 15 and October 15
(`.github/workflows/yearly-reminder.yml`). The weekly Claude routine
(`MAINTENANCE.md` §1) works through it the next Tuesday, opens one pull request, and says on the issue what is left
for you: always the two Eviction Lab files in January. The checklist is built from the tables below, so keep their
three columns and the month headings.

After each sitting:

1. Re-read the text of every page you touched. It is written for the current numbers. A topic's
   answer is in `src/data/topics.ts` and its note in `src/data/topicNotes.ts`.
2. Update the matching row in `SOURCE_ROWS` (`src/tabs/Limitations/sourceList.ts`), the public list
   of every source.
3. Run `npm run check` and `npm run build`, then look at the page. The check recalculates the numbers
   behind the sentences people typed, and says which ones no longer hold.

## January

| What | On the site now | How |
|---|---|---|
| **Eviction filings** (Evictions) | 2021–2025, and 2026 to mid-December | Download the monthly Cincinnati census-tract file from <https://evictionlab.org/eviction-tracking/get-the-data/>, then run `python3 scripts/build_evictions.py <file>`. The site blocks scripts, so this cannot be automated. Don't commit the download |
| **The addresses with the most eviction cases** (Where eviction cases come from) | October 2025 to September 2026 | Download the list of 100 buildings from the Lab's [Cincinnati page](https://evictionlab.org/eviction-tracking/cincinnati-oh/), "Get the data" under that table. Run `python3 scripts/build_eviction_addresses.py <list> <monthly file from the row above>`. **Never commit the list: it has addresses and landlords' names.** Then find the same Mt. Airy complex on the new list and change its 84 in `src/pages/story/evictionCases.ts`. Update that file's other typed figures too: HUD's count of rented public housing in Winton Hills, who has a lawyer, and the Lab's estimate by race. Reread `src/pages/EvictionStory.tsx`, above all what it says we don't know |
| **Water tests** (Drinking water) | December 2025 to November 2026 | Copy the newest 12 monthly PFOA and PFOS results for both plants from the [Water Works PFAS table](https://www.cincinnati-oh.gov/water/water-quality-and-treatment/water-your-health/pfas/pfas-table/) into `citywide_manual.json`, and change the dates under the chart in `src/tabs/Citywide/SystemsTopics.tsx`. Check whether treatment at the Bolton plant or the federal deadline has changed |
| **Use of force, yearly totals and race** (Use of force, Police reform) | 2020 to 22 December 2026 | Copy the yearly tables from the City's [Use of Force dashboard](https://insights.cincinnati-oh.gov/stories/s/Use-Of-Force/rvb3-v7gq/) into `src/data/forceDashboard.ts`, including the last year again now that it is complete. Each year's race counts must add up to `people` |
| **Did police reform last?** (the story) | Force to 22 December 2026, stops to 8 December 2026, deaths to September 2026 | Do the row above first. Then, in `src/pages/story/policeReform.ts`: replace `STOPS` and `STOPS_THROUGH` with the counts from `node scripts/check_facts.mjs --live`; add the past year's deaths to `KILLED` from [Mapping Police Violence](https://mappingpoliceviolence.us/) and news reports, **with no names, dates or addresses**, and move `KILLED_THROUGH` and the end of the last `stretch`. Look for the outside review of police stops the City ordered in September 2026, a newer count of the City's 52 tasks (`TO_DO`) and a full count of arrests after 2019. Then reread `src/pages/PoliceStory.tsx`, and change the years in `src/data/topicNotes.ts` |
| **Tax breaks under the 2023 rules** (Tax breaks on houses) | Approved through 16 December 2026 | Copy the totals from the City's [tax break dashboard](https://insights.cincinnati-oh.gov/stories/s/Residential-Tax-Abatements/cuv8-2swb/) into `src/data/taxBreakDashboard.ts`. The top of that file says where to click. Reread "What has happened since" in `src/pages/TaxBreakStory.tsx`, then check the fee and the least the work can cost against the City's [program page](https://www.cincinnati-oh.gov/dors/residential-tax-abatement/) |
| **Complaints the Authority received** (Complaints) | 2024: 252 received, 95 kept | Look for a newer Patterns Report on the Citizen Complaint Authority's [special reports](https://www.cincinnati-oh.gov/ccia/special-reports/) page and copy the counts into `src/data/complaintIntake.ts`. Link to that page, never to the 2024 report, which names people who complained |
| **Answers copied from live pages** (citywide questions) | Stops 2025; complaints 2017–2026; zoning to June 2026; deals to 2023 | Run `node scripts/check_facts.mjs --live`. Then move the stops answer in `src/data/topics.ts` to the year that just ended: read the new figure on the stops page, and change the same words and year in `scripts/check_facts.mjs` |
| **Murder arrests and convictions** (Murders) | 2000 to 2025, read 26 December 2026 | On the Attorney General's [dashboard](https://ocsd.ohioattorneygeneral.gov/convictions), choose Hamilton County and set the last date to the end of the year. Count people, not charges, for the offenses listed in `murders._from` in `citywide_manual.json`. Do the same under Incidents for arrests. In the same block, update who was killed (FBI, each September), the year's count so far and the Parole Board's totals, and look for a newer police breakdown of reasons than 2022. Then reread `src/tabs/Citywide/MurderTopic.tsx` |
| **Sewer backups by year** (Flooded basements) | 2004 to November 2026 | Copy the year's calls and protected buildings from the sewer district's [yearly table](https://msdgc.org/sites/default/assets/downloads/programs/Sewer_Backup_Program/SBU_Group_Report.pdf) into `YEARS` in `scripts/build_backups.py`, and see if it has corrected 2025. Download the two court reports named at the top of that script, outside this folder, and run it. **Never commit them: they have addresses.** Reread "Is it getting worse?" in `src/tabs/Climate/Basements.tsx` |
| **City Council** (neighborhood pages, meeting sheet) | Checked December 2026 | **January 2027:** Ashlee Young takes Meeka Owens's seat. Update the member and `change_note` in `cincinnati_council.json` from the City's [Council List](https://www.cincinnati-oh.gov/council/contact-us/council-list/) |
| **Who decides, and when they meet** (every number, neighborhood pages) | Checked 24 December 2026 | Compare `src/facts/deciders.ts` and `src/components/ui/CivicCalendar.tsx` with the [Council calendar](https://cincinnatioh.legistar.com/Calendar.aspx), the City's Council List, [Planning Commission](https://www.cincinnati-oh.gov/planning/cpc/) and [Zoning Board of Appeals](https://www.cincinnati-oh.gov/buildings/hearings-appeals/zoning-board-of-appeals/) pages, and with the pages each entry links to. Check when the housing authority's [board](https://cintimha.com/about/board_of_commissioners/request_to_speak_at_meeting.php) meets, for the end of `src/pages/EvictionStory.tsx`. Council committees change after every election |
| **Links to other sites** (everywhere) | Checked December 2026 | Run `python3 scripts/check_links.py` (under a minute). It lists dead and moved links. Open the ones marked REFUSED yourself: those sites turn scripts away |
| **Topic notes, source list and ideas** (citywide questions, About) | Read December 2026 | Read `src/data/topicNotes.ts`, `src/tabs/Limitations/sourceList.ts` and `src/tabs/Roadmap/index.tsx` once from top to bottom. Remove ideas that got built. For the ideas, check: the City's new [street safety map](https://www.cincinnati-oh.gov/visionzero/vision-zero-project-map), promised for early 2027; the start of bus rapid transit work, expected in spring 2027; Council's flood report; and the Kentucky Geological Survey's [landslide map](https://kygs.uky.edu/labs/projects/landslide-inventory-and-susceptibility-mapping-for-cincinnati-and-northern-kentucky) |
| **Scheduled jobs still on** | Checked December 2026 | GitHub → Actions: the monthly refresh and the weekly dataset check should show recent runs, and none should say it is disabled. GitHub switches off scheduled jobs in public repositories after 60 days without activity |

## May

| What | On the site now | How |
|---|---|---|
| **Early deaths** (How long people live) | 2010 to 2025. The last three years aren't final | Open the Health Department's [dashboard](https://www.cincinnati-oh.gov/health/public-health-hot-topics/life-expectancy/), choose Avondale and then Hyde Park, and copy the deaths beside each cause into `src/pages/story/early.ts`. Change `TO` and `COPIED`. Reread `src/pages/story/LifeResearch.tsx` for a newer smoking survey from Interact for Health, and for how the department's 2030 goal is going |
| **Infant deaths** | 2025, provisional | Copy from [Cradle Cincinnati's](https://www.cradlecincinnati.org/) annual report into `citywide_manual.json`. The report also finalizes the year before |
| **Homelessness** | People outside to 2024; everyone to 2025; beds 2025; results to 2024 | All of it goes in `homelessness` in `citywide_manual.json`, where `_from` says which report each figure came from. Everyone: [Strategies to End Homelessness](https://strategiestoendhomelessness.org/central-access-point-cap-helpline/). People outside: the "unsheltered" paragraph in the City's newest [Annual Action Plan](https://www.cincinnati-oh.gov/community-development/hud-entitlement-grant-submissions/annual-action-plan/), or the nonprofit's yearly data report if it publishes one again. Beds and the one-night count: HUD's yearly reports for area OH-500 (change both years in the 2025 links). Results: HUD's System Performance Measures workbook. Then reread `src/tabs/Citywide/HomelessTopic.tsx` |
| **County overdose counts** (Overdose deaths) | January to September 2026; the coroner's 2025 | The Trend Alert on Hamilton County Public Health's [fatal overdose dashboard](https://hamiltoncountyhealth.org/monthly-fatal-overdose-report/), and the coroner's yearly count from local news, into `overdoseCounty` in `citywide_manual.json`. Then rewrite the sentence on 2026 in `HealthTopics.tsx` and the answer in `src/data/topics.ts`. The CDC chart updates itself, early counts included. Never set a coroner's count beside a CDC one as if they followed each other: the coroner's run 30% to 40% higher |

## October

| What | On the site now | How |
|---|---|---|
| **CDC PLACES** (neighborhood pages) | 2025 release | Each release has two new dataset IDs, one for census tracts and one for cities. Find both on data.cdc.gov and change `PLACES_DATASET` and `PLACES_CITY_DATASET` in `scripts/build_health_outcomes.py` |
| **Zoning reform** | Through June 2026 | Add July 2026 to June 2027 to `PERIODS`, `PERIOD` and `WINDOW` in `src/tabs/Displacement/ConnectedCommunitiesSection.tsx`, then update the answer in `src/data/topics.ts` and its check in `scripts/check_facts.mjs`. Wait until October because the City files permits late |
| **Figures from outside** (Who owns the city's houses) | Purchases to 2024, the size of owners to 2025, the Port to April 2026 | Look for a newer report on investors from the [Cleveland Fed](https://www.clevelandfed.org/publications/cd-reports) and for how many of its houses the Port has sold. Check the City's [rental inspections](https://www.cincinnati-oh.gov/buildings/property-maintenance-code-enforcement/residential-rental-inspection/) for added neighborhoods. Update `src/pages/story/companyHouses.ts` and `src/pages/CompanyStory.tsx`. In January 2029 one exception in the federal law ends, so change that paragraph. The county's own figures update each month |
| **Other cities, and the country** (Who owns the city's houses) | Read 26 December 2026 | Run `python3 scripts/build_company_cities.py`. If a city has moved its list, the script says which one, and its address is in `CITIES`. For the country, open the two reports linked in `src/data/housesElsewhere.ts` and update `NATION` |
| **City budget dates** (Taxes) | The year that began July 2026 | Copy the year's public hearing and vote dates from the City's [budget engagement page](https://www.cincinnati-oh.gov/budget/budget-engagement/) into `src/tabs/TaxRevenue/index.tsx` |
| **Lead figures** (Lead pipes) | Health Department 2025 report; Water Works, August 2026 | Look for a newer [Lead Annual Report](https://www.cincinnati-oh.gov/health/). Update `src/tabs/LeadSafety/index.tsx`, and the lead entries in `src/data/topics.ts` and `src/data/topicNotes.ts` |
| **Groups that can help** (`cincinnati_orgs.json`) and the ones listed on the disability page | Checked 25 December 2026 | Read each group's own site. Check its phone number, and that it still does what our line says. Then change `last_updated` in the file: the site shows that date |
| **Phone numbers on the topic pages** | Checked December 2026 | Call or check each one listed under "What you can do" and "If you get an eviction notice" |
| **Climate, from outside** (A climate haven?, Heat and trees) | Read 26 December 2026 | Check when Cincinnati Parks' [free tree sign-up](https://www.cincinnati-oh.gov/cincyparks/news/releaf-2025/) opens, the City's list of cool places, and the newest count of heat deaths and emergency visits, all in `src/tabs/Climate/Heat.tsx`. Look for a newer City claim about its climate ranking and a newer population outlook from the regional chamber, both in `src/pages/ClimateStory.tsx` |
| **What experts recommend, and where Cincinnati is** (A climate haven?) | Checked 26 December 2026 | Reread the last column in `src/pages/story/ClimateAdvice.tsx`, then change `CHECKED`. Look for: a City rule on air conditioning in rentals; the City's count of its 25 rain projects, due by 2028; the county's vote on charging for runoff; the stormwater office's move out of the Water Works and its master plan; Council's flood report; the new [hillside rules](https://www.cincinnati-oh.gov/planning/projects/active/cincinnati-hillside-initiative/); [NOAA's new rainfall figures](https://www.weather.gov/owp/hdsc), due in 2027; and section 423 of [Ohio's building code](https://codes.ohio.gov/ohio-administrative-code/rule-4101:1-4-01). If the stormwater office has moved, change `storm` in `src/facts/deciders.ts` too |
| **"Nobody publishes this" claims** (About, Ideas for later, Disability, Police) | Checked December 2026 | Open the City's list of [dashboards](https://insights.cincinnati-oh.gov/browse) and [datasets](https://data.cincinnati-oh.gov/browse?sortBy=newest) and compare new ones with the gaps in `src/tabs/Limitations/index.tsx`, `src/tabs/Roadmap/index.tsx` and `src/tabs/Accessibility/index.tsx`. Search the county's [map layers](https://data-cagisportal.opendata.arcgis.com/) too. In 2026 the site said that use-of-force figures were gone, that nobody mapped curb ramps, and that the City hadn't opened Council's votes. All three were wrong |
| **What each zone allows** (Address) | Read 24 December 2026 | Skim the City's [zoning code](https://library.municode.com/oh/cincinnati/codes/code_of_ordinances) for changed districts, and update `src/tabs/AddressLookup/zones.ts` |
| **Schools** (`schools.json`) | No script | Spot-check for schools that opened or closed |

## Sources that rarely publish

Check these each October. Most years there will be nothing new.

| What | On the site now | How |
|---|---|---|
| **Stroke in younger adults** (`regional_young_stroke.json`) | 1993/94–2020 | New study period about every 5 years. The file's `_from` keys name the table behind each value |
| **Ohio high blood pressure** (same file) | 2025 | Odd-numbered years only, CDC dataset `dttw-5yxu` |
| **EPA AirToxScreen** | 2019 | 2020 is out, but switching changes the method. See the notes in `scripts/build_ejscreen.py`. "About 30 to 36 in a million" on Compare would change with it |
| **USDA Food Access Research Atlas** | 2019 | New edition: update `scripts/build_food_access.py` |
| **ITEP *Who Pays?*** (`itep_ohio_incidence.json`) | 7th edition, 2024 | Copy the Ohio figures from the new edition, including each kind of tax. Ohio's flat income tax began in 2026, so the next edition will read differently |
| **City resident survey** (every number for a neighborhood) | 2025 | A new survey will have a new dataset ID. Change it in `src/pages/record/ResidentSurvey.tsx` |

## When something happens

| Event | What to change |
|---|---|
| City election (odd years; next November 2027), resignation or new leadership | `cincinnati_council.json` (`MAINTENANCE.md` §4.1) |
| Council sorts the tax break groups again (due 1 September 2026, not done that October) | `TIERS` in `scripts/build_tax_breaks.py`, then the sentences about the groups and the review in `src/pages/TaxBreakStory.tsx`. The monthly refresh holds the update and says so if the City's file puts a neighborhood in another group. It can't tell if a review was held and changed nothing |
| Income tax vote | `cincinnati_tax_rate_history.json`. **Never add a rate without a primary-source ordinance citation** |
| Neighborhood boundaries or census geography change (next: 2030 Census) | `python3 scripts/refresh_all.py --crosswalk`. Slow, and everything else depends on it, so review the diff closely |
| A storm backs up sewers across the city | The sewer district's report to the court for that quarter comes out weeks later. `scripts/build_backups.py` needs a new reader for it, and the climate pages say "two storms" in several places |
| The Census Bureau surveys Cincinnati for the American Housing Survey again (likely 2027, published in 2028) | `scripts/build_cooling.py`, then read `src/tabs/Climate/HeatHomes.tsx` against it |
| The Energy Information Administration replaces the preliminary file for its 2024 home energy survey, or publishes the next one | The 10% and 2% in `src/tabs/Climate/HeatHomes.tsx` (`NOACBROKE` by `MONEYPY`, in the public file). The income codes mean something different in each survey |
| Someone measures the city's heat again, or the Park Board repeats its tree survey | `scripts/build_heat.py`, then `scripts/build_tree_marks.py`, then `src/tabs/Climate/Heat.tsx`, the story, and their entries in `src/data/topics.ts` and `topicNotes.ts` |
| The Eviction Lab objects to how its data is used | Remove `neighborhood_evictions.json`, `EvictionsSection.tsx`, the `evictions` measure in `src/facts/measures.ts`, its topic in `src/data/topics.ts`, and the mentions on the About pages. Take down the story too (next row) |
| The Eviction Lab objects to the story of where eviction cases come from, which uses its list of 100 buildings | Delete `src/pages/EvictionStory.tsx`, `EvictionPicture.tsx` and `evictionCases.ts` in `src/pages/story/`, `public/data/eviction_addresses.json` and `scripts/build_eviction_addresses.py`. Then `npm run check` lists what still points to them: the topic and its note in `src/data/`, the page in `src/App.tsx`, and the front page in `src/pages/HomeFacts.tsx`. Take its checks out of `scripts/check_facts.mjs` and `scripts/validate_data.py`, and its links out of `EvictionsSection.tsx`, `src/tabs/Roadmap/index.tsx`, `src/tabs/Limitations/index.tsx` and `sourceList.ts`. The other stories stand on their own |

## Updated by the monthly refresh, but a person must re-read the text

When one of these sources adds a year, the refresh waits in a pull request instead of publishing.
Update the text and `SOURCE_ROWS` before merging (`MAINTENANCE.md` §4.2).

- Census ACS and income levels (usually December or January)
- HMDA mortgage applications (around mid-year)
- The City's spending and revenue, each September. The tax page opens on the newest finished year.
- Citywide jail, bus, overdose and murder figures. The FBI year is picked up from September on,
  because the FBI shows zeros, not blanks, for months not yet reported.
- The climate story: a year of weather each winter, a year of population each March, and FEMA's costs when it puts out a new edition.
  `src/pages/ClimateStory.tsx`
