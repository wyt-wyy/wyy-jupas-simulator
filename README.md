# WYY School · JUPAS Programme Selection & Admissions Simulator

Client-side web app for **TWGHs Mrs. Wu York Yu Memorial College** students and teachers.

Students enter predicted HKDSE grades, explore JUPAS programmes, compare weighted scores to **2016–2025 JUPAS AF** admissions bands (median / LQ / UQ), and draft a shortlist. Chance tiers use **AF 2025 only** (falling back to the latest year with stats). Teachers maintain programme records via repo JSON/CSV — not a student-facing Teacher Data page.

> **Disclaimer:** Admissions figures are extracted from official JUPAS Admissions Scores PDFs (AF 2016–2025) for school counselling. Official JUPAS / institution websites prevail. Historical scores are reference only — interviews, banding, and competition affect offers. Requirements and weightings in the dataset are editable counselling defaults unless teachers replace them.

## Run locally

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually `http://127.0.0.1:5173`).

```bash
npm run build
npm run preview
```

## Features

- Four chance tiers with explanations + % vs AF median on explorer cards
- Programme explorer (search, university/discipline filters, clickable tier chips with counts)
- Detail pages: requirements fail flags, weighting, 2016–2025 chart/table + subject levels, official links
- Predicted marks: sample profile, level presets (all 5*/5/4), live Best 5, localStorage
- Shortlist / draft banding helper
- In-app **How tiers work** guide (tiers = latest AF year / prefer 2025)
- Dataset maintainability via repo scripts + JSON/CSV (no student Teacher Data UI)

## Data

| What | Where |
|------|--------|
| Programme dataset | `src/data/programmes.json` (~435 programmes from AF PDFs) |
| Programme intros cache | `src/data/programme_intros.json` (JUPAS pages + templates) |
| Raw extract helper | `src/data/extracted_af.json`, `scripts/extract_af_pdfs.py` |
| Scoring / tiers | `src/lib/scoring.ts` (tier vs latest AF year only) |
| Import/export helpers | `src/lib/importExport.ts` (repo/docs workflow) |


### Per-subject AF grade levels

Where JUPAS AF PDFs publish them (notably **CityU (≤2023)**, **HKBU**, **Lingnan**, **CUHK**), each `admissions[]` year may include `subjectLevels[]`:

```json
{ "subject": "English Language", "median": "3", "lq": "3", "uq": null }
```

Programme detail shows a per-year subject table (N/A when missing). Re-extract with `scripts/extract_subject_levels.py` after refreshing `/tmp/jupas-af/af_YYYY.txt`.

### Years

UI and CSV columns use **2016–2025** (matching the uploaded AF PDFs). Missing metrics are `null` → **N/A**.

### Re-extract from PDFs

1. Place AF text dumps or update paths in `scripts/extract_af_pdfs.py`.
2. `python3 scripts/extract_af_pdfs.py` (expects `/tmp/jupas-af/af_YYYY.txt`).
3. Rebuild `programmes.json` with the project rebuild snippet / teacher workflow.
4. `python3 scripts/rebuild_programmes.py`
5. Spot-check key JS-codes (e.g. JS1017) against the PDF before counselling use.

## Tech

Vite + React + TypeScript + React Router + Recharts. No backend.
