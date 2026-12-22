/**
 * Records one real narrative per sample scenario with a real provider (needs a key).
 * Usage: DEFAULT_RECORDER_PROVIDER=groq GROQ_API_KEY=... [EVAL_MODEL=...] pnpm record-fixtures
 * Output: src/fixtures/narratives/recorded/<scenario>.json (provider, model, date and measured telemetry included).
 * Keys are read from the environment here only; the app itself never reads environment keys.
 */
import fs from "node:fs/promises";
import path from "node:path";
import dotenv from "dotenv";
import { analyzeScenario, type ScenarioData } from "../packages/flow-metrics/src/index";
import { generateNarrative } from "../src/lib/ai/narrate";
import { SUPPORTED_PROVIDERS, type ProviderId } from "../src/lib/ai/types";
import { redactDeep } from "../src/lib/security/redactor";
import { SCENARIO_IDS } from "../src/lib/scenarios";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });
dotenv.config();

const KEY_VARS: Record<ProviderId, string | null> = {
  anthropic: "ANTHROPIC_API_KEY",
  openai: "OPENAI_API_KEY",
  google: "GOOGLE_GENERATIVE_AI_API_KEY",
  groq: "GROQ_API_KEY",
  ollama: null,
};

async function main() {
  const providerId = (process.env.DEFAULT_RECORDER_PROVIDER ?? "groq") as ProviderId;
  const provider = SUPPORTED_PROVIDERS[providerId];
  if (!provider) throw new Error(`Unknown provider ${providerId}`);
  const keyVar = KEY_VARS[providerId];
  const apiKey = keyVar ? (process.env[keyVar] ?? "") : "";
  if (provider.requiresKey && !apiKey) {
    console.error(`Set ${keyVar} to record real narratives. Nothing was recorded.`);
    process.exit(1);
  }

  const outDir = path.resolve(__dirname, "../src/fixtures/narratives/recorded");
  await fs.mkdir(outDir, { recursive: true });

  for (const id of SCENARIO_IDS) {
    const data = JSON.parse(await fs.readFile(path.resolve(__dirname, `../public/data/${id}.json`), "utf-8")) as ScenarioData;
    const analysis = analyzeScenario(data);
    const narrative = await generateNarrative({
      providerId,
      modelId: process.env.EVAL_MODEL || provider.defaultModel,
      apiKey,
      scenarioId: id,
      asOf: analysis.as_of,
      findings: analysis.findings,
    });
    const recorded = { ...narrative, recorded_on: new Date().toISOString().slice(0, 10) };
    await fs.writeFile(path.join(outDir, `${id}.json`), `${JSON.stringify(recorded, null, 2)}\n`);
    console.info(`Recorded ${id} with ${narrative.model}`);
  }
}

main().catch((err: unknown) => {
  console.error("Recording failed:", redactDeep(err instanceof Error ? err.message : String(err)));
  process.exit(1);
});
