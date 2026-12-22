"use client";

import * as React from "react";
import type { ScenarioData, ScenarioId } from "@moatlab/flow-metrics";
import { loadScenarioData } from "./data/duckdb";
import type { ScenarioKey } from "./url-state";

export type DatasetState =
  | { status: "loading" }
  | { status: "ready"; data: ScenarioData }
  | { status: "empty" }
  | { status: "error"; reason: string };

/** Loads a sample scenario through DuckDB-WASM, or uses the person's own file for "custom". */
export function useDataset(scenario: ScenarioKey, custom: ScenarioData | null): { state: DatasetState; retry: () => void } {
  const [loaded, setLoaded] = React.useState<{ id: ScenarioId; data: ScenarioData } | null>(null);
  const [failure, setFailure] = React.useState<{ id: ScenarioId; reason: string } | null>(null);
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    if (scenario === "custom") return;
    let cancelled = false;
    loadScenarioData(scenario)
      .then((data) => {
        if (cancelled) return;
        setFailure(null);
        setLoaded({ id: scenario, data });
      })
      .catch((err: unknown) => {
        if (!cancelled) setFailure({ id: scenario, reason: err instanceof Error ? err.message : String(err) });
      });
    return () => {
      cancelled = true;
    };
  }, [scenario, attempt]);

  const retry = React.useCallback(() => {
    setFailure(null);
    setAttempt((n) => n + 1);
  }, []);

  let state: DatasetState;
  if (scenario === "custom") state = custom ? { status: "ready", data: custom } : { status: "empty" };
  else if (loaded?.id === scenario) state = { status: "ready", data: loaded.data };
  else if (failure?.id === scenario) state = { status: "error", reason: failure.reason };
  else state = { status: "loading" };
  return { state, retry };
}
