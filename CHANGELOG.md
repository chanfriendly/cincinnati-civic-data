# CHANGELOG — Cincinnati Civic Data Platform

> This file is the project's institutional memory for failures, decisions, and technical gotchas. Every session should begin by reading this file. `PROGRESS.md` is the narrative session log; this file is the *why-not* and *hard-won* reference. If you hit a dead end, document it here before pivoting — future sessions depend on it.

---

## Current Status

**Phase:** Live. The 2.0 redesign was merged on 25 December 2026
**Last updated:** 2026-12-29
**Active focus:** Site 2.0 (`docs/REDESIGN_2.0.md`). The launch audit's work was merged into `main` on 2026-12-04. Routine monthly refreshes publish themselves and unusual ones are held for review (MAINTENANCE.md §1); the 2 January 2027 run is the first to confirm the refresh works end to end. Licensed MIT (code) and CC BY 4.0 (text). The author is hands-off and looking for a new maintainer; the site says so. Hosting (Vercel) is interim.
**Live site:** https://www.cincycivicdata.org (since 4 December 2026; also https://cincinnati-civic-data.vercel.app)
**Build:** `npm run build` (tsc + Vite) passing

---

## 29 December 2026 — Saying that Claude helped

- **The README said the site "does not use AI to generate any content".** That was wrong: Claude helped write the code and the text, and the commits say so.
  The README and the About page now say it too. No AI runs while someone uses the site, and that hasn't changed.

---

## 27 December 2026 — A last read of "Ideas for later" before posting

- **Two ideas were waiting on data that's public.** Council's votes: see "Council's records" near the end of this file. Contaminated land: the City has a
  map and tracker of brownfields. It covers land that won cleanup money or asked for it, and most of what it knows is in paragraphs, not columns.
- **The site no longer asks people to write to the Clerk about the feed,** on the Council list and the meeting times. The email, `LEGISTAR_REQUEST_MAILTO`,
  is gone. That leaves `worker/`, which only counted presses of that button, with nothing to count.
- **Street safety is only half ready.** The crash file is current. The City's project list (`qwp2-sism`) has no requests after 2023.
- **Six new ideas:** how long help takes to arrive, streets that flood, hillsides that slip, whether hot places are cooling, homes with no way to stay cool,
  and the wait for a snow plow. Only the first has data today.
- **Arrival times work** (`vnsz-a3wp`, December 2025 to November 2026). Across 53,588 medical calls, half had a crew there within 4.8 minutes of the call being
  logged. By neighborhood that ran from 3 to 4 minutes near downtown to almost 7 in Mt. Airy and Winton Hills. California's 9 rests on 59 calls. It's the
  first crew, not always an ambulance.
- **Looked into, left out.** How fast the City answers 311 requests is already on the neighborhood pages. Tree planting by neighborhood has no record: the
  Park Board's 2026 layer is a target, not what was planted. 311 logged 42 flooding requests in July 2026, too few to map.

---

## 27 December 2026 — What people in Avondale die of early, and pictures that match

- **The life expectancy story now ends with causes.** From 2010 through 2025, 1,439 people died early in Avondale and 348 in Hyde Park, with about as many residents
  under 75 in each (12,290 and 12,925, census survey 2016 to 2020). Cancer, heart disease and stroke are half of the difference. Homicide is 5% of Avondale's.
  The counts are copied by hand into `src/pages/story/early.ts` from the Health Department's dashboard, by choosing a neighborhood on the page. Don't query the
  data behind the dashboard: it's made from death certificates.
- **We don't use the department's "excess years of life lost".** It adds up only the neighborhoods and years that did worse than the city. In a test where every
  neighborhood had the same true rate, chance alone gave more than half of the total for most causes, and about 80% for infant deaths. So
  its line that four causes make up half of the gap isn't on the site. Counts over 16 years hold up.
- **Ages explain about 14% of it.** That is what the country's 2018 death rates by age give when applied to each neighborhood's residents.
- **CDC PLACES can't explain a gap between two places.** It predicts smoking, blood pressure and doctor visits from who lives there. The Health Department's own
  comparison of Avondale and Roselawn uses those figures. We use a regional survey and two studies that counted people here.
- **"How sure are we?" moved up,** so the story settles that the gap is real before it asks why.
- **The tax break story opens on the front page's coins.** The same 100 coins then move to where an equal share for every home would put them. The two sets of
  circles are gone, with `breakCircles.ts`.
- **The arrests in the police story are grouped too,** so nothing uses the shuffle any more and it's gone.
- **The front page's life expectancy picture is a map,** like the story's opening. It was a line of 50 marks, too thin beside the others.
- **One pale and one bar.** The pale half of every picture is `#a9c5c7` (it was four different ones). `Bars` in the citywide pages had its own look, with labels on top and
  a gray track. It now looks like the bars everywhere else. Numbers on charts are in Public Sans; only the large ones are in Newsreader.

## 27 December 2026 — Coins on the map, and no search box up front

- **The front page's tax break picture is 100 coins on the city map,** one for each 1% of the value, piled where the breaks went
  (`src/pages/story/coins.ts`). The two sets of circles needed their captions. Coins are rounded so they add up to 100.
- **The search box is off the front page.** The menu had hidden its Search button there, because of the box. It now shows on every page.
- **The City page marks the six stories with the word "Story".** A star needs a key, and it reads as a rating.
- **The heat page has three new parts** (`src/tabs/Climate/HeatHomes.tsx`): the 2020 map with 3.2°F added, incomes in the seven hottest neighborhoods, and
  homes that got too hot, by how they're cooled. The 3.2°F is the rise in the average summer low from 1991 to 2020 (`summerLow` in `climate.json`). It
  covers the whole county, so every neighborhood gets the same. The county's yearly average against 1976 to 2005 was the wrong thing to compare: part of
  that rise had already happened by 2020.
- **The neighborhood you point at or choose is gold.** It was pale blue when you pointed and solid river when you chose. Orange was the first idea, but a muted
  orange is almost the same as the second-hottest shade on the heat maps, and the City's flag is red and navy. Maps colored by data keep the dark outline.
- **The police story's opening dots are filled from the bottom.** Light and dark were mixed at random and were hard to look at. New colors didn't fix it: gold
  and tan flickered as much. Grouping did, and it shows the share too. The arrests followed a day later.
- **Does income help people escape the heat?** Yes, by paying for central air. In the metro area 29% of households under $25,000 don't have it, and 4% of those at
  $100,000 or more. Among homes with central air, about as many got too hot at any income. Our line "People with more money have more ways to get out of the heat"
  was too broad, so it's gone.
