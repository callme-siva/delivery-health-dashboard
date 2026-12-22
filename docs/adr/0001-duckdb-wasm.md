# ADR-0001: DuckDB-WASM with Parquet seed files, self-hosted

## Status
Accepted

## Date
2026-10-06

## Context & Problem Statement
The app must run with no backend and no key, load data quickly, and later accept a person's own export. We want real SQL over columnar data in the browser, and a test that proves nothing leaves the app's origin.

## Decision Drivers
- No server to run, pay for or secure
- Fast first render (target under 2.5 s)
- Nothing fetched from another origin while offline
- Reuse of the same data for tests, docs and the browser

## Considered Options
1. **Plain JSON loaded in the browser.** Simple, but the seed would be about 1 MB per scenario and there would be no SQL.
2. **DuckDB-WASM reading Parquet.** Compact files, real SQL, and the same engine could later read a person's CSV.
3. **SQLite-WASM.** Mature, but row-oriented and without Parquet support.

## Decision Outcome
Chosen: **DuckDB-WASM reading Parquet**. The generator writes JSON (for tests and docs) and Parquet (about 80 kB per scenario) from the same data, and a unit test proves the browser rebuilds exactly what the generator wrote.

### Positive Consequences
- First data on screen in about 1 s locally, with the engine started in a worker
- One query layer for samples and, later, imported files

### Negative Consequences / Trade-offs
- The WASM engine is about 36 MB. It is fetched at run time, not part of the JavaScript bundle, and is compressed on Vercel.
- Parquet is a DuckDB *extension*, and by default DuckDB-WASM downloads extensions from extensions.duckdb.org. The offline E2E test caught this. The build script now downloads the extension once and serves it from `/duckdb/extensions`, and the app installs it from there. The extension version must match the bundled DuckDB version (pinned in `scripts/copy-duckdb.mjs`); a mismatch makes the offline test fail.
- The DuckDB-WASM release tagged `latest` is a development build, so the version is pinned exactly.

## Rules it keeps
- **Deterministic vs AI Boundary:** DuckDB only loads rows; the metrics engine computes every number.
- **Key & Data Safety:** an uploaded CSV is parsed in the browser and never sent anywhere.
- **Tests:** acceptance tests assert no request leaves the origin.
