import type { Analysis } from "@moatlab/flow-metrics";
import type { KeyConfig } from "@/components/providers";
import type { Narrative } from "./ai/narrative";
import { validateNarrative } from "./ai/validate-narrative";

export type NarrateError = { code: string; params: Record<string, string | number>; details?: string };
export type NarrateResult = { ok: true; narrative: Narrative } | { ok: false; error: NarrateError };

/**
 * Asks the server route for a narrative. Only the computed findings and the key leave the browser,
 * never the raw work items. The answer is validated again here before it can be shown.
 */
export async function requestNarrative(analysis: Analysis, key: KeyConfig, signal?: AbortSignal): Promise<NarrateResult> {
  let res: Response;
  try {
    res = await fetch("/api/narrate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        providerId: key.providerId,
        modelId: key.modelId,
        apiKey: key.apiKey,
        scenarioId: analysis.scenario_id,
        asOf: analysis.as_of,
        findings: analysis.findings,
      }),
      signal,
    });
  } catch {
    return { ok: false, error: { code: signal?.aborted ? "ABORTED" : "NETWORK_OFFLINE", params: {} } };
  }

  const body = (await res.json().catch(() => null)) as { narrative?: unknown; code?: string; params?: Record<string, string | number>; details?: string } | null;
  if (!res.ok || !body?.narrative) {
    return { ok: false, error: { code: body?.code ?? "UNKNOWN_ERROR", params: body?.params ?? {}, details: body?.details } };
  }

  const check = validateNarrative(body.narrative, analysis);
  if (!check.valid) {
    return { ok: false, error: { code: "OUTPUT_INVALID", params: { reason: check.errors[0] ?? "validation failed" }, details: check.errors.join("\n") } };
  }
  return { ok: true, narrative: body.narrative as Narrative };
}
