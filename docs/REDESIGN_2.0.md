# The 2.0 redesign: plan and reasons

Built on branch `site-2.0` and merged on 25 December 2026. The last version before it is `8d97d61`.

Related documents: `CHANGELOG.md` (25 December 2026) has what we learned about the data. `DESIGN_SYSTEM.md` has the
styles and components.

## The problem

The site had the data and no front door. Every visitor landed on Avondale's profile whether or not they lived there.
That page ran to about 18 desktop screens, 30 on a phone, with the date pickers above the neighborhood's name. A phone
showed two and a half of the nine tabs. The place to report a mistake was in the footer.

## Who it is for

First, a resident with a question, probably on a phone, probably from a link someone sent. Then someone preparing to
speak at a meeting. Students, reporters and researchers come third: nothing they use is removed, but it is one step in.

## The plan

| Before | After |
|---|---|
| Lands on Avondale | A front door that asks what you want to know: an address, a neighborhood, or the whole city |
| Nine tabs | Four menu items (Address, Neighborhoods, City, About) and one search button |
| Nine numbered sections per neighborhood | What stands out, then five questions with the answer showing on each; one opens at a time |
| The same six facts for everyone | Up to three ways this neighborhood differs most from the city, good and bad |
| Method notes at the page foot | "Where this comes from" on every number: source, dates, how sure, what it can't tell you |
| Numbers with no sign of how solid they are | Each one marked counted, estimated or rough, with the survey's own margin of error |
| Correction link in the footer | "Tell us if we're wrong" beside the number, with the form already filled in |
| Print the whole profile | A meeting sheet: pick up to four findings, print one page with sources and who decides |
| Map & Compare: ten sliders and a score | "Which neighborhood fits what I care about?": tick what matters, see all 50 in order and why |
| A wall of cards for an address | Seven questions about one address, each answered in a sentence |

The full record is still there, behind "See every number we have". Old links still work.

## The pages

- **Front door** (no hash): the map, three doors, the six stories, and findings from around the city.
- **Address** (`#address`): City records, lead pipe, flood zone, what can be built, what's nearby, crime reports and where
  you vote. Traffic too, when a key is set.
- **Neighborhood** (`#neighborhoods/avondale`): what stands out, five questions, who to talk to, the places next door.
  `/all` has every number, the City's records for dates you choose, and a spreadsheet to download.
- **Compare** (`#neighborhoods/compare`): the choices are in the link, so an answer can be shared.
- **City** (`#topics`): 28 questions about the whole city, in six groups. Each topic page opens with the answer, the one
  thing to know first, how sure we are and where it comes from.
- **Stories**, told as you scroll: how long people live in Avondale and in Hyde Park (`#story`), who gets a tax break for
  fixing up a house or building one (`#story/tax-breaks`), who owns the city's houses (`#story/company-houses`), where
  eviction cases come from (`#story/evictions`), whether police reform lasted (`#story/police-reform`), and whether Cincinnati
  is a climate haven (`#story/climate-haven`).
- **Meeting sheet** (`#sheet`): kept in the visitor's own browser. A shared link carries the findings, never what they wrote.
- **About** (`#about`, `#about/future`): how the site works, every source, and ideas nobody has built.

## The look

**One bold thing: the map.** Cincinnati is 50 neighborhoods wrapped around a bend in the Ohio River, so the front door
is that, drawn as line art from the City's own boundaries. The question sits in the open land to the west. The three
choices sit where Kentucky is. The same drawing returns on every neighborhood page and in every story. Everything
around it stays quiet.

**One chart, learned once: the line of fifty.** Every neighborhood is a tick on a line; yours is the dot; the city is
the marker. It shows where a number sits among its neighbors, which a pair of bars can't, and it works the same way for
rent, buses and life expectancy.

**Color.** Unchanged from the Brand Bible: limestone, paper, ink, river. River is the only data color on the new pages.
Brick appears only where a page makes one claim that hurts. Nothing is colored good or bad.

**Type.** Newsreader for questions and findings, Public Sans for everything you operate. Findings are sentences with
the number inside them.

## What changed from the Brand Bible, on purpose

- **No small-caps labels above headings, and no 01 / 02 / 03.** The sections are questions now, and they are not a
  sequence, so numbering them said something untrue.
- **No page-load fade.** The only motion is a story's picture changing as you scroll. The same marks carry over from one
  scene to the next, so what moves shows what became of it. It is off for people who ask their device for less motion.
- **The strip replaces paired bars** for neighborhood-against-city comparisons.
- **Numbers in sentences are plain bold, not colored chips.** A page with ten chips had ten things shouting. Bold keeps the
  number easy to find and leaves color for the charts.
- **Every page prints**, not only a brief: wide layouts on paper, notes open, buttons gone, and the page's address and
  date on the last line.

`BRAND_BIBLE.md` has these changes in it now.

## Rules the new pages follow

1. The answer shows before the click. A closed question still tells you what it found.
2. Every number says where it came from, how sure we are, and who decides.
3. A finding only counts as "standing out" if the gap from the city is bigger than the margin of error.
4. Crime never leads. It is one answer to "What do people call the City about?", with rates and context.
5. Neighborhoods whose census figures mostly describe other people are not ranked on them, and the page says so.
6. Nothing typed into the search box leaves the browser until you choose to look up an address.
7. People's names are never printed from a public record. Companies' and organizations' names are.

