# WYY School · JUPAS Programme Selection & Admissions Simulator

Client-side web app for **TWGHs Mrs. Wu York Yu Memorial College** students and teachers.

Students enter predicted HKDSE grades, explore JUPAS programmes, compare weighted scores to 2024–2026 admissions bands (median / LQ / UQ), and draft a shortlist. Teachers update programme records via JSON or CSV.

> **Disclaimer:** Starter admissions figures are **sample / placeholder** data for teaching. Replace with official JUPAS / university publications before counselling. Historical scores are reference only — interviews, banding, and competition affect offers.

## Run locally

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually `http://127.0.0.1:5173`).

```bash
npm run build    # production build to dist/
npm run preview  # preview the production build
```

## Features

- Four chance tiers: Higher / Moderate / Less / Cannot Enter, with a short explanation per programme
- Programme explorer (search + university / discipline / tier filters) and detail pages
- Predicted marks panel (core + CSD + electives), localStorage save, reset, sample profile
- Shortlist / draft banding helper (localStorage)
- Teacher import/export of JSON (full) and CSV (stats & basic fields)

## Data location

| What | Where |
|------|--------|
| Bundled programme dataset | `src/data/programmes.json` |
| Scoring / tier logic | `src/lib/scoring.ts` |
| Browser override after import | `localStorage` key `wyy-jupas-programmes-override` |
| Student marks | `localStorage` key `wyy-jupas-student-profile` |
| Shortlist | `localStorage` key `wyy-jupas-shortlist` |

### Programme JSON shape (summary)

Each programme includes:

- Identity: `jupasCode`, `name`, `university`, `faculty`, `discipline`, `intro`, `highlights`
- `requirements`: CSD flag, core/specific subject cutoffs (with optional alternatives e.g. M1/M2), electives minimum
- `weighting`: `best5` / `best6` / `custom`, scale note, subject multipliers, optional preferred subjects / bonus
- `admissions[]`: years 2024–2026 with `median`, `lq`, `uq`, `intake`, `offers` — use `null` for N/A
- `links`: programme page, university admissions, JUPAS
- `dataNote`: mark placeholders clearly

### Update workflow for teachers

1. In the app, open **Teacher Data** → **Export JSON** (or CSV for stats-only edits).
2. Edit offline. For full requirements/weightings, prefer JSON.
3. **Import** back into the app to verify (stores a browser override).
4. When validated, copy the JSON into `src/data/programmes.json` and redeploy so everyone gets the update.

Missing year metrics must be `null` (JSON) or blank (CSV) so the UI shows **N/A**.

## Tech

- Vite + React + TypeScript
- React Router
- Recharts (admissions trend chart)
- No backend — all client-side

## School

TWGHs Mrs. Wu York Yu Memorial College (WYY School), Hong Kong.
