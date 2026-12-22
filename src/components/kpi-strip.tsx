import { TrendingDown, TrendingUp, Minus } from "lucide-react";
import type { KpiSummary, MetricId } from "@moatlab/flow-metrics";
import { formatMetric, formatNumber, formatRelativeChange } from "@/lib/format";
import { judge, METRIC_META } from "@/lib/metrics-meta";
import { cn } from "@/lib/utils";
import { InfoTip } from "./info-tip";

type Tile = {
  testId: string;
  metric: MetricId;
  label: string;
  value: number | null;
  baseline: number | null;
  /** Text that follows the number, e.g. "per week". */
  suffix: string;
  /** Which metric decides whether up is good or bad. */
  judgeAs: MetricId;
};

function tiles(now: KpiSummary, before: KpiSummary): Tile[] {
  return [
    { testId: "kpi-cycle-time-p85", metric: "cycle_time_p85", label: "Cycle time (85th percentile)", value: now.cycle_time_p85, baseline: before.cycle_time_p85, suffix: "days", judgeAs: "cycle_time_p85" },
    { testId: "kpi-throughput", metric: "throughput", label: "Throughput", value: now.throughput_per_week, baseline: before.throughput_per_week, suffix: "items per week", judgeAs: "throughput" },
    { testId: "kpi-wip", metric: "wip", label: "Work in progress", value: now.wip, baseline: before.wip, suffix: "items open (average)", judgeAs: "wip" },
    { testId: "kpi-cfr", metric: "change_failure_rate", label: "Change fail rate", value: now.change_failure_rate, baseline: before.change_failure_rate, suffix: "of deployments failed", judgeAs: "change_failure_rate" },
  ];
}

function bigNumber(tile: Tile): string {
  if (tile.value === null) return "—";
  if (tile.metric === "change_failure_rate") return formatMetric("change_failure_rate", tile.value);
  return formatNumber(tile.value, tile.metric === "cycle_time_p85" ? 0 : 1);
}

function Delta({ tile }: { tile: Tile }) {
  const change = formatRelativeChange(tile.baseline, tile.value);
  if (tile.value === null || tile.baseline === null || change === null) {
    return <p className="text-xs text-muted-foreground">No comparison yet</p>;
  }
  const ratio = tile.baseline === 0 ? 0 : (tile.value - tile.baseline) / Math.abs(tile.baseline);
  const steady = Math.abs(ratio) < 0.05;
  const direction = ratio > 0 ? "up" : "down";
  const verdict = steady ? "none" : judge(tile.judgeAs, direction);
  const Icon = steady ? Minus : direction === "up" ? TrendingUp : TrendingDown;
  const word = steady ? "Steady" : verdict === "worse" ? "Worse" : "Better";
  return (
    <p className={cn("flex items-center gap-1 text-xs font-medium", verdict === "worse" ? "text-critical" : verdict === "better" ? "text-success" : "text-muted-foreground")}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span>
        {word} · {change} vs previous 8 weeks
      </span>
    </p>
  );
}

export function KpiStrip({ now, before }: { now: KpiSummary | null; before: KpiSummary | null }) {
  const empty: KpiSummary = { cycle_time_p85: null, throughput_per_week: null, wip: null, change_failure_rate: null };
  const list = tiles(now ?? empty, before ?? empty);
  return (
    <section aria-label="Key numbers, last 4 weeks" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {list.map((tile) => (
        <div
          key={tile.testId}
          data-testid={tile.testId}
          data-value={tile.value === null ? "null" : String(tile.value)}
          className="min-w-0 rounded-lg border bg-card p-3 sm:p-4"
        >
          <div className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
            <span>{tile.label}</span>
            <InfoTip text={METRIC_META[tile.metric].what} label={tile.label} />
          </div>
          <p className="num mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{bigNumber(tile)}</p>
          <p className="text-xs text-muted-foreground">{tile.value === null ? "no data yet" : tile.suffix}</p>
          <div className="mt-1.5">
            <Delta tile={tile} />
          </div>
        </div>
      ))}
      <p className="col-span-full text-xs text-muted-foreground">
        A quick comparison for the team shown. The cards below flag only larger moves that rest on enough data, so a small difference here can sit beside &ldquo;No change&rdquo; there.
      </p>
    </section>
  );
}
