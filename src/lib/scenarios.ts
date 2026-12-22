import type { ScenarioId } from "@moatlab/flow-metrics";

/** The data's "today": the Sunday that ends week 26. Never Date.now(). */
export const AS_OF = "2026-06-28";
/** Monday of week 1. */
export const FIRST_WEEK = "2025-12-29";
export const WEEK_COUNT = 26;
export const GENERATOR_SEED = 20261006;
export const GENERATOR_NAME = "scripts/generate.ts";

export type ScenarioInfo = {
  id: ScenarioId;
  organization: string;
  /** One line for the picker and the intro */
  summary: string;
  teams: string[];
  /** Work item ID prefix */
  prefix: string;
};

export const SCENARIOS: Record<ScenarioId, ScenarioInfo> = {
  "nexus-bank": {
    id: "nexus-bank",
    organization: "Nexus Bank",
    summary: "Regulated bank with compliance gates. Reviews are getting slower.",
    teams: ["Team Alpha", "Team Bravo", "Team Charlie", "Team Delta", "Team Echo"],
    prefix: "NB",
  },
  "apex-fintech": {
    id: "apex-fintech",
    organization: "Apex FinTech",
    summary: "Scale-up that deploys often. Failures are rising after bigger releases.",
    teams: ["Team Alpha", "Team Bravo", "Team Charlie", "Team Delta"],
    prefix: "AF",
  },
  "aero-logistics": {
    id: "aero-logistics",
    organization: "AeroLogistics",
    summary: "Legacy system moving to services. Work is piling up behind manual testing.",
    teams: ["Team Alpha", "Team Bravo", "Team Charlie", "Team Delta", "Team Echo"],
    prefix: "AL",
  },
};

export const SCENARIO_IDS = Object.keys(SCENARIOS) as ScenarioId[];

export function isScenarioId(value: string | null | undefined): value is ScenarioId {
  return !!value && value in SCENARIOS;
}
