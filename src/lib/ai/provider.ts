import type { LanguageModel } from "ai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAI } from "@ai-sdk/openai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createGroq } from "@ai-sdk/groq";
import { AIAdapterError, ProviderId, SUPPORTED_PROVIDERS } from "./types";

/**
 * Instantiates the Vercel AI SDK model using exclusively the in-memory BYOK key.
 * Live mode NEVER reads process.env.*_API_KEY (env keys are restricted strictly to scripts/record-fixtures.ts).
 */
export function getLanguageModel(
  providerId: ProviderId,
  apiKey?: string,
  modelId?: string,
  baseUrl?: string
): LanguageModel {
  const config = SUPPORTED_PROVIDERS[providerId];
  if (!config) {
    throw new AIAdapterError(`Unsupported provider: ${providerId}`, "INVALID_REQUEST");
  }

  // Live key validation: mandatory for cloud providers
  if (config.requiresKey) {
    if (!apiKey || apiKey.trim() === "") {
      throw new AIAdapterError(
        `API key is required for live mode with ${config.name}`,
        "KEY_REQUIRED"
      );
    }
  }

  const targetModel = modelId || config.defaultModel;

  switch (providerId) {
    case "anthropic": {
      const anthropic = createAnthropic({
        apiKey: apiKey?.trim() ?? "",
      });
      return anthropic(targetModel);
    }
    case "openai": {
      // Ignore client-supplied baseUrl for cloud OpenAI
      const openai = createOpenAI({
        apiKey: apiKey?.trim() ?? "",
      });
      return openai(targetModel);
    }
    case "google": {
      const google = createGoogleGenerativeAI({
        apiKey: apiKey?.trim() ?? "",
      });
      return google(targetModel);
    }
    case "groq": {
      const groq = createGroq({
        apiKey: apiKey?.trim() ?? "",
      });
      return groq(targetModel);
    }
    case "ollama": {
      // In production, Ollama is disabled
      if (process.env.NODE_ENV === "production") {
        throw new AIAdapterError(
          "Ollama is a local-only provider and is disabled in production environments.",
          "OLLAMA_DISABLED_IN_PROD"
        );
      }

      // In non-production, only accept localhost / 127.0.0.1 base URLs
      let effectiveBaseUrl = "http://localhost:11434";
      if (baseUrl && typeof baseUrl === "string") {
        try {
          const parsed = new URL(baseUrl);
          if (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") {
            effectiveBaseUrl = baseUrl.replace(/\/+$/, "");
          }
        } catch {
          // fallback to default
        }
      }

      const ollama = createOpenAI({
        baseURL: `${effectiveBaseUrl}/v1`,
        apiKey: "ollama",
      });
      return ollama(targetModel);
    }
    default: {
      throw new AIAdapterError(`Unsupported provider: ${providerId}`, "INVALID_REQUEST");
    }
  }
}
