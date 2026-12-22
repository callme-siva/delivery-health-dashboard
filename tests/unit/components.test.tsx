import { readFileSync } from "node:fs";
import path from "node:path";
import { render, screen } from "@testing-library/react";
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { analyzeScenario, type ScenarioData } from "@moatlab/flow-metrics";
import { CoachingPanel } from "@/components/coaching-panel";
import { EmptyState } from "@/components/empty-state";
import { KpiStrip } from "@/components/kpi-strip";
import { StatusBadge } from "@/components/status-badge";
import type { Narrative } from "@/lib/ai/narrative";
import { SAMPLE_NARRATIVES } from "@/lib/narratives";

const data = JSON.parse(readFileSync(path.resolve(__dirname, "../../public/data/nexus-bank.json"), "utf-8")) as ScenarioData;
const analysis = analyzeScenario(data);
const noop = () => {};
const panelProps = { analysis, team: "all", sample: null, live: { status: "idle" } as const, hasKey: false, onGenerate: noop, onCancel: noop, onDismissError: noop, onOpenKey: noop };

describe("KpiStrip", () => {
  it("shows a dash and data-value null when there is no data, never a zero", () => {
    render(<KpiStrip now={null} before={null} />);
    for (const id of ["kpi-cycle-time-p85", "kpi-throughput", "kpi-wip", "kpi-cfr"]) {
      const tile = screen.getByTestId(id);
      expect(tile.getAttribute("data-value")).toBe("null");
      expect(tile.textContent).toContain("—");
    }
  });

  it("exposes the exact number and says whether a change is worse or better in words", () => {
    render(
      <KpiStrip
        now={{ cycle_time_p85: 25, throughput_per_week: 10.5, wip: 40, change_failure_rate: 0.3 }}
        before={{ cycle_time_p85: 19, throughput_per_week: 10.5, wip: 27, change_failure_rate: 0.13 }}
      />,
    );
    expect(screen.getByTestId("kpi-cycle-time-p85").getAttribute("data-value")).toBe("25");
    expect(screen.getByTestId("kpi-cycle-time-p85").textContent).toMatch(/Worse · \+32% vs previous 8 weeks/);
    expect(screen.getByTestId("kpi-throughput").textContent).toMatch(/Steady/);
    expect(screen.getByTestId("kpi-cfr").getAttribute("data-value")).toBe("0.3");
  });
});

describe("CoachingPanel provenance", () => {
  it("labels pre-written samples and never mentions AI as the author", () => {
    render(<CoachingPanel {...panelProps} sample={SAMPLE_NARRATIVES["nexus-bank"]} />);
    const panel = screen.getByTestId("narrative-panel");
    expect(panel.getAttribute("data-provenance")).toBe("synthetic-prewritten");
    expect(panel.textContent).toContain("Sample (pre-written)");
    expect(panel.textContent).not.toContain("AI ·");
  });

  it("falls back to rule-based questions when there is no sample", () => {
    render(<CoachingPanel {...panelProps} />);
    const panel = screen.getByTestId("narrative-panel");
    expect(panel.getAttribute("data-provenance")).toBe("rule-based");
    expect(panel.textContent).toContain("Rule-based");
    expect(panel.textContent).not.toContain("AI ·");
  });

  it("shows the model from the response for a generated brief", () => {
    const generated: Narrative = { ...SAMPLE_NARRATIVES["nexus-bank"], provenance: "generated", provider: "groq", model: "model-from-response", telemetry: { latency_ms: 812, prompt_tokens: 100, completion_tokens: 50 } };
    render(<CoachingPanel {...panelProps} hasKey live={{ status: "ready", narrative: generated }} />);
    const panel = screen.getByTestId("narrative-panel");
    expect(panel.getAttribute("data-provenance")).toBe("generated");
    expect(panel.textContent).toContain("AI · model-from-response");
    expect(panel.textContent).toContain("812 ms");
    expect(panel.textContent).toContain("100 prompt tokens");
  });

  it("offers the key dialog when no key is set", () => {
    const open = vi.fn();
    render(<CoachingPanel {...panelProps} onOpenKey={open} />);
    screen.getByText("Add an API key").click();
    expect(open).toHaveBeenCalled();
  });

  it("shows an error from the catalog with a way out when the live call fails", () => {
    render(<CoachingPanel {...panelProps} hasKey live={{ status: "error", error: { code: "RATE_LIMITED", params: {} } }} />);
    const error = screen.getByTestId("error-state");
    expect(error.getAttribute("data-message-code")).toBe("error.rate_limited");
    expect(screen.getByTestId("fallback-offline-btn")).toBeTruthy();
  });
});

describe("StatusBadge and EmptyState", () => {
  it("uses a word, not only colour, for every status", () => {
    const { rerender } = render(<StatusBadge check={{ status: "changed", direction: "up", metric: "cycle_time_p85" }} />);
    expect(screen.getByText("Worse")).toBeTruthy();
    rerender(<StatusBadge check={{ status: "changed", direction: "up", metric: "throughput" }} />);
    expect(screen.getByText("Better")).toBeTruthy();
    rerender(<StatusBadge check={{ status: "no_change", direction: null, metric: "wip" }} />);
    expect(screen.getByText("No change")).toBeTruthy();
    rerender(<StatusBadge check={{ status: "insufficient_data", direction: null, metric: "wip" }} />);
    expect(screen.getByText("Not enough data")).toBeTruthy();
  });

  it("renders catalog text and exposes its message code", () => {
    render(<EmptyState code="empty.custom_no_file" />);
    expect(screen.getByTestId("empty-state").getAttribute("data-message-code")).toBe("empty.custom_no_file");
    expect(screen.getByText("No data yet")).toBeTruthy();
  });
});
