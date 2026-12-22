import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateNarrative } from "@/lib/ai/narrate";
import { AIAdapterError } from "@/lib/ai/types";
import { safeLogger } from "@/lib/security/logger";
import { redactDeep } from "@/lib/security/redactor";

export const runtime = "nodejs";

const FindingSchema = z.object({
  id: z.string().max(200),
  scenario_id: z.enum(["nexus-bank", "apex-fintech", "aero-logistics", "custom"]),
  team: z.string().max(80),
  metric: z.enum(["cycle_time_p85", "time_in_review_p85", "item_age_p85", "throughput", "wip", "change_failure_rate", "batch_size"]),
  direction: z.enum(["up", "down"]),
  before: z.number(),
  after: z.number(),
  n_before: z.number(),
  n_after: z.number(),
  factors: z
    .array(
      z.object({
        rule_id: z.string().max(40),
        text: z.string().max(500),
        evidence: z.record(z.string(), z.number()).refine((e) => Object.keys(e).length <= 20),
      }),
    )
    .max(10),
  provenance: z.literal("CALCULATED"),
});

/** Only the computed findings and the key are accepted: never raw work items. */
const BodySchema = z.object({
  providerId: z.enum(["anthropic", "openai", "google", "groq", "ollama"]),
  modelId: z.string().max(100).default(""),
  apiKey: z.string().max(256).default(""),
  scenarioId: z.string().max(40),
  asOf: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  findings: z.array(FindingSchema).min(1).max(40),
});

const STATUS: Record<string, number> = {
  INVALID_REQUEST: 400,
  KEY_REQUIRED: 400,
  KEY_INVALID: 401,
  OLLAMA_DISABLED_IN_PROD: 403,
  RATE_LIMITED: 429,
  OUTPUT_INVALID: 422,
  PROVIDER_TIMEOUT: 504,
  PROVIDER_ERROR: 502,
};

/** 40 findings with 10 factors each fit easily; anything larger is not a request from this app. */
const MAX_BODY_CHARS = 300_000;

function fail(code: string, status: number, extra: { params?: Record<string, string | number>; details?: string } = {}) {
  return NextResponse.json({ code, ...extra }, { status });
}

export async function POST(req: NextRequest) {
  let raw: unknown;
  try {
    if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY_CHARS) return fail("INVALID_REQUEST", 413);
    const text = await req.text();
    if (text.length > MAX_BODY_CHARS) return fail("INVALID_REQUEST", 413);
    raw = JSON.parse(text);
  } catch {
    return fail("INVALID_REQUEST", 400);
  }
  const parsed = BodySchema.safeParse(raw);
  if (!parsed.success) return fail("INVALID_REQUEST", 400);

  try {
    const narrative = await generateNarrative(parsed.data);
    return NextResponse.json({ narrative });
  } catch (err) {
    if (err instanceof AIAdapterError) {
      const details = (err as AIAdapterError & { details?: string }).details;
      const params: Record<string, string | number> = { provider: parsed.data.providerId };
      if (err.code === "OUTPUT_INVALID") params.reason = details?.split("\n")[0] ?? "it did not match the findings";
      return fail(err.code, STATUS[err.code] ?? 502, { params, ...(details ? { details } : {}) });
    }
    safeLogger.error("Unexpected error in /api/narrate:", redactDeep(err instanceof Error ? err.message : String(err)));
    return fail("UNKNOWN_ERROR", 500);
  }
}
