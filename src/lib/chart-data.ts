import {
  addDays,
  cycleTimeDays,
  dayNumber,
  eachDay,
  isInProgress,
  isoFromDayNumber,
  itemAgeDays,
  percentile,
  throughputByWeek,
  type WorkItem,
} from "@moatlab/flow-metrics";

/** Everything below is plain arithmetic on the data; the charts only draw these numbers. */

/** Stacking order for the cumulative flow diagram, bottom to top. */
export const FLOW_STATES = ["Done", "Testing", "In Review", "In Progress", "Backlog"] as const;
export type FlowState = (typeof FLOW_STATES)[number];

/** How many weeks the charts show, ending at the chosen week. */
export const CHART_WEEKS = 12;

export function chartRange(asOf: string, weeks = CHART_WEEKS): { start: string; end: string } {
  return { start: addDays(asOf, -(weeks * 7 - 1)), end: asOf };
}

export type CfdSeries = { days: string[]; counts: Record<FlowState, number[]> };

/** Items in each state on each day (stacked, Done accumulates). Items not yet created are left out. */
export function cfdSeries(items: WorkItem[], range: { start: string; end: string }): CfdSeries {
  const days = eachDay(range.start, range.end);
  const first = dayNumber(range.start);
  const last = dayNumber(range.end);
  const counts = Object.fromEntries(FLOW_STATES.map((s) => [s, new Array<number>(days.length).fill(0)])) as Record<FlowState, number[]>;

  for (const item of items) {
    const history = item.state_history;
    history.forEach((entry, i) => {
      const state = entry.state as FlowState;
      if (!(state in counts)) return;
      const from = Math.max(dayNumber(entry.at), first);
      const nextAt = history[i + 1]?.at;
      const to = Math.min(nextAt ? dayNumber(nextAt) - 1 : last, last);
      for (let d = from; d <= to; d++) (counts[state] as number[])[d - first]! += 1;
    });
  }
  return { days, counts };
}

export type ScatterPoint = { day: string; days: number; id: string; team: string };

/** Finished items in the range: when each finished and how long it took. */
export function cycleScatter(items: WorkItem[], range: { start: string; end: string }) {
  const points: ScatterPoint[] = [];
  for (const item of items) {
    if (item.done === null || item.done < range.start || item.done > range.end) continue;
    points.push({ day: item.done, days: cycleTimeDays(item) as number, id: item.id, team: item.team });
  }
  const values = points.map((p) => p.days);
  return { points, p50: percentile(values, 50), p85: percentile(values, 85), p95: percentile(values, 95) };
}

export type AgingPoint = { id: string; team: string; state: string; age: number };

/** Items still open on `asOf`, with their age and current state, and percentile bands from recent finished work. */
export function agingWip(items: WorkItem[], asOf: string, range: { start: string; end: string }) {
  const points: AgingPoint[] = [];
  for (const item of items) {
    if (!isInProgress(item, asOf)) continue;
    const current = [...item.state_history].reverse().find((h) => h.at <= asOf);
    points.push({ id: item.id, team: item.team, state: current?.state ?? "In Progress", age: itemAgeDays(item, asOf) as number });
  }
  const finished = cycleScatter(items, range);
  return { points, p50: finished.p50, p85: finished.p85, p95: finished.p95 };
}

export type WeekCount = { weekStart: string; count: number };

/** Items finished per week, for weeks that have ended by `asOf` (last `weeks` of them). */
export function throughputSeries(items: WorkItem[], weekStarts: string[], asOf: string, weeks = 26): { series: WeekCount[]; mean: number | null } {
  const shown = weekStarts.filter((w) => addDays(w, 6) <= asOf).slice(-weeks);
  const counts = throughputByWeek(items, shown);
  const series = shown.map((weekStart, i) => ({ weekStart, count: counts[i] as number }));
  const mean = series.length ? series.reduce((sum, s) => sum + s.count, 0) / series.length : null;
  return { series, mean };
}

/** Bins two samples into shared buckets for the evidence histogram. */
export function histogram(baseline: number[], recent: number[], bins = 10): { edges: number[]; baseline: number[]; recent: number[] } {
  const all = [...baseline, ...recent];
  if (all.length === 0) return { edges: [], baseline: [], recent: [] };
  const min = Math.min(...all);
  const max = Math.max(...all);
  const width = max === min ? 1 : (max - min) / bins;
  const edges = Array.from({ length: bins + 1 }, (_, i) => min + i * width);
  const bucket = (v: number) => Math.min(bins - 1, Math.floor((v - min) / width));
  const fill = (values: number[]) => {
    const out = new Array<number>(bins).fill(0);
    for (const v of values) out[bucket(v)]! += 1;
    return out;
  };
  return { edges, baseline: fill(baseline), recent: fill(recent) };
}

export { isoFromDayNumber };
