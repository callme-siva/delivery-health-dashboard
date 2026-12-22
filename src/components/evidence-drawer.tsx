"use client";

import * as React from "react";
import { mean, metricSamples, percentile, type Analysis, type ScenarioData } from "@moatlab/flow-metrics";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { histogram } from "@/lib/chart-data";
import { formatMetric } from "@/lib/format";
import { METRIC_META } from "@/lib/metrics-meta";
import type { EvidenceTarget } from "./change-column";
import { StatusBadge } from "./status-badge";

type Props = {
  target: EvidenceTarget | null;
  onClose: () => void;
  data: ScenarioData;
  analysis: Analysis;
  asOf: string;
};

function Histogram({ baseline, recent, label }: { baseline: number[]; recent: number[]; label: string }) {
  const h = histogram(baseline, recent);
  if (h.edges.length === 0) return <p className="text-xs text-muted-foreground">No observations to draw.</p>;
  const max = Math.max(1, ...h.baseline, ...h.recent);
  const bw = 300 / h.baseline.length;
  const first = h.edges[0] as number;
  const last = h.edges[h.edges.length - 1] as number;
  return (
    <figure>
      <svg viewBox="0 0 300 130" role="img" aria-label={label} className="w-full">
        {h.baseline.map((v, i) => (
          <rect key={`b${i}`} x={i * bw + 1} y={110 - (v / max) * 100} width={bw / 2 - 1} height={(v / max) * 100} fill="hsl(var(--muted-foreground))" opacity="0.7" />
        ))}
        {h.recent.map((v, i) => (
          <rect key={`r${i}`} x={i * bw + bw / 2} y={110 - (v / max) * 100} width={bw / 2 - 1} height={(v / max) * 100} fill="hsl(var(--primary))" />
        ))}
        <line x1="0" x2="300" y1="110" y2="110" stroke="hsl(var(--border))" />
        <text x="0" y="124" fontSize="9" fill="hsl(var(--muted-foreground))">
          {first.toFixed(first % 1 ? 1 : 0)}
        </text>
        <text x="300" y="124" fontSize="9" textAnchor="end" fill="hsl(var(--muted-foreground))">
          {last.toFixed(last % 1 ? 1 : 0)}
        </text>
      </svg>
      <figcaption className="mt-1 flex gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-3 rounded-sm bg-muted-foreground/70" aria-hidden="true" /> Earlier 8 weeks
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-3 rounded-sm bg-primary" aria-hidden="true" /> Last 4 weeks
        </span>
      </figcaption>
    </figure>
  );
}

function stat(values: number[], fn: (v: number[]) => number | null, metric: Parameters<typeof formatMetric>[0]) {
  const v = fn(values);
  return v === null ? "—" : formatMetric(metric, v);
}

export function EvidenceDrawer({ target, onClose, data, analysis, asOf }: Props) {
  const open = target !== null;
  const content = React.useMemo(() => {
    if (!target) return null;
    const check = analysis.checks.find((c) => c.team === target.team && c.metric === target.metric);
    const finding = analysis.findings.find((f) => f.team === target.team && f.metric === target.metric);
    const samples = metricSamples(data, target.team, target.metric, asOf);
    return { check, finding, samples };
  }, [target, analysis, data, asOf]);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent placement="right" closeLabel="Close evidence">
        {target && content?.check && (
          <>
            <DialogTitle className="pr-8 text-lg font-bold">{METRIC_META[target.metric].title}</DialogTitle>
            <DialogDescription className="mt-1 text-sm text-muted-foreground">
              {target.team} · Calculated by the engine from the data (no AI)
            </DialogDescription>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <StatusBadge check={content.check} />
              <span className="num text-sm">
                {formatMetric(target.metric, content.check.before)} → <strong>{formatMetric(target.metric, content.check.after)}</strong>
              </span>
            </div>

            <div className="mt-5 space-y-4 text-sm">
              <section>
                <h3 className="font-semibold">How this number is built</h3>
                <p className="mt-1 text-muted-foreground">{METRIC_META[target.metric].formula}</p>
              </section>
              <section>
                <h3 className="font-semibold">When it is flagged</h3>
                <p className="mt-1 text-muted-foreground">{METRIC_META[target.metric].rule}</p>
              </section>
              <section>
                <h3 className="font-semibold">Periods compared</h3>
                <ul className="num mt-1 text-xs text-muted-foreground">
                  <li>Earlier: {content.samples.windows.baseline.start} to {content.samples.windows.baseline.end}</li>
                  <li>Recent: {content.samples.windows.recent.start} to {content.samples.windows.recent.end}</li>
                </ul>
              </section>
              <section>
                <h3 className="mb-1 font-semibold">The observations</h3>
                <Histogram
                  baseline={content.samples.baseline}
                  recent={content.samples.recent}
                  label={`Distribution of ${METRIC_META[target.metric].title} in the earlier 8 weeks and the last 4 weeks`}
                />
                <table className="mt-2 w-full text-left text-xs">
                  <caption className="sr-only">Summary of the observations in each period</caption>
                  <thead>
                    <tr className="border-b">
                      <th scope="col" className="py-1 font-semibold">Period</th>
                      <th scope="col" className="py-1 font-semibold">Observations</th>
                      <th scope="col" className="py-1 font-semibold">Middle (50%)</th>
                      <th scope="col" className="py-1 font-semibold">85%</th>
                      <th scope="col" className="py-1 font-semibold">Average</th>
                    </tr>
                  </thead>
                  <tbody className="num">
                    {(
                      [
                        ["Earlier 8 weeks", content.samples.baseline],
                        ["Last 4 weeks", content.samples.recent],
                      ] as const
                    ).map(([name, values]) => (
                      <tr key={name} className="border-b">
                        <th scope="row" className="py-1 font-medium">{name}</th>
                        <td className="py-1">{values.length}</td>
                        <td className="py-1">{stat(values, (v) => percentile(v, 50), target.metric)}</td>
                        <td className="py-1">{stat(values, (v) => percentile(v, 85), target.metric)}</td>
                        <td className="py-1">{stat(values, mean, target.metric)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
              {content.finding && content.finding.factors.length > 0 && (
                <section>
                  <h3 className="font-semibold">Rules that fired</h3>
                  <ul className="mt-1 space-y-2">
                    {content.finding.factors.map((f) => (
                      <li key={f.rule_id} className="rounded-md bg-surface-raised p-2">
                        <p className="text-muted-foreground">{f.text}</p>
                        <ul className="num mt-1 text-xs text-muted-foreground">
                          {Object.entries(f.evidence).map(([k, v]) => (
                            <li key={k}>
                              {k.replace(/_/g, " ")}: {Number.isInteger(v) ? v : v.toFixed(2)}
                            </li>
                          ))}
                        </ul>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
