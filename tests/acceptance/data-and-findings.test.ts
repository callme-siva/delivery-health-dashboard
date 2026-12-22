// Acceptance tests: written before the feature and kept stable.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { analyzeScenario, kpiSummary, type ScenarioData, type ScenarioId } from "../../packages/flow-metrics/src/index";
import { generateScenario } from "../../scripts/generate";

const SCENARIOS: ScenarioId[] = ["nexus-bank", "apex-fintech", "aero-logistics"];
const ORGS: Record<ScenarioId, string> = {
  "nexus-bank": "Nexus Bank",
  "apex-fintech": "Apex FinTech",
  "aero-logistics": "AeroLogistics",
};
const METRICS = [
  "cycle_time_p85",
  "time_in_review_p85",
  "item_age_p85",
  "throughput",
  "wip",
  "change_failure_rate",
  "batch_size",
];

function committed(id: ScenarioId): ScenarioData {
  const file = path.resolve(__dirname, `../../public/data/${id}.json`);
  return JSON.parse(readFileSync(file, "utf-8")) as ScenarioData;
}

describe.each(SCENARIOS)("data: %s", (id) => {
  const data = committed(id);

  it("committed JSON equals a fresh generator run (never hand-edited)", () => {
    expect(JSON.parse(JSON.stringify(generateScenario(id)))).toEqual(data);
  });

  it("generator is deterministic", () => {
    expect(generateScenario(id)).toEqual(generateScenario(id));
  });

  it("Parquet copy exists for DuckDB-WASM", () => {
    expect(existsSync(path.resolve(__dirname, `../../public/data/${id}.parquet`))).toBe(true);
  });

  it("is labelled synthetic with the canonical organisation", () => {
    expect(data.meta).toMatchObject({
      schema_version: "1.0",
      scenario_id: id,
      organization: ORGS[id],
      data_classification: "synthetic",
    });
    expect(data.meta.generator).toMatch(/^scripts\/generate\.ts@\d+$/);
    expect(data.as_of).toBe("2026-06-28");
    expect(data.weeks).toHaveLength(26);
    expect(data.weeks[0]).toBe("2025-12-29");
  });

  it("uses only fictional team names and includes the control team", () => {
    for (const team of data.teams) expect(team).toMatch(/^Team [A-Z][a-z]+$/);
    expect(data.teams).toContain("Team Alpha");
    expect(data.teams).toContain("Team Delta");
    for (const it of data.items) expect(data.teams).toContain(it.team);
  });

  it("work items are internally consistent", () => {
    for (const w of data.items) {
      if (w.started) expect(w.started >= w.created).toBe(true);
      if (w.done) {
        expect(w.started).not.toBeNull();
        expect(w.done >= (w.started as string)).toBe(true);
      }
      const ats = w.state_history.map((s) => s.at);
      expect([...ats].sort()).toEqual(ats);
    }
  });

  it("checks cover every team × every metric", () => {
    const a = analyzeScenario(data);
    expect(a.checks).toHaveLength(data.teams.length * METRICS.length);
    for (const team of data.teams)
      for (const metric of METRICS) expect(a.checks.some((c) => c.team === team && c.metric === metric)).toBe(true);
  });

  it("control team Team Delta shows no change on any metric (no false alarms)", () => {
    const a = analyzeScenario(data);
    const delta = a.checks.filter((c) => c.team === "Team Delta");
    expect(delta.map((c) => `${c.metric}:${c.status}`)).toEqual(METRICS.map((m) => `${m}:no_change`));
    expect(a.findings.filter((f) => f.team === "Team Delta")).toEqual([]);
  });

  it("findings are well-formed, evidence-backed and deterministic", () => {
    const a = analyzeScenario(data);
    expect(analyzeScenario(data)).toEqual(a);
    for (const f of a.findings) {
      expect(f.id).toBe(`${id}:${f.team.toLowerCase().replace(/\s+/g, "-")}:${f.metric}`);
      expect(f.provenance).toBe("CALCULATED");
      expect(f.n_before).toBeGreaterThanOrEqual(f.metric === "throughput" ? 4 : 10);
      expect(f.n_after).toBeGreaterThanOrEqual(f.metric === "throughput" ? 4 : 10);
      expect(f.direction).toBe(f.after > f.before ? "up" : "down");
      const check = a.checks.find((c) => c.team === f.team && c.metric === f.metric);
      expect(check?.status).toBe("changed");
    }
    const sorted = [...a.findings].sort((x, y) => (x.team + x.metric < y.team + y.metric ? -1 : 1));
    expect(a.findings.map((f) => f.id)).toEqual(sorted.map((f) => f.id));
  });

  it("KPI summary is computed, never zero-filled", () => {
    const k = kpiSummary(data);
    expect(k.cycle_time_p85).toBeGreaterThan(0);
    expect(k.throughput_per_week).toBeGreaterThan(0);
    expect(k.wip).toBeGreaterThan(0);
    expect(k.change_failure_rate).not.toBeNull();
  });
});

function finding(id: ScenarioId, metric: string) {
  return analyzeScenario(committed(id)).findings.find((f) => f.team === "Team Alpha" && f.metric === metric);
}

describe("planted patterns are detected", () => {
  it("Nexus Bank, Team Alpha: review queue drives cycle time up", () => {
    const review = finding("nexus-bank", "time_in_review_p85");
    const cycle = finding("nexus-bank", "cycle_time_p85");
    expect(review?.direction).toBe("up");
    expect(cycle?.direction).toBe("up");
    expect(cycle?.factors.map((f) => f.rule_id)).toContain("review_queue");
  });

  it("Apex FinTech, Team Alpha: larger batches, more failed deployments", () => {
    const cfr = finding("apex-fintech", "change_failure_rate");
    expect(cfr?.direction).toBe("up");
    expect(finding("apex-fintech", "batch_size")?.direction).toBe("up");
    expect(cfr?.factors.map((f) => f.rule_id)).toContain("larger_batches");
  });

  it("AeroLogistics, Team Alpha: aging work in progress", () => {
    const age = finding("aero-logistics", "item_age_p85");
    expect(age?.direction).toBe("up");
    expect(age?.factors.map((f) => f.rule_id)).toContain("aging_wip");
  });

  it("time travel: before week 14 the Nexus Bank review pattern is not there yet", () => {
    const data = committed("nexus-bank");
    const early = analyzeScenario(data, { asOf: "2026-03-29" }); // end of week 13
    expect(early.findings.some((f) => f.team === "Team Alpha" && f.metric === "time_in_review_p85")).toBe(false);
  });
});
