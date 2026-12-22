import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { ScenarioData, ScenarioId } from "@moatlab/flow-metrics";
import { buildScenarioData, rowsFromScenario } from "@/lib/data/build";

describe.each(["nexus-bank", "apex-fintech", "aero-logistics"] as ScenarioId[])("Parquet row round trip: %s", (id) => {
  const committed = JSON.parse(readFileSync(path.resolve(__dirname, `../../public/data/${id}.json`), "utf-8")) as ScenarioData;

  it("rebuilds exactly the data the generator wrote (so the browser sees what the tests see)", () => {
    const rows = rowsFromScenario(committed);
    expect(buildScenarioData(id, rows.items, rows.deployments)).toEqual(committed);
  });
});
