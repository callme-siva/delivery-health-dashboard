"use client";

import * as React from "react";
import { FileSearch } from "lucide-react";
import { METRIC_RULES, type Analysis, type Check, type Finding, type MetricId } from "@moatlab/flow-metrics";
import { formatMetric, formatPointChange, formatRelativeChange } from "@/lib/format";
import { msg } from "@/lib/messages";
import { judge, METRIC_META } from "@/lib/metrics-meta";
import { cn } from "@/lib/utils";
import { StatusBadge } from "./status-badge";

export type EvidenceTarget = { team: string; metric: MetricId };

type CardProps = {
  check: Check;
  finding?: Finding;
  selected: boolean;
  onSelect: (target: EvidenceTarget) => void;
  onEvidence: (target: EvidenceTarget) => void;
};

function ChangeCard({ check, finding, selected, onSelect, onEvidence }: CardProps) {
  const meta = METRIC_META[check.metric];
  const rate = check.metric === "change_failure_rate";
  const change = rate ? formatPointChange(check.before, check.after) : formatRelativeChange(check.before, check.after);
  const verdict = judge(check.metric, check.direction);
  const insufficient = msg("warning.insufficient_data", {
    metric: meta.title,
    team: check.team,
    n: Math.min(check.n_before, check.n_after),
    min: METRIC_RULES[check.metric].minN ?? 10,
  });

  return (
    <article
      data-testid="change-card"
      data-team={check.team}
      data-metric={check.metric}
      data-status={check.status}
      data-finding-id={finding?.id}
      onClick={() => onSelect({ team: check.team, metric: check.metric })}
      className={cn(
        "cursor-pointer rounded-lg border bg-card p-3 text-sm transition-colors hover:bg-surface-hover",
        selected && "ring-2 ring-ring",
        check.status === "changed" && verdict === "worse" && "border-critical/50",
        check.status === "changed" && verdict === "better" && "border-success/50",
      )}
    >
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">{check.team}</span>
        <StatusBadge check={check} />
      </div>
      <h4 className="font-semibold leading-snug">
        <button type="button" className="text-left" onClick={() => onSelect({ team: check.team, metric: check.metric })}>
          {meta.title}
        </button>
      </h4>

      {check.status === "insufficient_data" ? (
        <p className="mt-1 text-xs text-muted-foreground">
          {insufficient.detail} {insufficient.action}
        </p>
      ) : (
        <p className="num mt-1 text-xs">
          {formatMetric(check.metric, check.before)} → <span className="font-bold">{formatMetric(check.metric, check.after)}</span>
          {check.status === "changed" && change ? <span className="ml-1.5 text-muted-foreground">({change})</span> : null}
          <span className="ml-1.5 font-sans text-muted-foreground">
            · based on {check.n_before} and {check.n_after} observations
          </span>
        </p>
      )}

      {finding && finding.factors.length > 0 && (
        <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
          {finding.factors.map((f) => (
            <li key={f.rule_id}>
              <span className="font-medium text-foreground">May be contributing: </span>
              {f.text}
            </li>
          ))}
        </ul>
      )}

      {check.status !== "insufficient_data" && (
        <div className="mt-2 flex justify-end">
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs hover:bg-surface"
            onClick={(e) => {
              e.stopPropagation();
              onEvidence({ team: check.team, metric: check.metric });
            }}
          >
            <FileSearch className="h-3.5 w-3.5" aria-hidden="true" /> Show evidence
          </button>
        </div>
      )}
    </article>
  );
}

type Props = {
  analysis: Analysis;
  team: string;
  selected: EvidenceTarget | null;
  onSelect: (target: EvidenceTarget) => void;
  onEvidence: (target: EvidenceTarget) => void;
};

/** "What changed": findings first (worse before better), then the quiet checks, so the detector's restraint is visible. */
export function ChangeColumn({ analysis, team, selected, onSelect, onEvidence }: Props) {
  const checks = analysis.checks.filter((c) => team === "all" || c.team === team);
  const findingFor = (c: Check) => analysis.findings.find((f) => f.team === c.team && f.metric === c.metric);
  const rank = (c: Check) => (judge(c.metric, c.direction) === "worse" ? 0 : 1);

  const changed = checks.filter((c) => c.status === "changed").sort((a, b) => rank(a) - rank(b));
  const quiet = checks.filter((c) => c.status === "no_change");
  const thin = checks.filter((c) => c.status === "insufficient_data");
  const empty = msg("empty.no_changes", { team: team === "all" ? "any team" : team });

  const card = (c: Check) => (
    <ChangeCard key={`${c.team}:${c.metric}`} check={c} finding={findingFor(c)} selected={selected?.team === c.team && selected.metric === c.metric} onSelect={onSelect} onEvidence={onEvidence} />
  );

  return (
    <section aria-labelledby="changed-title" className="space-y-3">
      <div>
        <h2 id="changed-title" className="text-base font-bold">
          What changed
        </h2>
        <p className="text-xs text-muted-foreground">Last 4 weeks compared with the 8 weeks before. A change is flagged only when it is large and based on enough data.</p>
      </div>

      {changed.length === 0 ? (
        <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">{empty.title}. </span>
          {empty.detail} {empty.action}
        </p>
      ) : (
        <div className="space-y-2.5">{changed.map(card)}</div>
      )}

      <details className="rounded-lg border bg-surface-raised p-2">
        <summary className="cursor-pointer px-1 py-1 text-sm font-medium">No significant change ({quiet.length})</summary>
        <div className="mt-2 space-y-2">{quiet.map(card)}</div>
      </details>

      <details className="rounded-lg border bg-surface-raised p-2">
        <summary className="cursor-pointer px-1 py-1 text-sm font-medium">Not enough data ({thin.length})</summary>
        <div className="mt-2 space-y-2">{thin.map(card)}</div>
      </details>
    </section>
  );
}
