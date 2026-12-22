import { mean, percentile } from "./stats";
import type { ChangeResult } from "./types";

export type DetectOptions = {
  stat?: "p85" | "mean";
  /** Relative change (0.25 = 25%) unless mode is "absolute". */
  threshold?: number;
  minN?: number;
  /** "relative" compares |after − before| ÷ before; "absolute" compares |after − before| directly. */
  mode?: "relative" | "absolute";
};

/**
 * Compares two samples. Not enough observations on either side → "insufficient_data"
 * (never a verdict), and so is a relative change from zero. Otherwise "changed" when the statistic moved by at least the threshold.
 */
export function detectChange(before: number[], after: number[], opts: DetectOptions = {}): ChangeResult {
  const { stat = "p85", threshold = 0.25, minN = 10, mode = "relative" } = opts;
  const n_before = before.length;
  const n_after = after.length;
  if (n_before < minN || n_after < minN) {
    return { status: "insufficient_data", direction: null, before: null, after: null, n_before, n_after };
  }
  const summarize = (values: number[]) => (stat === "mean" ? mean(values) : percentile(values, 85));
  const b = summarize(before) as number;
  const a = summarize(after) as number;
  // A relative change from nothing (0 → anything) has no meaningful size, so there is no verdict.
  if (mode === "relative" && b === 0 && a !== 0) {
    return { status: "insufficient_data", direction: null, before: b, after: a, n_before, n_after };
  }
  const moved = Math.abs(a - b);
  const changed = a !== b && (mode === "absolute" ? moved >= threshold - 1e-12 : moved >= threshold * Math.abs(b) - 1e-12);
  return {
    status: changed ? "changed" : "no_change",
    direction: changed ? (a > b ? "up" : "down") : null,
    before: b,
    after: a,
    n_before,
    n_after,
  };
}
