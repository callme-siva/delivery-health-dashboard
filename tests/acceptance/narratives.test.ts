// Acceptance tests: written before the feature and kept stable.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { analyzeScenario, type ScenarioData, type ScenarioId } from "../../packages/flow-metrics/src/index";
import { checkBannedPhrases } from "../../src/lib/ai/banned-words";
import { validateNarrative } from "../../src/lib/ai/validate-narrative";

const SCENARIOS: ScenarioId[] = ["nexus-bank", "apex-fintech", "aero-logistics"];
const BANNED = ["root cause", "guaranteed", "will improve by", "100%", "proven", "definitely", "caused by"];

/** Whole-word match, so the required "provenance" field is not mistaken for the banned word "proven". */
function hasPhrase(text: string, phrase: string): boolean {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![a-z])${escaped}(?![a-z])`, "i").test(text);
}

function read<T>(rel: string): T {
  return JSON.parse(readFileSync(path.resolve(__dirname, "../..", rel), "utf-8")) as T;
}

type Narrative = {
  scenario_id: string;
  provenance: string;
  provider: string;
  model: string | null;
  team_brief: string;
  manager_brief: string;
  items: { finding_id: string; retro_questions: string[]; experiment: string }[];
};

describe.each(SCENARIOS)("sample narrative: %s", (id) => {
  const analysis = analyzeScenario(read<ScenarioData>(`public/data/${id}.json`));
  const narrative = read<Narrative>(`src/fixtures/narratives/${id}.json`);

  it("is labelled as a pre-written sample, not an AI output", () => {
    expect(narrative.scenario_id).toBe(id);
    expect(narrative.provenance).toBe("synthetic-prewritten");
    expect(narrative.provider).toBe("none");
    expect(narrative.model).toBeNull();
  });

  it("covers exactly the engine's findings, nothing invented", () => {
    const ids = analysis.findings.map((f) => f.id).sort();
    expect(narrative.items.map((i) => i.finding_id).sort()).toEqual(ids);
  });

  it("has 3 retro questions and an experiment per finding", () => {
    for (const item of narrative.items) {
      expect(item.retro_questions).toHaveLength(3);
      expect(item.experiment.trim().length).toBeGreaterThan(20);
    }
  });

  it("contains no banned phrases", () => {
    const text = JSON.stringify(narrative);
    for (const phrase of BANNED) expect(hasPhrase(text, phrase), phrase).toBe(false);
    expect(checkBannedPhrases(JSON.stringify(narrative)).valid).toBe(true);
  });

  it("passes the same validator that guards live AI output", () => {
    expect(validateNarrative(narrative, analysis)).toEqual({ valid: true, errors: [] });
  });
});

describe("validateNarrative rejects unsafe AI output", () => {
  const analysis = analyzeScenario(read<ScenarioData>("public/data/nexus-bank.json"));
  const good = read<Narrative>("src/fixtures/narratives/nexus-bank.json");
  const clone = (): Narrative => JSON.parse(JSON.stringify(good)) as Narrative;

  it("rejects a finding the engine never produced", () => {
    const n = clone();
    const first = n.items[0] as Narrative["items"][number];
    n.items.push({ ...first, finding_id: "nexus-bank:team-alpha:invented_metric" });
    const r = validateNarrative(n, analysis);
    expect(r.valid).toBe(false);
    expect(r.errors.join(" ")).toMatch(/invented_metric/);
  });

  it("rejects output that skips a finding", () => {
    const n = clone();
    n.items = n.items.slice(1);
    expect(validateNarrative(n, analysis).valid).toBe(false);
  });

  it("rejects the wrong number of retro questions", () => {
    const n = clone();
    (n.items[0] as Narrative["items"][number]).retro_questions = ["Only one?"];
    expect(validateNarrative(n, analysis).valid).toBe(false);
  });

  it("rejects banned phrases", () => {
    const n = clone();
    n.team_brief = "The root cause is the review queue and this is guaranteed to fix it.";
    expect(validateNarrative(n, analysis).valid).toBe(false);
  });

  it("rejects output without provenance and non-objects", () => {
    const n = clone() as Partial<Narrative>;
    delete n.provenance;
    expect(validateNarrative(n, analysis).valid).toBe(false);
    expect(validateNarrative("not json", analysis).valid).toBe(false);
    expect(validateNarrative(null, analysis).valid).toBe(false);
  });
});
