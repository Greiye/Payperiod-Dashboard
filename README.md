# Biweekly Spending Dashboard

A React dashboard that breaks bank and credit card spending into two-week pay periods. Each period shows income in (paycheck, other), fixed outflows (rent, card payment, savings, transfers), spending by category, and what's left. There's also a year-to-date view.

![CI](../../actions/workflows/ci.yml/badge.svg)

## Features
- Pay-period list, newest first, with net in/out per period
- Category breakdown with bars, drill-down to line items
- Re-categorize any transaction in place (long-press or click to edit)
- Filter by account: combined, debit or credit
- Year-to-date totals and light/dark theme

## Stack
React 18, Vite, Vitest + Testing Library. No chart library; everything is plain React and inline styles.

## Data
The repo ships **synthetic sample data** (`src/data/sample.js`, randomly generated) so it builds and demos without any real finances.

To use your own data locally, put it in `src/data/local.js` (gitignored, never committed), exporting `TXNS`, `PERIODS_META` and `ALL_CATS` in the same shape as the sample. If you have the original single-file `app.jsx` export:

```bash
npm run extract-data -- path/to/app.jsx
```

The app picks up `local.js` automatically when it exists.

- `TXNS`: `[periodIdx, "mm/dd/yy", description, amount, category, "debit" | "credit"]`
- `PERIODS_META`: `{ idx, start, end, paycheck, otherInc, rent, ccPay, save, zelle }`

## Run
```bash
npm install
npm run dev      # http://localhost:5173
npm test         # schema tests + render smoke test
npm run build    # static build in dist/
```

## CI
GitHub Actions runs `npm ci`, the tests and a production build on every push and pull request.
