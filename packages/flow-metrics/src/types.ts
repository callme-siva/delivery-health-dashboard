export type ScenarioId = "nexus-bank" | "apex-fintech" | "aero-logistics";
/** A dataset is one of the three synthetic scenarios, or the user's own CSV ("custom"). */
export type DatasetId = ScenarioId | "custom";

export type WorkItem = {
  id: string;
  team: string;
  type: "story" | "bug" | "task";
  /** ISO dates, YYYY-MM-DD, UTC */
  created: string;
  started: string | null;
  done: string | null;
  blocked_days: number;
  /** Sorted by `at`. The last state is open until `done`. */
  state_history: { state: string; at: string }[];
};

export type Deployment = {
  id: string;
  team: string;
  deploy_at: string;
  change_ids: string[];
  failed: boolean;
  restored_at: string | null;
};

export type ScenarioData = {
  meta: {
    schema_version: "1.0";
    scenario_id: DatasetId;
    organization: string;
    data_classification: "synthetic" | "user-supplied";
    generator: string;
  };
  /** The data's "today" (a Sunday for the synthetic scenarios). Never Date.now(). */
  as_of: string;
  /** 26 Monday dates, oldest first */
  weeks: string[];
  teams: string[];
  items: WorkItem[];
  deployments: Deployment[];
};

export type MetricId =
  | "cycle_time_p85"
  | "time_in_review_p85"
  | "item_age_p85"
  | "throughput"
  | "wip"
  | "change_failure_rate"
  | "batch_size";

export type ChangeStatus = "changed" | "no_change" | "insufficient_data";

export type ChangeResult = {
  status: ChangeStatus;
  direction: "up" | "down" | null;
  before: number | null;
  after: number | null;
  n_before: number;
  n_after: number;
};

export type Factor = { rule_id: string; text: string; evidence: Record<string, number> };

export type Finding = {
  /** `${scenario_id}:${teamSlug}:${metric}`, e.g. "nexus-bank:team-alpha:cycle_time_p85" */
  id: string;
  scenario_id: DatasetId;
  team: string;
  metric: MetricId;
  direction: "up" | "down";
  before: number;
  after: number;
  n_before: number;
  n_after: number;
  factors: Factor[];
  provenance: "CALCULATED";
};

export type Check = {
  team: string;
  metric: MetricId;
  status: ChangeStatus;
  n_before: number;
  n_after: number;
  before: number | null;
  after: number | null;
  direction: "up" | "down" | null;
};

export type Analysis = {
  scenario_id: DatasetId;
  as_of: string;
  findings: Finding[];
  /** Every team × every metric, in team order then METRICS order */
  checks: Check[];
};

export type KpiSummary = {
  cycle_time_p85: number | null;
  throughput_per_week: number | null;
  wip: number | null;
  change_failure_rate: number | null;
};

export type DateWindow = { start: string; end: string };
