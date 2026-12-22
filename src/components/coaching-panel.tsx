"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import type { Analysis } from "@moatlab/flow-metrics";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Narrative } from "@/lib/ai/narrative";
import { ruleBasedItems, type CoachingItem } from "@/lib/coaching";
import { msg, messageForErrorCode } from "@/lib/messages";
import type { NarrateError } from "@/lib/narrate-client";
import { METRIC_META } from "@/lib/metrics-meta";
import { ErrorState } from "./error-state";

export type LiveNarrative =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; narrative: Narrative }
  | { status: "error"; error: NarrateError };

type Props = {
  analysis: Analysis;
  team: string;
  /** The pre-written sample for this scenario, only when it covers exactly these findings. */
  sample: Narrative | null;
  live: LiveNarrative;
  hasKey: boolean;
  onGenerate: () => void;
  onCancel: () => void;
  onDismissError: () => void;
  onOpenKey: () => void;
};

type Provenance = "generated" | "synthetic-prewritten" | "rule-based";

function Questions({ item, label }: { item: CoachingItem; label: string }) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold">{label}</p>
      <ol className="list-decimal space-y-1 pl-5 text-sm">
        {item.retro_questions.map((q) => (
          <li key={q}>{q}</li>
        ))}
      </ol>
      <p className="rounded-md bg-surface-raised p-2 text-sm">
        <span className="font-semibold">Two-week experiment: </span>
        {item.experiment}
      </p>
    </div>
  );
}

export function CoachingPanel({ analysis, team, sample, live, hasKey, onGenerate, onCancel, onDismissError, onOpenKey }: Props) {
  const generated = live.status === "ready" ? live.narrative : null;
  const narrative = generated ?? sample;
  const provenance: Provenance = generated ? "generated" : sample ? "synthetic-prewritten" : "rule-based";

  const findings = analysis.findings.filter((f) => team === "all" || f.team === team);
  const items: CoachingItem[] = narrative ? narrative.items.filter((i) => findings.some((f) => f.id === i.finding_id)) : ruleBasedItems({ ...analysis, findings });
  const titleOf = (id: string) => {
    const f = analysis.findings.find((x) => x.id === id);
    return f ? `${f.team}: ${METRIC_META[f.metric].title}` : id;
  };
  const none = msg("empty.no_changes", { team: team === "all" ? "any team" : team });

  const errorCode = live.status === "error" ? messageForErrorCode(live.error.code) : null;

  return (
    <section
      data-testid="narrative-panel"
      data-provenance={provenance}
      aria-labelledby="coaching-title"
      className="space-y-4 rounded-lg border bg-card p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="coaching-title" className="text-base font-bold">
            Coaching questions
          </h2>
          <p className="text-xs text-muted-foreground">Questions to bring to the team, based on what the engine found. They suggest what may be worth discussing.</p>
        </div>
        {provenance === "generated" && generated ? (
          <Badge variant="accent">AI · {generated.model}</Badge>
        ) : provenance === "synthetic-prewritten" ? (
          <Badge variant="secondary">Sample (pre-written)</Badge>
        ) : (
          <Badge variant="secondary">Rule-based</Badge>
        )}
      </div>

      {live.status === "error" && errorCode && (
        <ErrorState
          code={errorCode}
          vars={{ provider: "The provider", seconds: 60, reason: String(live.error.params.reason ?? "") }}
          developerDetails={live.error.details ?? live.error.code}
          onRetry={onGenerate}
          onFallbackToOffline={onDismissError}
        />
      )}

      {narrative && (
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-md border p-3">
            <h3 className="text-sm font-semibold">For the team</h3>
            <p className="mt-1 text-sm text-muted-foreground">{narrative.team_brief}</p>
          </div>
          <div className="rounded-md border p-3">
            <h3 className="text-sm font-semibold">For a manager</h3>
            <p className="mt-1 text-sm text-muted-foreground">{narrative.manager_brief}</p>
          </div>
        </div>
      )}

      {items.length === 0 ? (
        <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">{none.title}. </span>
          {none.detail} {none.action}
        </p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {items.map((item) => (
            <div key={item.finding_id} className="rounded-md border p-3">
              <Questions item={item} label={titleOf(item.finding_id)} />
            </div>
          ))}
        </div>
      )}

      <div className="no-print flex flex-wrap items-center gap-3 border-t pt-3 text-sm">
        {hasKey ? (
          live.status === "loading" ? (
            <>
              <span className="inline-flex items-center gap-2 text-muted-foreground" role="status">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Writing a brief from the findings…
              </span>
              <Button type="button" size="sm" variant="outline" onClick={onCancel}>
                Cancel
              </Button>
            </>
          ) : (
            <Button type="button" size="sm" data-testid="generate-narrative" disabled={analysis.findings.length === 0} onClick={onGenerate}>
              {generated ? "Write it again with my key" : "Write a tailored brief with my key"}
            </Button>
          )
        ) : (
          <p className="text-muted-foreground">
            A model can write a brief from these findings with your own key.{" "}
            <button type="button" className="font-medium text-primary underline" onClick={onOpenKey}>
              Add an API key
            </button>
          </p>
        )}
        {generated?.telemetry && (
          <details className="text-xs text-muted-foreground">
            <summary className="cursor-pointer">Developer details</summary>
            <p className="num mt-1">
              Model {generated.model} via {generated.provider}; {Math.round(generated.telemetry.latency_ms)} ms
              {generated.telemetry.prompt_tokens !== null ? `; ${generated.telemetry.prompt_tokens} prompt tokens` : ""}
              {generated.telemetry.completion_tokens !== null ? `; ${generated.telemetry.completion_tokens} completion tokens` : ""} (measured, as returned by the provider).
            </p>
          </details>
        )}
      </div>
    </section>
  );
}
