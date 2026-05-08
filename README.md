# Play Thru Golf FP&A

A static web app for forecasting a no-employee golf simulator business, modeling new store expansion, and comparing valuation outcomes.

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

## Build

```bash
npm run build
```

The production app is generated in `dist/`.

## Share with founders

The app is static and can be hosted on Vercel, Netlify, Cloudflare Pages, or GitHub Pages.

Recommended first deploy:

1. Push this folder to a GitHub repo.
2. Import the repo into Vercel or Netlify.
3. Use `npm run build` as the build command.
4. Use `dist` as the publish directory.

Inside the app, use the share button to copy a scenario link. The assumptions are encoded in the URL hash so each founder can open the same model state from the hosted URL.

## GitHub Pages deploy

GitHub Pages is a good free first deploy if the repo is public.

1. Create a free GitHub account.
2. Create a new public repository, for example `play-thru-fpa`.
3. Push this project to the repository.
4. In GitHub, go to the repo's `Settings` -> `Pages`.
5. Under `Build and deployment`, set `Source` to `GitHub Actions`.
6. Push to `main`. The workflow at `.github/workflows/deploy.yml` will build the app and publish `dist`.

The live link will usually be:

```text
https://YOUR-GITHUB-USERNAME.github.io/REPO-NAME/
```

If you use a private repo, check your GitHub plan because GitHub Free supports Pages for public repositories.

## Model areas

- Operating forecast for the current Brooklyn location.
- QuickBooks actuals import for income statement and balance sheet CSV/TSV exports.
- Monthly actuals, projected income statement, projected balance sheet, and cash balance spreadsheet views.
- Spreadsheet period controls for 12/24/36 months and monthly, quarterly, or annual grouping.
- Location-by-location simulator planning, rent, buildout, opening timing, and mature occupancy.
- Location-by-location monthly expense overrides for rent, utilities, insurance, software, maintenance, cleaning, marketing, and other opex.
- Expansion timing and new store unit economics.
- Scenario comparison across no expansion, measured expansion, and faster rollout.
- DCF valuation and final-year EBITDA multiple valuation.
- Browser save, JSON export, JSON import, and scenario links.

## QuickBooks exports

Export the income statement and balance sheet from QuickBooks as CSV or TSV, then upload each file from the Actuals tab. Excel upload is intentionally not enabled yet because the common browser-side parser currently has unresolved security advisories; CSV/TSV keeps the hosted app simpler and safer.

Income statement actuals populate monthly actual rows and summary charts. Balance sheet actuals populate monthly balance sheet actuals, and the latest imported cash balance is used as the model's opening cash balance so projected monthly cash starts from the real bank position.
