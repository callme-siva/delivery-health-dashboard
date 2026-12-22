# Metrics: definitions, formulas and sources

Everything here is computed by `packages/flow-metrics` (pure TypeScript, no dependencies). AI never computes a number.

## Conventions

- Dates are ISO `YYYY-MM-DD` in UTC. "Days" are whole calendar days.
- **Today** is the data's own `as_of` date (or the Sunday ending the chosen week), never the clock.
- **Windows:** *recent* = the 28 days ending that day; *baseline* = the 56 days before it.
- **Percentile (nearest rank):** sort ascending, rank = ⌈p/100 × n⌉, take `sorted[rank − 1]`. Example for `[15, 20, 35, 40, 50]`: p30 = 20, p50 = 35, p85 = 50. No values → none (never 0).

## Flow metrics

| Metric | Formula |
|---|---|
| Cycle time | `done − started` in days |
| Lead time | `done − created` in days |
| Work item age | `today − started` for items in progress (started on or before the day, not done by it) |
| Work in progress (WIP) | items in progress on a day; averaged over a window |
| Throughput | items finished in each calendar week; averaged over the weeks of a window |
| Time in state | days in a state, summed over every visit (an item sent back from review counts both visits) |
| Flow efficiency | `active ÷ (active + wait)` between started and done, where wait is time in queue states |
| Little's Law | average cycle time = WIP ÷ throughput per day. Valid only for a stable system |

## DORA measures

Names follow [dora.dev/guides/dora-metrics](https://dora.dev/guides/dora-metrics/) (page updated 2026-01-05).

| Measure | Here |
|---|---|
| Deployment frequency | deployments per week in the window |
| Change lead time | **Proxy.** DORA measures commit → production; this data has no commit times, so the median cycle time of finished items stands in, and the UI says so |
| Change fail rate | failed deployments ÷ all deployments |
| Failed deployment recovery time | median days from a failed deployment to its restoration (restored ones only) |
| Deployment rework rate | **Not computed.** It needs deployments linked to incidents |

## Change detection

For each team and metric the engine compares the baseline sample with the recent sample.

| Metric | Sample per period | Compared as | Flagged when | Minimum observations |
|---|---|---|---|---|
| Cycle time | cycle times of items finished in the period | 85th percentile | moves ≥ 25% | 10 |
| Time in review | days in "In Review" of items finished in the period | 85th percentile | moves ≥ 25% | 10 |
| Age of work in progress | ages on the period's last day | 85th percentile | moves ≥ 25% | 10 |
| Throughput | items finished per week | average | moves ≥ 25% | 4 weeks |
| Work in progress | WIP on each day | average | moves ≥ 25% | 20 days |
| Change fail rate | 1 for a failed deployment, else 0 | average | moves ≥ 10 points | 10 deployments |
| Deployment size | changes per deployment | average | moves ≥ 25% | 10 deployments |

- Fewer observations than the minimum → **"Not enough data"**, never a verdict.
- A relative change from zero has no meaningful size, so it is also "Not enough data".
- No machine learning: the rules are fixed and every flagged change shows its numbers.

## Contributing factors (rules, not causes)

Wording is always "may be contributing".

| Rule | Fires when (same team) |
|---|---|
| Review queue | cycle time up **and** time in review up |
| WIP growth | cycle time up **and** work in progress up |
| Larger batches | change fail rate up **and** deployment size up |
| Aging work | age of work in progress up |

Each finding keeps the numbers the rule used (its evidence).
