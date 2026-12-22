# ADR-0003: Fixed rules, not machine learning, for change detection

## Status
Accepted

## Date
2026-10-06

## Context & Problem Statement
The app has to say when delivery changed and why it might have. Each team has dozens of observations per period, not thousands.

## Considered Options
1. **Statistical tests or ML anomaly detection.** More sensitive in theory, but hard to explain to a non-statistician and unreliable on small samples.
2. **Fixed thresholds with minimum sample sizes.** A change is flagged when a statistic moves by at least a set share and each period has enough observations. Contributing factors come from four explicit rules.

## Decision Outcome
Chosen: **fixed rules** (see docs/METRICS.md). They can be explained in one sentence, tested with planted patterns and a control team, and they show "Not enough data" instead of guessing.

### Trade-offs
- Thresholds are blunt and do not adapt to a team's usual variation.
- The factor rules suggest what *may* be contributing; they cannot establish a cause, and the wording says so.

## Rules it keeps
- **Deterministic vs AI Boundary:** detection and factors are deterministic; AI only writes words about findings that already exist.
- **Tests:** acceptance tests require the planted patterns to be found and the control team to be quiet.
