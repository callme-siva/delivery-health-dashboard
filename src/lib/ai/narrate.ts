import { generateObject } from "ai";
import type { Analysis, Finding } from "@moatlab/flow-metrics";
import { redactDeep } from "../security/redactor";
import { safeLogger } from "../security/logger";
import { NarrativeOutputSchema, type Narrative } from "./narrative";
import { getLanguageModel } from "./provider";
import { buildNarrativePromptV1, NARRATIVE_SYSTEM_V1 } from "./prompts/narrative.v1";
import { AIAdapterError, type ProviderId } from "./types";
import { validateNarrative } from "./validate-narrative";

export type NarrateInput = {
  providerId: ProviderId;
  modelId: string;
  apiKey: string;
  scenarioId: string;
  asOf: string;
  findings: Finding[];
};

const TIMEOUT_MS = 60_000;

function finite(n: unknown): number | null {
  return typeof n === "number" && Number.isFinite(n) ? n : null;
}

/** Turns whatever the provider SDK threw into one of our error codes. The key never appears in messages. */
export function classifyProviderError(err: unknown): AIAdapterError {
  if (err instanceof AIAdapterError) return err;
  const status = (err as { statusCode?: number } | null)?.statusCode;
  const name = (err as { name?: string } | null)?.name ?? "";
  if (status === 401 || status === 403) return new AIAdapterError("The provider rejected the API key.", "KEY_INVALID");
  if (status === 429) return new AIAdapterError("The provider is limiting requests.", "RATE_LIMITED");
  if (name === "AbortError" || name === "TimeoutError") return new AIAdapterError("The provider took too long to answer.", "PROVIDER_TIMEOUT");
  return new AIAdapterError("The provider could not be reached.", "PROVIDER_ERROR");
}

/**
 * Asks a model for a coaching brief from the computed findings only, then validates it.
 * One retry with the validator's complaints; if it still fails the answer is never returned.
 * The model name and the token counts come from the provider's response, and the latency is measured here.
 */
export async function generateNarrative(input: NarrateInput): Promise<Narrative> {
  const model = getLanguageModel(input.providerId, input.apiKey, input.modelId);
  const analysis: Analysis = { scenario_id: input.findings[0]?.scenario_id ?? "custom", as_of: input.asOf, findings: input.findings, checks: [] };

  let errors: string[] = [];
  for (let attempt = 0; attempt < 2; attempt++) {
    const started = performance.now();
    let result;
    try {
      result = await generateObject({
        model,
        schema: NarrativeOutputSchema,
        system: NARRATIVE_SYSTEM_V1,
        prompt: buildNarrativePromptV1(input.findings, errors),
        abortSignal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (err) {
      const classified = classifyProviderError(err);
      safeLogger.error("Narrative generation failed:", classified.code, redactDeep(err instanceof Error ? err.message : String(err)));
      throw classified;
    }
    const latency = performance.now() - started;

    const narrative: Narrative = {
      scenario_id: input.scenarioId,
      provenance: "generated",
      provider: input.providerId,
      model: result.response?.modelId ?? "unknown",
      ...result.object,
      telemetry: {
        latency_ms: latency,
        prompt_tokens: finite(result.usage?.inputTokens),
        completion_tokens: finite(result.usage?.outputTokens),
      },
    };
    const check = validateNarrative(narrative, analysis);
    if (check.valid) return narrative;
    errors = check.errors;
  }

  const error = new AIAdapterError("The answer did not pass validation.", "OUTPUT_INVALID");
  (error as AIAdapterError & { details?: string }).details = errors.join("\n");
  throw error;
}
