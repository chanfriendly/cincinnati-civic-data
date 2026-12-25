# The 2.0 redesign: plan and reasons

Branch `site-2.0`, December 2026. Nothing here is live until it is merged to `main`.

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
| Nine tabs | Four menu items (Address, Neighborhoods, Topics, About) and one search box |
| Nine numbered sections per neighborhood | What stands out, then five questions with the answer showing on each; one opens at a time |
| The same six facts for everyone | The three ways this neighborhood differs most from the city, good and bad |
| Method notes at the page foot | "Where this comes from" on every number: source, dates, how sure, what it can't tell you |
| Numbers with no sign of how solid they are | Each one marked counted, estimated or rough, with the survey's own margin of error |
| Correction link in the footer | "Tell us if we're wrong" beside the number, with the form already filled in |
| Print the whole profile | A meeting sheet: pick a few facts, print one page with sources and who decides |

The full profile is still there, behind "See every number we have". All old links still work.

## The look

**One bold thing: the map.** Cincinnati is 50 neighborhoods wrapped around a bend in the Ohio River, so the front door
is that, drawn as line art from the City's own boundaries. The question sits in the open land to the west. The three
choices sit where Kentucky is. The same drawing returns on every neighborhood page and carries the story. Everything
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
- **No page-load fade.** The only motion is the story's picture changing as you scroll. It is off for people who ask
  their device for less motion.
- **The strip replaces paired bars** for neighborhood-against-city comparisons on the new pages. Older pages keep
  `CompareBar`.

## Rules the new pages follow

1. The answer shows before the click. A closed question still tells you what it found.
2. Every number says where it came from, how sure we are, and who decides.
3. A finding only counts as "standing out" if the gap from the city is bigger than the margin of error.
4. Crime never leads. It is one answer to "What do people call the City about?", with rates and context.
5. Neighborhoods whose census figures mostly describe other people are not ranked on them, and the page says so.
6. Nothing typed into the search box leaves the browser until you choose to look up an address.

## Judgment calls worth a second opinion

- **The story does not use the 23-year gap.** That gap is Corryville (63.4) against Mt. Adams (86.7). Corryville's
  figure covers about half its residents, and Mt. Adams' could be off by six years either way. The story uses Avondale
  and Hyde Park, about 13 years apart, because both figures hold up.
- **Five questions, not four.** "Who lives here?" earned its own place: it is the first thing students, reporters and
  new neighbors ask, and it is not a problem to be solved.
- **None of this has been tested with residents.** It is one designer's judgment. The test below takes an afternoon.

## Test it with five people

Hand each person a phone and the front door. Don't help. Note where they stop.

1. Find out something about where you live.
2. Is rent higher or lower there than in the rest of the city? How sure is the site?
3. Find something you think is wrong, and show me how you would report it.
4. You're speaking at a meeting on Tuesday. Make yourself a page to bring.
5. Find out who police stop most often.

If two of the five get stuck in the same place, fix that before anything else.

## Where this stands (December 24, 2026)

Work stopped partway through the topic pages. Nothing is committed, pushed or live. `npm run build` passes.

**Still in the old look:** the address page (its emoji, arrows and cards), Map & Compare, "Search a building or owner", "Ideas for later", and the inside of the tax page.

**Not connected yet:** an address typed into the site search does not carry over to the address page. That page needs to call `takeAddress()` when it opens and on the `civic:address` event (`src/search/search.ts`).

**Not checked since the restyle:** printing (meeting sheet, story, record page), the story at tablet size, keyboard use, the spreadsheet download, and most topic pages on a phone.

**Not written:** `scripts/check_facts.mjs` (named in `src/facts/measures.ts`), checks in `scripts/validate_data.py` for the new data files, and the updates to CHANGELOG, CLAUDE, README, BRAND_BIBLE, DESIGN_SYSTEM, MAINTENANCE and YEARLY_UPDATES.

**Correct in this file:** Corryville is not one of the two least certain life expectancy figures. Each end of the 23-year gap rests on a single census tract, and Corryville's covers only about half its residents.
