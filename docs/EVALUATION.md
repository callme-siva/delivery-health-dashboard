# Evaluation

## What is evaluated, and where

| Layer | How | When |
|---|---|---|
| Formulas | Worked examples in `packages/flow-metrics/test/` (an independent implementation reproduced them first) | Every push |
| Detector | Planted patterns must be found in each scenario; Team Delta (control) must show "No change" on every metric; the Nexus Bank review pattern must not appear before week 14 | Every push |
| Data | Committed data equals a fresh `pnpm generate`; Parquet rows rebuild exactly the JSON data | Every push |
| Narratives | Samples cover exactly the engine's findings; the validator rejects invented findings, wrong question counts, banned phrases, missing provenance | Every push |
| UI honesty | KPI values and finding cards equal the engine's output; empty states show no numbers; labels never call offline text AI | Every push (Playwright) |
| Key safety | Key never in storage, cookies, URLs, logs or error text; no request leaves the origin while offline | Every push |
| Accessibility | axe, no serious or critical violations, light and dark | Every push (Playwright) |
| Live AI | Provider call with a real key | **Not run yet** |

## Live evaluation (not run)

When a key is available: `pnpm record-fixtures` records one real narrative per scenario with the provider, model, date and measured telemetry; then run each through the validator and have a reviewer judge faithfulness to the findings JSON. Publish the dated result here, including failures.

| Date | Provider | Model | Scenarios | Validator pass | Notes |
|---|---|---|---|---|---|
| none yet | | | | | |

## Performance (measured, local production build)

See the table in `README.md` and `scripts/measure-performance.mjs`.