- **Heat illness can be counted by neighborhood after all,** from ambulance calls. We'd said nobody published it. The calls can't show whose homes are hot: the
  West End had 19 and Over-the-Rhine 29, but a call is placed where someone fell ill, and that gap could be chance. Deaths can't be compared at all. The county has 3.6 a
  year, so the West End would expect one in about 30 years.
- `Heat.tsx` and `ClimateAdvice.tsx` can't import from each other. The advice reads its links while loading, and the page goes blank. Links both need live in `Heat.tsx`.
- **Looked into, not built: sleep, heat and air conditioning on one map.**
  - *Future heat can't be mapped by neighborhood.* The government's tract file (CMRA) gives all 222 tracts in the county the same number.
  - *Sleep* (CDC PLACES) is modeled from who lives in a tract. Poverty and college degrees explain 86% of it, and it doesn't know the temperature. So it
    can't show that heat costs sleep here. It doesn't line up with heat at 6 AM (correlation -0.11).
  - *Air conditioning* has no neighborhood count. The Auditor's building file doesn't list it. In the American Housing Survey about 98% of homes in the
    metro area have some. What differs is the kind: in 2023, 21% of homes cooled by window units were too hot for a day or more, and 8% of homes with
    central air. Harvard Dataverse has modeled tract estimates (doi:10.7910/DVN/HWFVP6), but it blocks automated downloads.
  - *Ambulance calls* rise about 6% for each 10°F on summer days, most around downtown and Over-the-Rhine. That could be crowds, not homes. The West End is as hot, and its calls rise
    no more than the city's.

---

## 26 December 2026 — Pictures that work with the words covered

A reader found the opening charts of the climate and police stories "visually meaningless", and asked what we'd draw if we couldn't use text.
That's now the test for every scene.

- **Climate opens on a map of the country.** Each of the 142 large counties is a circle, sized by what hurricanes, wildfires or tornadoes are
  expected to cost a person. The coasts and the West empty out, the middle fills, and Cincinnati is in it. The 142 columns in order are gone.
  `scripts/us_map.py` draws the states and `build_climate.py` places the counties with its `on_map()`.
- **Hurricane Ike is in the text.** FEMA puts hurricanes at 3 cents a person here, but in 2008 what was left of Ike cut power to 782,000 of Duke
  Energy's 900,000 customers. We couldn't find out how FEMA counted it.
- **"We won't get Buffalo's summers" is now two summer calendars.** A square for each day, on the dates that have most often been 95°F or hotter:
  18 for Cincinnati, 2 for Buffalo.
- **Hot days have not increased here.** The main airport averaged 3.9 a year from 1991 to 2020 and 1.7 over the last nine years. Lunken: 5.2 and 2.9.
  The 14 more are a projection, and the story says "It hasn't started."
- **Police opens on three crowds of dots,** one for each time police used force, dark for the share that was on Black people. Which dots are dark is a
  shuffle, not data: only the share is known. The arrests scene uses the same crowds in place of blocks where the reader had to multiply.
- **Heat and trees are one map** (`src/pages/story/Trees.tsx`). Each tree is 15 acres. How many a neighborhood gets comes from the Park Board, and
  where they stand from a satellite map (`scripts/build_tree_marks.py`). Tried and dropped: one shade for both at once (nobody can read it), and trees
  as a second shading.
- **What the two maps hid when they sat side by side:** Mt. Auburn and CUF have as much tree cover as Pleasant Ridge and West Price Hill, and were
  1.6°F warmer at 6 AM. The cars' own thermometers say 1.8°F, so it isn't only the model. By 3 PM most of the gap was gone.
- **Temperature has its own colors now,** cream to brick. In blue-green the hottest places looked cold. It's the one exception to "river for all data".
- **The front page prints on three sheets.** The new pictures are taller and had split a story from its title. `v2.css` shrinks the six to fit one page.

---

## 26 December 2026 — The climate story: charts anyone can read, and what to do about it

- **The temperature chart made a reader ask if it was in Celsius.** It said "53.4°" with no unit, and nothing explained that this is an average of
  every day and night of the year. Every temperature in the story and on the heat page now says °F.
- **131 scattered dots with two short lines didn't show anything at a glance.** Each year is now a bar above or below the 1971 to 2000 average.
  You can see that every year since 2015 has been above it. The rain chart works the same way, and the bars stretch or flip from one to the other.
- **"What to do about it?"** lists seven recommendations, each from a body whose job it is, with how far Cincinnati has gotten and who decides.
  It's in `src/pages/story/ClimateAdvice.tsx`, and `YEARLY_UPDATES.md` (October) says what to check.
- **Ohio dropped its rule on storm shelters in new schools.** Section 423.5 of the building code reads "Deleted". Fire and police stations and
  911 centers still need them. The pause ended in November 2022, so older pages
  can make it look as if the rule came back. Read the code itself.
- **NOAA's rainfall figures for Ohio (Atlas 14, volume 2, 2004) say themselves** that they assume no effect of climate change in future years.
- **Left out, because the sources don't agree or don't say:** how many homes here have no air conditioning (2,000 and 18,000 have both been
  reported), and how many of the City's 25 rain projects are done.

---

## 26 December 2026 — Correction: tornadoes in the climate story

For a few hours the story said Oklahoma City's county "gets about three times as many" tornadoes as Hamilton County. It has had eight times
as many: 104 against 13.

- **The mistake:** `TRND_AFREQ` in FEMA's file reads like tornadoes a year. It isn't a count. FEMA adds 50 miles around every tornado's path,
  counts what that touches on a grid, and scales the result down (its technical manual, section 19.5). `TRND_EVNTS` is the count: strong
  tornadoes (EF2 and up) since 1950, weaker ones since 1986. Counting Hamilton County and Oklahoma County directly in the national
  record gives about the same.
- **The costs were right.** They're close because FEMA also counts tornadoes that hit nearby, and past ones in this area did more harm each.
- **FEMA's "Very High" tornado rating is gone from the story.** It goes by total dollars, and 33 of the 142 large counties have it.
- **Is Tornado Alley moving here?** Tornadoes have shifted toward the Midwest and South (Coleman, Thompson and Forbes, 2024). Within 50 miles
  of Cincinnati there were 92 above the weakest rating from 1951 to 1985 and 82 from 1986 to 2020, which could be chance. Around
  Louisville they went from 76 to 145. As a share of the country's tornadoes the answer is the same. `scripts/count_tornadoes.py` counts them.
