# ADR-0002: ECharts, modular and loaded per chart

## Status
Accepted

## Date
2026-10-06

## Context & Problem Statement
Four chart types are needed (stacked area, two scatter plots, bars with reference lines) within a first-load budget of 200 kB of JavaScript.

## Considered Options
1. **ECharts, modular import.** Rich chart types and reference lines; only the used parts are bundled.
2. **visx.** Smaller and more flexible, but every axis, mark line and tooltip would be hand-built.
3. **Plain SVG.** Lightest, but a lot of work for scatter plots with hundreds of points.

## Decision Outcome
Chosen: **ECharts with `echarts/core`** and only the line, scatter, bar, grid, tooltip, legend, mark-line, mark-area and canvas modules. The library is loaded with a dynamic import after the page renders, so the home page's first-load JavaScript stays small (191 kB in the build of 2026-12-22).

### Trade-offs
- Canvas output cannot be read by a screen reader, so every chart has an accessible name and a "View as table" button that shows the same numbers.
- Theme colours are read from the CSS tokens when a chart is drawn, so charts follow light and dark mode.

## Rules it keeps
- **Deterministic vs AI Boundary:** charts only draw numbers prepared by pure functions in `src/lib/chart-data.ts`, which are unit-tested.
- **Tests:** axe runs on the page in both themes.
