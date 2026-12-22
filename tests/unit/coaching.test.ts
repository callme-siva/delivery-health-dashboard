import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { analyzeScenario, type ScenarioData } from "@moatlab/flow-metrics";
import { checkBannedPhrases } from "@/lib/ai/banned-words";
import { ruleBasedItems } from "@/lib/coaching";

const data = JSON.parse(readFileSync(path.resolve(__dirname, "../../public/data/nexus-bank.json"), "utf-8")) as ScenarioData;
const analysis = analyzeScenario(data);

describe("rule-based coaching", () => {
  const items = ruleBasedItems(analysis);

  it("has one item per finding, with 3 questions and an experiment", () => {
    expect(items.map((i) => i.finding_id)).toEqual(analysis.findings.map((f) => f.id));
    for (const item of items) {
      expect(item.retro_questions).toHaveLength(3);
      expect(item.experiment.length).toBeGreaterThan(20);
    }
  });
  it("uses no banned phrases", () => {
    expect(checkBannedPhrases(JSON.stringify(items)).valid).toBe(true);
  });
  it("is deterministic", () => {
    expect(ruleBasedItems(analysis)).toEqual(items);
  });
});
