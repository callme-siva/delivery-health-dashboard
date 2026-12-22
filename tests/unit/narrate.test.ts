import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { analyzeScenario, type ScenarioData } from "@moatlab/flow-metrics";

const generateObject = vi.fn();
vi.mock("ai", async (importOriginal) => ({ ...(await importOriginal<typeof import("ai")>()), generateObject: (...args: unknown[]) => generateObject(...args) }));

import { classifyProviderError, generateNarrative } from "@/lib/ai/narrate";
import { AIAdapterError } from "@/lib/ai/types";
import { safeLogger } from "@/lib/security/logger";

const data = JSON.parse(readFileSync(path.resolve(__dirname, "../../public/data/apex-fintech.json"), "utf-8")) as ScenarioData;
const analysis = analyzeScenario(data);
const KEY = "sk-ant-api03-this-is-a-fake-key-for-tests-0000";

const input = { providerId: "anthropic" as const, modelId: "typed-by-the-user", apiKey: KEY, scenarioId: "apex-fintech", asOf: analysis.as_of, findings: analysis.findings };

function answer(ids: string[], overrides: Record<string, unknown> = {}) {
  return {
    team_brief: "Team Alpha's deployments grew and more of them failed, which may be linked.",
    manager_brief: "One team shows a higher failure rate. The others are steady.",
    items: ids.map((finding_id) => ({ finding_id, retro_questions: ["Q1?", "Q2?", "Q3?"], experiment: "Try releasing smaller changes for two weeks." })),
    ...overrides,
  };
}

const ok = (object: unknown) => ({ object, usage: { inputTokens: 321, outputTokens: 123 }, response: { modelId: "model-id-from-the-provider" } });

describe("generateNarrative", () => {
  beforeEach(() => generateObject.mockReset());

  it("returns a generated narrative whose model, tokens and latency come from the response, not the request", async () => {
    generateObject.mockResolvedValueOnce(ok(answer(analysis.findings.map((f) => f.id))));
    const n = await generateNarrative(input);
    expect(n.provenance).toBe("generated");
    expect(n.model).toBe("model-id-from-the-provider");
    expect(n.model).not.toBe(input.modelId);
    expect(n.telemetry).toMatchObject({ prompt_tokens: 321, completion_tokens: 123 });
    expect(n.telemetry?.latency_ms).toBeGreaterThanOrEqual(0);
  });

  it("reports missing token counts as null, not zero", async () => {
    generateObject.mockResolvedValueOnce({ ...ok(answer(analysis.findings.map((f) => f.id))), usage: {} });
    const n = await generateNarrative(input);
    expect(n.telemetry).toMatchObject({ prompt_tokens: null, completion_tokens: null });
  });

  it("retries once with the validator's complaints, then returns the corrected answer", async () => {
    const ids = analysis.findings.map((f) => f.id);
    generateObject.mockResolvedValueOnce(ok(answer([...ids, "apex-fintech:team-alpha:invented"])));
    generateObject.mockResolvedValueOnce(ok(answer(ids)));
    const n = await generateNarrative(input);
    expect(generateObject).toHaveBeenCalledTimes(2);
    expect(generateObject.mock.calls[1]?.[0].prompt).toContain("invented");
    expect(n.items).toHaveLength(ids.length);
  });

  it("never returns an answer that still fails validation after the retry", async () => {
    generateObject.mockResolvedValue(ok(answer(["apex-fintech:team-alpha:invented"])));
    await expect(generateNarrative(input)).rejects.toMatchObject({ code: "OUTPUT_INVALID" });
    expect(generateObject).toHaveBeenCalledTimes(2);
  });

  it("rejects banned phrases in the answer", async () => {
    const ids = analysis.findings.map((f) => f.id);
    generateObject.mockResolvedValue(ok(answer(ids, { team_brief: "The root cause is batch size, guaranteed." })));
    await expect(generateNarrative(input)).rejects.toMatchObject({ code: "OUTPUT_INVALID" });
  });

  it("sends only the findings, never raw work items", async () => {
    generateObject.mockResolvedValueOnce(ok(answer(analysis.findings.map((f) => f.id))));
    await generateNarrative(input);
    const prompt = String(generateObject.mock.calls[0]?.[0].prompt);
    expect(prompt).toContain(analysis.findings[0]?.id);
    expect(prompt).not.toContain(data.items[0]?.id as string);
  });

  it("maps provider failures to error codes and never leaks the key into logs or errors", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    generateObject.mockRejectedValueOnce(Object.assign(new Error(`Incorrect API key provided: ${KEY}`), { statusCode: 401 }));
    const error = await generateNarrative(input).catch((e: unknown) => e);
    expect(error).toMatchObject({ code: "KEY_INVALID" });
    expect(JSON.stringify(error) + String((error as Error).message)).not.toContain(KEY);
    expect(JSON.stringify(logged.mock.calls)).not.toContain(KEY);
    logged.mockRestore();
    safeLogger.info("unused");
  });
});

describe("classifyProviderError", () => {
  it.each([
    [{ statusCode: 401 }, "KEY_INVALID"],
    [{ statusCode: 403 }, "KEY_INVALID"],
    [{ statusCode: 429 }, "RATE_LIMITED"],
    [{ name: "TimeoutError" }, "PROVIDER_TIMEOUT"],
    [{ name: "AbortError" }, "PROVIDER_TIMEOUT"],
    [{ statusCode: 500 }, "PROVIDER_ERROR"],
  ])("%j → %s", (shape, code) => {
    expect(classifyProviderError(Object.assign(new Error("x"), shape)).code).toBe(code);
  });
  it("passes our own errors through", () => {
    const own = new AIAdapterError("nope", "KEY_REQUIRED");
    expect(classifyProviderError(own)).toBe(own);
  });
});
