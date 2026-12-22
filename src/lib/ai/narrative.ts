import { z } from "zod";

/** What a model must return. The app adds provenance, provider and model afterwards. */
export const NarrativeOutputSchema = z.object({
  team_brief: z.string().min(1),
  manager_brief: z.string().min(1),
  items: z.array(
    z.object({
      finding_id: z.string().min(1),
      retro_questions: z.array(z.string().min(1)).length(3),
      experiment: z.string().min(1),
    }),
  ),
});

export type NarrativeOutput = z.infer<typeof NarrativeOutputSchema>;

export const NARRATIVE_PROVENANCE = ["synthetic-prewritten", "generated"] as const;

/** A narrative as stored (pre-written sample) or assembled from a live response. */
export const NarrativeSchema = NarrativeOutputSchema.extend({
  scenario_id: z.string().optional(),
  provenance: z.enum(NARRATIVE_PROVENANCE),
  provider: z.string().min(1),
  model: z.string().nullable(),
  /** Measured around the provider call; only present for live responses. */
  telemetry: z
    .object({
      latency_ms: z.number(),
      prompt_tokens: z.number().nullable(),
      completion_tokens: z.number().nullable(),
    })
    .optional(),
});

export type Narrative = z.infer<typeof NarrativeSchema>;
