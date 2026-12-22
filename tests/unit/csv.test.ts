import { describe, expect, it } from "vitest";
import { analyzeScenario } from "@moatlab/flow-metrics";
import { detectDateOrder, detectMapping, importWorkItems, missingRequired, parseCsv, parseDate } from "@/lib/data/csv";

describe("parseCsv", () => {
  it("handles quotes, escaped quotes, commas inside cells and CRLF", () => {
    expect(parseCsv('id,title\r\n1,"Fix, then ""ship"""\r\n2,Plain\r\n')).toEqual([
      ["id", "title"],
      ["1", 'Fix, then "ship"'],
      ["2", "Plain"],
    ]);
  });
  it("detects semicolons and tabs and skips a byte-order mark and blank lines", () => {
    expect(parseCsv("﻿id;done\n\n1;2026-01-02\n")).toEqual([["id", "done"], ["1", "2026-01-02"]]);
    expect(parseCsv("id\tdone\n1\t2026-01-02")).toEqual([["id", "done"], ["1", "2026-01-02"]]);
  });
});

describe("detectMapping", () => {
  it("finds columns by common Jira and Azure DevOps header names", () => {
    const m = detectMapping(["Issue key", "Issue Type", "Created", "Start date", "Resolved", "Squad"]);
    expect(m).toEqual({ id: 0, type: 1, created: 2, started: 3, done: 4, team: 5 });
    expect(missingRequired(m)).toEqual([]);
  });
  it("reports missing required columns", () => {
    expect(missingRequired(detectMapping(["id", "team", "created", "started"]))).toEqual(["done"]);
  });
});

describe("parseDate", () => {
  it.each([
    ["2026-03-05", "2026-03-05"],
    ["2026-03-05T14:30:00Z", "2026-03-05"],
    ["2026/3/5", "2026-03-05"],
    ["05/03/2026", "2026-03-05"],
    ["05-03-2026 10:00", "2026-03-05"],
    ["05/Mar/26 2:14 PM", "2026-03-05"],
    ["5 March 2026", "2026-03-05"],
  ])("reads %s", (input, expected) => expect(parseDate(input)).toBe(expected));
  it.each(["", "yesterday", "2026-13-01", "2026-02-30", "31/02/2026", "05/Foo/26"])("rejects %s", (input) => expect(parseDate(input)).toBeNull());
});

describe("numeric date order", () => {
  const mapping = { started: 0, done: 1 };
  const file = (...cells: string[][]) => [["started", "done"], ...cells];
  it("finds month-first and day-first files from a number above 12", () => {
    expect(detectDateOrder(file(["3/5/2026 2:14:00 PM", "3/17/2026"]), mapping)).toEqual({ order: "mdy", certain: true });
    expect(detectDateOrder(file(["05/03/2026", "17/03/2026"]), mapping)).toEqual({ order: "dmy", certain: true });
  });
  it("says when it can't tell, and when there are no numeric dates", () => {
    expect(detectDateOrder(file(["05/03/2026", "06/03/2026"]), mapping)).toEqual({ order: "dmy", certain: false });
    expect(detectDateOrder(file(["2026-03-05", "05/Mar/26"]), mapping)).toBeNull();
  });
  it("imports a month-first Azure DevOps file correctly", () => {
    const { data, summary } = importWorkItems(file(["3/5/2026 2:14:00 PM", "3/17/2026"]), mapping, "ado.csv", "mdy");
    expect(summary.skipped).toEqual([]);
    expect(data.items[0]).toMatchObject({ started: "2026-03-05", done: "2026-03-17" });
  });
});

describe("importWorkItems", () => {
  const rows = parseCsv(
    [
      "id,team,created,started,done",
      "A-1,Team X,2026-05-01,2026-05-04,2026-05-10",
      "A-2,Team X,2026-05-02,2026-05-05,",
      "A-3,Team X,2026-05-02,not a date,2026-05-12",
      "A-4,Team X,2026-05-02,,2026-05-12",
      "A-5,Team X,2026-05-02,2026-05-08,2026-05-06",
    ].join("\n"),
  );
  const mapping = detectMapping(rows[0] as string[]);
  const { data, summary } = importWorkItems(rows, mapping, "export.csv");

  it("imports usable rows and lists every skipped row with its reason", () => {
    expect(summary.imported).toBe(2);
    expect(summary.skipped).toEqual([
      { row: 4, reason: "started date not recognised" },
      { row: 5, reason: "done but never started" },
      { row: 6, reason: "done before it started" },
    ]);
  });

  it("builds a user-supplied dataset that ends on a Sunday and has no deployments", () => {
    expect(data.meta).toMatchObject({ scenario_id: "custom", data_classification: "user-supplied", organization: "Your file" });
    expect(data.as_of).toBe("2026-05-10"); // a Sunday
    expect(data.weeks).toHaveLength(26);
    expect(data.weeks.at(-1)).toBe("2026-05-04");
    expect(data.deployments).toEqual([]);
    expect(data.teams).toEqual(["Team X"]);
  });

  it("gives items a state history and can be analysed", () => {
    expect(data.items[0]?.state_history.map((h) => h.state)).toEqual(["Backlog", "In Progress", "Done"]);
    const analysis = analyzeScenario(data);
    // Two items are far too few to compare item-based metrics, and there are no deployments at all.
    for (const metric of ["cycle_time_p85", "time_in_review_p85", "item_age_p85", "change_failure_rate", "batch_size"]) {
      expect(analysis.checks.filter((c) => c.metric === metric).every((c) => c.status === "insufficient_data")).toBe(true);
    }
    expect(analysis.findings).toEqual([]);
  });
});
