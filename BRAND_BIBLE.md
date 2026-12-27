# Cincinnati Civic Data — Brand Bible

A handoff document for engineers and designers extending this project.
This is not a marketing brand book. It is a working reference for how we
make pages, charts, and copy so the next ten screens feel like they
belong to the same publication.

If you only read one section, read **§3 The Visualization Through-Line**.
Everything else exists to support it.

> **Updated December 2026 for Site 2.0.** The voice, the palette and the
> posture are unchanged. What did change, such as chips, section numerals,
> small caps and paired bars, is marked where it comes up. The reasons are in
> `docs/REDESIGN_2.0.md`.
>
> This was first written for a static design prototype (`atoms.jsx`,
> `data.jsx`). The site itself is now the reference: shared parts are in
> `src/components/v2/`, styles in `src/v2.css`, and `DESIGN_SYSTEM.md` lists
> both.

---

## 0. What this project actually is

A public-records reader for Cincinnati residents, organizers, and
neighbors. It is **not a dashboard**. It is closer to a quarterly civic
review — a printed publication that happens to be on the web. Numbers
appear inside sentences, not inside cards. Charts illustrate a claim,
not the other way around.

The site (as of December 2026):

1. **Front door** — one question, "What do you want to know about Cincinnati?", the drawn map, and three ways on.
2. **Address** — seven questions about one address: City records, lead pipe, flood zone, zoning, what's nearby, crime reports, where to vote.
3. **Neighborhoods** — what stands out in each of the 50, then five questions with their answers showing. Behind that, every number we have. **Compare** puts all 50 in order by what you care about.
4. **City** — 24 questions about the whole city, each with its answer in a line. Eight of them exist only for the city, county or region. To add one of those, take one out.
5. **Six stories** — how long people live, who gets a tax break for fixing up or building a house, who owns the city's houses, where eviction cases come from, whether police reform lasted, and whether Cincinnati is a climate haven. Each is told as you scroll.
6. **Meeting sheet** — up to four findings on one page to print.
7. **About** — how the site works, every source, and ideas nobody has built.

The menu has four items: Address, Neighborhoods, City, About.

Keep the count to roughly this. We want **fewer, deeper** screens, not
a navigation tree.

---

## 1. Voice and editorial posture

Borrowed from the underlying Christian Glass brand (see his design
system) but adapted to civic data:

- **Lead with the "so what."** What does this number mean for someone
  visiting this block today? State that before describing the method.
- **Numbers go inside sentences.** Don't say "Rent burden: 60%."
  Say "About 6 in 10 renters here pay 30% or more of their income in
  rent. In the city it is 50%."
- **Honest about limits.** Every number says where it comes from and what
  it can't tell you. Patterns in the public record describe city
  operations; they do not establish intent or cause.
- **No corporate filler.** Christian's CLAUDE.md banned phrases like
  "passionate professional" and "results-driven." Same rule here. No
  "leverage," no "empower," no "stakeholder."
- **Don't announce the style.** No "in plain words" and no "simply put."
  Write the plain sentence.
- **Say what a thing is.** "It comes from a survey," where we used to write
  "It is a survey, not a count." Keep a contrast only when readers would
  otherwise get it wrong: "It counts reports, not crimes."
- **Say a limit once,** next to the number it limits. A caution that turns
  up four times stops being read.
- **Years run "2010 to 2019" in sentences and tables.** Labels under a
  chart's columns may use a dash to fit.
- **No emoji. No exclamation marks.** Tone is measured.
- **Write so it can be translated.** The 2.0 pages are in English only,
  but the intent to offer Spanish is real. Avoid idioms when there's a
  plain alternative.

Three voices to copy from when stuck:

> "It's a small thing, but it's consistent — and consistency is the point."

> "Cost-burden is the polite phrase. In practice it is the line at
> which a copay or a missed shift becomes structurally consequential."

> "Patterns in data do not establish intent or cause; they describe
> what the city's records look like."

### Casing

- Page titles: **Sentence case in Newsreader serif.** Usually the question
  the page answers: "Who do police stop?" "Are there still lead pipes in the ground?"
  A place page is just the place: "Avondale."
- **No small label above a heading,** and no small caps. The question is
  the heading. *(Changed in 2.0: eyebrows used to sit above every section.)*
- Buttons / links: **Sentence case action verbs.** "Print this page,"
  "Try again," "Tell us if we're wrong." No arrow after the words.
- No ALL CAPS and no Title Case, anywhere.

---

## 2. Visual foundations

### 2.1 Color tokens (canonical hex values)

The colors in use are CSS variables (`--river`, `--brick`, etc.) at the top
of `src/v2.css`. All but `road` and `gold` are also in `tailwind.config.ts` and in `C`
(`src/components/ui/DesignAtoms.tsx`). Always reach for one of these;
never introduce a new hex.

