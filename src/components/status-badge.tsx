import { CircleAlert, Minus, TrendingDown, TrendingUp } from "lucide-react";
import type { Check, MetricId } from "@moatlab/flow-metrics";
import { judge } from "@/lib/metrics-meta";
import { cn } from "@/lib/utils";

/** Status is always an icon plus a word; colour is only reinforcement. */
export function StatusBadge({ check }: { check: Pick<Check, "status" | "direction" | "metric"> & { metric: MetricId } }) {
  let label: string;
  let tone: string;
  let Icon = Minus;
  if (check.status === "insufficient_data") {
    label = "Not enough data";
    tone = "border-warning/40 bg-warning/10 text-warning";
    Icon = CircleAlert;
  } else if (check.status === "no_change") {
    label = "No change";
    tone = "border-border bg-surface-raised text-muted-foreground";
  } else {
    const verdict = judge(check.metric, check.direction);
    label = verdict === "worse" ? "Worse" : "Better";
    tone = verdict === "worse" ? "border-critical/40 bg-critical/10 text-critical" : "border-success/40 bg-success/10 text-success";
    Icon = check.direction === "up" ? TrendingUp : TrendingDown;
  }
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold", tone)}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {label}
    </span>
  );
}
