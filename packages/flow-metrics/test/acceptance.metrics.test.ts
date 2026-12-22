// Acceptance tests: written before the feature and kept stable.
// Every expected value below is worked in the spec.
import { describe, expect, it } from "vitest";
import {
  changeFailureRate,
  cycleTimeDays,
  detectChange,
  flowEfficiency,
  isInProgress,
  itemAgeDays,
  leadTimeDays,
  littlesLawCycleTimeDays,
  percentile,
  throughputByWeek,
  timeInStateDays,
  wipOnDay,
  type Deployment,
  type WorkItem,
} from "../src/index";

function item(overrides: Partial<WorkItem>): WorkItem {
  return {
    id: "W-1",
    team: "Team Alpha",
    type: "story",
    created: "2026-01-01",
    started: "2026-01-05",
    done: "2026-01-12",
    blocked_days: 0,
    state_history: [
      { state: "Backlog", at: "2026-01-01" },
      { state: "In Progress", at: "2026-01-05" },
      { state: "In Review", at: "2026-01-07" },
      { state: "In Progress", at: "2026-01-10" },
      { state: "Done", at: "2026-01-12" },
    ],
    ...overrides,
  };
}

function deploy(failed: boolean, i = 0): Deployment {
  return {
    id: `D-${i}`,
    team: "Team Alpha",
    deploy_at: "2026-01-05",
    change_ids: ["W-1"],
    failed,
    restored_at: failed ? "2026-01-06" : null,
  };
}

describe("percentile (nearest-rank)", () => {
  const values = [40, 15, 50, 35, 20]; // unsorted on purpose
  it.each([
    [30, 20],
    [40, 20],
    [50, 35],
    [85, 50],
    [100, 50],
  ])("p%i = %i", (p, expected) => {
    expect(percentile(values, p)).toBe(expected);
  });
  it("returns null for no values (never 0)", () => {
    expect(percentile([], 85)).toBeNull();
  });
  it("rejects p outside (0, 100]", () => {
    expect(() => percentile(values, 0)).toThrow();
    expect(() => percentile(values, 101)).toThrow();
  });
  it("does not mutate its input", () => {
    const copy = [...values];
    percentile(values, 50);
    expect(values).toEqual(copy);
  });
});

describe("item time measures", () => {
  it("cycle time = done − started in calendar days", () => {
    expect(cycleTimeDays(item({}))).toBe(7);
  });
  it("lead time = done − created", () => {
    expect(leadTimeDays(item({}))).toBe(11);
  });
  it("unfinished or unstarted items have no cycle time", () => {
    expect(cycleTimeDays(item({ done: null }))).toBeNull();
    expect(cycleTimeDays(item({ started: null, done: null }))).toBeNull();
  });
  it("age counts only in-progress items, from started to today", () => {
    expect(itemAgeDays(item({ done: null }), "2026-01-15")).toBe(10);
    expect(itemAgeDays(item({}), "2026-01-15")).toBeNull();
  });
  it("time in a state sums every visit", () => {
    expect(timeInStateDays(item({}), "In Review")).toBe(3);
    expect(timeInStateDays(item({}), "In Progress")).toBe(4);
  });
  it("flow efficiency = active ÷ (active + wait)", () => {
    expect(flowEfficiency(item({}), ["In Review"])).toBeCloseTo(4 / 7, 10);
    expect(flowEfficiency(item({ done: null }), ["In Review"])).toBeNull();
  });
});

describe("WIP and throughput", () => {
  const finished = item({ id: "A", started: "2026-01-05", done: "2026-01-12" });
  const neverStarted = item({ id: "D", started: null, done: null });
  const items = [
    finished,
    item({ id: "B", started: "2026-01-06", done: null }),
    item({ id: "C", started: "2026-01-20", done: "2026-01-21" }),
    neverStarted,
  ];
  it("in progress means started on or before the day and not done by it", () => {
    expect(isInProgress(finished, "2026-01-12")).toBe(false); // done that day
    expect(isInProgress(finished, "2026-01-11")).toBe(true);
    expect(isInProgress(neverStarted, "2026-01-11")).toBe(false); // never started
  });
  it("WIP on a day", () => {
    expect(wipOnDay(items, "2026-01-07")).toBe(2);
    expect(wipOnDay(items, "2026-01-20")).toBe(2);
  });
  it("throughput counts items done in [weekStart, weekStart + 7)", () => {
    expect(throughputByWeek(items, ["2026-01-05", "2026-01-12", "2026-01-19"])).toEqual([0, 1, 1]);
  });
});

describe("DORA and Little's Law", () => {
  it("change failure rate = failed ÷ total", () => {
    expect(changeFailureRate([deploy(true, 1), deploy(false, 2), deploy(false, 3), deploy(false, 4)])).toBe(0.25);
  });
  it("no deployments → null, never 0%", () => {
    expect(changeFailureRate([])).toBeNull();
  });
  it("Little's Law: cycle time = WIP ÷ throughput per day", () => {
    expect(littlesLawCycleTimeDays(20, 2)).toBe(10);
    expect(littlesLawCycleTimeDays(20, 0)).toBeNull();
  });
});

describe("detectChange", () => {
  const tens = Array(10).fill(10);
  const fifteens = Array(10).fill(15);
  it("flags a p85 shift ≥ 25% with n ≥ 10 on both sides", () => {
    expect(detectChange(tens, fifteens)).toEqual({
      status: "changed",
      direction: "up",
      before: 10,
      after: 15,
      n_before: 10,
      n_after: 10,
    });
  });
  it("detects decreases", () => {
    const r = detectChange(fifteens, tens);
    expect(r.status).toBe("changed");
    expect(r.direction).toBe("down");
  });
  it("small shifts are no_change", () => {
    const r = detectChange(tens, Array(10).fill(12));
    expect(r.status).toBe("no_change");
    expect(r.direction).toBeNull();
  });
  it("too few observations → insufficient_data, never a verdict", () => {
    const r = detectChange(tens, Array(9).fill(30));
    expect(r.status).toBe("insufficient_data");
    expect(r.n_after).toBe(9);
  });
  it("honours stat, threshold and minN options", () => {
    expect(detectChange([1, 1, 1, 1], [2, 2, 2, 2], { stat: "mean", minN: 4 }).status).toBe("changed");
    expect(detectChange(tens, Array(10).fill(11), { threshold: 0.05 }).status).toBe("changed");
  });
});
