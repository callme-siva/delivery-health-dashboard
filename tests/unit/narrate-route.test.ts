import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { analyzeScenario, type ScenarioData } from "@moatlab/flow-metrics";

const generateObject = vi.fn();
vi.mock("ai", async (importOriginal) => ({ ...(await importOriginal<typeof import("ai")>()), generateObject: (...args: unknown[]) => generateObject(...args) }));

import { POST } from "@/app/api/narrate/route";

const data = JSON.parse(readFileSync(path.resolve(__dirname, "../../public/data/aero-logistics.json"), "utf-8")) as ScenarioData;
const analysis = analyzeScenario(data);
const KEY = "gsk_fake_key_for_route_tests_0000000000";

function request(body: unknown) {
  return new NextRequest("http://localhost:3000/api/narrate", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) });
}

const valid = { providerId: "groq", modelId: "", apiKey: KEY, scenarioId: "aero-logistics", asOf: analysis.as_of, findings: analysis.findings };

describe("POST /api/narrate", () => {
  beforeEach(() => generateObject.mockReset());

  it("rejects bad JSON, missing findings and unknown providers with a code, not a stack trace", async () => {
    for (const body of ["{not json", { ...valid, findings: [] }, { ...valid, providerId: "nope" }, { ...valid, asOf: "yesterday" }]) {
      const res = await POST(request(body));
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ code: "INVALID_REQUEST" });
    }
  });

  it("requires a key for cloud providers", async () => {
    const res = await POST(request({ ...valid, apiKey: "" }));
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("KEY_REQUIRED");
  });

  it("returns a validated narrative", async () => {
    generateObject.mockResolvedValueOnce({
      object: {
        team_brief: "Work is piling up behind testing in Team Alpha.",
        manager_brief: "One team shows older work in progress.",
        items: analysis.findings.map((f) => ({ finding_id: f.id, retro_questions: ["a?", "b?", "c?"], experiment: "Review the oldest items every day for two weeks." })),
      },
      usage: { promptTokens: 10, completionTokens: 5 },
      response: { modelId: "llama-from-response" },
    });
    const res = await POST(request(valid));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.narrative.model).toBe("llama-from-response");
    expect(JSON.stringify(json)).not.toContain(KEY);
  });

  it("answers a rejected key with 401 and a code, without echoing the key", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    generateObject.mockRejectedValueOnce(Object.assign(new Error(`bad key ${KEY}`), { statusCode: 401 }));
    const res = await POST(request(valid));
    const text = await res.text();
    expect(res.status).toBe(401);
    expect(JSON.parse(text).code).toBe("KEY_INVALID");
    expect(text).not.toContain(KEY);
    expect(JSON.stringify(logged.mock.calls)).not.toContain(KEY);
    logged.mockRestore();
  });

  it("answers an unusable model answer with 422 and the reason", async () => {
    generateObject.mockResolvedValue({ object: { team_brief: "x", manager_brief: "y", items: [] }, usage: {}, response: { modelId: "m" } });
    const res = await POST(request(valid));
    expect(res.status).toBe(422);
    const json = await res.json();
    expect(json.code).toBe("OUTPUT_INVALID");
    expect(json.params.reason).toBeTruthy();
  });
});
