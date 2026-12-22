// Acceptance tests: written before the feature and kept stable.
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { checkBannedPhrases } from "../../src/lib/ai/banned-words";
import { msg } from "../../src/lib/messages";

type Entry = { title: string; detail: string; action: string };
const ROOT = path.resolve(__dirname, "../..");
const catalog = JSON.parse(readFileSync(path.join(ROOT, "src/messages/en.json"), "utf-8")) as Record<string, Entry>;
const entries = Object.entries(catalog).filter(([k]) => k !== "_meta");

const REQUIRED: Record<string, string[]> = {
  "error.import_missing_column": ["column"],
  "error.import_unreadable": ["reason"],
  "warning.rows_skipped": ["imported", "skipped", "reason"],
  "warning.insufficient_data": ["metric", "team", "n", "min"],
  "empty.custom_no_file": [],
  "error.output_invalid": ["reason"],
  "error.provider_unavailable": ["provider"],
  "error.provider_timeout": ["provider", "seconds"],
  "error.key_invalid": ["provider"],
  "error.wasm_failed": ["reason"],
  "info.littles_law_caveat": [],
  "toast.exported": ["file"],
};

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? files(full) : [full];
  });
}

describe("message catalog", () => {
  it.each(Object.entries(REQUIRED))("has %s with its placeholders", (key, vars) => {
    const entry = catalog[key] as Entry;
    expect(entry, key).toBeDefined();
    const text = `${entry.title} ${entry.detail} ${entry.action}`;
    for (const v of vars) expect(text, `${key} uses {${v}}`).toContain(`{${v}}`);
  });

  it("every entry has a title and detail; every error has a recovery action", () => {
    for (const [key, e] of entries) {
      expect(key).toMatch(/^(error|warning|empty|toast|info)\.[a-z0-9_]+$/);
      expect(e.title.trim(), key).not.toBe("");
      expect(e.detail.trim(), key).not.toBe("");
      if (key.startsWith("error.")) expect(e.action.trim(), key).not.toBe("");
    }
  });

  it("contains no banned phrases", () => {
    expect(checkBannedPhrases(JSON.stringify(catalog)).valid).toBe(true);
    for (const phrase of ["root cause", "guaranteed", "caused by", "definitely", "proven"])
      expect(JSON.stringify(catalog).toLowerCase()).not.toContain(phrase);
  });

  it("msg() fills placeholders", () => {
    expect(msg("error.import_missing_column", { column: "done" }).detail).toContain("'done'");
  });

  it("components and route handlers don't hard-code catalog wording", () => {
    const code = [...files(path.join(ROOT, "src/components")), ...files(path.join(ROOT, "src/app"))]
      .filter((f) => /\.(tsx?|jsx?)$/.test(f))
      .map((f) => [f, readFileSync(f, "utf-8")] as const);
    const offenders: string[] = [];
    for (const [key, e] of entries) {
      for (const text of [e.title, e.detail]) {
        if (text.length < 12 || text.includes("{")) continue;
        for (const [file, src] of code) if (src.includes(text)) offenders.push(`${path.relative(ROOT, file)} copies ${key}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
