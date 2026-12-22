import { addDays, dayNumber, diffDays, eachDay } from "./dates";
import { detectChange, type DetectOptions } from "./detect";
import {
  changeFailureRate,
  cycleTimeDays,
  isInProgress,
  itemAgeDays,
  recoveryTimeDays,
  throughputByWeek,
  timeInStateDays,
  wipOnDay,
} from "./measures";
import { mean, percentile } from "./stats";
import type {
  Analysis,
  Check,
  DateWindow,
  Deployment,
  Factor,
  Finding,
  KpiSummary,
  MetricId,
  ScenarioData,
  WorkItem,
} from "./types";

/** Order matters: checks are listed team by team in this order. */
export const METRICS: MetricId[] = [
  "cycle_time_p85",
  "time_in_review_p85",
  "item_age_p85",
  "throughput",
  "wip",
  "change_failure_rate",
  "batch_size",
];

/** How each metric is compared. Rates and sizes use means; durations use the 85th percentile. */
export const METRIC_RULES: Record<MetricId, DetectOptions> = {
  cycle_time_p85: { stat: "p85", minN: 10 },
  time_in_review_p85: { stat: "p85", minN: 10 },
  item_age_p85: { stat: "p85", minN: 10 },
  throughput: { stat: "mean", minN: 4 },
  wip: { stat: "mean", minN: 20 },
  change_failure_rate: { stat: "mean", minN: 10, threshold: 0.1, mode: "absolute" },
  batch_size: { stat: "mean", minN: 10 },
};

export const RECENT_DAYS = 28;
export const BASELINE_DAYS = 56;
export const REVIEW_STATE = "In Review";

export function teamSlug(team: string): string {
  return team.toLowerCase().replace(/\s+/g, "-");
}

/** Recent = the 28 days ending at asOf (inclusive); baseline = the 56 days before that. */
export function analysisWindows(asOf: string): { recent: DateWindow; baseline: DateWindow } {
  return {
    recent: { start: addDays(asOf, -(RECENT_DAYS - 1)), end: asOf },
    baseline: { start: addDays(asOf, -(RECENT_DAYS + BASELINE_DAYS - 1)), end: addDays(asOf, -RECENT_DAYS) },
  };
}

function doneIn(items: WorkItem[], w: DateWindow): WorkItem[] {
  return items.filter((i) => i.done !== null && i.done >= w.start && i.done <= w.end);
}

function deploysIn(deploys: Deployment[], w: DateWindow): Deployment[] {
  return deploys.filter((d) => d.deploy_at >= w.start && d.deploy_at <= w.end);
}

function forTeam<T extends { team: string }>(rows: T[], team?: string): T[] {
  return team ? rows.filter((r) => r.team === team) : rows;
}

/** The raw numbers a metric is computed from, for one window. */
export function windowSample(data: ScenarioData, team: string | undefined, metric: MetricId, w: DateWindow): number[] {
  const items = forTeam(data.items, team);
  switch (metric) {
    case "cycle_time_p85":
      return doneIn(items, w).map((i) => cycleTimeDays(i) as number);
    case "time_in_review_p85":
      return doneIn(items, w).map((i) => timeInStateDays(i, REVIEW_STATE));
    case "item_age_p85":
      return items.filter((i) => isInProgress(i, w.end)).map((i) => itemAgeDays(i, w.end) as number);
    case "throughput": {
      const weeks = Math.round((dayNumber(w.end) - dayNumber(w.start) + 1) / 7);
      return throughputByWeek(items, Array.from({ length: weeks }, (_, k) => addDays(w.start, k * 7)));
    }
    case "wip":
      return eachDay(w.start, w.end).map((d) => wipOnDay(items, d));
    case "change_failure_rate":
      return deploysIn(forTeam(data.deployments, team), w).map((d) => (d.failed ? 1 : 0));
    case "batch_size":
      return deploysIn(forTeam(data.deployments, team), w).map((d) => d.change_ids.length);
  }
}

/** Baseline and recent samples for a metric, plus the windows they cover. */
export function metricSamples(data: ScenarioData, team: string | undefined, metric: MetricId, asOf = data.as_of) {
  const { recent, baseline } = analysisWindows(asOf);
  return {
    windows: { recent, baseline },
    baseline: windowSample(data, team, metric, baseline),
    recent: windowSample(data, team, metric, recent),
  };
}

const FACTOR_TEXT = {
  review_queue: "Time waiting in review grew, which may be lengthening cycle time.",
  wip_growth: "WIP grew. By Little's Law, more WIP at the same throughput means longer cycle times.",
  larger_batches: "Deployments got larger, and larger batches tend to fail more often.",
  aging_wip: "Items in progress are getting older, so work may be stuck.",
} as const;

type Row = { check: Check; result: ReturnType<typeof detectChange> };

