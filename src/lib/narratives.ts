import type { ScenarioId } from "@moatlab/flow-metrics";
import type { Narrative } from "./ai/narrative";
import aero from "@/fixtures/narratives/aero-logistics.json";
import apex from "@/fixtures/narratives/apex-fintech.json";
import nexus from "@/fixtures/narratives/nexus-bank.json";

/** Pre-written samples, valid only for the data's own "today" (they describe those exact findings). */
export const SAMPLE_NARRATIVES: Record<ScenarioId, Narrative> = {
  "nexus-bank": nexus as unknown as Narrative,
  "apex-fintech": apex as unknown as Narrative,
  "aero-logistics": aero as unknown as Narrative,
};
