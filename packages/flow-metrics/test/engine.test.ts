import { describe, expect, it } from "vitest";
import {
  analysisWindows,
  analyzeScenario,
  detectChange,
  doraSummary,
  itemAgeDays,
  kpiSummary,
  metricSamples,
  type ScenarioData,
  type WorkItem,
} from "../src/index";

const empty: ScenarioData = {
  meta: { schema_version: "1.0", scenario_id: "custom", organization: "Test", data_classification: "user-supplied", generator: "test" },
  as_of: "2026-06-28",
  weeks: [],
  teams: ["Team Alpha"],
  items: [],
  deployments: [],
};

function done(id: string, started: string, finished: string, review = 0): WorkItem {
  const history = [
    { state: "Backlog", at: started },
    { state: "In Progress", at: started },
  ];
  if (review > 0) history.push({ state: "In Review", at: started });
  history.push({ state: "Done", at: finished });
  return { id, team: "Team Alpha", type: "story", created: started, started, done: finished, blocked_days: 0, state_history: history };
}

describe("analysis windows", () => {
  it("recent is the 28 days ending at asOf; baseline is the 56 days before", () => {
    expect(analysisWindows("2026-06-28")).toEqual({
      recent: { start: "2026-06-01", end: "2026-06-28" },
      baseline: { start: "2026-04-06", end: "2026-05-31" },
    });
  });
});

describe("empty data is never shown as zero", () => {
  it("KPIs are null", () => {
    expect(kpiSummary(empty)).toEqual({
      cycle_time_p85: null,
      throughput_per_week: 0,
      wip: 0,
      change_failure_rate: null,
    });
  });
  it("item and deployment checks are insufficient_data and there are no findings", () => {
    const a = analyzeScenario(empty);
    expect(a.findings).toEqual([]);
    expect(a.checks).toHaveLength(7);
    for (const metric of ["cycle_time_p85", "time_in_review_p85", "item_age_p85", "change_failure_rate", "batch_size"]) {
      expect(a.checks.find((c) => c.metric === metric)?.status).toBe("insufficient_data");
    }
  });
  it("DORA summary has no numbers rather than zeros", () => {
    expect(doraSummary(empty)).toEqual({
      deployments_per_week: null,
      change_lead_time_p50_days: null,
      change_failure_rate: null,
      recovery_time_p50_days: null,
    });
  });
});

describe("samples", () => {
  it("throughput samples are one value per week: 8 baseline weeks, 4 recent weeks", () => {
    const s = metricSamples(empty, "Team Alpha", "throughput");
    expect(s.baseline).toHaveLength(8);
    expect(s.recent).toHaveLength(4);
  });
  it("WIP samples are one value per day", () => {
    const s = metricSamples(empty, undefined, "wip");
    expect(s.baseline).toHaveLength(56);
    expect(s.recent).toHaveLength(28);
  });
  it("only items done inside the window count for cycle time", () => {
    const data = { ...empty, items: [done("A", "2026-06-01", "2026-06-11"), done("B", "2026-04-01", "2026-04-04")] };
    const s = metricSamples(data, "Team Alpha", "cycle_time_p85");
    expect(s.recent).toEqual([10]);
    expect(s.baseline).toEqual([]);
  });
});

describe("time travel", () => {
  it("an item done after asOf is still in progress on asOf", () => {
    const item = done("A", "2026-03-01", "2026-03-20");
    expect(itemAgeDays(item, "2026-03-10")).toBe(9);
    expect(itemAgeDays(item, "2026-03-20")).toBeNull();
  });
});

describe("detectChange modes", () => {
  it("absolute mode compares the raw difference", () => {
    const low = Array(10).fill(0.1);
    const high = Array(10).fill(0.25);
    expect(detectChange(low, high, { stat: "mean", threshold: 0.1, mode: "absolute" }).status).toBe("changed");
    expect(detectChange(low, Array(10).fill(0.15), { stat: "mean", threshold: 0.1, mode: "absolute" }).status).toBe("no_change");
  });
  it("a relative change from zero has no meaningful size, so it is not a verdict", () => {
    const r = detectChange(Array(10).fill(0), Array(10).fill(2), { stat: "mean" });
    expect(r.status).toBe("insufficient_data");
    expect(r.direction).toBeNull();
  });
  it("identical samples are never a change, even from zero", () => {
    expect(detectChange(Array(10).fill(0), Array(10).fill(0), { stat: "mean" }).status).toBe("no_change");
  });
});