| Token            | Hex       | Role                                              |
|------------------|-----------|---------------------------------------------------|
| `ink`            | `#1a1410` | Default body text. Almost black, slightly warm.   |
| `limestone`      | `#f6f1ea` | The page canvas behind all cards.                 |
| `paper`          | `#fbf8f3` | Card / panel background.                          |
| `rule`           | `#e4ddd2` | Hairlines, borders, axis lines.                   |
| `muted`          | `#6b5f55` | Secondary text, captions, source notes.           |
| `river`          | `#2f5d62` | **Primary data color.** Neutral / positive frame. |
| `river-deep`     | `#1f3f43` | Text on river-light backgrounds.                  |
| `river-light`    | `#e6efef` | Info pill / soft callout background.              |
| `brick`          | `#b34728` | **Alarm / negative.** Page accents, key claims.   |
| `brick-light`    | `#f5e8e1` | Warning callout background.                       |
| `hill`           | `#5a7a3e` | **Positive / supply-side.** Less common.          |
| `hill-light`     | `#ecefdf` | Good-news callout background.                     |
| `ochre`          | `#c8861a` | Editorial accent. Unused since section numerals went. |
| `gold`           | `#f2c263` | **Yours.** The neighborhood you point at or choose. |

#### Color semantics — the rule we hold to

The palette has **a meaning grammar**, not just a list of colors:

- **`river`** is the default series color. It says "this is the number
  we're showing you" without judgment. Use it for unmarked series, for
  positive-or-neutral framings, and as the default chart fill.
- **`brick`** is reserved for the **claim that hurts** on the page —
  the disparity, the gap, the failure. The shrinking number of bus trips is
  brick. The neighborhoods where costs press hardest are brick. **Do not**
  use brick for decoration. If everything on the page is brick, nothing is.
- **`hill`** is for the constructive counterweight. The 2.0 pages don't
  use it for data: green beside brick reads as good and bad, and most of
  what we show about people is neither.
- **`ochre`** was the page's editorial voice in color form: it numbered the
  sections. The numerals are gone, so nothing uses it now. If it comes
  back, it is still never a data color.
- **`gold`** answers the reader: it's the neighborhood you point at or
  choose. It is never data. A map colored by data draws a dark line
  around the place instead, because gold is close to the paler heat
  shades.
- **Temperature is the exception.** It runs from cream to brick (`HEATS` in
  `src/pages/story/drawing.tsx`), because in blue-green the hottest
  neighborhoods looked like the coldest. Nothing else gets this scale.
  Trees drawn on it are dark green, with a pale edge so they show on the
  red for people who can't tell the two apart.
- **`muted`** is the *city baseline* on the line of fifty. On bars, the
  city is a thin `ink` line across each one.

Rule of thumb when you reach for a color:
> Ask, "Is this number the claim, the baseline, or the counterweight?"
> If the answer is "I don't know," it's `river`.

### 2.2 Type system

Two families. No third.

- **Newsreader** (variable serif, opsz 6–72) — questions, findings, running
  text, source notes (in italic). This is the publication's voice. Reach
  for it whenever the type is doing editorial work. Medium weight, never
  bold.
- **Public Sans** — menus, buttons, labels, captions, charts. Use `tnum`
  (tabular-nums) for any digits that need to align in columns.

Sizes we've standardized:

| Use                             | Size / family                      |
|---------------------------------|------------------------------------|
| Page title (`.title`)           | 38–64px Newsreader medium          |
| Section question (`.heading`)   | 26–36px Newsreader medium          |
| The answer (`.topic-answer`)    | 21–26px Newsreader medium          |
| A finding (`.fact-claim`)       | 23–27px Newsreader medium          |
| Running text                    | 18–20px Newsreader                 |
| Notes, lists, tables            | 14–16px Public Sans                |
| Source / italic footnote        | 14px Newsreader italic, muted      |

Nothing is smaller than 13px. Many readers are on a phone, and some don't
see well.

### 2.3 Spacing, radii, shadows

- **Container**: `.wrap` sets one margin for every page. Past 1,440px the
  page stops growing and sits in the middle.
- **Section rhythm**: a hairline and generous space. Sections are not boxes.
- **Radii**: 3–6px on buttons, inputs and panels. No big organic radii here —
  this is editorial, not playful.
- **Shadows**: none. We rely on hairlines (`1px solid var(--rule)`). If a
  card needs to "lift," it's a wrong card.
- **The drawn map** is the one bold thing on the site. Keep everything
  around it quiet.

---

## 3. The Visualization Through-Line