- **FEMA's figures hold little of a recent shift.** Every year since 1950 counts the same for strong tornadoes, and its tornado method has no forecast.
  That may understate the risk around Louisville. There's no sign that it does here.

---

## 26 December 2026 — A Climate section, and a sixth story: is Cincinnati a climate haven?

Three questions in a new "Climate" group on the City page: `#story/climate-haven` (which leads it), `#climate/heat` and
`#climate/basements`. The story's answer is "partly". Bad weather is expected to cost less here than in 89 of the 142 largest counties.
Tornadoes cost more than in 117 of them.

- **FEMA's ratings make every large county look bad,** because they go by total dollars. We divide by residents and compare only counties
  with 500,000 people or more. FEMA's total also includes earthquakes, volcanoes and tsunamis. We take those out: with them in, Los Angeles
  and Seattle looked bad for reasons that have nothing to do with weather. Our total won't match the one on FEMA's site.
- **Tornadoes are rarer here than on the Plains.** The cost for each person is close anyway. Say both, or it reads as if there were as many.
  The number first published here was wrong: see the correction above.
- **Never use one weather station.** Nights at the airport in Kentucky seem to have warmed twice as much as they did, and nights at Lunken seem
  to have cooled, because instruments and surroundings changed. NOAA's county record corrects for that.
- **The heat map was modeled partly from trees,** so matching it with trees is partly circular. The thermometers' own readings show the same
  gap at 6 AM (3.7 degrees on the cars, 3.6 on the map). The pages give both. Use the original files from OSF. NOAA's copies gave
  different values.
- **Income doesn't explain the heat.** The richest third of neighborhoods was 0.3 degrees warmer than the poorest. Renters do live in hotter
  places, by 1.6 degrees.
- **Sewer backups: "0.3% were in a flood zone" needs its base rate.** Only about 1 in 100 residents lives in a zone at all. The page says so.
- **174 addresses were hit in both storms.** Adding the two storms counts them twice. Use `HIT`.
- **The two storms rained hardest on different places.** Don't say that a neighborhood's pipes got better or worse between them.
- **How many buildings get a device against backups goes up and down** (236 in 2005, 12 in 2010, 102 in 2019, 9 so far in 2026). A draft that began
  in 2019 made it look like a steady fall.
- **The district's yearly table repeats 2026's calls in the column for 2025.** We use the sum of the four quarterly reports, 2,327.
- **Addresses.** The court reports print every one. `build_backups.py` writes only totals for each neighborhood, and `validate_data.py` fails if
  anything else is in the file. The circles sit in the middle of each neighborhood. Never commit the reports.
- **"People are moving here for the climate" has no evidence either way.** Nobody counts why people move. From 2020 to 2025 more people left the
  county for the rest of the country than came from it. The story doesn't map where people from other countries live.
- `atlas.globalchange.gov` and `nca2023.globalchange.gov` were offline in December 2026. The same projections are on ArcGIS, and we link there.

---

## 26 December 2026 — A fifth story: did Cincinnati's police reform last?

`#story/police-reform`. The answer is "partly". Police used force 1,266 times in 2000, 319 in 2021 and 564 in 2026 by 22 December. Black
people were at least 68% of the people it was used on in 2000 and 83% in 2025.

- **Nobody publishes force as one series.** It took seven documents, and they don't all count the same thing:

  | Years | Source | Used? |
  |---|---|---|
  | 2000 | Police records, through WVXU (April 2021) | Yes |
  | 2001, 2002 | Court monitor's first report, appendix 4 | Yes |
  | 2003 (866), 2006 (about 780) | Court monitor | **No.** They leave out people hurt in an arrest, which every other year includes |
  | 2004, 2005 | RAND's yearly reports | Yes |
  | 2007 to 2016 | City review of the agreement, table 3 | Yes |
  | 2017, 2019 | Police records, through WVXU (July 2021) | Yes |
  | 2018 | Only an average exists | **No** |
  | 2020 on | City dashboard | Yes. WVXU's 2020 count (345) is five lower |

- **Before September 2002 officers reported less force than they used** (Schatmeier 2013), so the real drop is probably bigger. The story says so.
- **Most of the drop is fewer arrests.** Force per 1,000 arrests was 27 in 2000, 22 in 2016 and 15 in 2019. A first draft compared only 2000
  with 2019, which made it look as if officers had steadily used less force in each arrest. RAND said in 2009 that force fell because arrests did.
- **Don't use the FBI's arrest counts for Cincinnati.** They are zero from 1997 to 2016. Arrests come from the police department's own table
  (2000 to 2016) and the City Manager's summary (2019). We found nothing complete after that.
- **No cause.** Arrests and force fell in most big cities. From 2021 to 2025 stops and force both rose 51%, and nobody has explained either.
- **Deaths came from two national databases and news reports,** because the City took down its file on police shootings. The totals agree with the
  Enquirer's. Until April 2001 the only list has Black men and boys alone, so "18 from 1995 to 2001" may be low. The person killed by
  a University of Cincinnati officer in 2015 isn't counted, because it's another police force, and the page says so.
- **Names.** Only Timothy Thomas. No officer, no one else who was killed, no suspect. `KILLED` holds counts by year and nothing else.
- **Stops, force and complaints stay as their own pages.** People come to those to look something up. The story links to all three.
- A query that asked Socrata for `max()` of a text field inside a second query hung for over 90 seconds. `count(distinct reportnumber)`
  grouped by neighborhood and year takes about two (`loadPlaces` in `stops.ts`).

---

## 26 December 2026 — Murders and homelessness rebuilt, and a map of the Bolton plant's water

- **Murders.** The old page said only what share of cases police close. It now follows a case past the arrest. In Hamilton County from
  2000 to 2025, 1,270 people were arrested for murder and 337 were convicted of it. For manslaughter it was 131 and 778.
  - Both come from the Ohio Attorney General's new dashboard (June 2026), which has no download. `murders._from` in
    `citywide_manual.json` lists the offenses to choose. Count people, not charges.
  - **Never call 337 out of 1,270 a conviction rate.** The dashboard doesn't link an arrest to its conviction, some cases are still
    open, and a murder charge often ends as manslaughter. The page puts the two counts side by side and says so.
  - Sentences are "not coded" for 415 of 483 murder convictions, so there is no local figure for time served. The page gives Ohio's
    minimums and the national median.
  - Nobody publishes overturned convictions as a count, or a recent count of gang killings. The newest police breakdown of reasons we
    found is for 2022. The page says all three. It names no victim, suspect or defendant.
