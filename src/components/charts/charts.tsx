"use client";

import * as React from "react";
import type { WorkItem } from "@moatlab/flow-metrics";
import { addDays } from "@moatlab/flow-metrics";
import {
  agingWip,
  cfdSeries,
  chartRange,
  cycleScatter,
  FLOW_STATES,
  throughputSeries,
} from "@/lib/chart-data";
import { formatDays, formatNumber } from "@/lib/format";
import { ChartCard } from "./chart-card";
import { alpha, EChart, type Palette } from "./echart";

type ChartProps = { items: WorkItem[]; asOf: string };

const AXIS = (p: Palette) => ({
  axisLabel: { color: p.muted, fontSize: 11 },
  axisLine: { lineStyle: { color: p.border } },
  axisTick: { lineStyle: { color: p.border } },
});
const SPLIT = (p: Palette) => ({ splitLine: { lineStyle: { color: p.border } } });

function recentShade(p: Palette, asOf: string) {
  return {
    silent: true,
    itemStyle: { color: alpha(p.info, 0.1) },
    data: [[{ xAxis: addDays(asOf, -27) }, { xAxis: asOf }]],
  };
}

function percentileLines(p: Palette, values: { name: string; v: number | null }[]) {
  return {
    silent: true,
    symbol: "none",
    lineStyle: { type: "dashed" as const, color: p.muted },
    label: { color: p.muted, fontSize: 10, formatter: (a: { name: string; value: number }) => `${a.name} ${a.value}d` },
    data: values.filter((x) => x.v !== null).map((x) => ({ name: x.name, yAxis: x.v as number })),
  };
}

export function CfdChart({ items, asOf }: ChartProps) {
  const cfd = React.useMemo(() => cfdSeries(items, chartRange(asOf)), [items, asOf]);
  const build = React.useCallback(
    (p: Palette) => {
      const colors = [p.info, p.good, p.warn, alpha(p.fg, 0.45), alpha(p.muted, 0.45)];
      return {
        animation: false,
        grid: { left: 44, right: 12, top: 34, bottom: 28 },
        tooltip: { trigger: "axis" },
        legend: { top: 0, textStyle: { color: p.muted, fontSize: 11 }, itemWidth: 12, itemHeight: 8 },
        xAxis: { type: "category", data: cfd.days, boundaryGap: false, ...AXIS(p), axisLabel: { color: p.muted, fontSize: 11, interval: 13, formatter: (day: string) => day.slice(5) } },
        yAxis: { type: "value", ...AXIS(p), ...SPLIT(p) },
        series: FLOW_STATES.map((state, i) => ({
          name: state,
          type: "line",
          stack: "flow",
          showSymbol: false,
          itemStyle: { color: colors[i] }, // the legend uses this colour
          lineStyle: { width: 1, color: colors[i] },
          areaStyle: { color: colors[i], opacity: 0.6 },
          data: cfd.counts[state],
          ...(i === 0 ? { markArea: recentShade(p, asOf) } : {}),
        })),
      };
    },
    [cfd, asOf],
  );

  const table = React.useMemo(
    () => ({
      columns: ["Day", ...FLOW_STATES],
      rows: cfd.days
        .map((day, i) => [day, ...FLOW_STATES.map((s) => cfd.counts[s][i] as number)])
        .filter((_, i) => i % 7 === 0 || i === cfd.days.length - 1),
    }),
    [cfd],
  );

  return (
    <ChartCard
      id="cfd"
      title="Cumulative flow"
      subtitle="Items in each state, last 12 weeks. The shaded part is the most recent 4 weeks."
      explain={{
        what: "How many items sit in each state every day, stacked on top of each other.",
        read: "Bands that stay parallel mean work flows steadily. A band that keeps widening is where work is piling up.",
        misread: "A rising top edge only shows that items keep arriving. It says nothing about speed on its own.",
      }}
      table={table}
    >
      <EChart build={build} ariaLabel={`Cumulative flow diagram for the 12 weeks to ${asOf}. Use View as table for the numbers.`} />
    </ChartCard>
  );
}

export function CycleTimeChart({ items, asOf }: ChartProps) {
  const data = React.useMemo(() => cycleScatter(items, chartRange(asOf)), [items, asOf]);
  const build = React.useCallback(
    (p: Palette) => ({
      animation: false,
      grid: { left: 44, right: 56, top: 16, bottom: 28 },
      tooltip: { formatter: (a: { value: [string, number] }) => `Finished ${a.value[0]}<br/>${formatDays(a.value[1])}` },
      xAxis: { type: "time", min: addDays(asOf, -83), max: asOf, ...AXIS(p), axisLabel: { color: p.muted, fontSize: 11, formatter: "{MM}-{dd}", hideOverlap: true } },
      yAxis: { type: "value", name: "days", nameTextStyle: { color: p.muted, fontSize: 11 }, ...AXIS(p), ...SPLIT(p) },
      series: [
        {
          type: "scatter",
          symbolSize: 6,
          itemStyle: { color: alpha(p.info, 0.55) },
          data: data.points.map((pt) => [pt.day, pt.days]),
          markArea: recentShade(p, asOf),
          markLine: percentileLines(p, [
            { name: "50%", v: data.p50 },
            { name: "85%", v: data.p85 },
            { name: "95%", v: data.p95 },
          ]),
        },
      ],
    }),
    [data, asOf],
  );

  const table = React.useMemo(
    () => ({
      columns: ["Item", "Team", "Finished", "Cycle time (days)"],
      rows: [...data.points].sort((a, b) => b.day.localeCompare(a.day)).map((pt) => [pt.id, pt.team, pt.day, pt.days]),
    }),
    [data],
  );

  return (
    <ChartCard
      id="cycle"
      title="Cycle time of finished items"
      subtitle={
        data.p85 === null
          ? "No finished items in this period."
          : `Each dot is an item. 85% finished within ${formatNumber(data.p85, 0)} days (dashed lines: 50%, 85%, 95%).`
      }
      explain={{
        what: "Each dot is one finished item: when it finished and how many days it took from start to done.",
        read: "Dots drifting upward mean items take longer. The dashed lines are the days within which 50%, 85% and 95% of items finished.",
        misread: "An average hides the slow items. The 85th percentile answers 'how long does it usually take, allowing for the slow ones?'",
      }}
      table={table}
    >
      <EChart build={build} ariaLabel={`Scatter of cycle time for items finished in the 12 weeks to ${asOf}. Use View as table for the numbers.`} />
    </ChartCard>
  );
}

