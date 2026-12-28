# Handoff Guide — Operating & Transferring the Cincinnati Civic Data Platform

> **Audience:** the next maintainer — UC College of Nursing staff, a student developer, or any
> steward taking over from the original author. This is the *operational* companion to the
> developer docs. Read `README.md` for setup, `Claude.md` for architecture, and the live
> **About** page for data caveats.
>
> **Last updated:** December 2026

---

## 1. What you are inheriting

A static React/TypeScript site (Vite build) deployed on Vercel. There is **no database, no
server and no backend to operate** —
data is either fetched live from public APIs in the browser, or served from pre-built JSON
files in `public/data/` that a GitHub Action refreshes monthly.

The practical consequence: **the platform can run untouched for months.** The failure modes
are upstream (a city dataset changes schema, a GIS layer is removed) — not operational
(nothing crashes at 3am, there are no servers to patch).

**There are no recurring costs.** The former AI features (address summary, police Q&A,
Explorer blurbs) — the only pay-per-use dependency — were removed in July 2026. Every
remaining service runs on a free tier. See §8 for the conditions under which a future
maintainer could restore AI responsibly.

**Hosting is interim.** Vercel (free tier) works today, but it is not a committed long-term
home — the adopting institution should decide where this lives. Migration is easy by design:
the site is a static Vite build (`npm run build` → `dist/`), so any static host works. The
host must send every unknown path to `index.html` and should send the security headers in
`vercel.json`. (`worker/` holds a click counter that was never deployed and that nothing uses; see `worker/README.md`.)

---

## 2. License (decided December 2026)

The code is under the MIT License (`LICENSE`) and the site's written content under CC BY 4.0
(`LICENSE-CONTENT.md`). A university or anyone else may fork, redistribute and build on it,
keeping the copyright notice and crediting the text. The data belongs to its publishers; each
source's terms apply.

**The author is looking for someone to take the project over.** The site says so on the
About page; offers arrive as GitHub issues.

---

## 3. Accounts & credentials to transfer

Every external dependency, who holds it today, and what happens if it lapses:

| Item | Held by | Cost | If it lapses |
|------|---------|------|--------------|
| GitHub repo `chanfriendly/cincinnati-civic-data` | Christian Glass (personal) | Free | Transfer to an org account for institutional continuity |
| Vercel project (hosting + `*.vercel.app` domain + env vars) | Personal Vercel account | Free tier | Site goes down. Transfer the project or redeploy from repo (15 min) — or migrate to the institution's preferred host (§1) |
| Domain `cincycivicdata.org` (registered through Vercel, DNS run by Vercel; the bare domain redirects to `www`) | Personal Vercel account | About $11 a year, auto-renew on; first renewal December 2027 | The address stops working and could be bought by someone else; the site still answers at cincinnati-civic-data.vercel.app. Transfer it with the Vercel project, or move it to another registrar |
| `VITE_GEOCODING_API_KEY` (Mapbox) | Personal Mapbox account | Free tier (generous) | Looking up an address stops working, here and in the owner search |
| `VITE_CARTO_BASEMAPS_KEY` (CARTO) | Free CARTO basemaps key | Free | Maps fall back to OpenStreetMap's busier standard tiles |
| `VITE_OHGO_API_KEY` (Ohio ODOT, optional) | Personal registration | Free | The traffic card is hidden |
| `CENSUS_API_KEY` (GitHub Actions secret only; the website doesn't use it) | Personal registration | Free | Monthly Census rebuilds fail (the site keeps serving the last-built files) |
| GitHub setting "Allow GitHub Actions to create and approve pull requests" | Repository settings | — | The monthly refresh builds data but can't open its pull request (`MAINTENANCE.md` §0) |
| Google Form `forms.gle/sMHyvc4Hu8FMwARE8` + response Sheet | Personal Google account | Free | Community corrections stop arriving. Re-create the form, then update `CORRECTION_FORM` and the entry numbers in `src/config/correction.ts`: "Tell us if we're wrong" fills in the form's first page |

**Transfer checklist:** move the repo to an org → connect Vercel to the new repo location and
re-enter the `VITE_` variables (and `VITE_SITE_URL` if the address changes) → re-register the
free keys (Mapbox, CARTO, OHGO, Census) under an institutional email and restrict the Mapbox token to
the site's domain → re-create the Google Form under an institutional account and update
`src/config/correction.ts` → add `CENSUS_API_KEY` as an Actions secret in the new repo and turn on the
pull-request setting above.

---

## 4. Routine maintenance calendar

> This section is the *when*. For the *how* — exact commands, per-dataset release cadences,
> and a symptom→fix troubleshooting table — see **`MAINTENANCE.md`**.

### Monthly (usually nothing)
- The **Refresh static data** GitHub Action runs on the 2nd. Routine changes go live by
  themselves. Anything unusual (a new data year, a big swing, lost records, a failed script) is
  held in a pull request; the weekly **Claude routine** reviews it and opens any follow-up pull
  request. The maintainer's part is reading the routine's comment and merging, a few times a
  year. A weekly check opens a `dataset-down` issue if a City dataset stops answering.
  Details: `MAINTENANCE.md` §1.

### Quarterly (~30 minutes)
- Click through each page on the live site with the browser console open, and run `npm run check`. The realistic
  failures are silent upstream changes — see §5.
- Check that the City-data charts (crime, permits, police, revenue) show recent dates. The
  use-of-force section shows only yearly totals, copied by hand from the City's dashboard,
  while the City's file has no usable records. It shows a notice when the file is more than 45 days old.

### Yearly (three sittings: January, May and October)
- A GitHub issue opens on the 15th of each of those months with the checklist. The weekly **Claude routine** works
  through it, opens one pull request, and lists what only you can do.
- Read that pull request against its sources, merge it, and do the rest from **`YEARLY_UPDATES.md`**. It lists everything no script keeps current, what is on
  the site now and how to update it.

---

## 5. What breaks first (fragility ranking)

1. **CAGIS/ArcGIS layer removals** — has already happened once (parks layer 34 silently
   deleted, HTTP 400s in production). Symptom: a question on the address page can't load. Fix: find
   the replacement layer on CAGIS Open Data, update the layer index and field names in
   `src/utils/api.ts`. See CHANGELOG for the worked example.
2. **City dataset changes** — the City renames fields and retires datasets. In June 2026 it
   replaced every Police Department dataset the site used; the site was updated in December
   2026 (`MAINTENANCE.md` §4.3). The current dataset IDs are in `README.md` and `Claude.md`.
3. **Upstream gaps the site already discloses:** EPA's EJScreen tool (offline since February
   2025; the site uses AirToxScreen 2019, and EPA has since published 2020); the
   use-of-force dataset (cut to 7 undated records on 8 December 2026).

