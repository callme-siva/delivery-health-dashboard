export type ProviderId = "anthropic" | "openai" | "google" | "groq" | "ollama";

export type AIErrorCode =
  | "INVALID_REQUEST"
  | "KEY_REQUIRED"
  | "KEY_INVALID"
  | "PROVIDER_ERROR"
  | "PROVIDER_TIMEOUT"
  | "OUTPUT_INVALID"
  | "OLLAMA_DISABLED_IN_PROD"
  | "RATE_LIMITED"
  | "UNKNOWN_ERROR";

export class AIAdapterError extends Error {
  public readonly code: AIErrorCode;

  constructor(message: string, code: AIErrorCode) {
    super(message);
    this.name = "AIAdapterError";
    this.code = code;
  }
}

export interface ProviderConfig {
  id: ProviderId;
  name: string;
  defaultModel: string;
  models: string[];
  requiresKey: boolean;
  localOnly?: boolean;
}

// Verified on 2026-10-05 against official provider documentation (see docs/MODELS.md)
export const SUPPORTED_PROVIDERS: Record<ProviderId, ProviderConfig> = {
  anthropic: {
    id: "anthropic",
    name: "Anthropic Claude",
    defaultModel: "claude-sonnet-5-5",
    models: ["claude-sonnet-5-5", "claude-haiku-5-5"],
    requiresKey: true,
  },
  openai: {
    id: "openai",
    name: "OpenAI",
    defaultModel: "gpt-6-luna",
    models: ["gpt-6-luna", "gpt-6.1-sol", "gpt-6-astra"],
    requiresKey: true,
  },
  google: {
    id: "google",
    name: "Google Gemini",
    defaultModel: "gemini-3.8-flash",
    models: ["gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-3.1-pro-preview"],
    requiresKey: true,
  },
  groq: {
    id: "groq",
    name: "Groq (Fast Inference)",
    defaultModel: "llama-3.3-70b-versatile",
    models: ["llama-3.3-70b-versatile", "llama-3.1-8b-instant", "deepseek-r1-distill-llama-70b"],
    requiresKey: true,
  },
  ollama: {
    id: "ollama",
    name: "Ollama (Local Only)",
    defaultModel: "llama3.2",
    models: ["llama3.2", "llama3.3", "qwen2.5-coder"],
    requiresKey: false,
    localOnly: true,
  },
};
