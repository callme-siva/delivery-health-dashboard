export const DEFAULT_BANNED_PHRASES = [
  "root cause",
  "guaranteed",
  "will improve by",
  "100%",
  "predicted outcome",
  "absolute certainty",
  "proven",
  "definitely",
  "caused by",
] as const;

export const DEFAULT_ALLOW_LIST = [
  "100% offline",
  "100% test coverage",
  "100% synthetic",
  "100% client-side",
  "100% secure claims are prohibited",
] as const;

export interface BannedPhraseViolation {
  phrase: string;
  index: number;
  matchedText: string;
  context: string;
}

export interface BannedPhraseCheckResult {
  valid: boolean;
  violations: BannedPhraseViolation[];
}

/**
 * Checks text for ungrounded AI claims and banned phrasing.
 * Allows specific approved phrases via allowList to prevent false positives.
 */
export function checkBannedPhrases(
  text: string,
  options: {
    bannedPhrases?: readonly string[];
    allowList?: readonly string[];
  } = {}
): BannedPhraseCheckResult {
  if (!text || typeof text !== "string") {
    return { valid: true, violations: [] };
  }

  const banned = options.bannedPhrases ?? DEFAULT_BANNED_PHRASES;
  const allowList = options.allowList ?? DEFAULT_ALLOW_LIST;

  // Mask out allowed phrases first so they are not caught
  let sanitizedText = text;
  for (const allowed of allowList) {
    const escaped = allowed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "gi");
    sanitizedText = sanitizedText.replace(regex, (match) => "_".repeat(match.length));
  }

  const violations: BannedPhraseViolation[] = [];

  for (const phrase of banned) {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    // Word boundary or non-alphanumeric match
    const regex = new RegExp(`(?:\\b|(?<=\\s|^))${escaped}(?:\\b|(?=\\s|$|[.,!?;]))`, "gi");
    let match: RegExpExecArray | null;

    while ((match = regex.exec(sanitizedText)) !== null) {
      const index = match.index;
      const start = Math.max(0, index - 25);
      const end = Math.min(text.length, index + phrase.length + 25);
      const context = text.slice(start, end).trim();

      violations.push({
        phrase,
        index,
        matchedText: text.slice(index, index + match[0].length),
        context: `...${context}...`,
      });
    }
  }

  return {
    valid: violations.length === 0,
    violations,
  };
}
