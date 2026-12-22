# Handoff Guide — Operating & Transferring the Cincinnati Civic Data Platform

> **Audience:** the next maintainer — UC College of Nursing staff, a student developer, or any
> steward taking over from the original author. This is the *operational* companion to the
> developer docs. Read `README.md` for setup, `Claude.md` for architecture, and the live
> **Methodology & Limits** tab for data caveats.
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
`vercel.json`. (`worker/` holds an optional, undeployed click counter; see `worker/README.md`.)

---

## 2. License (decided December 2026)

The code is under the MIT License (`LICENSE`) and the site's written content under CC BY 4.0
(`LICENSE-CONTENT.md`). A university or anyone else may fork, redistribute and build on it,
keeping the copyright notice and crediting the text. The data belongs to its publishers; each
source's terms apply.

**The author is looking for someone to take the project over.** The site says so on the
Methodology & Limits page; offers arrive as GitHub issues.

---

## 3. Accounts & credentials to transfer

Every external dependency, who holds it today, and what happens if it lapses:

| Item | Held by | Cost | If it lapses |
|------|---------|------|--------------|
| GitHub repo `chanfriendly/cincinnati-civic-data` | Christian Glass (personal) | Free | Transfer to an org account for institutional continuity |
| Vercel project (hosting + `*.vercel.app` domain + env vars) | Personal Vercel account | Free tier | Site goes down. Transfer the project or redeploy from repo (15 min) — or migrate to the institution's preferred host (§1) |
| Domain `cincycivicdata.org` (registered through Vercel, DNS run by Vercel; the bare domain redirects to `www`) | Personal Vercel account | About $11 a year, auto-renew on; first renewal December 2027 | The address stops working and could be bought by someone else; the site still answers at cincinnati-civic-data.vercel.app. Transfer it with the Vercel project, or move it to another registrar |
| `VITE_GEOCODING_API_KEY` (Mapbox) | Personal Mapbox account | Free tier (generous) | Address Lookup and Owner Search stop working |
| `VITE_CARTO_BASEMAPS_KEY` (CARTO) | Free CARTO basemaps key | Free | Maps fall back to OpenStreetMap's busier standard tiles |
| `VITE_OHGO_API_KEY` (Ohio ODOT, optional) | Personal registration | Free | The traffic card is hidden |
| `CENSUS_API_KEY` (GitHub Actions secret only; the website doesn't use it) | Personal registration | Free | Monthly Census rebuilds fail (the site keeps serving the last-built files) |
| GitHub setting "Allow GitHub Actions to create and approve pull requests" | Repository settings | — | The monthly refresh builds data but can't open its pull request (`MAINTENANCE.md` §0) |
| Google Form `forms.gle/sMHyvc4Hu8FMwARE8` + response Sheet | Personal Google account | Free | Community corrections stop arriving. Re-create the form and update `GOOGLE_FORM_URL` in `src/tabs/Limitations/index.tsx` |

**Transfer checklist:** move the repo to an org → connect Vercel to the new repo location and
re-enter the `VITE_` variables (and `VITE_SITE_URL` if the address changes) → re-register the
free keys (Mapbox, CARTO, OHGO, Census) under an institutional email and restrict the Mapbox token to
the site's domain → re-create the Google Form under an institutional account and update the
one constant → add `CENSUS_API_KEY` as an Actions secret in the new repo and turn on the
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
- Click through each tab on the live site with the browser console open. The realistic
  failures are silent upstream changes — see §5.
- Check that the City-data charts (crime, permits, police, revenue) show recent dates. The
  use-of-force section says it is unavailable while the City's file has no usable records, and
  shows a notice when the file is more than 45 days old.

### Annually (~2 hours)
- **After city elections (odd years, next: Nov 2027):** update
  `public/data/cincinnati_council.json` by hand from cincinnati-oh.gov.
- Spot-check `public/data/cincinnati_orgs.json`: contacts change and organizations close.
  (Community council details come live from the City's directory.)
- Review the data-vintages table in `src/tabs/Limitations/index.tsx` (`VINTAGE_ROWS`) —
  when the monthly action pulls a new ACS/PLACES/HMDA year, the table's vintage strings
  need a matching manual bump.
- Check whether Cincinnati's income tax rate changed (would require a council vote +
  referendum — it will be news) → `public/data/cincinnati_tax_rate_history.json`.

---

## 5. What breaks first (fragility ranking)

1. **CAGIS/ArcGIS layer removals** — has already happened once (parks layer 34 silently
   deleted, HTTP 400s in production). Symptom: a card in Address Lookup errors. Fix: find
   the replacement layer on CAGIS Open Data, update the layer index and field names in
   `src/utils/api.ts`. See CHANGELOG for the worked example.
2. **City dataset changes** — the City renames fields and retires datasets. In June 2026 it
   replaced every Police Department dataset the site used; the site was updated in December
   2026 (`MAINTENANCE.md` §4.3). The current dataset IDs are in `README.md` and `Claude.md`.
3. **Upstream gaps the site already discloses:** EPA's EJScreen tool (offline since February
   2025; the site uses AirToxScreen 2019, and EPA has since published 2020); the Legistar
   API (the City never opened it); the use-of-force dataset (cut to 7 undated records on
   8 December 2026).

