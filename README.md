# 2027 D.C. rodent 311 request estimator

One-screen React + TypeScript + Vite dashboard for the BUSI 718D team project. It reproduces the
**Calculator** tab of the "2027 D.C. Rodent Request Calculator" Google Sheet.

- `src/forecast.ts`: the standalone forecast function (`forecastRequests`), commented cell by cell
  against the workbook formulas.
- `src/baselineData.ts`: the 84-row `Historical Baseline` table (month × weekday sums and weights),
  copied at full precision.
- `src/forecast.test.ts`: checks against the workbook's own computed cells.

## Run locally

Requires Node 20 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # workbook checks (Vitest)
npm run build      # static site in dist/
npm run preview    # serve the built site
```

For the presentation, open it full screen (Ctrl+Cmd+F on a Mac, F11 on Windows). The layout fits a
1366×768 screen; at 1920×1080 the type scales up.

## Deploy (pick one)

The build is a plain static site in `dist/` with relative asset paths, so it works at a domain root
or a GitHub Pages subpath with no config changes.

**Vercel**
1. Push this folder to a GitHub repo (private is fine).
2. On vercel.com choose *Add New → Project*, import the repo. Vercel detects Vite:
   build command `npm run build`, output directory `dist`.
3. Deploy. Or from this folder: `npx vercel` then `npx vercel --prod`.

**GitHub Pages**
1. Push this folder to a GitHub repo.
2. In the repo, *Settings → Pages → Build and deployment → Source: GitHub Actions*.
3. The included workflow `.github/workflows/deploy.yml` builds and publishes on every push to
   `main`. The site appears at `https://<user>.github.io/<repo>/`. (GitHub Pages on a private repo
   needs a paid plan; otherwise make the repo public or use Vercel.)

## Model

```
Estimate = ROUND( MAX(0, [ B(month, weekday) + 0.36378 × (High − H̄(month, weekday)) ] × (1 + g) ) )
```

- `B`: weighted average of daily requests on matching month and weekday, Jan. 2020–Nov. 2026,
  scaled to 2026 Jan.–Nov. volume, weights 1 (2020) to 7 (2026); December uses 2020–25.
- `H̄`: weighted average daily high on those same days (the "typical high").
- `0.36378` = pilot temperature effect of 3.6378 requests per 10°F (`Calculator!C21`).
- `g`: assumed demand change from 2026. Leaving the temperature at typical gives no weather adjustment.
