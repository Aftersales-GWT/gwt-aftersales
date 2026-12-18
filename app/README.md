# GWT After Sales Review — React app

React + TypeScript rebuild of the After Sales Progress Review dashboard. The data comes live from the same four Google Sheets as the original `index.html`.

## Run

```bash
npm install
npm run dev      # local dev server
npm run build    # production build → dist/
npm run preview  # serve dist/ locally
```

## Publish to GitHub Pages

The site is served from the repository root on `main`. To publish changes:

```bash
npm run publish-site   # builds, then copies dist/ into the repo root
git add -A .. && git commit -m "Publish site" && git push
```

The previous single-file dashboard is kept at `legacy.html`.
The restricted Action Centre link works as before: `index.html?view=action`.

## Layout

| Folder | What it holds |
|---|---|
| `src/lib/` | Types, CSV and date parsing, sheet URLs (`sources.ts`), row loaders, number formatting |
| `src/store/` | Loaded data (`data.ts`) and per-page filters, kept for the browser session (`filters.ts`) |
| `src/calc/` | All the numbers: one pure function per page, no UI |
| `src/components/` | App shell, UI controls, charts |
| `src/pages/` | The 18 pages |
| `src/export/ppt.ts` | PowerPoint export (uses the current filters) |

## Sheet rules

The app does not work around sheet mistakes. If a required header is missing or renamed (e.g. Sales → `Project`), a yellow banner names the sheet and the column; fix it in the sheet.