- **Homelessness.** The page said nothing had changed in ten years. That was true only of the count taken on one night in January. People
  found sleeping outside during the year went from 752 in 2022 to 1,823 in 2024, the most since 2013.
  - Some of that is better outreach (a team for families began in 2024), but the count was already up 46% in 2023.
  - Strategies to End Homelessness has taken its yearly data reports off its site. 2013 to 2023 come from the Internet Archive's copy, and
    2024 from page 45 of the City's 2026 Annual Action Plan. We found no 2025 figure for people outside.
  - HUD's bed reports for 2016 and 2018 answer 404, so the chart skips those years.
  - **There is no local survey of why people avoid shelters, and no count of assaults in them.** There is also no count of where people come
    from. The page says so and gives New York's survey, labeled as New York's.
- **Bolton's water.** The Water Works' only map of its two plants that we found is in its 2005 report. We traced it
  (`scripts/water_areas_2005.json`) and lined it up with today's county boundary, so an edge can be half a mile off. College Hill, Mt. Airy
  and Westwood can get either plant's water. Don't use the map to tell someone which plant serves an address: send them to Water Works.
- **"Water and buses" is now "Public services."** Only the name changed. The best thing to add is how long fire crews and ambulances take to arrive
  (`vnsz-a3wp` has the times for about 85% of calls since 2015), then 311. School quality still has no source we trust.

---

## 26 December 2026 — The tax page, other cities' houses, the streetcar, and I-75

- **The tax page had six bar charts and no clear point.** It now opens with its answer drawn: seven piles of coins, one coin for
  each dollar out of $100 of income, from $12.70 down to $6.30. A second set of piles shows why (mostly sales tax). Then the
  City's own tax on the pay you type in, and $100 of the general fund cut into blocks. The tables and older charts are in folds.
  Every modeled picture still has its label and its limits beside it.
- **"Most of its general fund goes to police and fire."** Say general fund. It isn't true of all the money the City spends, which
  includes water and sewers.
- **Companies own about 14% of one-family houses here and about 6% in the country.** Two data companies publish a national share,
  by rules that differ from ours. So we also counted nine cities ourselves, by one rule (`build_company_cities.py`). Cincinnati is
  third, after Detroit (19%) and Cleveland (16%). The script's header says which cities we couldn't use, and why.
  - Some cities cut long names short, which can hide "LLC". Cutting Cincinnati's names the same way lowers its share by a quarter
    of a point, so the order holds.
  - The Lincoln Institute's "Who Owns America" (2025) has 25 big-city counties at 11.4% on average, but counts all residential
    parcels, and Hamilton County isn't in its table. It isn't on the site.
  - Detroit's older layer, `Parcels_Current`, stopped in February 2025. Use `parcel_file_current`.
- **The streetcar explains little of what buses lost.** About 10 of the 12.7 million lost trips were gone by 2015, the year before it
  opened. In 2025 it carried 1.1 million. Metro reported its trips until 2019 (`50012`, mode `SR`) and the City since (`55311`). Nobody
  has published how many of its riders used to take the bus.
- **I-75 was drawn right.** It is within 18 meters of OpenStreetMap's line everywhere. Where a neighborhood's edge runs beside it without
  matching, that edge follows something else: Central Parkway, the Mill Creek or West McMicken Avenue. One thing was missing. North of
  Hartwell the two directions split around Lockland, and only one was drawn. Now both are.
- **A topic's `know` line is optional.** The overdose, infant death and tax pages don't have one.

---

## 26 December 2026 — The other three stories move like the first

The tax break, houses and evictions stories swapped one drawing for another at each step. In the first story the same dots travel
from the map into the charts, and that is much of why it holds together. Now the others do it too. `DESIGN_SYSTEM.md`, "How a story
moves", has the rules. No figure changed.

- **Tax breaks.** The city opens as 50 circles, sized by homes. A new first step sizes the same circles by tax breaks, so four on
  the east side swell from 14% to 38%. The front page shows both side by side, in place of two bars. `story/breakCircles.ts`
  places the circles. They cover the same area both times, so a circle that grows got more than its share.
- **Houses.** The hundred houses sort themselves by price before they become bars. The dots that turn into owners leave the map in
  proportion to each neighborhood's company houses. They say nothing about where any one owner's houses are.
- **Evictions.** The 57 dark blocks are the same 57 throughout: on the map, in each neighborhood's bar, and as the complex in
  Mt. Airy. All of a neighborhood's blocks go to one spot in its middle, so the map still shows no address.
- **Tried and dropped:** one large circle for each neighborhood's company houses, on the way from the map to the owners. They covered
  each other and the map.

---

## 25 December 2026 — Records missing at an address, and two more stories

### Wrong before, fixed

- **Code enforcement cases were missing at about three addresses in ten.** The City's file (`cncm-znd6`) leaves out the
  first digit from 1 to 9 that has a zero after it, and that zero. 2408 HIGHLAND AV is "28 HIGHLAND AV", 2000 RADCLIFF DR has
  no number, and 119 W 70TH ST is "119 W TH ST". It does this in every year from 2012 on. The spot on the map is right, so
  `src/tabs/AddressLookup/cutNumbers.ts` finds the building on the county's list of addresses. We tried 19 addresses. The 14
  with a cut number went from no cases to between 2 and 258, and the other 5 didn't change. **Nobody has told the City yet.**
- **To test a City file for this,** count the house numbers that hold a digit and then a zero. It's 2% in this file and 29% to
  43% in the ten others that have house numbers. `check_facts.mjs --live` runs that test every month, because the address page
  tells people about it. When the City repairs the file, take that paragraph out. The code can stay.
- **An address stopped at 200 cases.** It said "200 or more", and its count of open ones came from the newest 200 only. The
  limit is now 1,000 rows. The busiest address has 439 cases, with 5 open where the page said 3.
- **Older tax breaks were missing, or shown at the wrong house.** About 245 of the 4,470 in `6ck4-ukva` have no spot on the
  map, or a default one downtown, so looking near the building missed them. They are now found by address, and kept when the
  neighborhood written on them fits. About 175 more show, at about 88 addresses. One house no longer shows 19 that belong to
  new houses two miles away.
- **Rising costs counted tax breaks up to today.** The City adds them months late. The page now counts from three years ago to
  the newest date in the file, and prints both dates. No neighborhood changed group, and none moved more than 2 points.
