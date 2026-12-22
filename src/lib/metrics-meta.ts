import type { Check, MetricId } from "@moatlab/flow-metrics";

export type MetricKind = "days" | "count" | "percent";

export type MetricMeta = {
  /** Plain-language title. Never show the internal id to users. */
  title: string;
  kind: MetricKind;
  /** The direction that is bad for delivery. */
  worse: "up" | "down";
  /** One-line definition for tooltips. */
  what: string;
  /** How the number is built, shown in the evidence panel. */
  formula: string;
  /** How a change is judged. */
  rule: string;
};

export const METRIC_META: Record<MetricId, MetricMeta> = {
  cycle_time_p85: {
    title: "Cycle time (85th percentile)",
    kind: "days",
    worse: "up",
    what: "Days from start to done. Eighty-five percent of finished items took this long or less.",
    formula:
      "For every item finished in the period: the days from the day work started to the day it was done. Sorted from shortest to longest, we read the value at the 85th place out of every 100 (nearest-rank method).",
    rule: "Flagged when the 85th percentile moves by 25% or more and each period has at least 10 finished items.",
  },
  time_in_review_p85: {
    title: "Time in review (85th percentile)",
    kind: "days",
    worse: "up",
    what: "Days an item spends waiting in review. Eighty-five percent of finished items waited this long or less.",
    formula:
      "For every item finished in the period: the total days it spent in the 'In Review' state, adding up every visit. We read the 85th percentile (nearest-rank method).",
    rule: "Flagged when the 85th percentile moves by 25% or more and each period has at least 10 finished items.",
  },
  item_age_p85: {
    title: "Age of work in progress (85th percentile)",
    kind: "days",
    worse: "up",
    what: "How long items that are still open have been open. Eighty-five percent are this old or younger.",
    formula:
      "On the last day of the period, for every item in progress: the days since it started. We read the 85th percentile (nearest-rank method).",
    rule: "Flagged when the 85th percentile moves by 25% or more and each period has at least 10 items in progress.",
  },
  throughput: {
    title: "Throughput (items finished per week)",
    kind: "count",
    worse: "down",
    what: "How many items the team finishes in a week, on average.",
    formula:
      "Items finished in each calendar week of the period (4 recent weeks, 8 earlier weeks), compared as averages.",
    rule: "Flagged when the average moves by 25% or more and each period covers at least 4 weeks.",
  },
  wip: {
    title: "Work in progress (average items open)",
    kind: "count",
    worse: "up",
    what: "How many items are open at the same time, on average.",
    formula: "Items started and not yet done on each day of the period, compared as daily averages.",
    rule: "Flagged when the average moves by 25% or more and each period has at least 20 days of data.",
  },
  change_failure_rate: {
    title: "Change fail rate",
    kind: "percent",
    worse: "up",
    what: "The share of deployments that failed and needed a fix or a rollback.",
    formula: "Failed deployments divided by all deployments in the period.",
    rule: "Flagged when the rate moves by 10 percentage points or more and each period has at least 10 deployments.",
  },
  batch_size: {
    title: "Deployment size (changes per deployment)",
    kind: "count",
    worse: "up",
    what: "How many changes go out together in one deployment, on average.",
    formula: "Changes included in each deployment in the period, compared as averages.",
    rule: "Flagged when the average moves by 25% or more and each period has at least 10 deployments.",
  },
};

export type Judgement = "worse" | "better" | "none";

/** Is a move in this direction good or bad for delivery? */
export function judge(metric: MetricId, direction: Check["direction"]): Judgement {
  if (!direction) return "none";
  return direction === METRIC_META[metric].worse ? "worse" : "better";
}