**When a figure is "rough".** Any one of these is enough: the census areas don't fit the neighborhood, half of the 90%
range is wider than the typical spread between neighborhoods, or the measure has a reason of its own.

**Who lives here is a count, not a survey.** Age, race and renters come from the 2020 census, which was taken block by
block, so it describes the right people even in small neighborhoods. Income, rent and poverty still need the survey.

## Judgment calls worth a second opinion

- **The life expectancy story does not use the 23-year gap.** That gap is Corryville (63.4) against Mt. Adams (86.7). Each end rests on a
  single census tract, and Corryville's covers only about half its residents. The story uses Avondale and Hyde Park,
  about 13 years apart, because both figures hold up.
- **That story names race once.** 81% of Avondale's residents are Black and 85% of Hyde Park's are white. Leaving that out
  would hide the most obvious thing about the pair. The page doesn't say what caused the gap.
- **The tax page draws its answer before anything else.** One coin is one dollar out of $100 of income. In bars, a gap between 13% and
  6% looked like one more bar chart.
- **The tax break story leads with four neighborhoods that touch, not the four with the most.** Over-the-Rhine is second by
  value. Many of its breaks are for condos, and the page says so on its map. The page doesn't say who owns the houses, or why
  some places got so few breaks, because the records don't.
- **The police reform story answers "partly".** Force fell by three quarters and the racial gap didn't close. The story says both, says
  what the City was doing in the years since, and never says why force fell or rose. Timothy Thomas is the only person it names.
- **The life expectancy story ends with what may be behind the gap.** It counts early deaths by cause in two neighborhoods, then lists what research has found.
  It gives no share to any reason, because nobody has measured one.
- **The climate story ends with what to do.** It's the only story with that section so far. Each row says who recommends it, how far Cincinnati has
  gotten and who decides, because a list of good ideas alone gives a reader nothing to ask for at a meeting.
- **The climate story checks a claim the City made.** In October 2026 the City said it had a low risk of tornadoes. FEMA's figures say otherwise,
  and they back the City up on the rest. The story gives both. It also says that Hamilton County hasn't had many
  tornadoes itself, and that the shift out of Tornado Alley hasn't clearly reached Cincinnati.
- **The climate story opens on a map, and the police story on three crowds of dots.** Both opened on columns in order, which said nothing without
  their captions. The map shows where hurricanes, wildfires and tornadoes cost people most, and which of them reaches Cincinnati.
- **The front page has no search box.** Search is a button in the menu, on every page. The map and the three doors do the asking.
- **Stories are marked with the word “Story” on the City page.** A star needs a key, and it reads as a rating or a favorite.
- **Heat and trees share one map.** Apart, they looked like the same map twice. Together they show that the hottest places are nearly bare, and that
  Mt. Auburn and CUF stay hot at night even with trees. Blending two shadings into one color was harder to read, so the trees are drawn as trees.
- **Flooded basements are a page, not a story.** They matter most to a few east side neighborhoods. The finding that they're almost never in a
  flood zone is in the climate story, and the address page links to it.
- **Five questions, not four.** "Who lives here?" earned its own place: it is the first thing students, reporters and
  new neighbors ask, and it is not a problem to be solved.
- **Compare leaves things out.** You can't rank neighborhoods by who lives in them (income, race, age), or by lot
  clean-ups, air toxics, building permits or schools. The page gives a reason for each.
- **The owner page groups companies by mailing address.** It is the best public clue to who is behind a name, and it can
  also be an accountant's office. The page says so and never says two companies are the same.
- **None of this has been tested with residents.** It is one designer's judgment. The test below takes an afternoon.

## Test it with five people

Hand each person a phone and the front door. Don't help. Note where they stop.

1. Find out something about where you live.
2. Is rent higher or lower there than in the rest of the city? How sure is the site?
3. Find something you think is wrong, and show me how you would report it.
4. You're speaking at a meeting on Tuesday. Make yourself a page to bring.
5. Find out who police stop most often.

If two of the five get stuck in the same place, fix that before anything else.

## Where this stands (December 25, 2026)

Every page is rebuilt and merged.

**Checked:** every page on a computer, on a phone and at 320 px; every page on a phone in Safari's and Firefox's engines as
well as Chrome's; every link; every sentence about all 50 neighborhoods; the
typed findings against the data; use by keyboard alone; printing; the spreadsheet; shared links.

**Not checked:** a screen reader; printing in Safari or Firefox; anyone who isn't us.

**Open questions:**

- **Spanish.** The 2.0 is in English only. The old translation files and the hidden switch are still in the code
  (`src/i18n/`, `LanguageContext.tsx`). They cover pages that no longer exist, so they can be removed.
- **More neighborhood measures.** "Houses listed under a company" is ready in `house_owners.json`. The owner search and one
  story show it. It could join the neighborhood pages.
- **The Eviction Lab's list.** The story of where eviction cases come from counts cases on a list whose page says "All rights
  reserved". Nobody has asked the Lab yet. Asking would settle it.
- **Rental registrations.** The county publishes a list of registered rentals. It could show which rentals aren't
  registered, but it holds people's names, so it needs care. See `#about/future`.

**Wrong on the old site, fixed in this one.** `CHANGELOG.md` has the full list. The ones most likely to have misled someone:
713 addresses showed no code enforcement cases when they had some; about 2,700 addresses said "no tax abatement" when an
older one should still be running; the blind association link went to a New York group.
