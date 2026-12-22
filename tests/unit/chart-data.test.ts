import { describe, expect, it } from "vitest";
import type { WorkItem } from "@moatlab/flow-metrics";
import { agingWip, cfdSeries, chartRange, cycleScatter, histogram, throughputSeries } from "@/lib/chart-data";

function item(id: string, history: [string, string][], done: string | null): WorkItem {
  return {
    id,
    team: "Team Alpha",
    type: "story",
    created: history[0]?.[1] ?? "2026-01-01",
    started: history.find(([s]) => s === "In Progress")?.[1] ?? null,
    done,
    blocked_days: 0,
    state_history: history.map(([state, at]) => ({ state, at })),
  };
}

const finished = item("A", [["Backlog", "2026-01-01"], ["In Progress", "2026-01-03"], ["In Review", "2026-01-05"], ["Done", "2026-01-07"]], "2026-01-07");
const open = item("B", [["Backlog", "2026-01-02"], ["In Progress", "2026-01-04"], ["Testing", "2026-01-08"]], null);

describe("cfdSeries", () => {
  const range = { start: "2026-01-01", end: "2026-01-09" };
  const cfd = cfdSeries([finished, open], range);

  it("has one entry per day", () => {
    expect(cfd.days).toHaveLength(9);
    expect(cfd.days[0]).toBe("2026-01-01");
    expect(cfd.days[8]).toBe("2026-01-09");
  });

  it("counts each item in exactly one state per day once it exists", () => {
    // Jan 1: only A exists (Backlog). Jan 2: A and B in Backlog.
    expect(cfd.counts.Backlog.slice(0, 3)).toEqual([1, 2, 1]);
    for (let d = 0; d < cfd.days.length; d++) {
      const total = (["Done", "Testing", "In Review", "In Progress", "Backlog"] as const).reduce((sum, s) => sum + (cfd.counts[s][d] as number), 0);
      expect(total).toBe(d === 0 ? 1 : 2);
    }
  });

  it("Done accumulates after an item finishes", () => {
    expect(cfd.counts.Done.slice(5)).toEqual([0, 1, 1, 1]);
  });
});

describe("cycleScatter", () => {
  it("lists finished items in range with their cycle time and percentiles", () => {
    const s = cycleScatter([finished, open], { start: "2026-01-01", end: "2026-01-31" });
    expect(s.points).toEqual([{ day: "2026-01-07", days: 4, id: "A", team: "Team Alpha" }]);
    expect(s.p50).toBe(4);
    expect(s.p85).toBe(4);
  });
  it("has no percentiles when nothing finished", () => {
    const s = cycleScatter([open], { start: "2026-01-01", end: "2026-01-31" });
    expect(s.points).toEqual([]);
    expect(s.p85).toBeNull();
  });
});

describe("agingWip", () => {
  it("lists items still open on the day, with state and age", () => {
    const a = agingWip([finished, open], "2026-01-10", { start: "2026-01-01", end: "2026-01-31" });
    expect(a.points).toEqual([{ id: "B", team: "Team Alpha", state: "Testing", age: 6 }]);
  });
  it("shows an item as open on a day before it finished", () => {
    const a = agingWip([finished], "2026-01-06", { start: "2026-01-01", end: "2026-01-31" });
    expect(a.points.map((p) => p.id)).toEqual(["A"]);
    expect(a.points[0]?.state).toBe("In Review");
  });
});

describe("throughputSeries", () => {
  it("counts items per complete week and averages them", () => {
    const t = throughputSeries([finished], ["2025-12-29", "2026-01-05", "2026-01-12"], "2026-01-18");
    expect(t.series).toEqual([
      { weekStart: "2025-12-29", count: 0 },
      { weekStart: "2026-01-05", count: 1 },
      { weekStart: "2026-01-12", count: 0 },
    ]);
    expect(t.mean).toBeCloseTo(1 / 3, 10);
  });
  it("leaves out a week that has not finished yet", () => {
    const t = throughputSeries([finished], ["2025-12-29", "2026-01-05"], "2026-01-08");
    expect(t.series.map((s) => s.weekStart)).toEqual(["2025-12-29"]);
  });
});

describe("chartRange and histogram", () => {
  it("covers 12 weeks ending on the chosen day", () => {
    expect(chartRange("2026-06-28")).toEqual({ start: "2026-04-06", end: "2026-06-28" });
  });
  it("bins both samples into shared buckets that keep every observation", () => {
    const h = histogram([1, 2, 3], [8, 9, 10], 5);
    expect(h.baseline.reduce((a, b) => a + b, 0)).toBe(3);
    expect(h.recent.reduce((a, b) => a + b, 0)).toBe(3);
    expect(h.edges[0]).toBe(1);
    expect(h.edges.at(-1)).toBe(10);
  });
  it("handles no data", () => {
    expect(histogram([], []).edges).toEqual([]);
  });
});
