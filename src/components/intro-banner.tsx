"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";

const KEY = "dh-intro-done";

const STEPS = [
  { title: "1 · Pick a sample organisation", text: "Choose Nexus Bank, Apex FinTech or AeroLogistics in the header. Each has a different pattern hiding in its data." },
  { title: "2 · See what changed and why", text: "The cards on the left show what moved in the last 4 weeks. Select a card to focus on that team, or open its evidence." },
  { title: "3 · Get coaching questions", text: "Below the charts, questions for the team's next retrospective. They work without any key; add your own to have a model write a brief." },
] as const;

/** A short, skippable tour. It sits in the page, so it never blocks anything. */
export function IntroBanner() {
  const [visible, setVisible] = React.useState(false);
  const [step, setStep] = React.useState(0);

  React.useEffect(() => {
    try {
      setVisible(window.localStorage.getItem(KEY) !== "1");
    } catch {
      setVisible(true);
    }
  }, []);

  const finish = () => {
    setVisible(false);
    try {
      window.localStorage.setItem(KEY, "1");
    } catch {
      // The tour simply shows again next visit.
    }
  };

  if (!visible) return null;
  const current = STEPS[step] ?? STEPS[0];

  return (
    <section aria-label="Quick tour" className="no-print rounded-lg border border-primary/40 bg-accent-muted p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">Quick tour · step {step + 1} of 3</p>
          <p className="mt-1 text-sm font-semibold">{current.title}</p>
          <p className="text-sm text-foreground">{current.text}</p>
        </div>
        <div className="flex items-center gap-2">
          {step > 0 && (
            <Button type="button" size="sm" variant="outline" onClick={() => setStep(step - 1)}>
              Back
            </Button>
          )}
          {step < STEPS.length - 1 ? (
            <Button type="button" size="sm" onClick={() => setStep(step + 1)}>
              Next
            </Button>
          ) : (
            <Button type="button" size="sm" onClick={finish}>
              Done
            </Button>
          )}
          <button type="button" className="text-sm text-foreground underline" onClick={finish}>
            Skip tour
          </button>
        </div>
      </div>
    </section>
  );
}
