# Cincinnati Civic Data — Design System

> How the pages are built: color, type, layout, shared parts, charts, maps, phones and paper.
> Rewritten in December 2026 for Site 2.0. **Update this file when you change a color, a shared part or a pattern.**
>
> Read `BRAND_BIBLE.md` first for the voice and the reasons. `docs/REDESIGN_2.0.md` says why each page is the way it is.

---

## Three rules

1. **The answer comes first.** A heading asks a question, and the next line answers it. A chart backs the answer up.
2. **A publication, not a dashboard.** Findings are sentences with the number inside them. No grids of number tiles.
3. **One bold thing.** The drawn map of the city is the memorable part. Everything around it stays quiet.

---

## Where styles live

| File | Holds |
|---|---|
| `src/v2.css` | Every page's styles, in sections named by comment. Colors are CSS variables at the top. Print rules are at the end |
| `src/index.css` | Base type, and a few small classes: `.serif`, `.sans`, `.tnum`, `.label`, `.no-print`, `.print-only` |
| `src/components/ui/DesignAtoms.tsx` | `C`, the same colors for charts and maps that set them inline |
| `tailwind.config.ts` | The same colors for Tailwind, which is used only for small spacing |

**Changing a color means changing it in three places:** `v2.css`, `C` and `tailwind.config.ts`.

Add a class to `v2.css`, in the section for that page, rather than styling inline. Check first whether a shared class already
does it.

---

## Color

| Token | Hex | Use |
|---|---|---|
| `ink` | `#1a1410` | Text, buttons, map outlines, the city's mark on bars |
| `muted` | `#6b5f55` | Secondary text, and the city's flag on the line of fifty |
| `limestone` | `#f6f1ea` | The page |
| `paper` | `#fbf8f3` | Header, panels, the land on the map |
| `rule` | `#e4ddd2` | Hairlines |
| `river` | `#2f5d62` | **All data.** Also the river itself |
| `river-deep` | `#1f3f43` | Links |
| `river-light` | `#e6efef` | The row that is yours in a table |
| `brick` | `#b34728` | The one claim on a page that hurts, and messages when something is wrong |
| heat | `#f3e6d3` `#ebc49a` `#d98d5f` `#b34728` | Temperature, and only temperature: coolest to hottest (`HEATS`) |
| trees | `#3d5a2c` | The little trees on the heat map, always with a pale edge |
| `hill`, `ochre` | `#5a7a3e`, `#c8861a` | Not used for data. The logo's hills are `hill` |
| `road` | `#f0b43c` | A highway on a map, always with an ink edge, so it shows on pale and dark neighborhoods. Never data |
| `gold`, `gold-light` | `#f2c263`, `#f9e6bd` | The neighborhood you point at or choose, on a plain map, in the chooser and in search. Light goes behind small text. Never data, text or a thin line |

- **Nothing is colored good or bad.** No red and green on crime, disability, income or anything else about people.
- **Brick is rare.** If two things on a page are brick, one of them shouldn't be. Heat is the exception.
- **A year the records don't finish** is drawn in pale river, `#a9c5c7`, and labeled with the last date they reach: "to Dec 8".
  Take that date from the data, not the calendar (`unfinished` in `Columns`).
- **Color is never the only signal.** There is always a word, a position or a line as well.

---

## Type

Two families, loaded by a `<link>` in `index.html`. No third.

- **Newsreader** (serif, medium weight): questions, findings and running text. Never bold.
- **Public Sans**: menus, buttons, labels, charts and notes.

| Class | Size | Use |
|---|---|---|
| `.title` | 38–64px serif | The page's question. One per page |
| `.heading` | 26–36px serif | A section's question |
| `.topic-answer` | 21–26px serif | The answer under a topic's question |
| `.fact-claim`, `.fact-say` | 23–27px, 18–20px serif | A finding, then its sentence |
| `.lead` | 18–21px serif | An opening paragraph |
| `.topic-words p` | 18–20px serif | Running text on a topic page |
| (body) | 15–16px sans | Notes, lists, tables |
| `.label` | 14px sans, semibold | A small heading or a chart's caption |
| `.fine` | 14px sans, muted | Small print |
| `.sources` | 14px serif italic, muted | The sources line at the end of a page or a list |

