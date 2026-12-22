import type { DoraSummary } from "@moatlab/flow-metrics";
import { formatDays, formatNumber, formatPercent } from "@/lib/format";
import { InfoTip } from "./info-tip";

type Props = { dora: DoraSummary };

/** DORA's four delivery measures for the last 4 weeks. Definitions follow https://dora.dev. */
export function DoraTiles({ dora }: Props) {
  const tiles = [
    {
      label: "Deployment frequency",
      value: dora.deployments_per_week === null ? "—" : formatNumber(dora.deployments_per_week, 1),
      unit: dora.deployments_per_week === null ? "no deployments in this period" : "deployments per week",
      tip: "How often the team deploys to production. Higher and steadier is better.",
    },
    {
      label: "Change lead time (proxy)",
      value: formatDays(dora.change_lead_time_p50_days),
      unit: "median, start to done",
      tip: "DORA measures the time from a code commit to production. This data has no commit times, so the median cycle time of finished items stands in for it.",
    },
    {
      label: "Change fail rate",
      value: formatPercent(dora.change_failure_rate),
      unit: "of deployments failed",
      tip: "The share of deployments that failed and needed a fix or rollback.",
    },
    {
      label: "Failed deployment recovery time",
      value: formatDays(dora.recovery_time_p50_days),
      unit: "median, failure to fix",
      tip: "How long it takes to restore service after a failed deployment. Shown only for failures that have been restored.",
    },
  ];

  return (
    <section aria-label="DORA delivery measures, last 4 weeks" className="space-y-2">
      <h3 className="text-sm font-semibold">
        DORA measures <span className="font-normal text-muted-foreground">· last 4 weeks</span>
      </h3>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="min-w-0 rounded-lg border bg-card p-3">
            <div className="flex items-start gap-1 text-xs font-medium text-muted-foreground">
              <span>{t.label}</span>
              <InfoTip text={t.tip} label={t.label} />
            </div>
            <p className="num mt-1 text-xl font-bold">{t.value}</p>
            <p className="text-xs text-muted-foreground">{t.unit}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