- **"Who owns a building" said the houses of public bodies are left out.** Only the housing authority's are. About 100 others,
  which belong to the Port, the county's land bank, the City, the state or the federal government, are in the count.
- **"That is how a code enforcement case starts."** An inspector can open one without a report.
- **On paper, a short table split over two pages ran into the heading after it.** Tables of up to 15 rows now stay whole.
- **Search found nothing for "evictions", "overdoses" or "owners".** It knew only the singular. It now tries both. And "hyde
  park" listed a question about parks above the neighborhood, so pressing Enter opened the wrong page. A neighborhood's full
  name now finds that neighborhood.
- **One file that didn't load blanked the whole site.** Every update renames the site's files, and Vercel answers a request for
  an old one with the front page. So a tab opened before an update went blank at the next click. `LoadGuard` now keeps the menu
  and the rest of the page, says what didn't load, and offers to try again.

### The front page

"Every number says how sure we are" is gone, because a legend isn't worth space on the front page. Every topic page still
labels its figures, and About explains the labels. The four stories have the space, two by two, under "Not sure where to start?". In the list of questions under
them, homelessness took the place of evictions, so that nothing there repeats a story.

### Two more stories

- **Who owns the city's houses?** (`#story/company-houses`) Companies and organizations own 17% of houses, from 30% of those
  worth less than $50,000 to 7% of those worth $500,000 or more. It comes from the county's list and the City's code cases.
  `scripts/build_company_houses.py` counts them again each month.
- **Where do eviction cases come from?** (`#story/evictions`) From October 2025 through September 2026, 57 addresses had 1,878
  of the city's 7,666 cases, about a quarter. The addresses come from the Eviction Lab's list of the 100 buildings in the county
  with the most cases. Its page says "All rights reserved", and nobody has asked the Lab yet. The author decided to publish with
  full credit. If the Lab objects, the last table in `YEARLY_UPDATES.md` says how to take the story down.
- **That list stays out of the repository.** It has addresses, landlords' names and coordinates. `scripts/build_eviction_addresses.py`
  reads it from a download, by hand, and keeps only counts. The story names the housing authority, which is public, and no other
  landlord, no address and no tenant. `validate_data.py` fails if anything but a count is in the file.

What writing them taught us:

- **A gap between two neighborhoods can rest on one landlord and a few years.** This file used to say landlords in Winton Hills
  file a fifth as many cases as in Mt. Airy. That holds for 2023 to 2025 only. Winton Hills had about 268 a year from 2012 to
  2016, 64 in 2023, and 319 in 2026 by mid-December. Two public housing complexes had 64% of the latest year's. In Mt. Airy, one
  complex went from 285 cases to 84, and that is 201 of the neighborhood's 211 fewer.
- **Eviction cases don't simply follow poverty.** For every 100 renter households there are about 4 a year where poverty is
  under 10%, 12 where it is 20% to 40%, and 8 where it is higher, or 10 without the two neighborhoods by the university.
- **Compare a company's house with similar ones.** In three years, 28% of companies' houses had a complaint about trash or tall
  grass, and 8% of those whose owner lives there. Beside houses of about the same value and size in the same neighborhood it
  is 28% and 15%.
- **Read the law itself.** Our first sentence on the new federal law said it stops large investors from buying houses. The
  statute (42 U.S.C. 19521) has wide exceptions, and it counts one- and two-family houses anywhere, so the county's list can't
  show everyone it covers.
- **A file's date isn't the date of the last record in it.** The Lab's file is dated December 19, and the newest cases in it can be
  days older. The pages say "mid-December".

---

## 25 December 2026 — A second story: who gets a tax break for a house

`#story/tax-breaks`. `scripts/build_tax_breaks.py` makes its data, and the notes at the top of that script say what each
figure counts. The words are in `src/pages/TaxBreakStory.tsx`. The scrolling and the map now live in
`src/pages/story/Telling.tsx` and `drawing.tsx`, and both stories use them.

### What the records get wrong, or nearly made us get wrong

- **A break's value is not what the work added.** The City sets a limit. 877 of the 4,467 breaks stop at exactly $275,000,
  $400,000 or $562,000. The first draft called the figure "what the county says the work added". Say "left untaxed".
- **The limit explains part of the gap.** A green building certificate (LEED Silver or better) raised it. 79% of new houses in
  the four east side neighborhoods had one, and 45% everywhere else. If no break could pass $275,000, the four would have 30%
  of the value, not 38%.
- **Compare each group with the rest of the city, not only with the other group.** Of every 100 remodeled homes, 32 got the
  break in the four on the east side, and 14 in Westwood, College Hill and the Price Hills. Side by side, that makes the east
  side look favored. In the other 42 neighborhoods it was 29, so the second four are the exception. They aren't all alike
  either: it was 7 in Westwood and 24 in East Price Hill.
- **"28% before the reform, 52% after" was misleading, and this file used to say it.** For fixed-up houses, the share going to
  the "Lift" neighborhoods was already rising: 26% in 2017 to 2019, 38% in 2020 to 2023. Permits from before 1 September 2023
  keep the old rules, so both sets of rules are still in use. Compare the two over the same months. For fixing up they look
  alike (51% old, 48% new). For new houses they don't (24% and 71%), but that is only 85 houses.
- **`tkp7-yf64` runs late.** On 25 December it had 266 of the 377 breaks on the City's dashboard, and all the missing ones were
  from 2026. A month with nothing in it is not a drop. The dashboard has no download, so its totals are typed into
  `src/data/taxBreakDashboard.ts` once a year.
- **225 of that file's 775 breaks have no value yet.** Count breaks there. Don't add up dollars. `ordinance_number` says which
  rules a break came under, and `106-2023` is the reform.
- **About 160 failed address lookups sit on one point downtown** (39.10145, -84.51246). Going by the map alone gives Downtown
  235 breaks. It has 92.
- **The neighborhood written on a break and its point on the map disagree** for 413 of the 4,467. The script goes by the
  point. Going by the name, the first four would have 37% of the value instead of 38%.
- **The savings column is a formula:** value, times years, times 2.822%. It is nobody's tax bill.
- **Our totals are higher than the City's consultant's** (HR&A, 1,889 breaks). It counted approvals. We count applications. The
  dashboard shows 1,886 approvals from January 2017 through May 2021, so HR&A's count probably stops about there.

### Decisions

