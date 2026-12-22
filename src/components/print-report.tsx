"use client";

import * as React from "react";
import Link from "next/link";
import { Printer } from "lucide-react";
import { addDays, analyzeScenario, doraSummary, kpiSummary } from "@moatlab/flow-metrics";
import { Button } from "@/components/ui/button";
import { validateNarrative } from "@/lib/ai/validate-narrative";
import { ruleBasedItems } from "@/lib/coaching";
import { formatDays, formatMetric, formatNumber, formatPercent } from "@/lib/format";
import { judge, METRIC_META } from "@/lib/metrics-meta";
import { SAMPLE_NARRATIVES } from "@/lib/narratives";
import { FIRST_WEEK, SCENARIOS, WEEK_COUNT, isScenarioId } from "@/lib/scenarios";
import { parseView } from "@/lib/url-state";
import { useDataset } from "@/lib/use-dataset";
import { useSearchParams } from "next/navigation";

/** A printable summary: cover, key numbers, findings with evidence, and coaching questions. */
export function PrintReport() {
  const params = useSearchParams();
  const view = React.useMemo(() => parseView(new URLSearchParams(params.toString())), [params]);
  const scenario = isScenarioId(view.scenario) ? view.scenario : null;
  // A file the person imported lives only in the dashboard tab, so it can't be reported here.
  const { state } = useDataset(scenario ?? "custom", null);

  // The cover only needs constants, so the date shows at once.
  const asOf = addDays(FIRST_WEEK, (Math.min(view.week, WEEK_COUNT) - 1) * 7 + 6);
  const organization = scenario ? SCENARIOS[scenario].organization : "";
  const data = state.status === "ready" ? state.data : null;

  const analysis = React.useMemo(() => (data ? analyzeScenario(data, { asOf }) : null), [data, asOf]);
  const teamArg = view.team !== "all" && data?.teams.includes(view.team) ? view.team : undefined;
  const kpi = React.useMemo(() => (data ? kpiSummary(data, { team: teamArg, asOf }) : null), [data, asOf, teamArg]);
  const dora = React.useMemo(() => (data ? doraSummary(data, { team: teamArg, asOf }) : null), [data, asOf, teamArg]);

  const items = React.useMemo(() => {
    if (!analysis || !scenario) return [];
    const sample = SAMPLE_NARRATIVES[scenario];
    if (asOf === analysis.as_of && validateNarrative(sample, analysis).valid) return sample.items;
    return ruleBasedItems(analysis);
  }, [analysis, scenario, asOf]);
  const usesSample = analysis && scenario ? asOf === analysis.as_of && validateNarrative(SAMPLE_NARRATIVES[scenario], analysis).valid : false;

  const findings = analysis?.findings.filter((f) => !teamArg || f.team === teamArg) ?? [];

  if (!scenario) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 bg-background p-6 text-foreground">
        <h1 className="text-2xl font-bold tracking-tight">One-page report</h1>
        <p className="text-sm text-muted-foreground">
          The report covers the sample organisations only. A file you import stays in its dashboard tab and is never sent anywhere; use Findings (Markdown) there
          instead.
        </p>
        <Link href="/" className="text-sm text-primary underline">
          Back to the dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8 bg-background p-6 text-foreground">
      <div className="no-print flex items-center justify-between gap-3">
        <a href={`/?${params.toString()}`} className="text-sm text-primary underline">
          Back to the dashboard
        </a>
        <Button type="button" size="sm" className="gap-1.5" onClick={() => window.print()}>
          <Printer className="h-4 w-4" aria-hidden="true" /> Print or save as PDF
        </Button>
      </div>

      <section className="print-page space-y-3 border-b pb-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Delivery Health report</p>
        <h1 className="text-3xl font-bold tracking-tight">{organization}</h1>
        <p className="num text-lg">Data as of {asOf}</p>
        <p className="text-sm text-muted-foreground">
          Last 4 weeks compared with the 8 weeks before{teamArg ? `, ${teamArg} only` : ", all teams"}.{" "}
          All data in this report is synthetic. Calculated by the metrics engine; wording says what may be contributing, not what
          caused a change.
        </p>
        <p className="text-xs text-muted-foreground">Delivery Health · by Sivakumar Periasamy · moatlab.in</p>
      </section>

      {!data && <p className="text-sm text-muted-foreground">{state.status === "error" ? "The data could not be loaded." : "Loading the data…"}</p>}

      {data && kpi && dora && analysis && (
        <>
          <section className="print-avoid-break space-y-2">
            <h2 className="text-lg font-bold">Key numbers, last 4 weeks</h2>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              {[
                ["Cycle time (85th percentile)", formatDays(kpi.cycle_time_p85)],
                ["Throughput", kpi.throughput_per_week === null ? "—" : `${formatNumber(kpi.throughput_per_week, 1)} items per week`],
                ["Work in progress", kpi.wip === null ? "—" : `${formatNumber(kpi.wip, 1)} items open (average)`],
                ["Change fail rate", formatPercent(kpi.change_failure_rate)],
                ["Deployments", dora.deployments_per_week === null ? "—" : `${formatNumber(dora.deployments_per_week, 1)} per week`],
                ["Failed deployment recovery time (median)", formatDays(dora.recovery_time_p50_days)],
              ].map(([label, value]) => (
                <div key={label} className="rounded-md border p-3">
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="num text-lg font-bold">{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold">What changed</h2>
            {findings.length === 0 ? (
              <p className="text-sm text-muted-foreground">No metric changed significantly.</p>
            ) : (
              findings.map((f) => (
                <article key={f.id} className="print-avoid-break rounded-md border p-3 text-sm">
                  <h3 className="font-semibold">
                    {f.team}: {METRIC_META[f.metric].title}
                  </h3>
                  <p className="num">
                    {judge(f.metric, f.direction) === "worse" ? "Worse" : "Better"}: {formatMetric(f.metric, f.before)} → <strong>{formatMetric(f.metric, f.after)}</strong> (based on {f.n_before} and {f.n_after} observations)
                  </p>
                  {f.factors.map((x) => (
                    <p key={x.rule_id} className="text-muted-foreground">
                      May be contributing: {x.text}
                    </p>
                  ))}
                </article>
              ))
            )}
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold">Coaching questions</h2>
            <p className="text-xs text-muted-foreground">{usesSample ? "Sample (pre-written)" : "Rule-based"}</p>
            {items
              .filter((i) => findings.some((f) => f.id === i.finding_id))
              .map((i) => (
                <article key={i.finding_id} className="print-avoid-break rounded-md border p-3 text-sm">
                  <ol className="list-decimal space-y-1 pl-5">
                    {i.retro_questions.map((q) => (
                      <li key={q}>{q}</li>
                    ))}
                  </ol>
                  <p className="mt-2 rounded-md bg-surface-raised p-2">
                    <span className="font-semibold">Two-week experiment: </span>
                    {i.experiment}
                  </p>
                </article>
              ))}
          </section>
        </>
      )}
    </div>
  );
}