> This is the part to internalize before adding anything.

We are making **editorial infographics**, not a dashboard. Every chart
on this site obeys the following:

### 3.1 Charts illustrate sentences

Each section opens with a question, and the next line answers it in a real
sentence. The chart is the evidence:

> **Who do police stop?**
> Measured against their share of residents, Black people were stopped 2.9
> times as often as white people in 2025.

If the chart's data doesn't support a one-sentence claim, **the chart
shouldn't be on the page**.

*(Changed in 2.0: headlines used to color a word or two in brick or hill. The
sentence carries the emotion on its own.)*

### 3.2 Charts are under-decorated on purpose

Looking at any of our charts you'll notice what's missing:

- No gridlines, and no axis where the numbers can be written on the marks.
- Nothing hidden behind a hover. Pointing can add detail, never the
  explanation.
- No chart titles inside the drawing — the heading above says what it is.
- No legends as colored squares — when needed, the legend is **inline
  in the prose**.
- No animation on data entry.

The reason: framed widgets read like a dashboard. Bare marks read
like an illustration in the paragraph.

### 3.3 Numbers live inside prose, in bold

A number worth noticing is **bold, inside its sentence**. Not colored, not in
a box:

> By December 19 landlords had already filed **7,507 cases** in 2026, more
> than in all of 2025.

Rules:

- Always pair a number with a unit or noun (`12% of pipes`, not just `12%`).
- Don't bold more than one or two in a paragraph. If there are four, you
  should be looking at a chart or a list.

*(Changed in 2.0: these were tinted chips. A page with ten chips had ten
things shouting.)*

### 3.4 Comparisons go on the line of fifty

When you compare "this neighborhood vs. citywide," use **`<Strip>`**: every
neighborhood is a tick on a line, yours is the dot, and the city is a flag.

It shows what a pair of bars can't: whether a neighborhood is a little
different or nearly alone. It works the same way for rent, buses and life
expectancy, so people only learn it once. A band around the dot is how sure
we are. A hollow dot means rough.

We do not use grouped bar charts.

*(Changed in 2.0: this was a thick bar over a thin one. The stroke page still
uses it, for then against now.)*

### 3.5 Shares are rows of bars

For makeup (race, age, what people call about) use one bar per group, all in
`river`, with a thin line where the city is. Don't stack them and don't pick
rainbow: a reader can compare lengths, not slices.

One exception: the City's general fund on the tax page is $100 cut into blocks. There the point is
that two blocks take most of the space, not how the rest compare.

### 3.6 Trends are small

A trend is a short line or a row of columns, with only the years that matter
written on it. Columns start at zero. A year the records don't finish is drawn
paler and labeled with the last date they reach, such as "to Dec 8."

### 3.7 Findings are typeset in Newsreader

A finding and its number are set together in **Newsreader medium with tight
letter-spacing**. That serif sentence is the *signature texture* of the site.
If you find yourself setting a big number alone in Public Sans, stop.

### 3.8 Every chart belongs to a question

A chart sits under a heading that asks something, beside or below the
sentence that answers it. Never number the sections (`01`, `02`): they are
questions, not steps. Number a list only when the order is the point.

### 3.9 The "two charts that rhyme" device

When two related metrics drive the same conclusion, put them side by side
under one heading. The shared context is the point — don't separate them.

### 3.10 Sources & limits sit beside the number, and at the bottom in italic serif

Every number has "Where this comes from" beside it: the source, the dates, how
sure we are, what it can't tell you and who decides. The one caveat someone
would be wrong without is always visible, never folded away.

Pages with their own sources end with a line in serif italic (`.sources`),
with a hairline above it.

This is non-negotiable. It's the publication's posture.

---

## 4. The kit

Shared parts live in `src/components/v2/`. `DESIGN_SYSTEM.md` lists them all.
**Always use them.** If you find yourself building a new one, document it
there.

| Part                      | When to use                                                   |
|---------------------------|---------------------------------------------------------------|
| `<TopicPage>`             | Any page that answers a question about the whole city.        |
| `<FactBlock>`             | One finding about one neighborhood.                           |
| `<Strip>`                 | The line of fifty: one neighborhood among all of them.        |
| `<PartBars>`, `<TallyBars>`, `<RankBars>` | Makeup; a short list; neighborhoods in order. |
| `<Columns>`, `<LineTrend>` | One figure over years.                                       |
| `<CertaintyLabel>`        | Counted, estimated or rough.                                  |
| `<Point>`                 | A sentence that opens for the rest of it.                     |
| `<CityMap>`               | The drawn map.                                                |

**Words and numbers have one home too.** Every figure about a neighborhood
comes from `src/facts/`, and every citywide answer from `src/data/topics.ts`.
A page never formats a number or writes a caveat of its own.