- **Which neighborhoods lead.** The first four touch each other. They are not the top four by value: Over-the-Rhine is second,
  with 12% of the value and 1.5% of the homes. The other four are the ones with the most homes of the rest, so nobody
  picked them to make a point. Never call either group rich or poor. The file doesn't say.
- **Homes are houses with one to three units, and condos.** The break also covers buildings with four, but the county doesn't
  say how many units its bigger buildings have. Other ways of counting put the first four at 13.9% to 14.5% of the homes.
- **Missing values stay missing.** 267 breaks (6%) have none, about half of 2023's among them. Filling them in moves 38% to 37%.
- **No reasons given.** The file doesn't say who applied and was turned down, who never heard of the break, or who would have
  done the work anyway.
- **Not read:** the City's program rules, Ordinance 106-2023, HR&A's final report and the City's January 2025 audit. All four
  are PDFs. The groups and the years come from the City's file, and the limits from WVXU and the file.

---

## 25 December 2026 — Site 2.0: what rebuilding every page turned up

Every page was redesigned, and merged into `main` the same day. The last version before it is `8d97d61`. The design and its
reasons are in `docs/REDESIGN_2.0.md`. Each page's numbers were recalculated from their source as the page was rewritten, and that is where most of this list comes from.

### Wrong before, fixed in 2.0

- **Missing code enforcement cases.** The City spells out "West" or "East" on some streets and abbreviates it on others.
  713 addresses showed no cases when they have 3,145. `src/utils/address.ts` now matches both.
- **Missing tax breaks.** The address page said "No current residential tax abatement" for about 2,700 addresses whose older
  break should still be running. The City keeps two files, and "Current" in the name of `tkp7-yf64` means "since November
  2023". The older one is `6ck4-ukva`.
- **HUD contract end dates never appeared.** HUD writes them as `31-JUL-27`, the script couldn't read that, and it reported
  that no contract was ending. It now fails loudly on a format it doesn't know. Contracts whose renewal is routine (Section
  202 and 811, RAD) are left out: every one of them "ends within five years".
- **Rows counted as events.** Lot clean-ups ran about 10% high and permits about 3% high. See "Rows are not events" below.
- **Grocery access.** Map & Compare gave a top score to 21 neighborhoods the USDA doesn't mark. Its mark needs low income
  *and* distance, so no mark doesn't mean a store is near. The measure is now the share of residents within half a mile of a
  supermarket: 36% citywide.
- **Curb ramps.** The disability page said nobody keeps a record. The county maps 32,881 of them. It also linked a blind
  association with the same name in New York.
- **Schools.** 23 charter schools, 3 vocational schools and 1 public school were labeled "Private".
- **Owners.** The search said the permit applicant is often the owner, and that no list of owners exists. About two thirds
  of recent permits name a trade contractor, and the county publishes owners every quarter.
- **Complaint findings.** "Unfounded" and "exonerated" had definitions of our own. The page now uses the Authority's.
- **Property tax.** The page said rates vary by school district inside the city. All but five parcels are in the Cincinnati
  district.
- **Smaller ones.** CDC's support question counts people who "sometimes, rarely or never" get it, not "rarely or never".
  Several groups' descriptions couldn't be found on the groups' own pages. The talking-book link landed on a home page.

### Rows are not events

| File | A row is | Count |
|---|---|---|
| Lot clean-ups `pk9w-99n6` | one visit; a case can have several | `distinct sr_number_key` |
| Reported crime `t9kw-3jfx` | one kind of offense in a report, or one person killed | `distinct reportnumber` |
| Building permits `uhjb-xac9` | a permit can repeat | `distinct permitnum` |
| Contact cards `unm9-wj3w` | one person, often repeated | stops, once per race (see `stops.ts`) |
| Closed complaints `ii65-eyg6` | one allegation against one officer | `unique_case_number` |

Fire calls, 311 requests, housing units and the newer tax break file had no repeats when checked.

### Overdose deaths: four counts, and we mixed two

The page went live with a chart that stopped at 2024 and text about 2025 and 2026. It also set the CDC's 197 deaths for 2024
beside the coroner's 194 for 2025, which looked flat. Every count fell by about a quarter to a third that year.
The chart now adds the CDC's early counts in a paler color, and the text keeps each count apart.

| Who counts | What | 2021 | 2024 | 2025 | Latest |
|---|---|---|---|---|---|
| CDC, final (`psx4-wq38`) | residents of the county | 394 | 197 | not out | |
| CDC, early (`gb4e-yj24`) | residents, 12 months ending each month | 399 | 202 | 151 | 147, through March 2026 |
| County Public Health dashboard | residents, accidental only | 359 | 179 | 128 | 118 so far in 2026 |
| County Public Health dashboard | deaths in the county, accidental only | 454 | 223 | 154 | 125 for January to September 2026, 120 a year earlier |
| Coroner, through news reports | deaths in the county, wherever the person lived | 515 | 277 | 194 | |

- **Never let one count follow another.** The CDC's go in the chart. The county's 2026 figure is compared only with its own
  2025 figure. "4% higher" was five deaths, so the page gives both numbers.
- The dashboard opens on deaths *in* the county. Its Resident Filter changes that, and nothing in a news report says which
  view its number came from.
- **Look at the publisher's own dashboard before quoting a news story about it.**

### The words on the page

A pass over every sentence. No banned words and no em dashes turned up. What gave the writing away was repetition: 59
sentences built as "X, not Y", the same caution four times ("a reason to look closer"), and headings that said "in plain
words". 24 of the 59 stay, because readers would otherwise get the number wrong ("It counts reports, not crimes"). The rules
are in `BRAND_BIBLE.md` §1. Mistakes it turned up:

- The panel behind life expectancy described its range as a survey's. It comes from death records.
- The source list said the tax model is "applied to Cincinnati incomes". It covers all of Ohio.
- "They came out in July 2026" was meant to say the AI features were removed, and read as if they were launched.
- "Economists disagree" named no economists. It is gone.

The menu says **City** where it said Topics. The address is still `#topics`, so old links work. In sentences, "the City" with
a capital C still means the City government.

### Which other topics could carry a story

Checked on 25 December 2026 against what makes the life expectancy story work: one gap anyone can feel, a map, an obvious
explanation that fails, and something a reader can do. Tax breaks for houses came first. The first two in this table are built
too (above):

