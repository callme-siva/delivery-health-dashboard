/**
 * Regular expressions matching sensitive API key patterns:
 * - OpenAI / Generic: sk-[A-Za-z0-9_-]{20,}
 * - Anthropic: sk-ant-[A-Za-z0-9_-]{20,}
 * - Google Gemini: AIza[A-Za-z0-9_-]{30,}
 * - Groq: gsk_[A-Za-z0-9_-]{20,}
 */
const KEY_PATTERNS: RegExp[] = [
  /sk-ant-[A-Za-z0-9_-]{10,}/g,
  /sk-[A-Za-z0-9_-]{15,}/g,
  /AIza[0-9A-Za-z-_]{30,}/g,
  /gsk_[A-Za-z0-9_-]{15,}/g,
];

const REDACTED_REPLACEMENT = "[REDACTED_KEY]";

/**
 * Redacts known API key patterns from a string.
 */
export function redactKeys(input: string): string {
  if (typeof input !== "string") {
    return input;
  }
  let result = input;
  for (const pattern of KEY_PATTERNS) {
    result = result.replace(pattern, REDACTED_REPLACEMENT);
  }
  return result;
}

/**
 * Recursively redacts sensitive keys from any data structure (objects, arrays, errors).
 */
export function redactDeep<T>(value: T): T {
  if (value === null || value === undefined) {
    return value;
  }

  if (typeof value === "string") {
    return redactKeys(value) as unknown as T;
  }

  if (value instanceof Error) {
    const sanitizedError = new Error(redactKeys(value.message));
    sanitizedError.name = value.name;
    if (value.stack) {
      sanitizedError.stack = redactKeys(value.stack);
    }
    return sanitizedError as unknown as T;
  }

  if (Array.isArray(value)) {
    return value.map((item) => redactDeep(item)) as unknown as T;
  }

  if (typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      result[k] = redactDeep(v);
    }
    return result as unknown as T;
  }

  return value;
}