---

## 5. Page architecture pattern

Every page follows roughly the same skeleton:

```
[ Question           ]      the page title
[ Answer             ]      one sentence, with its number
[ What to know first ]      the caveat someone would be wrong without
[ Sections           ]      a question, its answer, a chart. Two or three, not seven
[ What you can do    ]      who decides, when they meet, which groups help
[ More questions     ]      so no page is a dead end
```

A neighborhood's page opens with what stands out there, then five questions.
Each one shows its answer before you open it.

---

## 6. Things to actively avoid

Lessons from building this so far. Don't undo them:

1. **No gradients.** The page is solid limestone end to end.
2. **No glassmorphism, no backdrop-blur.** Civic data doesn't blur.
3. **No skeuomorphic chart frames.** No grid backgrounds inside SVG,
   no axis ticks, no boxed legends.
4. **No emoji, and no icons standing in for words.** Say it.
5. **No dashboards.** No 12-tile "KPI grid." If you find yourself
   making one, you're missing the headline.
6. **No alphabetical or "balanced" charts.** Sort by magnitude or by
   the editorial story.
7. **No tooltips as the explanation.** If a number needs explaining,
   write the explanation on the page. Nobody can hover on a phone.
8. **No "Loading…" placeholders that flash.** City files take a moment.
   Hold the space with quiet bars, and say so plainly if a file fails.
9. **No invented colors.** If your section "needs purple," the section
   is wrong, not the palette.
10. **No anonymous charts.** Every chart has a heading, and every number
    says where it came from. No exceptions.
11. **No template chrome.** No small label over a heading, no 01 / 02 / 03,
    no arrow after a link, nothing that fades in as you scroll.
12. **No names.** People's names in public records are never printed.
    Companies' and organizations' names are.

---

## 7. Future-screen guidance

When adding a new page (e.g. *Air quality*, *Public-school outcomes*), do
this in order:

1. **Write the question and its answer first.** What is the one sentence
   this page exists to say? If you can't write it, don't build the page yet.
2. **Pick the comparison.** Almost every page on this site frames a
   neighborhood (or a population) against the citywide baseline. Make
   sure that comparison exists in the data.
3. **Reuse the kit.** `TopicPage`, `Strip` and the bars cover ~80% of
   what you'll need. `DESIGN_SYSTEM.md` has the steps.
4. **Plan two or three sections, not seven.** Density per section is
   good; section count is bad.
5. **Color budget per page**: river everywhere, brick for *the* claim. If
   you used a third data color, you used one too many. (A map of heat is the exception, in 2.1.)
6. **End with a sources footnote.** Always.

7. **Cover the words.** If the picture says nothing without them, draw
   something else. The climate story opened on 142 columns in order, and a
   reader called them "visually meaningless". It's a map now.

### Specific upcoming candidates to keep in mind

- **Air quality** — a year of readings against the EPA's threshold. Say
  first which neighborhoods the monitors can and can't speak for.
- **Permitting / construction** — careful: this risks becoming a
  dashboard. Frame it as "what is being built and who lives next to
  it," not as a permit tracker.

---

## 8. Accessibility & print

- **Color is never the only signal.** There is always a word, a position or
  a line as well. The brick "alarm" is also the *headline* — color is
  reinforcing meaning that text already carries.
- **Contrast**: ink on limestone, river on paper and brick on limestone
  have been checked at WCAG AA. If you add a tint, verify the text on it.
- **Print** is a real action. Every page prints, with its address and date
  on the last line. The Newsreader + Public Sans pair was chosen partly for
  legibility at 11pt on paper. The meeting sheet is made for paper.
- **Phones first.** Assume a phone, and a link someone sent. Check every
  page at 390px and 320px.
- **Translation**: write text in a way that survives it (avoid figures of
  speech where a plain phrase exists).

---

## 9. Repo conventions (so the next agent doesn't break things)

- **The site is the reference.** The design prototype this book was written
  for isn't part of this repository, and Site 2.0 went past it. Argue out
  visual changes on a branch, in the real pages.
- **If you change a color, change it in three places:** `src/v2.css`,
  `tailwind.config.ts` and `C` in `src/components/ui/DesignAtoms.tsx`.
- **If you add or change a shared part, update `DESIGN_SYSTEM.md`.**
- **If this book and the site disagree, say so.** Then fix whichever is
  wrong. This book decides the voice and the posture. The site decides what
  a part is called and how it behaves.

---

## 10. The one-line summary

> A civic publication that uses charts to illustrate sentences,
> in service of public-record transparency for the people who actually
> live in Cincinnati.

If a design decision serves that line, ship it. If it doesn't, cut it.