- **Sentence case everywhere.** No all caps, no small label above a heading, no section numbers. Number a list only when the
  order matters (`.steps`).
- **A number inside a sentence is `<b>`.** Not colored, not in a box. Give it a unit or a noun.
- **Nothing under 13px.**
- Use `.tnum` where digits line up in columns.

---

## Layout

- `.wrap` gives every section the same margin (`--edge`). Past 1,440px the page stops growing and sits in the middle.
- `.read` and `.topic-words` keep lines under about 80 characters.
- `.topic-split` puts words on the left and a chart on the right, and stacks them on a phone.
- Sections are separated by a hairline and space, not by boxes. `.card` is for a list or form that needs an edge, not for text.
- The header sticks. On a phone the name and search scroll away and the four links stay. Use `var(--stuck)` for anything that
  sticks below it.

---

## Shared parts

All in `src/components/v2/` unless the path says otherwise.

| Part | Use it for |
|---|---|
| `TopicPage` | Every topic page. It draws the question, answer, first caveat, certainty, "Where this comes from", links to sister pages, and more questions at the end |
| `FactBlock` | One finding about one neighborhood: sentence, picture, first caveat, and what you can do with it |
| `Evidence` (`useEvidence()`) | "Where this comes from": how sure, source, method, limits, who decides, all 50 |
| `CertaintyLabel` | Counted, estimated or rough, with the same mark the charts use |
| `Kind` (`src/tabs/TaxRevenue/`) | "Measured" or "Modeled", on a page that mixes the two |
| `Point` | A sentence you can open for the rest of it. Prints open |
| `Panel` | A dialog. It is the browser's own, so Escape and focus work |
| `SearchBox` | The one search: neighborhoods, topics and addresses |
| `CityMap` | The drawn map. `bubbles` puts a circle in the middle of each neighborhood, sized by a count. `wash` draws one pale shape under the lines, such as flood zones |
| `Out` (in `Evidence.tsx`) | Every link to another site |
| `CivicOrgsPanel`, `CouncilPanel`, `CivicCalendar` (`src/components/ui/`) | Groups that can help, who represents you, when they meet |
| `ErrorState`, `LoadingSkeleton` (`src/components/ui/`) | Something didn't load; something is on its way |
| `LoadGuard` (`src/components/ui/`) | Keeps the rest of the site up when one of its own files can't load. It is around every page, and around the front page's stories |

**Buttons:** `.btn` is outlined. `.btn-main` is filled, at most one per view. `.link` looks like a link and is used for small
actions. Say what happens: "Print this page", not "Submit". No arrows after the words.

**Waiting and trouble.** Load with `useLoad()`. Show `LoadingSkeleton` while waiting and `ErrorState` with a "Try again" button
if it fails. The bars don't pulse, because most answers arrive in under a second.

**Missing data.** Never show 0 for something we don't know. Say what is missing and why, in `.fact-missing`.

---

## Charts

There is no chart library. Charts are HTML and SVG, about 100 lines each.

| Chart | Part | Shows |
|---|---|---|
| **Line of fifty** | `Strip` | One neighborhood among all 50: a tick each, yours is the dot, the city is the flag |
| Makeup | `PartBars` | Shares of a whole, with a line for the city on each bar |
| Short list | `TallyBars` | Counts or rates for a few groups |
| Ranked list | `RankBars` | Neighborhoods in order. Each name is a link |
| Years | `Columns`, `LineTrend` (`src/tabs/Citywide/charts.tsx`) | One figure over time |
| Few bars | `Bars` (same file) | A handful of values, with a line to compare against |
| Two scores | `ScoreChart` (`src/tabs/Displacement/`) | Rising costs only |
| Out of $100 | `EveryGroup`, `EachKind` (`src/tabs/TaxRevenue/Coins.tsx`) | Piles of coins, one for each dollar, side by side. Taxes only |
| $100 cut up | `Hundred` (`src/tabs/TaxRevenue/`) | One block for each thing the money went to. Names stay on the blocks. On a narrow screen the smallest become one block, listed underneath |