const AGING_STATES = ["In Progress", "In Review", "Testing"];

function jitter(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 1000;
  return (h / 1000 - 0.5) * 0.6;
}

export function AgingWipChart({ items, asOf }: ChartProps) {
  const data = React.useMemo(() => agingWip(items, asOf, chartRange(asOf)), [items, asOf]);
  const build = React.useCallback(
    (p: Palette) => ({
      animation: false,
      grid: { left: 44, right: 56, top: 16, bottom: 28 },
      tooltip: { formatter: (a: { value: [number, number]; data: { id: string } }) => `${a.data.id}<br/>${a.value[1]} days old` },
      xAxis: {
        type: "value",
        min: -0.5,
        max: AGING_STATES.length - 0.5,
        interval: 1,
        ...AXIS(p),
        axisLabel: { color: p.muted, fontSize: 11, formatter: (v: number) => AGING_STATES[Math.round(v)] ?? "" },
        splitLine: { show: false },
      },
      yAxis: { type: "value", name: "days old", nameTextStyle: { color: p.muted, fontSize: 11 }, ...AXIS(p), ...SPLIT(p) },
      series: [
        {
          type: "scatter",
          symbolSize: 7,
          itemStyle: { color: alpha(p.warn, 0.7) },
          data: data.points.map((pt) => ({
            id: pt.id,
            value: [Math.max(0, AGING_STATES.indexOf(pt.state)) + jitter(pt.id), pt.age],
          })),
          markLine: percentileLines(p, [
            { name: "50%", v: data.p50 },
            { name: "85%", v: data.p85 },
            { name: "95%", v: data.p95 },
          ]),
        },
      ],
    }),
    [data],
  );

  const table = React.useMemo(
    () => ({
      columns: ["Item", "Team", "State", "Age (days)"],
      rows: [...data.points].sort((a, b) => b.age - a.age).map((pt) => [pt.id, pt.team, pt.state, pt.age]),
    }),
    [data],
  );

  return (
    <ChartCard
      id="aging"
      title="Age of work in progress"
      subtitle={`${data.points.length} items open on ${asOf}. Dashed lines show how long finished items usually took.`}
      explain={{
        what: "Every item still open on this day, placed in its current state, with how many days it has been open.",
        read: "Dots above the 85% line are older than most finished items took. Those are the ones to ask about first.",
        misread: "An old item isn't automatically a problem; it may be waiting on something known. The point is to ask.",
      }}
      table={table}
    >
      <EChart build={build} ariaLabel={`Age of ${data.points.length} items in progress on ${asOf}. Use View as table for the numbers.`} />
    </ChartCard>
  );
}

export function ThroughputChart({ items, asOf, weeks }: ChartProps & { weeks: string[] }) {
  const data = React.useMemo(() => throughputSeries(items, weeks, asOf), [items, weeks, asOf]);
  const build = React.useCallback(
    (p: Palette) => ({
      animation: false,
      grid: { left: 44, right: 56, top: 16, bottom: 28 },
      tooltip: { trigger: "axis" },
      xAxis: { type: "category", data: data.series.map((s) => s.weekStart.slice(5)), ...AXIS(p), axisLabel: { color: p.muted, fontSize: 11, interval: 3 } },
      yAxis: { type: "value", name: "items", nameTextStyle: { color: p.muted, fontSize: 11 }, ...AXIS(p), ...SPLIT(p) },
      series: [
        {
          type: "bar",
          itemStyle: { color: alpha(p.good, 0.75) },
          data: data.series.map((s) => s.count),
          markLine:
            data.mean === null
              ? undefined
              : {
                  silent: true,
                  symbol: "none",
                  lineStyle: { type: "dashed", color: p.muted },
                  label: { color: p.muted, fontSize: 10, formatter: () => `avg ${formatNumber(data.mean as number, 1)}` },
                  data: [{ yAxis: data.mean }],
                },
        },
      ],
    }),
    [data],
  );

  const table = React.useMemo(
    () => ({
      columns: ["Week starting", "Items finished"],
      rows: data.series.map((s) => [s.weekStart, s.count]),
    }),
    [data],
  );

  return (
    <ChartCard
      id="throughput"
      title="Throughput per week"
      subtitle={data.mean === null ? "No complete weeks yet." : `Items finished each week. Average ${formatNumber(data.mean, 1)}.`}
      explain={{
        what: "How many items were finished in each calendar week.",
        read: "A steady run around the average is a stable pace. A lasting drop is worth a conversation.",
        misread: "More items is not always better: if items are getting smaller, throughput can rise while value stays flat.",
      }}
      table={table}
    >
      <EChart build={build} ariaLabel={`Items finished per week, ${data.series.length} weeks to ${asOf}. Use View as table for the numbers.`} />
    </ChartCard>
  );
}
