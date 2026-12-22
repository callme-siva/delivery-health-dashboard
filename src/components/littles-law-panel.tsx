"use client";

import * as React from "react";
import { littlesLawCycleTimeDays, type KpiSummary } from "@moatlab/flow-metrics";
import { formatDays, formatNumber } from "@/lib/format";
import { msg } from "@/lib/messages";

type Props = {
  kpi: KpiSummary;
  /** Average cycle time of items finished in the last 4 weeks, for comparison. */
  actualMeanCycleDays: number | null;
};

/** What Little's Law implies for cycle time if work in progress changes. An estimate, never a forecast. */
export function LittlesLawPanel({ kpi, actualMeanCycleDays }: Props) {
  const [percent, setPercent] = React.useState(100);
  const caveat = msg("info.littles_law_caveat");
  const wip = kpi.wip;
  const perDay = kpi.throughput_per_week === null ? null : kpi.throughput_per_week / 7;
  const expected = wip !== null && perDay !== null ? littlesLawCycleTimeDays(wip, perDay) : null;
  const whatIf = wip !== null && perDay !== null ? littlesLawCycleTimeDays((wip * percent) / 100, perDay) : null;

  return (
    <section aria-labelledby="littles-title" className="space-y-3 rounded-lg border bg-card p-4 sm:p-5">
      <div>
        <h2 id="littles-title" className="text-base font-bold">
          What-if: work in progress and cycle time
        </h2>
        <p className="text-xs text-muted-foreground">Little&apos;s Law: average cycle time = work in progress ÷ throughput.</p>
      </div>

      {expected === null ? (
        <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">There is not enough data yet to apply Little&apos;s Law. Pick a team that finished work in the last 4 weeks.</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <dl className="space-y-1.5 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Average items open</dt>
              <dd className="num font-semibold">{formatNumber(wip ?? 0, 1)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Items finished per day</dt>
              <dd className="num font-semibold">{formatNumber(perDay ?? 0, 2)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Expected average cycle time</dt>
              <dd className="num font-semibold">{formatDays(expected)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Measured average cycle time</dt>
              <dd className="num font-semibold">{formatDays(actualMeanCycleDays)}</dd>
            </div>
          </dl>

          <div className="space-y-2 text-sm">
            <label htmlFor="wip-percent" className="font-medium">
              If work in progress were <span className="num">{percent}%</span> of today&apos;s
            </label>
            <input
              id="wip-percent"
              type="range"
              min={50}
              max={150}
              step={5}
              value={percent}
              onChange={(e) => setPercent(Number(e.target.value))}
              className="w-full accent-[hsl(var(--primary))]"
            />
            <p>
              At the same throughput, the expected average cycle time would be{" "}
              <span className="num font-bold">{formatDays(whatIf)}</span>.
            </p>
          </div>
        </div>
      )}

      <p className="rounded-md bg-surface-raised p-3 text-xs text-muted-foreground">
        <span className="font-semibold text-foreground">{caveat.title}. </span>
        {caveat.detail}
      </p>
    </section>
  );
}
