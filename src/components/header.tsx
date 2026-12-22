"use client";

import * as React from "react";
import { CircleHelp, KeyRound, Laptop, Moon, Sun, Activity } from "lucide-react";
import { cn } from "@/lib/utils";
import { SCENARIOS, SCENARIO_IDS } from "@/lib/scenarios";
import { useKey, usePrefs, useUi, type TextSize, type ThemeChoice } from "./providers";

const THEMES: { value: ThemeChoice; label: string; Icon: typeof Sun }[] = [
  { value: "light", label: "Light theme", Icon: Sun },
  { value: "dark", label: "Dark theme", Icon: Moon },
  { value: "system", label: "Match my device", Icon: Laptop },
];

const SIZES: { value: TextSize; label: string; text: string; testId: string }[] = [
  { value: "sm", label: "A−, smaller text", text: "A−", testId: "text-size-sm" },
  { value: "md", label: "A, normal text", text: "A", testId: "text-size-md" },
  { value: "lg", label: "A+, larger text", text: "A+", testId: "text-size-lg" },
];

const STATUS_LABEL = { none: "no key", live: "key set", error: "key rejected" } as const;
const STATUS_DOT = { none: "bg-muted-foreground", live: "bg-success", error: "bg-critical" } as const;

function Segmented({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex rounded-md border bg-surface p-0.5">
      {children}
    </div>
  );
}

const segmentClass = (active: boolean) =>
  cn(
    "inline-flex h-8 min-w-8 items-center justify-center rounded px-2 text-xs font-semibold transition-colors",
    active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-surface-hover hover:text-foreground",
  );

export function Header({
  scenario,
  onScenarioChange,
}: {
  scenario?: string;
  onScenarioChange?: (value: string) => void;
}) {
  const { theme, setTheme, textSize, setTextSize } = usePrefs();
  const { status } = useKey();
  const { setHelpOpen, setKeyOpen } = useUi();

  return (
    <header className="no-print sticky top-0 z-40 border-b bg-background">
      <div className="mx-auto flex max-w-[1500px] flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 sm:px-6">
        <div className="mr-auto flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Activity className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="leading-tight">
            <p className="text-sm font-bold tracking-tight">Delivery Health</p>
            <p className="hidden text-[11px] text-muted-foreground sm:block">Flow and DORA metrics with coaching questions</p>
          </div>
        </div>

        {onScenarioChange && (
          <>
            <label htmlFor="scenario-select" className="sr-only">
              Organisation
            </label>
            <select
              id="scenario-select"
              data-testid="scenario-select"
              data-value={scenario}
              value={scenario}
              onChange={(e) => onScenarioChange(e.target.value)}
              className="h-9 max-w-full rounded-md border bg-surface px-2 text-sm"
            >
              {SCENARIO_IDS.map((id) => (
                <option key={id} value={id}>
                  {SCENARIOS[id].organization} (sample)
                </option>
              ))}
              <option value="custom">Your CSV file</option>
            </select>
          </>
        )}

        <Segmented label="Theme">
          {THEMES.map(({ value, label, Icon }) => (
            <button
              key={value}
              type="button"
              data-testid={`theme-${value}`}
              aria-label={label}
              aria-pressed={theme === value}
              title={label}
              className={segmentClass(theme === value)}
              onClick={() => setTheme(value)}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
            </button>
          ))}
        </Segmented>

        <Segmented label="Text size">
          {SIZES.map(({ value, label, text, testId }) => (
            <button
              key={value}
              type="button"
              data-testid={testId}
              aria-label={label}
              aria-pressed={textSize === value}
              title={label}
              className={segmentClass(textSize === value)}
              onClick={() => setTextSize(value)}
            >
              {text}
            </button>
          ))}
        </Segmented>

        <button
          type="button"
          data-testid="api-key-button"
          aria-label={`API key: ${STATUS_LABEL[status]}`}
          title="API key (optional)"
          className="inline-flex h-9 items-center gap-2 rounded-md border bg-surface px-2.5 text-sm hover:bg-surface-hover"
          onClick={() => setKeyOpen(true)}
        >
          <span
            data-testid="api-key-status"
            data-state={status}
            aria-hidden="true"
            className={cn("h-2.5 w-2.5 rounded-full", STATUS_DOT[status])}
          />
          <KeyRound className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">API key</span>
        </button>

        <button
          type="button"
          data-testid="help-button"
          aria-label="Help"
          title="Help (press ?)"
          className="inline-flex h-9 w-9 items-center justify-center rounded-md border bg-surface hover:bg-surface-hover"
          onClick={() => setHelpOpen(true)}
        >
          <CircleHelp className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
