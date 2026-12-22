import { afterEach, describe, expect, it, vi } from "vitest";
import { getLanguageModel } from "@/lib/ai/provider";

describe("provider selection", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("needs the person's own key and ignores environment keys", () => {
    vi.stubEnv("GROQ_API_KEY", "gsk_from_the_environment_0000000000");
    expect(() => getLanguageModel("groq", "", "")).toThrowError(/API key is required/);
  });

  it("builds a model for each cloud provider from an in-memory key", () => {
    for (const id of ["anthropic", "openai", "google", "groq"] as const) {
      expect(getLanguageModel(id, "test-key-not-real", "")).toBeDefined();
    }
  });

  it("rejects an unknown provider", () => {
    // @ts-expect-error deliberately wrong
    expect(() => getLanguageModel("nope", "key")).toThrowError(/Unsupported provider/);
  });

  it("disables Ollama in production, where it cannot reach the person's computer", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(() => getLanguageModel("ollama", "", "")).toThrowError(/local-only/);
  });

  it("allows Ollama without a key outside production", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(getLanguageModel("ollama", "", "")).toBeDefined();
  });
});