| Topic | What the data shows | What is missing |
|---|---|---|
| Evictions | 57 addresses had a quarter of a year's cases | Nobody publishes who files the rest: the last full count by landlord covers 2014 to 2017 |
| Company-owned houses | 17% of houses, and about 30% of the cheapest | It can't show when companies bought, because the county's list holds only each house's latest sale. The Auditor's yearly transfer files (2017 on) have every sale. They also have people's names |
| Police stops | From 61,753 in 2009 to 16,535 in 2025. For every stop of a white person there were 1.5 of a Black person, and now 2.2 | **Don't publish that trend yet.** It jumps from 1.7 to 2.4 in 2020, the year the City changed its records. The City has to say whether the jump is real |

- The county's parcel service refuses eight requests at once. Four work, and take about two minutes.

### Unfinished years

Go by the last date in the file, not by the calendar. The rebuilt stops page had lost the fix of 22 December (below) and
would have shown 2026 as a full year from January 1. The complaints page would have said "2017 to 2027". Now
`yearWords()` and `unfinishedIn()` in `PoliceAccountability/shared.tsx` write the date itself, "2026, up to Dec 8", which is
right before and after New Year's. **To test a page that works with years, set the browser's clock to January.**

### City and county files

- **Tax breaks.** The older file's longitude is text (`longitude::number`), a term of 0 or blank means it was never granted,
  and its only dates are when people applied. Neither file has an end date. The one sure sign a break is still running is an
  "Abated Value" on the Auditor's page, so the page tells people to look there.
- **Complaints.** Dates are midnight UTC. Read them as written: converting them to local time moves every one back a day. The
  file has only what the Authority investigated itself, 95 of the 252 complaints it received in 2024. Link to its list of
  reports, never to the 2024 report, which prints the names of people who complained.
- **Stops.** One two-step `$query` replaced several requests and cut the wait from 9 seconds to 2. The City's own notes say
  race isn't in this file. It is, for now. If they "fix" that, the page loses its main figure.
- **Lead.** 79 records say "Complete" but still list the owner's side as lead. The page shows both facts.
- **City spending.** `qmwc-pyt8` is only payments to vendors. `55e3-bbia` has every dollar, payroll included, so it replaced
  it. Live totals took up to 18 seconds, so `build_city_money.py` saves the finished years. Lines are sorted by the City's
  code numbers: sorting by the words in their names left 27% as "Other", and codes leave 7%. Funds that departments pay into
  for insurance and fuel are left out, or that money counts twice.
- **Police spending** includes off-duty work that customers pay back ($13.7 million in fiscal 2026).
- **Permits** carry the applicant's name, usually a contractor. Descriptions that name a person are left out.
- **Owners (CAGIS `Parcel_Polygons`).** Rows with no tax district are blank leftovers. A property drawn in pieces has several
  rows: count `AUDPTYID`. Numbered streets are spelled out, names are cut or run together, and one company can be spelled two
  ways. Sorting by street with centroids is slow. A long list can take 30 seconds.
- **Which names are companies.** The rule is in `src/data/companyWords.json`, read by both the site and
  `build_house_owners.py`. So is the rule for a mailing address, but that one is written twice: `mailOf()` in `county.ts` and
  `place()` in the script. Change both. A shared mailing address isn't proof of one owner.
- **Never ask the owner layer** for `HMSD_FLAG`, `DELQ_TAXES` or `FORECL_FLAG`.
- **Rental registrations.** The county publishes a list of about 29,000. Not used: it holds people's names and needs care.
- **Zoning.** The county's map adds endings to a zone: `-MH`, `-B` and `-T` mark the 2024 reform's areas.
- **Address finder.** The county runs a free one with no key (`CAGIS_Address_Locator_Service`). Its first answer took 14
  seconds, so we stayed with Mapbox. It is the fallback if the Mapbox key ever lapses.
- **Metro** marks only 56 of 2,303 city stops as usable in a wheelchair. Its file doesn't say whether the rest were checked,
  so the page says we don't know and points to Metro's board.
- **OpenStreetMap clinics** are left off the neighborhood record: too many gaps for a list that looks complete.

### Decisions

- **One set of facts.** Every neighborhood figure comes from `src/facts/`. Pages never format a number or write a caveat of
  their own, so a wrong sentence is wrong in one place.
- **Compare replaced Map & Compare.** Gaps smaller than a measure's `minGap` count as no difference, so 98% near a bus isn't
  beaten by 100%. Left out: who lives somewhere (income, race, age), lot clean-ups, air toxics, building permits and schools.
- **Census counts for who lives here.** Age, race and renters use the 2020 census by block. The survey is kept for income,
  rent and poverty, with its 90% range.
- **Rising costs is not a forecast.** The page says where pressure is now. It no longer says where people will be displaced.
- **Eviction records stay public.** The court clerk took cases more than three years old off the website in 2022, the judges
  ordered them put back, and the Ohio Supreme Court agreed in June 2025. The page says so, because a dismissed case still
  follows a tenant.
- **What people typed stays private.** Back restores the last address from memory only. It is never in a link.
- **An address is picked for you only when it is plainly the one meant.** "3400 Reading Rd" is in Cincinnati and in Reading, so
  the page asks. Only Hamilton County addresses are offered.
- **HUD contracts drop off the page on their end date**, so a sentence can't go stale between refreshes.

### Traps in the code

- **A bare `#id` link changes the page.** The hash is the address. Scroll with a button instead.
- **React runs effects twice in development.** The address handed from the front door was lost on the second run.
- **Scrolling tables need `position: relative`**, or labels meant only for screen readers widen the whole page.
- **Test at 320 px**, also after a lookup. It is the width of a laptop zoomed to 400%.
- **What stays pinned hides what you scroll to.** On a phone, "Skip to your neighborhood" landed its menu behind the story's
  chart. Give the target a `scroll-margin-top` as tall as the pinned part (`--picture` in `v2.css`), then press the button on
  a phone-sized screen, upright and sideways, and look.
- **Phone styles are `@media screen`.** Paper is narrow too, and used to get the phone's folded tables.
- **A download's address is kept for a minute.** Safari fails if it is released at once.
- **Links.** Some ohio.gov pages answer scripts with 404 but open in a browser. `check_links.py` lists sites that refuse
  scripts: open those yourself.

### New checks

- `npm run check` runs the type check, the sentence check and the data checks together.
- `scripts/check_facts.mjs` recalculates the numbers behind the sentences people typed, and reads every sentence about all 50
  neighborhoods for broken ones, and for a caveat that says the same thing twice. With `--live` it reads the City's figures
  too. The monthly refresh runs it and holds the update if a sentence would become false. **When you type a figure into a
  page, add it there.**
- `scripts/check_links.py` opens every outside link.

### Removed