Use the line of fifty for any neighborhood-against-city comparison, so people only have to learn it once. A band around the dot
is the range the true figure likely falls in. A hollow dot is a rough figure.

- **Bars start at zero.** One scale per chart.
- **Write the numbers on the marks.** No gridlines, no legend box, no title inside the drawing. Draw an axis only when a chart
  can't be read without one.
- **Give every chart a text version:** an `aria-label`, or a real table. `Columns` and `LineTrend` offer their numbers as a
  table to everyone.
- **Pointing at a chart may add detail, never the explanation.** Nobody can point on a phone.
- **Under about 20 records, don't draw a chart.** Say the number.
- **Sort by size,** not by the alphabet.

**Measured and modeled.** When a page mixes real records with a model from somewhere else, put `Kind` under each heading, and
put the model's limits next to its chart. The tax page is the example.

---

## Maps

**The drawn map** (`CityMap`) comes from the City's boundaries, saved in `src/data/cityMap.json`. It is a picture to point at.
Nothing may be reachable only through it: every page that uses it also has a plain list of links.

**Street maps** use Leaflet, in two places: `StreetMap` (one address) and `ForceMap` (use of force). For a new one:

- Add tiles with `addBasemap()` in `src/config/basemap.ts`, so every map looks the same and none needs its own key.
- Put it in a box with a set height and `isolation: isolate`, as `.street-map` does. Without that, Leaflet's layers cover the
  header and open menus.
- Remove the map when its component goes away. React runs effects twice in development, and a second map in the same box throws.
- Turn off zooming with the scroll wheel, and dragging with one finger on a phone, or the page gets stuck on it.

---

## Phones

- Check **390px** and **320px**, also after a lookup or with a menu open. 320px is also a laptop zoomed to 400%.
- Nothing may scroll sideways except a table inside `.table-scroll`. That box must stay `position: relative`, or labels meant for
  screen readers widen the page.
- Whatever stays pinned hides what the page scrolls to. Give the target a `scroll-margin-top` as tall as the pinned part.
- Check sideways too (844 by 390). A story puts its words beside the picture there.
- Things people press are at least 44px tall, or 32px for small links in a row.
- Text in an input is at least 16px. iPhones zoom the page otherwise.

---

## Paper

Every page prints. The rules are at the end of `v2.css`.

- Give buttons, searches and menus `no-print`. Most already disappear.
- Give a part that waits for a choice `picks-one`. It is left out if nobody chose.
- Phone rules that fold a table are `@media screen and (max-width: …)`. Paper is narrow too, and should get the wide layout.
- Notes print open. Tables of nine or more rows print only if the reader opened them.
- The last line of every page is its address and the date.
- The meeting sheet has its own sizes and must fit one page with four findings.

---

## Accessibility

- Every page works by keyboard, with a visible outline on what is selected.
- When the page changes, focus moves to it. A link to another part of the same page scrolls with a button: a bare `#id` link
  changes the page, because the hash is the address.
- Motion happens only in the stories, and stops for anyone who asks their device for less of it.
- Text on every background meets WCAG AA. Check again if you add a tint.
- Not yet tested with a screen reader.

---

## Adding a topic page

