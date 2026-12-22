"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { isScenarioId, SCENARIO_IDS, WEEK_COUNT } from "./scenarios";
import type { ScenarioId } from "@moatlab/flow-metrics";

export const TABS = ["charts", "coaching", "whatif"] as const;
export type Tab = (typeof TABS)[number];
export type ScenarioKey = ScenarioId | "custom";

export type ViewState = { scenario: ScenarioKey; team: string; week: number; tab: Tab };

export const DEFAULT_VIEW: ViewState = { scenario: SCENARIO_IDS[0] as ScenarioId, team: "all", week: WEEK_COUNT, tab: "charts" };

export function parseView(params: URLSearchParams): ViewState {
  const scenario = params.get("scenario");
  const week = Number.parseInt(params.get("week") ?? "", 10);
  const tab = params.get("tab");
  return {
    scenario: isScenarioId(scenario) || scenario === "custom" ? (scenario as ScenarioKey) : DEFAULT_VIEW.scenario,
    team: params.get("team") || DEFAULT_VIEW.team,
    week: Number.isFinite(week) ? Math.min(Math.max(week, 1), WEEK_COUNT) : DEFAULT_VIEW.week,
    tab: (TABS as readonly string[]).includes(tab ?? "") ? (tab as Tab) : DEFAULT_VIEW.tab,
  };
}

/** Defaults are left out so links stay short; the scenario is always written. */
export function serializeView(view: ViewState): string {
  const params = new URLSearchParams();
  params.set("scenario", view.scenario);
  if (view.team !== DEFAULT_VIEW.team) params.set("team", view.team);
  if (view.week !== DEFAULT_VIEW.week) params.set("week", String(view.week));
  if (view.tab !== DEFAULT_VIEW.tab) params.set("tab", view.tab);
  return params.toString();
}

/**
 * The URL is the single source of truth for the view. Changing scenario or team adds a history
 * entry (so Back works); moving the week slider replaces the entry so Back isn't flooded.
 */
export function useView(): [ViewState, (patch: Partial<ViewState>, opts?: { replace?: boolean }) => void] {
  const search = useSearchParams();
  const view = React.useMemo(() => parseView(new URLSearchParams(search.toString())), [search]);

  const update = React.useCallback((patch: Partial<ViewState>, opts: { replace?: boolean } = {}) => {
    const current = parseView(new URLSearchParams(window.location.search));
    const url = `${window.location.pathname}?${serializeView({ ...current, ...patch })}`;
    if (opts.replace) window.history.replaceState(null, "", url);
    else window.history.pushState(null, "", url);
  }, []);

  return [view, update];
}