---

## 6. Files that only a human can update

The full list, with sources and timing, is in **`YEARLY_UPDATES.md`**. Two code files also need a
person when something changes:

| File | What it is | Update trigger |
|------|-----------|----------------|
| `src/tabs/Limitations/sourceList.ts` → `SOURCE_ROWS` | The public list of every source and its years | When a data year changes |
| `src/tabs/Roadmap/index.tsx` → `GROUPS` | Public "Ideas for later" (only unbuilt ideas appear) | Remove an idea once it is built or dropped |

---

## 7. Notes for the UC College of Nursing specifically

- There is **no formal partnership** — faculty confirmed they will use the tool as-is.
- Student-facing guidance (what the site can and can't do for a community health
  assessment, model-based-estimate caveats, and how to cite) lives on the live site:
  **About → "For students and researchers."** Point students there first.
- The assessment dimensions the platform deliberately does *not* cover — neighborhood
  history, values and beliefs, resident perceptions — require student fieldwork. The
  "Who to talk to" section of each neighborhood's page lists its community council,
  as a way into fieldwork.
- The order on Compare and the two rising-costs scores rank neighborhoods against each other.
  They are transparent and reproducible, but **not validated instruments**. Students should
  cite the underlying measures, not the ranks.
- The community-corrections Google Form currently routes to the original author's Google
  account (§3) — re-point it if the college wants to receive those reports.

---

## 8. Known open items at handoff

| Item | Status |
|------|--------|
| LICENSE | MIT (code) and CC BY 4.0 (text), see §2 |
| Spanish | The 2.0 pages are in English only. A partial, machine-made translation of the earlier site is still in `src/i18n/`, unused |
| Site 2.0 | Merged 25 December 2026 (`docs/REDESIGN_2.0.md`). Not yet tested with residents or with a screen reader |
| Mobile QA | Every page checked on a phone and at 320 px in December 2026; recheck after major changes |
| AI features | **Removed Jul 2026** (no funding/maintainer). Code + prompts preserved in git history (CHANGELOG Session 36). Restore only with: sustained API funding, a named output-quality reviewer, and visible AI-generated disclosures — see the entry on the public "Ideas for later" page |
| Hosting | Vercel is interim (§1) — long-term home is the adopting institution's decision |
| Eviction data | Filings by neighborhood are on the evictions page; updated by hand (`YEARLY_UPDATES.md`). `#story/evictions` counts cases on the Eviction Lab's list of the 100 buildings in the county with the most. That list's page says "All rights reserved", and nobody has asked the Lab yet. `YEARLY_UPDATES.md` says how to take the story down. All buildings, or any count by landlord, still need a partner |
| Air toxics | Site uses EPA AirToxScreen 2019; EPA has published 2020 at census-block level. Switching is a method change (`scripts/build_ejscreen.py`) |
| Refresh workflow setting | On, checked 25 December 2026. A new repository owner must turn it on again (`MAINTENANCE.md` §0) |

---

## 9. Documentation map

| File | Read it when |
|------|--------------|
| `README.md` | Setting up, deploying, API keys |
| `MAINTENANCE.md` | **Actually doing the maintenance** — refresh PR review, per-dataset rebuild commands and cadences, troubleshooting |
| `Claude.md` | Instructions for AI coding sessions: architecture, dataset IDs, critical patterns |
| `CHANGELOG.md` | Before touching anything — failures, dead ends, design decisions |
| `docs/REDESIGN_2.0.md` | Before changing how a page works: who the site is for, and why each page is the way it is |
| `PROGRESS.md` | Narrative history of every work session, ending with the pencils-down note |
| `BRAND_BIBLE.md` / `DESIGN_SYSTEM.md` | Before adding or restyling any visualization |
| `HANDOFF.md` (this file) | Operating, maintaining, or transferring the platform |
