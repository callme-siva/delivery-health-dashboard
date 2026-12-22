import type { MetricId } from "@moatlab/flow-metrics";
import { addDays } from "@moatlab/flow-metrics";
import { METRIC_META } from "./metrics-meta";

export function formatNumber(value: number, digits = 1): string {
  return value.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: digits });
}

function withDays(value: number): string {
  const text = formatNumber(value, 1);
  return `${text} ${text === "1" ? "day" : "days"}`;
}

/** A metric value with its unit, in plain language. Missing → an em dash, never a zero. */
export function formatMetric(metric: MetricId, value: number | null): string {
  if (value === null) return "—";
  switch (METRIC_META[metric].kind) {
    case "days":
      return withDays(value);
    case "percent":
      return `${formatNumber(value * 100, 0)}%`;
    case "count":
      return formatNumber(value, 1);
  }
}

export function formatDays(value: number | null): string {
  return value === null ? "—" : withDays(value);
}

export function formatPercent(value: number | null): string {
  return value === null ? "—" : `${formatNumber(value * 100, 0)}%`;
}

/** "+31%" / "−12%" relative to `before`; null when there is nothing to compare. */
export function formatRelativeChange(before: number | null, after: number | null): string | null {
  if (before === null || after === null || before === 0) return null;
  const pct = ((after - before) / before) * 100;
  const rounded = Math.round(Math.abs(pct));
  if (rounded === 0) return "0%";
  return `${pct > 0 ? "+" : "−"}${rounded}%`;
}

/** Percentage-point change for rates, e.g. "+17 pts". */
export function formatPointChange(before: number | null, after: number | null): string | null {
  if (before === null || after === null) return null;
  const pts = Math.round((after - before) * 100);
  return `${pts > 0 ? "+" : pts < 0 ? "−" : ""}${Math.abs(pts)} pts`;
}

/** The Sunday that ends week `week` (1-based) of a dataset. */
export function asOfForWeek(weeks: string[], week: number): string {
  const monday = weeks[Math.min(Math.max(week, 1), weeks.length) - 1] ?? weeks[weeks.length - 1] ?? "";
  return addDays(monday, 6);
}

export function weekRangeLabel(weeks: string[], week: number): string {
  const monday = weeks[Math.min(Math.max(week, 1), weeks.length) - 1] ?? "";
  return `${monday} to ${addDays(monday, 6)}`;
}
