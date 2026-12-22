"use client";

import * as React from "react";
import { Download, Link2, Printer, RotateCcw } from "lucide-react";
import {
  analyzeScenario,
  cycleTimeDays,
  doraSummary,
  kpiBaseline,
  kpiSummary,
  mean,
  analysisWindows,
  type ScenarioData,
} from "@moatlab/flow-metrics";
import { Button } from "@/components/ui/button";
import { validateNarrative } from "@/lib/ai/validate-narrative";
import { downloadText, findingsJson, findingsMarkdown } from "@/lib/export";
import { asOfForWeek, weekRangeLabel } from "@/lib/format";
import { msg } from "@/lib/messages";
import { requestNarrative } from "@/lib/narrate-client";
import { SAMPLE_NARRATIVES } from "@/lib/narratives";
import { SCENARIOS, WEEK_COUNT, isScenarioId } from "@/lib/scenarios";
import type { ImportSummary } from "@/lib/data/csv";
import { useDataset } from "@/lib/use-dataset";
import { TABS, useView, type Tab } from "@/lib/url-state";
import { AgingWipChart, CfdChart, CycleTimeChart, ThroughputChart } from "./charts/charts";
import { ChangeColumn, type EvidenceTarget } from "./change-column";
import { CoachingPanel, type LiveNarrative } from "./coaching-panel";
import { CsvWizard } from "./csv-wizard";
import { DoraTiles } from "./dora-tiles";
import { ErrorState } from "./error-state";
import { EvidenceDrawer } from "./evidence-drawer";
import { Footer } from "./footer";
import { Header } from "./header";
import { IntroBanner } from "./intro-banner";
import { KpiStrip } from "./kpi-strip";
import { LittlesLawPanel } from "./littles-law-panel";
import { useKey, useUi } from "./providers";

const TAB_LABEL: Record<Tab, string> = { charts: "Charts", coaching: "Coaching", whatif: "What-if" };

