import { addDays, dayNumber, isoFromDayNumber, type ScenarioData, type WorkItem } from "@moatlab/flow-metrics";
import { WEEK_COUNT } from "../scenarios";

/** The columns we can read from a Jira or Azure DevOps export. `started` and `done` are required. */
export const FIELDS = ["id", "team", "type", "created", "started", "done"] as const;
export type Field = (typeof FIELDS)[number];
export const REQUIRED_FIELDS: Field[] = ["started", "done"];
export type Mapping = Partial<Record<Field, number>>;

export const FIELD_LABEL: Record<Field, string> = {
  id: "Item ID",
  team: "Team",
  type: "Type",
  created: "Created date",
  started: "Started date",
  done: "Done date",
};

const SYNONYMS: Record<Field, string[]> = {
  id: ["id", "key", "issue key", "work item id", "item id"],
  team: ["team", "squad", "area path", "area"],
  type: ["type", "issue type", "work item type"],
  created: ["created", "created date", "creation date", "created at", "created_at"],
  started: ["started", "start date", "started date", "start", "in progress", "activated date", "started at", "started_at"],
  done: ["done", "done date", "resolved", "resolved date", "closed", "closed date", "completed", "resolution date", "done at", "done_at"],
};

/** Splits CSV text into rows. Handles quotes, escaped quotes, commas, semicolons and tabs. */
export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^﻿/, "");
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = [",", ";", "\t"].map((d) => ({ d, n: firstLine.split(d).length })).sort((a, b) => b.n - a.n)[0]?.d ?? ",";

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i] as string;
    if (quoted) {
      if (c === '"' && clean[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === delimiter) {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && clean[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      if (row.some((v) => v.trim() !== "")) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((v) => v.trim() !== "")) rows.push(row);
  return rows;
}

/** Guesses which column holds each field from its header. */
export function detectMapping(headers: string[]): Mapping {
  const mapping: Mapping = {};
  const normalized = headers.map((h) => h.trim().toLowerCase());
  for (const field of FIELDS) {
    const index = normalized.findIndex((h) => SYNONYMS[field].includes(h));
    if (index >= 0) mapping[field] = index;
  }
  return mapping;
}

export function missingRequired(mapping: Mapping): Field[] {
  return REQUIRED_FIELDS.filter((f) => mapping[f] === undefined);
}

/** How to read numeric dates such as 05/03/2026: day first (5 March) or month first (May 3). */
export type DateOrder = "dmy" | "mdy";
const DATE_FIELDS: Field[] = ["created", "started", "done"];
const NUMERIC_DATE = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?:[T\s,].*)?$/;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/**
 * ISO dates and datetimes, YYYY/MM/DD, Jira's 05/Mar/26 2:14 PM (also 05 Mar 2026), and numeric dates in the
 * given order. Anything else is not a date.
 */
export function parseDate(value: string, order: DateOrder = "dmy"): string | null {
  const v = value.trim();
  if (!v) return null;
  let y: string | undefined;
  let m: string | undefined;
  let d: string | undefined;
  let match = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/.exec(v);
  if (match) [, y, m, d] = match;
  else if ((match = NUMERIC_DATE.exec(v))) {
    if (order === "mdy") [, m, d, y] = match;
    else [, d, m, y] = match;
  } else if ((match = /^(\d{1,2})[/\s-]([a-z]{3})[a-z]*[/\s-](\d{4}|\d{2})(?:[T\s,].*)?$/i.exec(v))) {
    const month = MONTHS.indexOf((match[2] as string).toLowerCase()) + 1;
    d = match[1];
    m = month > 0 ? String(month) : undefined;
    y = match[3]?.length === 2 ? `20${match[3]}` : match[3];
  }
  if (!y || !m || !d) return null;
  const iso = `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  const day = dayNumber(iso);
  return Number.isNaN(day) || isoFromDayNumber(day) !== iso ? null : iso;
}

/**
 * Works out the order of numeric dates from the whole file: a number above 12 can only be a day.
 * Returns null when the file has no numeric dates; `certain` is false when the dates fit both orders (or neither).
 */
export function detectDateOrder(rows: string[][], mapping: Mapping): { order: DateOrder; certain: boolean } | null {
  let numeric = false;
  let dayFirst = false;
  let monthFirst = false;
  for (const row of rows.slice(1)) {
    for (const field of DATE_FIELDS) {
      const index = mapping[field];
      const match = index === undefined ? null : NUMERIC_DATE.exec((row[index] ?? "").trim());
      if (!match) continue;
      numeric = true;
      if (Number(match[1]) > 12) dayFirst = true;
      if (Number(match[2]) > 12) monthFirst = true;
    }
  }
  if (!numeric) return null;
  return { order: monthFirst && !dayFirst ? "mdy" : "dmy", certain: dayFirst !== monthFirst };
}

export type SkippedRow = { row: number; reason: string };
export type ImportSummary = { file: string; imported: number; skipped: SkippedRow[] };

/** Monday of the week containing `iso`, and the Sunday that ends it. */
function weekBounds(iso: string): { monday: string; sunday: string } {
  const sinceMonday = (dayNumber(iso) + 3) % 7;
  return { monday: addDays(iso, -sinceMonday), sunday: addDays(iso, 6 - sinceMonday) };
}

/** Turns CSV rows into a dataset the engine can analyse. Rows that can't be used are listed, not dropped silently. */
export function importWorkItems(rows: string[][], mapping: Mapping, file: string, order: DateOrder = "dmy"): { data: ScenarioData; summary: ImportSummary } {
  const cell = (row: string[], field: Field) => (mapping[field] === undefined ? "" : (row[mapping[field] as number] ?? "").trim());
  const items: WorkItem[] = [];
  const skipped: SkippedRow[] = [];

  rows.slice(1).forEach((row, i) => {
    const line = i + 2; // spreadsheet row number: header is row 1
    const started = cell(row, "started") ? parseDate(cell(row, "started"), order) : null;
    const done = cell(row, "done") ? parseDate(cell(row, "done"), order) : null;
    const created = cell(row, "created") ? parseDate(cell(row, "created"), order) : null;
    if (cell(row, "started") && !started) return void skipped.push({ row: line, reason: "started date not recognised" });
    if (cell(row, "done") && !done) return void skipped.push({ row: line, reason: "done date not recognised" });
    if (cell(row, "created") && !created) return void skipped.push({ row: line, reason: "created date not recognised" });
    if (done && !started) return void skipped.push({ row: line, reason: "done but never started" });
    if (started && done && done < started) return void skipped.push({ row: line, reason: "done before it started" });
    if (!started && !done && !created) return void skipped.push({ row: line, reason: "no dates" });

    const begin = created ?? started ?? (done as string);
    const type = cell(row, "type").toLowerCase();
    const history = [{ state: "Backlog", at: created && started && created > started ? started : begin }];
    if (started) history.push({ state: "In Progress", at: started });
    if (done) history.push({ state: "Done", at: done });
    items.push({
      id: cell(row, "id") || `ROW-${line}`,
      team: cell(row, "team") || "All work",
      type: type.includes("bug") ? "bug" : type.includes("task") ? "task" : "story",
      created: history[0]?.at ?? begin,
      started,
      done,
      blocked_days: 0,
      state_history: history,
    });
  });

  const dates = items.flatMap((it) => [it.created, it.started, it.done].filter((d): d is string => d !== null));
  const latest = dates.sort().at(-1) ?? "2026-01-04";
  const { sunday } = weekBounds(latest);
  const lastMonday = addDays(sunday, -6);
  const teams = [...new Set(items.map((it) => it.team))].sort();

  const data: ScenarioData = {
    meta: { schema_version: "1.0", scenario_id: "custom", organization: "Your file", data_classification: "user-supplied", generator: `csv-import:${file}` },
    as_of: sunday,
    weeks: Array.from({ length: WEEK_COUNT }, (_, k) => addDays(lastMonday, (k - (WEEK_COUNT - 1)) * 7)),
    teams,
    items,
    deployments: [],
  };
  return { data, summary: { file, imported: items.length, skipped } };
}
