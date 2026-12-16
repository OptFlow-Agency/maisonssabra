# Storefront performance

Run `npm run perf` with Node 24, npm and Chrome installed. npm fetches the pinned Lighthouse CI CLI on first use. The command tests **the public deployment** at https://maisonssabra.vercel.app. Local edits are only measured when you point it at a server running those edits.

```sh
# Baseline on the public site
npm run perf

# Test a public preview of the branch
PERF_URL=https://your-preview.vercel.app npm run perf

# Quick check with one run per route
PERF_RUNS=1 npm run perf
```

Use a public origin with no authentication or redirects. Compare the same routes on the same machine with the same run count. Copy `perf-reports/summary.md` before the next run if you want to compare summaries. The timestamped HTML reports show the request breakdown for each run. The manifest and summary cover only the latest completed audit.

## What fails the check

Lighthouse CI runs three mobile navigation tests each for the homepage, boutique and Azerwal product. The command exits nonzero when a median misses a budget, a route redirects or fails, or results are incomplete. A score of 100 can still fail the transfer budget.

| Metric | Budget |
| --- | ---: |
| Performance score | ≥ 90 |
| First contentful paint | ≤ 1,800 ms |
| Largest contentful paint | ≤ 2,500 ms |
| Total blocking time | ≤ 200 ms |
| Cumulative layout shift | ≤ 0.1 |
| Homepage transfer during navigation | ≤ 700 kB |

Edit `lighthouserc.cjs` to change the budgets or replace a discontinued product. These are lab checks. They do not measure real-user INP, scrolling or checkout interactions.

## GitHub Actions

The workflow runs when Vercel reports a successful Preview deployment with a public `.vercel.app` URL. This lets it test the pull request's deployed changes. It depends on Vercel's GitHub integration posting deployment statuses. Protected previews require a public test deployment. The manual **Storefront performance** workflow tests production.

The job summary shows median values. Download the **lighthouse-mobile** artifact within 14 days for individual reports, including failed budgets. Local reports stay in ignored folders.

## Store API timing

Run `npm run perf:api` to check ten public CRM reads twice each. By default this tests Maison Sabra on the deployed CRM. For another deployment, set `PERF_CRM_URL` to its origin and optionally set `PERF_TENANT` to its store slug. Only GET requests are made.

The table shows the observed Vercel cache state, elapsed time including the response body, and decoded bytes. The first request can already be cached. The command fails on HTTP or JSON errors, an empty catalog, repeat cache hits above 300 ms, or other requests above 1,500 ms. These are initial budgets for local testing. Compare results from the same location.
