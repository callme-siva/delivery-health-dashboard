# Architecture

## Layers

```text
┌──────────────────────────────────────────────────────────────────┐
│ UI  src/app, src/components                                       │
│     header · KPI strip · what-changed cards · charts · coaching   │
└───────────────┬──────────────────────────────────┬───────────────┘
                │ calls                            │ POST findings + key
┌───────────────▼───────────────┐      ┌───────────▼───────────────┐
│ Domain  packages/flow-metrics │      │ Server  src/app/api/narrate│
│ pure TypeScript, no imports   │      │ provider call, validation  │
│ percentiles · detection ·     │      │ (src/lib/ai)               │
│ factors · KPIs · DORA         │      └────────────────────────────┘
└───────────────▲───────────────┘
                │ rows → ScenarioData
┌───────────────┴───────────────┐
│ Data  src/lib/data            │
│ DuckDB-WASM (worker) · Parquet│
│ CSV import (in the browser)   │
└───────────────────────────────┘
```

- **Domain** (`packages/flow-metrics`) has no dependencies. It never reads the clock: "today" is passed in. It is the only place numbers are computed.
- **Data** loads rows (DuckDB-WASM reads Parquet, or the CSV wizard builds them) and hands plain `ScenarioData` to the domain. Row order is kept, so results are identical to the tests.
- **UI** derives everything from the URL (`scenario`, `team`, `week`, `tab`) plus loaded data; the same link reopens the same view.
- **Server** has one route. It accepts findings and a key, never raw work items, and returns a validated narrative or an error code.

## Deterministic versus AI

| Deterministic (engine) | AI (optional) |
|---|---|
| Every number, percentile, comparison and verdict | A readable brief and tailored questions about findings that already exist |
| Contributing-factor rules and their evidence | Nothing else |
| Validation of the AI answer | Never validates itself |

Labels on every derived block: **Calculated**, **Rule-based**, **Sample (pre-written)**, **AI · model**.

## Key handling

- The key lives in React state for one tab. It is never written to localStorage, sessionStorage, cookies, URLs or logs.
- It travels once per request in the JSON body of `POST /api/narrate` over HTTPS, is used for that call, and is discarded.
- Server logs and error text pass through a redactor that masks key-shaped strings; tests check that responses and logs never contain the key, including when the provider rejects it.
- The app never reads provider keys from environment variables. Only `scripts/record-fixtures.ts` does, for recording samples.

## Messages

Every user-facing message comes from `src/messages/en.json` through `msg(code, vars)`. APIs return codes; the UI renders the catalog text. A test fails if component code copies catalog wording. To add a language, add a file with the same keys and placeholders.

## Decisions

See [docs/adr](adr): DuckDB-WASM with Parquet, ECharts loaded per chart, rules instead of machine learning, optional validated AI.
