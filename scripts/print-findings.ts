/** Prints what the engine finds in each synthetic scenario (used to write the sample narratives). */
import { readFileSync } from "node:fs";
import path from "node:path";
import { analyzeScenario, type ScenarioData } from "../packages/flow-metrics/src/index";
import { SCENARIO_IDS } from "../src/lib/scenarios";

for (const id of SCENARIO_IDS) {
  const data = JSON.parse(readFileSync(path.resolve(__dirname, `../public/data/${id}.json`), "utf-8")) as ScenarioData;
  const analysis = analyzeScenario(data);
  console.info(`\n${id} (as of ${analysis.as_of}): ${analysis.findings.length} findings`);
  for (const f of analysis.findings) {
    const factors = f.factors.map((x) => x.rule_id).join(", ") || "none";
    console.info(`  ${f.id}: ${f.before.toFixed(2)} -> ${f.after.toFixed(2)} (${f.direction}, n ${f.n_before}/${f.n_after}) factors: ${factors}`);
  }
}
