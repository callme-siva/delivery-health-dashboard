import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { analyzeScenario, type ScenarioData } from "@moatlab/flow-metrics";
import { requestNarrative } from "@/lib/narrate-client";
import { SAMPLE_NARRATIVES } from "@/lib/narratives";

const data = JSON.parse(readFileSync(path.resolve(__dirname, "../../public/data/nexus-bank.json"), "utf-8")) as ScenarioData;
const analysis = analyzeScenario(data);
const key = { providerId: "groq" as const, modelId: "m", apiKey: "gsk_fake_client_test_key_000000000" };

function reply(body: unknown, status = 200) {
  return vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify(body), { status }));
}

describe("requestNarrative", () => {
  afterEach(() => vi.restoreAllMocks());

  it("sends only the findings and the key, never work items", async () => {
    const spy = reply({ narrative: { ...SAMPLE_NARRATIVES["nexus-bank"], provenance: "generated", provider: "groq", model: "from-response" } });
    const result = await requestNarrative(analysis, key);
    const sent = JSON.parse(String((spy.mock.calls[0]?.[1] as RequestInit).body));
    expect(Object.keys(sent).sort()).toEqual(["apiKey", "asOf", "findings", "modelId", "providerId", "scenarioId"]);
    expect(JSON.stringify(sent)).not.toContain(data.items[0]?.id as string);
    expect(result.ok).toBe(true);
  });

  it("validates the answer again in the browser", async () => {
    reply({ narrative: { ...SAMPLE_NARRATIVES["nexus-bank"], items: [] } });
    const result = await requestNarrative(analysis, key);
    expect(result).toMatchObject({ ok: false, error: { code: "OUTPUT_INVALID" } });
  });

  it("passes a server error code through", async () => {
    reply({ code: "RATE_LIMITED", params: { provider: "groq" } }, 429);
    expect(await requestNarrative(analysis, key)).toEqual({ ok: false, error: { code: "RATE_LIMITED", params: { provider: "groq" }, details: undefined } });
  });

  it("reports being offline as a code, not a stack trace", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed to fetch"));
    expect(await requestNarrative(analysis, key)).toMatchObject({ ok: false, error: { code: "NETWORK_OFFLINE" } });
  });
});