---

## 6. Files that only a human can update

These are hand-curated — no script rebuilds them:

| File | What it is | Update trigger |
|------|-----------|----------------|
| `public/data/cincinnati_council.json` | 9 council members + contacts | Elections, resignations |
| `public/data/cincinnati_orgs.json` | 19 civic orgs directory | Annual spot-check |
| `public/data/cincinnati_tax_rate_history.json` | Verified tax rates only — **never add a rate without a primary-source ordinance citation** | Council vote + referendum |
| `public/data/regional_young_stroke.json` | Regional stroke rates by age, from a UC-led study | New study period published (about every 5 years) |
| `src/tabs/Limitations/index.tsx` → `VINTAGE_ROWS` | Public data-vintages table | When data vintages roll |
| `src/tabs/Roadmap/index.tsx` → `SECTIONS` | Public "Future Work" ideas (only unbuilt ideas appear) | Remove an idea once it is built or dropped |

---

## 7. Notes for the UC College of Nursing specifically

- There is **no formal partnership** — faculty confirmed they will use the tool as-is.
- Student-facing guidance (what the site can and can't do for a community health
  assessment, model-based-estimate caveats, and how to cite) lives on the live site:
  **Methodology & Limits → "For students & researchers."** Point students there first.
- The assessment dimensions the platform deliberately does *not* cover — neighborhood
  history, values and beliefs, resident perceptions — require student fieldwork. The
  Community & Civic section of each Neighborhood Profile lists community council contacts
  as fieldwork entry points.
- Composite scores (Map & Compare, the Displacement Index) are percentile ranks among
  Cincinnati's 50 neighborhoods; in Map & Compare the user chooses the measures and weights.
  They are transparent and reproducible, but **not validated instruments**. Students should
  cite the underlying measures, not the ranks.
- The community-corrections Google Form currently routes to the original author's Google
  account (§3) — re-point it if the college wants to receive those reports.

---

## 8. Known open items at handoff

| Item | Status |
|------|--------|
| LICENSE | MIT (code) and CC BY 4.0 (text), see §2 |
| Spanish translations | Machine-generated and incomplete; the language switch is hidden until a native speaker reviews it |
| Mobile QA | Phone layouts fixed and checked in December 2026; recheck after major changes |
| AI features | **Removed Jul 2026** (no funding/maintainer). Code + prompts preserved in git history (CHANGELOG Session 36). Restore only with: sustained API funding, a named output-quality reviewer, and visible AI-generated disclosures — see the public Roadmap entry |
| Hosting | Vercel is interim (§1) — long-term home is the adopting institution's decision |
| Eviction data | Blocked — needs a data partner (Legal Aid Society); do not build without tract-level data |
| Air toxics | Site uses EPA AirToxScreen 2019; EPA has published 2020 at census-block level. Switching is a method change (`scripts/build_ejscreen.py`) |
| Refresh workflow setting | Must be turned on once (`MAINTENANCE.md` §0) |

---

## 9. Documentation map

| File | Read it when |
|------|--------------|
| `README.md` | Setting up, deploying, API keys |
| `MAINTENANCE.md` | **Actually doing the maintenance** — refresh PR review, per-dataset rebuild commands and cadences, troubleshooting |
| `Claude.md` | Instructions for AI coding sessions: architecture, dataset IDs, critical patterns |
| `CHANGELOG.md` | Before touching anything — failures, dead ends, design decisions |
| `PROGRESS.md` | Narrative history of every work session, ending with the pencils-down note |
| `BRAND_BIBLE.md` / `DESIGN_SYSTEM.md` | Before adding or restyling any visualization |
| `HANDOFF.md` (this file) | Operating, maintaining, or transferring the platform |