1. Write the question and the one-sentence answer in `src/data/topics.ts`. If there is no answer, don't build the page yet.
2. Write what stands behind it in `src/data/topicNotes.ts`: the first caveat, how sure, sources, method, limits, who decides.
3. Build the page inside `<TopicPage topic={…}>`. Two or three sections, not seven.
4. Add its link to `src/utils/route.ts`, if it isn't under an existing page.
5. Add every figure you typed to `scripts/check_facts.mjs`, and every source to `src/tabs/Limitations/sourceList.ts`.
6. Run `npm run check`. Look at it on a computer, on a phone, at 320px and on paper.

The same question and answer then show up on the City page, in search and in the page's title.

## Adding a story

A story needs a gap anyone can feel, a map, an easy explanation that leaves something out, and something a reader can do.

1. Do steps 1, 2, 4 and 5 above. The figures come from a file in `public/data/`, through a small module in `src/pages/story/`.
2. Write the words with `Telling.tsx`: the question, the answer, five to seven steps, then what a reader can do. Every step has to
   make sense without its picture, because on paper only one picture prints.
3. Draw the picture with the parts in `drawing.tsx` and `shapes.ts`. Write the numbers on the marks. Give each scene its own alt text.
4. Look at every step at 1280, 390 and 320px and at 844 by 390. Labels run into each other at the small sizes first. Press
   "Skip to your neighborhood" on a phone, and print it.
5. Make the picture one drawing that changes, not a set of drawings that swap. See the next section.
6. Put it on the front page with a `Teaser` in `src/pages/HomeFacts.tsx`: the question, the answer, and a small picture of the same
   finding. They sit two by two, and one left over at the end takes the whole row. If one of the questions in `FRONT` (`src/pages/Home.tsx`) now repeats the story, swap it.

### How a story moves

What moves shows what became of it. The dots leave the map and line up by income. The hundred houses sort themselves by price
before they turn into bars. An address is the same dark block in every scene.

- **Keep the marks.** Draw a mark once, outside the scenes, and give it a new place with `moved()` when the scene changes.
  `v2.css` does the moving: `story-piece` for a mark that travels, `is-gone` for one on its way out, `story-dot` for a dot.
- **Every trip has to be true.** The dots that become owners leave the map in proportion to the company houses in each
  neighborhood. If a trip would suggest something the data doesn't say, fade instead. Eviction addresses only ever go to
  the middle of their neighborhood.
- **Cover the words.** Each scene should still say its piece. A crowd of dots, a map or a calendar does. Columns in order don't.
- **Light and dark dots are never mixed.** They shimmer. `crowd()` fills a crowd with the dark ones from the bottom.
- **The front page shows a story's own opening picture.** Same marks, same colors. The pale half is always `SHADES[1]`.
- **What can't travel grows.** `Bar` and `Column` start at zero, `Ride` carries the number on their end, and `story-draw`
  draws a line from left to right. Words that would be flown over come last, with `story-late`.
- **Arrivals build, exits fade.** About a second for each scene. A longer one, like the houses, waits only when the reader comes
  from the scene it follows (`useBefore`).
- **All of it is in one block of `v2.css`,** inside `prefers-reduced-motion: no-preference`. Put a delay in `--wait` or `--rest`.
  Never write `transition-delay` on an element: people who asked for less motion would get a late jump.
- To look at a move halfway, change the scene and run
  `document.getAnimations().forEach((a) => { a.pause(); a.currentTime = 450; })` in the browser's console. Scroll back up too, and
  scroll past everything fast.

## Adding a figure about a neighborhood

Add one entry to `src/facts/measures.ts`, for a saved file, or to `src/facts/live.ts`, for a City dataset. The entry holds the
source, method, limits, who decides, how to write the number, and whether it can stand out or be compared. Every page picks it up
from there. Pages never format a number or write a caveat of their own.

---

## What the design is not

- Not a blue and gray government website
- Not a dashboard with a colored card for every number
- Not decorated: no gradients, shadows, blur, emoji or stock pictures

It should read like **a well-made report from a neighbor who checked the records.**
