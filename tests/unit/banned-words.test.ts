import { describe, it, expect } from "vitest";
import { checkBannedPhrases } from "@/lib/ai/banned-words";

describe("Banned-Phrase Checker", () => {
  it("flags prohibited unproven claims in text", () => {
    const prohibitedSamples = [
      "The root cause of the delivery delay is monolithic architecture.",
      "Implementing this experiment will guaranteed reduce lead time.",
      "We will improve by 40% next quarter.",
      "This process has a 100% success rate without failure.",
    ];

    for (const sample of prohibitedSamples) {
      const result = checkBannedPhrases(sample);
      expect(result.valid).toBe(false);
      expect(result.violations.length).toBeGreaterThan(0);
    }
  });

  it("permits allow-listed legitimate phrasing without false positives", () => {
    const allowedSamples = [
      "This app supports a 100% offline demo mode with zero API keys.",
      "The test suite achieves 100% test coverage for domain rules.",
      "All benchmark data uses 100% synthetic scenarios with no client names.",
      "100% secure claims are prohibited across all documentation.",
    ];

    for (const sample of allowedSamples) {
      const result = checkBannedPhrases(sample);
      expect(result.valid).toBe(true);
      expect(result.violations).toHaveLength(0);
    }
  });

  it("returns contextual match details for violations", () => {
    const text = "System analysis indicates that the root cause is queue contention.";
    const result = checkBannedPhrases(text);

    expect(result.valid).toBe(false);
    expect(result.violations[0]?.phrase).toBe("root cause");
    expect(result.violations[0]?.context).toContain("root cause");
  });

  it("allows custom allow-lists and custom banned phrases", () => {
    const text = "Custom pattern with unique-bad-word and 100% custom allowed.";
    const result = checkBannedPhrases(text, {
      bannedPhrases: ["unique-bad-word", "100%"],
      allowList: ["100% custom allowed"],
    });

    expect(result.valid).toBe(false);
    expect(result.violations).toHaveLength(1);
    expect(result.violations[0]?.phrase).toBe("unique-bad-word");
  });
});
