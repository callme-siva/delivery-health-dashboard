"use client";

import * as React from "react";
import type { EChartsType, EChartsCoreOption } from "echarts/core";
import { msg } from "@/lib/messages";
import { usePrefs } from "@/components/providers";

export type Palette = {
  fg: string;
  muted: string;
  border: string;
  surface: string;
  good: string;
  bad: string;
  warn: string;
  info: string;
};

/** ECharts only understands comma-separated hsl(), so convert the CSS "213 29% 6%" tokens. */
function token(style: CSSStyleDeclaration, name: string): string {
  const [h = "0", s = "0%", l = "0%"] = style.getPropertyValue(name).trim().split(/\s+/);
  return `hsl(${h}, ${s}, ${l})`;
}

export function readPalette(): Palette {
  const style = getComputedStyle(document.documentElement);
  return {
    fg: token(style, "--foreground"),
    muted: token(style, "--muted-foreground"),
    border: token(style, "--border"),
    surface: token(style, "--surface"),
    good: token(style, "--success"),
    bad: token(style, "--critical"),
    warn: token(style, "--warning"),
    info: token(style, "--primary"),
  };
}

/** Same colour with transparency, e.g. alpha("hsl(1, 2%, 3%)", 0.4). */
export function alpha(color: string, a: number): string {
  return color.replace("hsl(", "hsla(").replace(")", `, ${a})`);
}

let core: Promise<typeof import("echarts/core")> | null = null;

/** Loads only the chart types we use, once, in a separate chunk. */
function loadEcharts() {
  core ??= (async () => {
    const echarts = await import("echarts/core");
    const [charts, components, renderers] = await Promise.all([
      import("echarts/charts"),
      import("echarts/components"),
      import("echarts/renderers"),
    ]);
    echarts.use([
      charts.LineChart,
      charts.ScatterChart,
      charts.BarChart,
      components.GridComponent,
      components.TooltipComponent,
      components.LegendComponent,
      components.MarkLineComponent,
      components.MarkAreaComponent,
      renderers.CanvasRenderer,
    ]);
    return echarts;
  })();
  return core;
}

type Props = {
  /** Builds the chart from the current theme colours. Wrap in useCallback so the chart only redraws when data changes. */
  build: (palette: Palette) => EChartsCoreOption;
  ariaLabel: string;
  height?: number;
};

export function EChart({ build, ariaLabel, height = 280 }: Props) {
  const { resolved } = usePrefs();
  const ref = React.useRef<HTMLDivElement>(null);
  const chart = React.useRef<EChartsType | null>(null);
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    const el = ref.current;
    if (!el) return;
    let observer: ResizeObserver | null = null;

    loadEcharts()
      .then((echarts) => {
        if (cancelled) return;
        chart.current ??= echarts.init(el, undefined, { renderer: "canvas" });
        chart.current.setOption(build(readPalette()), true);
        observer = new ResizeObserver(() => chart.current?.resize());
        observer.observe(el);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
      observer?.disconnect();
    };
    // `resolved` makes the chart pick up the new colours when the theme changes.
  }, [build, resolved]);

  React.useEffect(
    () => () => {
      chart.current?.dispose();
      chart.current = null;
    },
    [],
  );

  if (failed) {
    const m = msg("error.chart_failed");
    return (
      <div role="alert" className="rounded-md border border-critical/40 bg-critical/10 p-3 text-sm">
        <p className="font-semibold">{m.title}</p>
        <p className="text-muted-foreground">
          {m.detail} {m.action}
        </p>
      </div>
    );
  }

  return <div ref={ref} role="img" aria-label={ariaLabel} style={{ height }} className="w-full min-w-0" />;
}