function Skeleton({ className }: { className: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-lg bg-surface-hover ${className}`} />;
}

export function Dashboard() {
  const [view, setView] = useView();
  const { config, markKeyError } = useKey();
  const { notify, setKeyOpen } = useUi();
  const [custom, setCustom] = React.useState<{ data: ScenarioData; summary: ImportSummary } | null>(null);
  const { state, retry } = useDataset(view.scenario, custom?.data ?? null);
  const [evidence, setEvidence] = React.useState<EvidenceTarget | null>(null);
  const [selected, setSelected] = React.useState<EvidenceTarget | null>(null);
  const [live, setLive] = React.useState<LiveNarrative>({ status: "idle" });
  const abort = React.useRef<AbortController | null>(null);

  const data = state.status === "ready" ? state.data : null;
  const weeks = data?.weeks.length ?? WEEK_COUNT;
  const week = Math.min(view.week, weeks);
  const asOf = data ? asOfForWeek(data.weeks, week) : null;
  const teamOptions = data?.teams ?? (isScenarioId(view.scenario) ? SCENARIOS[view.scenario].teams : []);
  const team = view.team === "all" || teamOptions.includes(view.team) ? view.team : "all";
  const teamArg = team === "all" ? undefined : team;

  const analysis = React.useMemo(() => (data && asOf ? analyzeScenario(data, { asOf }) : null), [data, asOf]);
  const kpiNow = React.useMemo(() => (data && asOf ? kpiSummary(data, { team: teamArg, asOf }) : null), [data, asOf, teamArg]);
  const kpiBefore = React.useMemo(() => (data && asOf ? kpiBaseline(data, { team: teamArg, asOf }) : null), [data, asOf, teamArg]);
  const dora = React.useMemo(() => (data && asOf ? doraSummary(data, { team: teamArg, asOf }) : null), [data, asOf, teamArg]);
  const items = React.useMemo(() => (data ? (teamArg ? data.items.filter((i) => i.team === teamArg) : data.items) : []), [data, teamArg]);
  const meanCycle = React.useMemo(() => {
    if (!asOf) return null;
    const { recent } = analysisWindows(asOf);
    const days = items
      .filter((i) => i.done !== null && i.done >= recent.start && i.done <= recent.end)
      .map((i) => cycleTimeDays(i) as number);
    return mean(days);
  }, [items, asOf]);

  // The sample brief describes the data's own "today"; use it only when it covers exactly today's findings.
  const sample = React.useMemo(() => {
    if (!data || !analysis || view.scenario === "custom" || asOf !== data.as_of) return null;
    const candidate = SAMPLE_NARRATIVES[view.scenario];
    return validateNarrative(candidate, analysis).valid ? candidate : null;
  }, [data, analysis, asOf, view.scenario]);

  // A generated brief belongs to one analysis; drop it when the view changes.
  React.useEffect(() => {
    abort.current?.abort();
    setLive({ status: "idle" });
  }, [analysis]);

  const generate = React.useCallback(async () => {
    if (!analysis || !config) return;
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setLive({ status: "loading" });
    const result = await requestNarrative(analysis, config, controller.signal);
    if (controller.signal.aborted) return;
    if (result.ok) setLive({ status: "ready", narrative: result.narrative });
    else {
      if (result.error.code === "KEY_INVALID") markKeyError();
      setLive({ status: "error", error: result.error });
    }
  }, [analysis, config, markKeyError]);

  const scrollTo = (tab: Tab) => {
    setView({ tab }, { replace: true });
    document.getElementById(`section-${tab}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const organization = data?.meta.organization ?? (isScenarioId(view.scenario) ? SCENARIOS[view.scenario].organization : "Your file");
  const printHref = `/print?${new URLSearchParams({ scenario: view.scenario, ...(team !== "all" ? { team } : {}), ...(week !== WEEK_COUNT ? { week: String(week) } : {}) }).toString()}`;

  return (
    <>
      <Header
        scenario={view.scenario}
        onScenarioChange={(value) => {
          setSelected(null);
          setView({ scenario: value as typeof view.scenario, team: "all" });
        }}
      />
      <main className="mx-auto max-w-[1500px] space-y-6 px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Delivery health: {organization}</h1>
            <p className="text-sm text-muted-foreground">
              {view.scenario === "custom"
                ? "Your own export, analysed in this browser. Nothing is uploaded."
                : isScenarioId(view.scenario)
                  ? SCENARIOS[view.scenario].summary
                  : ""}
              {asOf ? <span className="num"> · data as of {asOf}</span> : null}
            </p>
          </div>
          {view.scenario === "custom" && custom && (
            <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => setCustom(null)}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Use a different file
            </Button>
          )}
        </div>

        <IntroBanner />

        {/* Controls */}
        <div className="no-print flex flex-wrap items-end gap-x-5 gap-y-3 rounded-lg border bg-card p-3">
          <div className="space-y-1">
            <label htmlFor="team-select" className="block text-xs font-medium text-muted-foreground">
              Team
            </label>
            <select
              id="team-select"
              data-testid="team-select"
              data-value={team}
              value={team}
              disabled={!data}
              onChange={(e) => {
                setSelected(null);
                setView({ team: e.target.value });
              }}
              className="h-9 rounded-md border bg-surface px-2 text-sm"
            >
              <option value="all">All teams</option>
              {teamOptions.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-[14rem] flex-1 space-y-1">
            <label htmlFor="week-scrubber" className="flex items-baseline justify-between gap-3 text-xs font-medium text-muted-foreground">
              <span>
                Time travel: week <span className="num text-foreground">{week}</span> of {weeks}
              </span>
              <span className="num">{data ? weekRangeLabel(data.weeks, week) : ""}</span>
            </label>
            <input
              id="week-scrubber"
              data-testid="week-scrubber"
              data-value={week}
              type="range"
              min={1}
              max={weeks}
              step={1}
              value={week}
              disabled={!data}
              onChange={(e) => setView({ week: Number(e.target.value) }, { replace: true })}
              className="w-full accent-[hsl(var(--primary))]"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => {
                void navigator.clipboard?.writeText(window.location.href);
                notify("toast.link_copied");
              }}
            >
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" /> Copy link to this view
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5"
              disabled={!analysis}
              onClick={() => {
                if (!analysis) return;
                downloadText("findings.json", findingsJson(analysis), "application/json");
                notify("toast.exported", { file: "findings.json" });
              }}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" /> Findings (JSON)
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5"
              disabled={!analysis}
              onClick={() => {
                if (!analysis) return;
                downloadText("findings.md", findingsMarkdown(analysis, organization), "text/markdown");
                notify("toast.exported", { file: "findings.md" });
              }}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" /> Findings (Markdown)
            </Button>
            {/* The report opens in a new tab, which can't see a file imported here. */}
            {view.scenario !== "custom" ? (
              <Button asChild variant="outline" size="sm" className="gap-1.5">
                <a href={printHref} target="_blank" rel="noreferrer">
                  <Printer className="h-3.5 w-3.5" aria-hidden="true" /> One-page report
                </a>
              </Button>
            ) : null}
          </div>
        </div>

        {custom && view.scenario === "custom" && custom.summary.skipped.length > 0 && (
          <section role="status" data-message-code="warning.rows_skipped" className="rounded-lg border border-warning/50 bg-warning/10 p-3 text-sm">
            <p className="font-semibold">{msg("warning.rows_skipped").title}</p>
            <p className="text-muted-foreground">
              {msg("warning.rows_skipped", {
                imported: custom.summary.imported,
                skipped: custom.summary.skipped.length,
                reason: custom.summary.skipped[0]?.reason ?? "",
              }).detail}
            </p>
            <details className="mt-1">
              <summary className="cursor-pointer text-sm font-medium">{msg("warning.rows_skipped").action}</summary>
              <ul className="num mt-1 text-xs text-muted-foreground">
                {custom.summary.skipped.slice(0, 20).map((s) => (
                  <li key={s.row}>
                    Row {s.row}: {s.reason}
                  </li>
                ))}
              </ul>
            </details>
          </section>
        )}

        {state.status === "error" && (
          <ErrorState
            code="error.wasm_failed"
            vars={{ reason: state.reason }}
            developerDetails={state.reason}
            onRetry={retry}
            onFallbackToOffline={() => setView({ scenario: "nexus-bank", team: "all" })}
          />
        )}

        {/* Key numbers */}
        {state.status === "loading" ? (
          <div role="status" aria-busy="true" aria-label="Loading data" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-28" />
            ))}
          </div>
        ) : (
          <KpiStrip now={kpiNow} before={kpiBefore} />
        )}

        {state.status === "empty" && (
          <CsvWizard
            onImported={(importedData, summary) => {
              setCustom({ data: importedData, summary });
              setView({ team: "all", week: WEEK_COUNT });
              notify("toast.file_imported", { imported: summary.imported, file: summary.file });
            }}
            onUseSample={() => setView({ scenario: "nexus-bank", team: "all" })}
          />
        )}

        {state.status === "loading" && (
          <div aria-hidden="true" className="grid gap-6 lg:grid-cols-[22rem_1fr]">
            <Skeleton className="h-96" />
            <Skeleton className="h-96" />
          </div>
        )}

        {data && analysis && asOf && kpiNow && dora && (
          <>
            <nav aria-label="Sections" className="no-print flex gap-2">
              {TABS.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  aria-current={view.tab === tab ? "true" : undefined}
                  className={`rounded-full border px-3 py-1 text-sm ${view.tab === tab ? "border-primary bg-primary text-primary-foreground" : "hover:bg-surface-hover"}`}
                  onClick={() => scrollTo(tab)}
                >
                  {TAB_LABEL[tab]}
                </button>
              ))}
            </nav>

            <div id="section-charts" className="grid scroll-mt-24 gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
              <ChangeColumn
                analysis={analysis}
                team={team}
                selected={selected}
                onSelect={(target) => {
                  setSelected(target);
                  if (target.team !== team) setView({ team: target.team });
                }}
                onEvidence={setEvidence}
              />
              <div className="min-w-0 space-y-4">
                <div className="grid gap-4 xl:grid-cols-2">
                  <CfdChart items={items} asOf={asOf} />
                  <CycleTimeChart items={items} asOf={asOf} />
                  <AgingWipChart items={items} asOf={asOf} />
                  <ThroughputChart items={items} asOf={asOf} weeks={data.weeks} />
                </div>
                {data.deployments.length > 0 ? (
                  <DoraTiles dora={dora} />
                ) : (
                  <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
                    This file has no deployment data, so the DORA measures and the change fail rate are not shown.
                  </p>
                )}
              </div>
            </div>

            <div id="section-coaching" className="scroll-mt-24">
              <CoachingPanel
                analysis={analysis}
                team={team}
                sample={sample}
                live={live}
                hasKey={config !== null}
                onGenerate={() => void generate()}
                onCancel={() => {
                  abort.current?.abort();
                  setLive({ status: "idle" });
                }}
                onDismissError={() => setLive({ status: "idle" })}
                onOpenKey={() => setKeyOpen(true)}
              />
            </div>

            <div id="section-whatif" className="scroll-mt-24">
              <LittlesLawPanel kpi={kpiNow} actualMeanCycleDays={meanCycle} />
            </div>

            <EvidenceDrawer target={evidence} onClose={() => setEvidence(null)} data={data} analysis={analysis} asOf={asOf} />
          </>
        )}
      </main>
      <Footer />
    </>
  );
}
