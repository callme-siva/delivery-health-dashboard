import type { Analysis } from "@moatlab/flow-metrics";
import { checkBannedPhrases } from "./banned-words";
import { NarrativeSchema } from "./narrative";

export type NarrativeValidation = { valid: boolean; errors: string[] };

/**
 * The gate every narrative passes before it is shown: a sample, a recorded one, or a live answer.
 * It can only describe findings the engine produced, covers every finding, and stays within the wording rules.
 */
export function validateNarrative(narrative: unknown, analysis: Analysis): NarrativeValidation {
  const parsed = NarrativeSchema.safeParse(narrative);
  if (!parsed.success) {
    return { valid: false, errors: parsed.error.issues.map((i) => `${i.path.join(".") || "narrative"}: ${i.message}`) };
  }

  const n = parsed.data;
  const errors: string[] = [];
  const known = new Set(analysis.findings.map((f) => f.id));
  const covered = new Set<string>();

  for (const item of n.items) {
    if (!known.has(item.finding_id)) errors.push(`Unknown finding "${item.finding_id}": the analysis did not produce it.`);
    else if (covered.has(item.finding_id)) errors.push(`Finding "${item.finding_id}" appears more than once.`);
    covered.add(item.finding_id);
  }
  for (const id of known) if (!covered.has(id)) errors.push(`Finding "${id}" has no coaching item.`);

  const text = [n.team_brief, n.manager_brief, ...n.items.flatMap((i) => [...i.retro_questions, i.experiment])].join("\n");
  for (const violation of checkBannedPhrases(text).violations) errors.push(`Banned phrase "${violation.phrase}".`);

  return { valid: errors.length === 0, errors };
}
