# Synthetic data

All data here is **synthetic**. Teams are `Team Alpha` to `Team Echo`; organisations are the canonical archetypes Nexus Bank, Apex FinTech and AeroLogistics. No real people, clients or systems.

`pnpm generate` rebuilds `public/data/` from `scripts/generate.ts` with a fixed seed (`20261006`). The same command always produces the same files, and `tests/acceptance/data-and-findings.test.ts` fails if a committed file differs from a fresh run. Never edit the data by hand.

| File | Used by |
|---|---|
| `public/data/<scenario>.json` | tests and docs |
| `public/data/<scenario>.parquet` | work items, loaded by DuckDB-WASM in the browser |
| `public/data/<scenario>.deployments.parquet` | deployments, loaded the same way |

## Shape

26 weeks, with "today" fixed at `2026-06-28` (the Sunday ending week 26; week 1 starts Monday 2025-12-29). Work starts from mid-September 2025 so the earliest windows have data.

- **Work items:** `id, team, type, created, started, done, blocked_days, state_history[]`. States run `Backlog → In Progress → In Review → Testing → Done`; about one in six items is sent back from review once.
- **Deployments:** `deploy_at, change_ids[], failed, restored_at`. Change IDs are synthetic labels.
- Each team starts 12 items a week and deploys 5 times a week.

## Planted patterns

Each scenario plants one pattern in **Team Alpha**. **Team Delta is the control team in every scenario**: its behaviour never changes, and the detector must report "no significant change" for it on every metric. The other teams are stable too.

| Scenario | Starts | Pattern |
|---|---|---|
| Nexus Bank | week 14 | Time in review climbs by about 1.5 days for every week after week 13, so cycle time and work in progress grow with it. |
| Apex FinTech | week 21 | A step change in release size: deployments carry about 5 changes instead of about 2, and about 30% fail instead of about 8%. |
| AeroLogistics | week 18 | A third of the work waits 30–70 days in Testing (manual regression), so items in progress get older and more of them pile up. |

## What the detector flags (default windows)

The engine compares the last 28 days with the 56 days before. Run `pnpm exec tsx scripts/print-findings.ts` to print what it finds at the committed seed:

- Nexus Bank, Team Alpha: cycle time (85th percentile), time in review (85th percentile), work in progress.
- Apex FinTech, Team Alpha: change failure rate, batch size.
- AeroLogistics, Team Alpha: cycle time, item age (85th percentile), work in progress.

## Why unchanged teams are so regular

Items walk through fixed, shuffled lists of durations (24 items long, 12 started per week), so an unchanged team repeats the same pattern every two weeks. That is deliberate: it keeps the control team free of false alarms at every point in time, so a reader can trust that a flagged change comes from the planted pattern and not from noise. Real data is noisier; the detector therefore also reports "not enough data" when a sample is too small.
