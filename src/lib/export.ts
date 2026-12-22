import type { Analysis } from "@moatlab/flow-metrics";
import { formatMetric } from "./format";
import { judge, METRIC_META } from "./metrics-meta";

export function findingsJson(analysis: Analysis): string {
  return `${JSON.stringify(analysis.findings, null, 2)}\n`;
}

export function findingsMarkdown(analysis: Analysis, organization: string): string {
  const lines = [
    `# Delivery health: ${organization}`,
    "",
    `Data as of ${analysis.as_of}. Last 4 weeks compared with the 8 weeks before. Calculated by the metrics engine; wording says what may be contributing, not what caused a change.`,
    "",
  ];
  if (analysis.findings.length === 0) {
    lines.push("No metric changed significantly.");
  }
  for (const f of analysis.findings) {
    const verdict = judge(f.metric, f.direction);
    lines.push(`## ${f.team}: ${METRIC_META[f.metric].title}`);
    lines.push("");
    lines.push(`- ${verdict === "worse" ? "Worse" : "Better"}: ${formatMetric(f.metric, f.before)} → ${formatMetric(f.metric, f.after)} (based on ${f.n_before} and ${f.n_after} observations)`);
    for (const factor of f.factors) lines.push(`- May be contributing: ${factor.text}`);
    lines.push("");
  }
  return `${lines.join("\n")}\n`;
}

/** Saves text as a file in the browser. Nothing is sent anywhere. */
export function downloadText(filename: string, text: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
