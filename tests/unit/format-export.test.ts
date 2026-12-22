import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { analyzeScenario, type ScenarioData } from "@moatlab/flow-metrics";
import { findingsJson, findingsMarkdown } from "@/lib/export";
import { asOfForWeek, formatDays, formatMetric, formatNumber, formatPercent, formatPointChange, formatRelativeChange, weekRangeLabel } from "@/lib/format";
import { judge, METRIC_META } from "@/lib/metrics-meta";

const WEEKS = ["2025-12-29", "2026-01-05"];

describe("number formatting", () => {
  it("shows a dash, never a zero, for missing values", () => {
    expect(formatMetric("cycle_time_p85", null)).toBe("—");
    expect(formatDays(null)).toBe("—");
    expect(formatPercent(null)).toBe("—");
  });
  it("formats days, counts and percentages in plain language", () => {
    expect(formatMetric("cycle_time_p85", 19)).toBe("19 days");
    expect(formatMetric("wip", 27.1428)).toBe("27.1");
    expect(formatMetric("change_failure_rate", 0.3)).toBe("30%");
    expect(formatNumber(1234.5)).toBe("1,234.5");
  });
  it("describes changes with a sign and honest edge cases", () => {
    expect(formatRelativeChange(19, 25)).toBe("+32%");
    expect(formatRelativeChange(20, 15)).toBe("−25%");
    expect(formatRelativeChange(10, 10)).toBe("0%");
    expect(formatRelativeChange(0, 5)).toBeNull();
    expect(formatRelativeChange(null, 5)).toBeNull();
    expect(formatPointChange(0.13, 0.3)).toBe("+17 pts");
    expect(formatPointChange(0.3, 0.13)).toBe("−17 pts");
  });
});

describe("weeks", () => {
  it("ends each week on its Sunday and clamps to the data", () => {
    expect(asOfForWeek(WEEKS, 1)).toBe("2026-01-04");
    expect(asOfForWeek(WEEKS, 2)).toBe("2026-01-11");
    expect(asOfForWeek(WEEKS, 99)).toBe("2026-01-11");
    expect(weekRangeLabel(WEEKS, 1)).toBe("2025-12-29 to 2026-01-04");
  });
});

describe("metric meaning", () => {
  it("says which direction is worse for every metric", () => {
    expect(judge("cycle_time_p85", "up")).toBe("worse");
    expect(judge("throughput", "up")).toBe("better");
    expect(judge("throughput", "down")).toBe("worse");
    expect(judge("wip", null)).toBe("none");
  });
  it("never shows an internal id as a title", () => {
    for (const meta of Object.values(METRIC_META)) expect(meta.title).not.toMatch(/_/);
  });
});

describe("export", () => {
  const data = JSON.parse(readFileSync(path.resolve(__dirname, "../../public/data/apex-fintech.json"), "utf-8")) as ScenarioData;
  const analysis = analyzeScenario(data);

  it("writes the findings as JSON that round-trips", () => {
    expect(JSON.parse(findingsJson(analysis))).toEqual(JSON.parse(JSON.stringify(analysis.findings)));
  });
  it("writes Markdown with titles, numbers and cautious wording", () => {
    const md = findingsMarkdown(analysis, "Apex FinTech");
    expect(md).toContain("# Delivery health: Apex FinTech");
    expect(md).toContain("Team Alpha: Change fail rate");
    expect(md).toContain("May be contributing");
    expect(md).not.toMatch(/root cause|guaranteed/i);
    expect(md).not.toContain("change_failure_rate");
  });
  it("says so when nothing changed", () => {
    expect(findingsMarkdown({ ...analysis, findings: [] }, "Org")).toContain("No metric changed significantly.");
  });
});
