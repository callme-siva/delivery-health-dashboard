"use client";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useUi } from "./providers";

const LABELS = [
  ["Calculated", "A number produced by the metrics engine from the data. No AI involved."],
  ["Rule-based", "Coaching questions chosen by fixed rules from what the engine found. No AI."],
  ["Sample (pre-written)", "Text written in advance for the sample data. It shows what a brief looks like; no model produced it."],
  ["AI · model name", "Written by the model you chose, from the computed findings only. Checked before it is shown."],
] as const;

const GLOSSARY = [
  ["Cycle time", "Days from starting an item to finishing it."],
  ["85th percentile", "Eighty-five out of every hundred items took this long or less. It is less distorted by a few extreme items than an average."],
  ["Work in progress (WIP)", "Items started and not yet done."],
  ["Throughput", "Items finished per week."],
  ["Change fail rate", "The share of deployments that failed and needed a fix or rollback."],
  ["Little's Law", "In a stable system, average cycle time = work in progress ÷ throughput."],
] as const;

export function HelpDialog() {
  const { helpOpen, setHelpOpen } = useUi();
  return (
    <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
      <DialogContent className="max-w-2xl" closeLabel="Close help">
        <DialogTitle className="text-lg font-bold">Help</DialogTitle>
        <DialogDescription className="mt-1 text-sm text-muted-foreground">
          What this app does, where the numbers come from, and what the labels mean. Press ? any time to open this.
        </DialogDescription>

        <div className="mt-5 space-y-5 text-sm">
          <section>
            <h3 className="mb-1 font-semibold">How it works</h3>
            <p className="text-muted-foreground">
              The numbers come from a small calculation engine that runs in your browser on the data you choose. It compares the last 4 weeks with the 8 weeks
              before and only flags a change when it is large enough and based on enough items. Where a sample is too small it says &ldquo;Not enough
              data&rdquo; instead of guessing. Wording says what <em>may</em> be contributing, not what caused a change.
            </p>
            <p className="mt-2 text-muted-foreground">
              AI is optional. Without a key you get fixed coaching questions and pre-written sample briefs. With your own key, the model writes a brief from the
              computed findings only (never your raw items) and the result is checked before it is shown.
            </p>
          </section>

          <section>
            <h3 className="mb-1 font-semibold">Data</h3>
            <p className="text-muted-foreground">
              The three organisations are synthetic: Nexus Bank, Apex FinTech and AeroLogistics, with planted patterns. You can also upload a CSV export from Jira or
              Azure DevOps; it is read in your browser and never uploaded.
            </p>
          </section>

          <section>
            <h3 className="mb-1 font-semibold">What the labels mean</h3>
            <dl className="space-y-1.5">
              {LABELS.map(([term, text]) => (
                <div key={term} className="flex flex-col sm:flex-row sm:gap-3">
                  <dt className="w-44 shrink-0 font-medium">{term}</dt>
                  <dd className="text-muted-foreground">{text}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section>
            <h3 className="mb-1 font-semibold">Words used here</h3>
            <dl className="space-y-1.5">
              {GLOSSARY.map(([term, text]) => (
                <div key={term} className="flex flex-col sm:flex-row sm:gap-3">
                  <dt className="w-44 shrink-0 font-medium">{term}</dt>
                  <dd className="text-muted-foreground">{text}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section>
            <h3 className="mb-1 font-semibold">Keyboard</h3>
            <p className="text-muted-foreground">
              <kbd className="rounded border px-1.5 font-mono text-xs">?</kbd> opens this help. <kbd className="rounded border px-1.5 font-mono text-xs">Tab</kbd> moves through controls and{" "}
              <kbd className="rounded border px-1.5 font-mono text-xs">Esc</kbd> closes panels. Every chart has a &ldquo;View as table&rdquo; button.
            </p>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}
