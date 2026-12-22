# Limitations

## Data
- **All sample data is synthetic.** It has planted patterns and an unusually regular control team (see `data/README.md`). Real data is noisier, so expect more "Not enough data" and fewer clear findings.
- **CSV import** needs at least a started date and a done date per item. It has no deployment data, so DORA measures and change fail rate are not shown for your own file. Readable dates: `2026-03-05`, `2026/03/05`, `05/Mar/26 2:14 PM` (Jira) and numeric dates such as `05/03/2026`. For numeric dates the app works out from your file whether the day or the month comes first, and asks you to check when it can't tell. Rows with other dates are listed as skipped.
- **Jira has no "started" date by default.** Add a start-date field to your export, or map the column that holds it.
- **Files over 20 MB** are refused
- **Work-item state history** from an import is only Backlog → In Progress → Done, so time in review is not available for imported files.

## Metrics
- **Change lead time is a proxy** (median cycle time), because there are no commit times. DORA's definition runs from commit to production.
- **Deployment rework rate**, DORA's fifth measure, is not computed: it needs deployments linked to incidents.
- **Thresholds are fixed** (25%, or 10 points; minimum sample sizes). They do not adapt to a team's own variation, and no uncertainty interval is shown.
- **Little's Law** holds only for a stable system; the panel is an estimate, not a forecast.
- **Contributing factors** come from four fixed rules. They suggest what may be worth discussing; they cannot establish a cause.

## AI
- AI is optional and only writes about findings the engine produced. A validator discards answers that don't pass, so some model answers are never shown.
- **No live results are published.** Mocked-provider tests prove the plumbing; a real run needs a key.
- **Ollama** works only when you run the app on your own computer, not on the hosted demo.
- A provider's rate limits and availability apply to your key.

## Browser and hosting
- DuckDB-WASM needs a current browser with WebAssembly exception handling (recent Chrome, Edge, Firefox or Safari). If it can't start, the app says so and offers a retry.
- The first visit downloads about 36 MB for the in-browser database (compressed in transit on Vercel); later visits use the cache.
- The `/api/narrate` route runs on the server; on serverless hosting a request is limited to the platform's maximum duration (the route allows 60 s for the provider).