Recharts, the old Map & Compare, the profile page, `useSODA`, `DataCard`, `DataAttribution`, the colored number chips, and the
revenue and vendor payment code in `api.ts`. All of it is in git at `8d97d61`. Spanish is still in the code but no page uses it.

---

## 23 December 2026 — Recalculated the sensitive numbers from raw data

Each figure below was rebuilt with separate code, from the original source where one could be reached.

**Wrong, now fixed**
- **Police stops counted people twice.** The City's notes say one row is one person in one stop. In 2025, 5,109 of 24,020 rows are exact copies and 3,688 of 16,535 stops list two drivers. The page called rows "people". It now counts stops, once for each race recorded in them. 2025: 96 per 1,000 Black residents and 33 per 1,000 white residents, 2.9 times (was 142, 44 and 3.2). The gap shrank because stops of Black people list more people on average, not because of the exact copies: removing only those leaves it at 3.2. Both are shown.
- **Eviction rates mixed two weightings.** Filings were split by population and renters by housing units. Both now use housing units. East Westwood 15.0 → 17.2, North Avondale 9.0 → 12.1, Evanston 9.2 → 7.8. The city (9.1 → 9.2) and the highest neighborhood (Mt. Airy) hardly moved.
- **Income by race for very small groups.** Camp Washington showed a Black median income of $102,000 from 138 households, plus or minus 126. `build_acs.py` now also withholds a race figure when the standard error of its base is above 30%. That removes 4 of 40 Black medians, 4 of 47 white, and most Hispanic and Asian ones.
- **Police rates used a summed population.** They now use the Census Bureau's own city figures. The 2025 use-of-force gap goes from 7.4 to 7.3 times.
- **Building permits with several rows counted more than once** (about 3%) in the Displacement Index and Map & Compare. Each number now counts once. Zoning Reform Tracker still counts rows: repeats are spread evenly over its three years. *(Site 2.0 counts permits there too.)*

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
**Fix:** `isPartialYear()` (now `isPartial()`) in `PoliceAccountability/shared.tsx` compares the year with the file's last record, not only with today's date. A past year that the file stops partway through is labelled "through Dec 8, 2026" and its bar is faded. Stops and use of force both use it.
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
- **Eviction data** by neighborhood comes from the Eviction Lab's monthly tract file, downloaded by hand (December 2026). The Lab also lists the 100 buildings in the county with the most cases. All buildings, or any count by landlord, still need a partner.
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
| Apr 2026 | New dedicated "Limitations & Methodology" tab rather than per-tab disclosures. **Superseded in Site 2.0:** every number now has its own "Where this comes from", and the page is "How this site works" | Boundary ambiguity (SNA vs Community Council), nearest-centroid mapping, AI-generated-content disclosures, data vintages, and Legistar blockage each recur across many tabs. Consolidating them in one public page lets advocates and journalists cite one URL instead of digging through per-feature tooltips. Per-tab tooltips remain where they aid immediate interpretation; the Limitations tab is the authoritative long-form record |

---

## Data Source Quick Reference

*Field names and gotchas that have burned us before. The current dataset list, with where each is used, is in `README.md` and `Claude.md`.*

| Dataset | UID | Gotcha |
|---------|-----|--------|
| Crime STARS, Crime PDI, Traffic Stops (and all other pre-June-2026 CPD datasets) | `7aqy-xrv9`, `k59e-2pvf`, `ktgf-4sjh`, … | **Retired June 2026** ("authentication required"). Use `t9kw-3jfx`, `unm9-wj3w`, `7mnm-yh6m`, `ii65-eyg6` |
| Building Permits | `uhjb-xac9` | Use THIS, not `tsjj-dcaf`. Neighborhood is assigned months late. Count `distinct permitnum` |
| Food Safety | `rg6p-b3h3` | Per-violation rows; read statuses carefully ("Not In Compliance" is a violation) |
| Private Lot Abatement Program | `pk9w-99n6` | Lot clean-ups, **not** "problem landlords". Date field `sr_recd_date`; no generic `date`. One row per visit: count `distinct sr_number_key` |
| Fire & EMS | `vnsz-a3wp` | Dispatch codes need grouping into plain call types |
| Tax Abatements | `tkp7-yf64`, `6ck4-ukva` | Two files: since November 2023, and before. Their own spellings ("Mount Adams", "OTR"). The older one's longitude is text, it has only application dates, and some of its addresses are a mailing address or sit on a default spot downtown |
| City spending | `55e3-bbia` | Every dollar, payroll included. Not `qmwc-pyt8`, which is vendor payments only |
| Reported crime | `t9kw-3jfx` | One row per kind of offense: count `distinct reportnumber` |
| Code Enforcement | `cncm-znd6` | **Cuts house numbers:** 2408 is written "28". Match through `src/tabs/AddressLookup/cutNumbers.ts`. Repeats some cases word for word: de-duplicate |
| Commercial Economic Incentives | `m76i-p5p9` | Repeats an incentive's full value on every parcel: count each incentive once |
| Community Perceptions | `gdf4-fqik` | No neighborhood field: city-wide only |
| CAGIS Parks | layer 46 | Layer 34 was removed; use 46. Area field is in square feet |
---

## Council's records (the Legistar feed) — open, not used yet

**Corrected 27 December 2026.** From April to December 2026 this file said that the City had never opened the feed. We had asked for the wrong client.
`cincinnati` answers "LegistarConnectionString setting is not set up". **The City's client is `cincinnatioh`,** the same word as in its website's address,
and it needs no key.

- `https://webapi.legistar.com/v1/cincinnatioh/events` lists meetings of Council and its committees. `/events/<id>/eventitems` lists what each took up, and
  `/eventitems/<id>/votes` has each member's vote, with "Excused" and "Recused" among them. In four recent meetings, all 58 items we opened
  had votes, and 4 of them had a "No".
- **A visitor's browser can't read it from this site.** It sends no CORS header. A script would have to collect it on a schedule and save a file.
- **It turned away a plain script** (`curl`, HTTP 403) and answered a browser. Before building on it, find out whether the GitHub job gets in. If it doesn't,
  ask the Clerk of Council. Don't dress the script up as a browser.
- The Planning Commission, the Zoning Board of Appeals and the sewer district aren't in it.

**At-large structure note:** Cincinnati City Council has no geographic districts. All 9 members are elected citywide. "Who represents me" cannot be address→district mapping — all 9 members represent every address. The feature should surface all 9 council members with contact info, framed as "these are your 9 representatives."
