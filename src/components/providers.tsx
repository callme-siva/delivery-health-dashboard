"use client";

import * as React from "react";
import { X } from "lucide-react";
import { msg, type MessageCode } from "@/lib/messages";
import { SUPPORTED_PROVIDERS, type ProviderId } from "@/lib/ai/types";

/* ---------- theme and text size (UI preferences; the only things stored in localStorage) ---------- */

export type ThemeChoice = "light" | "dark" | "system";
export type TextSize = "sm" | "md" | "lg";
export const THEME_KEY = "dh-theme";
export const TEXT_SIZE_KEY = "dh-text-size";
export const TEXT_SIZE_PX: Record<TextSize, number> = { sm: 14, md: 16, lg: 19 };

type Resolved = "light" | "dark";

type PrefsValue = {
  theme: ThemeChoice;
  resolved: Resolved;
  setTheme: (t: ThemeChoice) => void;
  textSize: TextSize;
  setTextSize: (s: TextSize) => void;
};

const PrefsContext = React.createContext<PrefsValue | null>(null);

function readStored<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    const value = window.localStorage.getItem(key);
    return allowed.includes(value as T) ? (value as T) : fallback;
  } catch {
    return fallback;
  }
}

function store(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage can be blocked (private windows); the preference then lasts for this visit only.
  }
}

function systemTheme(): Resolved {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/* ---------- API key: held in React state only, never stored, logged or put in a URL ---------- */

export type KeyConfig = { providerId: ProviderId; modelId: string; apiKey: string };
export type KeyStatus = "none" | "live" | "error";

type KeyValue = {
  config: KeyConfig | null;
  status: KeyStatus;
  saveKey: (config: KeyConfig) => void;
  clearKey: () => void;
  markKeyError: () => void;
};

const KeyContext = React.createContext<KeyValue | null>(null);

/* ---------- toasts, help and key dialogs ---------- */

type Toast = { id: number; code: MessageCode; vars?: Record<string, string | number> };

type UiValue = {
  notify: (code: MessageCode, vars?: Record<string, string | number>) => void;
  helpOpen: boolean;
  setHelpOpen: (open: boolean) => void;
  keyOpen: boolean;
  setKeyOpen: (open: boolean) => void;
};

const UiContext = React.createContext<UiValue | null>(null);

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = React.useState<ThemeChoice>("system");
  const [resolved, setResolved] = React.useState<Resolved>("light");
  const [textSize, setTextSizeState] = React.useState<TextSize>("md");
  // The <head> script has already applied the saved choices; don't overwrite them before they are read here.
  const [prefsLoaded, setPrefsLoaded] = React.useState(false);
  const [config, setConfig] = React.useState<KeyConfig | null>(null);
  const [keyError, setKeyError] = React.useState(false);
  const [toasts, setToasts] = React.useState<Toast[]>([]);
  const [helpOpen, setHelpOpen] = React.useState(false);
  const [keyOpen, setKeyOpen] = React.useState(false);
  const nextToast = React.useRef(1);

  // Read saved preferences once on the client (the inline script in <head> already applied them).
  React.useEffect(() => {
    setThemeState(readStored(THEME_KEY, ["light", "dark", "system"] as const, "system"));
    setTextSizeState(readStored(TEXT_SIZE_KEY, ["sm", "md", "lg"] as const, "md"));
    setPrefsLoaded(true);
  }, []);

  // Apply the theme and follow the operating system while "system" is chosen.
  React.useEffect(() => {
    if (!prefsLoaded) return;
    const apply = () => {
      const next: Resolved = theme === "system" ? systemTheme() : theme;
      const root = document.documentElement;
      if (root.dataset.theme !== next) {
        // Switch without colour transitions, so nothing is ever shown (or measured) half-way between themes.
        root.classList.add("theme-switching");
        window.requestAnimationFrame(() => window.requestAnimationFrame(() => root.classList.remove("theme-switching")));
      }
      setResolved(next);
      root.dataset.theme = next;
      root.classList.toggle("dark", next === "dark");
    };
    apply();
    if (theme !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme, prefsLoaded]);

  React.useEffect(() => {
    if (prefsLoaded) document.documentElement.style.fontSize = `${TEXT_SIZE_PX[textSize]}px`;
  }, [textSize, prefsLoaded]);

  // "?" opens Help unless the person is typing.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "?" && !e.ctrlKey && !e.metaKey && !e.altKey && !isTypingTarget(e.target)) {
        e.preventDefault();
        setHelpOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const prefs = React.useMemo<PrefsValue>(
    () => ({
      theme,
      resolved,
      setTheme: (t) => {
        store(THEME_KEY, t);
        setThemeState(t);
      },
      textSize,
      setTextSize: (s) => {
        store(TEXT_SIZE_KEY, s);
        setTextSizeState(s);
      },
    }),
    [theme, resolved, textSize],
  );

  const keys = React.useMemo<KeyValue>(
    () => ({
      config,
      status: keyError ? "error" : config ? "live" : "none",
      saveKey: (c) => {
        setConfig(c);
        setKeyError(false);
      },
      clearKey: () => {
        setConfig(null);
        setKeyError(false);
      },
      markKeyError: () => setKeyError(true),
    }),
    [config, keyError],
  );

  const ui = React.useMemo<UiValue>(
    () => ({
      notify: (code, vars) => {
        const id = nextToast.current++;
        setToasts((t) => [...t, { id, code, vars }]);
        window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
      },
      helpOpen,
      setHelpOpen,
      keyOpen,
      setKeyOpen,
    }),
    [helpOpen, keyOpen],
  );

  return (
    <PrefsContext.Provider value={prefs}>
      <KeyContext.Provider value={keys}>
        <UiContext.Provider value={ui}>
          {children}
          <div
            role="status"
            aria-live="polite"
            className="no-print pointer-events-none fixed bottom-4 right-4 z-[60] flex max-w-[calc(100vw-2rem)] flex-col gap-2"
          >
            {toasts.map((t) => {
              const m = msg(t.code, t.vars);
              return (
                <div key={t.id} className="pointer-events-auto flex max-w-sm items-start gap-3 rounded-lg border bg-card p-3 text-sm shadow-lg">
                  <div>
                    <p className="font-semibold">{m.title}</p>
                    <p className="text-muted-foreground">{m.detail}</p>
                  </div>
                  <button
                    type="button"
                    aria-label="Dismiss"
                    className="rounded p-1 text-muted-foreground hover:bg-surface-hover"
                    onClick={() => setToasts((all) => all.filter((x) => x.id !== t.id))}
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        </UiContext.Provider>
      </KeyContext.Provider>
    </PrefsContext.Provider>
  );
}

function need<T>(value: T | null, name: string): T {
  if (!value) throw new Error(`${name} must be used inside <Providers>`);
  return value;
}

export const usePrefs = () => need(React.useContext(PrefsContext), "usePrefs");
export const useKey = () => need(React.useContext(KeyContext), "useKey");
export const useUi = () => need(React.useContext(UiContext), "useUi");

export function defaultModel(providerId: ProviderId): string {
  return SUPPORTED_PROVIDERS[providerId].defaultModel;
}