function factorsFor(metric: MetricId, rows: Map<MetricId, Row>): Factor[] {
  const up = (m: MetricId) => rows.get(m)?.result.status === "changed" && rows.get(m)?.result.direction === "up";
  const pair = (a: MetricId, b: MetricId): Record<string, number> => {
    const ra = rows.get(a)?.result;
    const rb = rows.get(b)?.result;
    return {
      [`${a}_before`]: ra?.before ?? 0,
      [`${a}_after`]: ra?.after ?? 0,
      [`${b}_before`]: rb?.before ?? 0,
      [`${b}_after`]: rb?.after ?? 0,
    };
  };
  const factors: Factor[] = [];
  if (metric === "cycle_time_p85") {
    if (up("cycle_time_p85") && up("time_in_review_p85"))
      factors.push({ rule_id: "review_queue", text: FACTOR_TEXT.review_queue, evidence: pair("cycle_time_p85", "time_in_review_p85") });
    if (up("cycle_time_p85") && up("wip"))
      factors.push({ rule_id: "wip_growth", text: FACTOR_TEXT.wip_growth, evidence: pair("cycle_time_p85", "wip") });
  }
  if (metric === "change_failure_rate" && up("change_failure_rate") && up("batch_size"))
    factors.push({ rule_id: "larger_batches", text: FACTOR_TEXT.larger_batches, evidence: pair("change_failure_rate", "batch_size") });
  if (metric === "item_age_p85" && up("item_age_p85"))
    factors.push({
      rule_id: "aging_wip",
      text: FACTOR_TEXT.aging_wip,
      evidence: {
        item_age_p85_before: rows.get("item_age_p85")?.result.before ?? 0,
        item_age_p85_after: rows.get("item_age_p85")?.result.after ?? 0,
      },
    });
  return factors;
}

/** Runs every check for every team, then the contributing-factor rules. Deterministic and sorted. */
export function analyzeScenario(data: ScenarioData, opts: { asOf?: string } = {}): Analysis {
  const asOf = opts.asOf ?? data.as_of;
  const { recent, baseline } = analysisWindows(asOf);
  const checks: Check[] = [];
  const findings: Finding[] = [];

  for (const team of data.teams) {
    const rows = new Map<MetricId, Row>();
    for (const metric of METRICS) {
      const result = detectChange(
        windowSample(data, team, metric, baseline),
        windowSample(data, team, metric, recent),
        METRIC_RULES[metric],
      );
      const check: Check = {
        team,
        metric,
        status: result.status,
        n_before: result.n_before,
        n_after: result.n_after,
        before: result.before,
        after: result.after,
        direction: result.direction,
      };
      rows.set(metric, { check, result });
      checks.push(check);
    }
    for (const metric of METRICS) {
      const row = rows.get(metric) as Row;
      if (row.result.status !== "changed") continue;
      findings.push({
        id: `${data.meta.scenario_id}:${teamSlug(team)}:${metric}`,
        scenario_id: data.meta.scenario_id,
        team,
        metric,
        direction: row.result.direction as "up" | "down",
        before: row.result.before as number,
        after: row.result.after as number,
        n_before: row.result.n_before,
        n_after: row.result.n_after,
        factors: factorsFor(metric, rows),
        provenance: "CALCULATED",
      });
    }
  }

  findings.sort((x, y) => (x.team + x.metric < y.team + y.metric ? -1 : 1));
  return { scenario_id: data.meta.scenario_id, as_of: asOf, findings, checks };
}

function summaryFor(data: ScenarioData, team: string | undefined, w: DateWindow): KpiSummary {
  const sample = (metric: MetricId) => windowSample(data, team, metric, w);
  const deploys = deploysIn(forTeam(data.deployments, team), w);
  return {
    cycle_time_p85: percentile(sample("cycle_time_p85"), 85),
    throughput_per_week: mean(sample("throughput")),
    wip: mean(sample("wip")),
    change_failure_rate: changeFailureRate(deploys),
  };
}

/** The headline numbers for the recent window; all teams unless `team` is given. Missing data → null. */
export function kpiSummary(data: ScenarioData, opts: { team?: string; asOf?: string } = {}): KpiSummary {
  return summaryFor(data, opts.team, analysisWindows(opts.asOf ?? data.as_of).recent);
}

/** The same numbers for the 56 days before the recent window, for "vs previous 8 weeks". */
export function kpiBaseline(data: ScenarioData, opts: { team?: string; asOf?: string } = {}): KpiSummary {
  return summaryFor(data, opts.team, analysisWindows(opts.asOf ?? data.as_of).baseline);
}

export type DoraSummary = {
  deployments_per_week: number | null;
  /** Proxy: median cycle time of finished items. The data has no commit timestamps. */
  change_lead_time_p50_days: number | null;
  change_failure_rate: number | null;
  recovery_time_p50_days: number | null;
};

/** The four DORA measures for the recent window. */
export function doraSummary(data: ScenarioData, opts: { team?: string; asOf?: string } = {}): DoraSummary {
  const asOf = opts.asOf ?? data.as_of;
  const { recent } = analysisWindows(asOf);
  const deploys = deploysIn(forTeam(data.deployments, opts.team), recent);
  const items = doneIn(forTeam(data.items, opts.team), recent);
  const recoveries = deploys.map(recoveryTimeDays).filter((d): d is number => d !== null);
  const weeks = (diffDays(recent.start, recent.end) + 1) / 7;
  return {
    deployments_per_week: deploys.length ? deploys.length / weeks : null,
    change_lead_time_p50_days: percentile(items.map((i) => cycleTimeDays(i) as number), 50),
    change_failure_rate: changeFailureRate(deploys),
    recovery_time_p50_days: percentile(recoveries, 50),
  };
}
