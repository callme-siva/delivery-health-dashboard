import { describe, expect, it } from "vitest";
import { DEFAULT_VIEW, parseView, serializeView } from "@/lib/url-state";

describe("view state in the URL", () => {
  it("falls back to defaults for missing or invalid values", () => {
    expect(parseView(new URLSearchParams(""))).toEqual(DEFAULT_VIEW);
    expect(parseView(new URLSearchParams("scenario=nope&week=abc&tab=zzz"))).toEqual(DEFAULT_VIEW);
  });
  it("clamps the week to 1–26", () => {
    expect(parseView(new URLSearchParams("week=0")).week).toBe(1);
    expect(parseView(new URLSearchParams("week=99")).week).toBe(26);
  });
  it("round-trips a full view and leaves defaults out", () => {
    const view = { scenario: "apex-fintech", team: "Team Alpha", week: 13, tab: "coaching" } as const;
    expect(parseView(new URLSearchParams(serializeView(view)))).toEqual(view);
    expect(serializeView({ ...DEFAULT_VIEW, scenario: "nexus-bank" })).toBe("scenario=nexus-bank");
  });
  it("accepts the custom scenario", () => {
    expect(parseView(new URLSearchParams("scenario=custom")).scenario).toBe("custom");
  });
});
