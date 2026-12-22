import type { Deployment, ScenarioData, ScenarioId, WorkItem } from "@moatlab/flow-metrics";
import { AS_OF, FIRST_WEEK, GENERATOR_NAME, GENERATOR_SEED, SCENARIOS, WEEK_COUNT } from "../scenarios";
import { addDays } from "@moatlab/flow-metrics";

/** One row of the work-items Parquet file, as DuckDB returns it. */
export type ItemRow = {
  idx: number;
  id: string;
  team: string;
  type: string;
  created: string;
  started: string | null;
  done: string | null;
  blocked_days: number;
  state_history: string;
};

/** One row of the deployments Parquet file. */
export type DeploymentRow = {
  idx: number;
  id: string;
  team: string;
  deploy_at: string;
  change_ids: string;
  failed: boolean;
  restored_at: string | null;
};

export function itemFromRow(row: ItemRow): WorkItem {
  return {
    id: row.id,
    team: row.team,
    type: row.type as WorkItem["type"],
    created: row.created,
    started: row.started,
    done: row.done,
    blocked_days: Number(row.blocked_days),
    state_history: JSON.parse(row.state_history) as WorkItem["state_history"],
  };
}

export function deploymentFromRow(row: DeploymentRow): Deployment {
  return {
    id: row.id,
    team: row.team,
    deploy_at: row.deploy_at,
    change_ids: JSON.parse(row.change_ids) as string[],
    failed: Boolean(row.failed),
    restored_at: row.restored_at,
  };
}

/** Rebuilds a scenario from its Parquet rows. Row order is preserved (rows are read ORDER BY idx). */
export function buildScenarioData(id: ScenarioId, items: ItemRow[], deployments: DeploymentRow[]): ScenarioData {
  const info = SCENARIOS[id];
  return {
    meta: {
      schema_version: "1.0",
      scenario_id: id,
      organization: info.organization,
      data_classification: "synthetic",
      generator: `${GENERATOR_NAME}@${GENERATOR_SEED}`,
    },
    as_of: AS_OF,
    weeks: Array.from({ length: WEEK_COUNT }, (_, k) => addDays(FIRST_WEEK, k * 7)),
    teams: info.teams,
    items: items.map(itemFromRow),
    deployments: deployments.map(deploymentFromRow),
  };
}

/** The inverse of buildScenarioData, used by tests to prove the round trip is lossless. */
export function rowsFromScenario(data: ScenarioData): { items: ItemRow[]; deployments: DeploymentRow[] } {
  return {
    items: data.items.map((i, idx) => ({
      idx,
      id: i.id,
      team: i.team,
      type: i.type,
      created: i.created,
      started: i.started,
      done: i.done,
      blocked_days: i.blocked_days,
      state_history: JSON.stringify(i.state_history),
    })),
    deployments: data.deployments.map((d, idx) => ({
      idx,
      id: d.id,
      team: d.team,
      deploy_at: d.deploy_at,
      change_ids: JSON.stringify(d.change_ids),
      failed: d.failed,
      restored_at: d.restored_at,
    })),
  };
}
