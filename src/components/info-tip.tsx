"use client";

import * as React from "react";
import { Info } from "lucide-react";

/** A small "i" button that shows a definition on hover, focus or click. */
export function InfoTip({ text, label }: { text: string; label: string }) {
  const [open, setOpen] = React.useState(false);
  const id = React.useId();
  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
    >
      <button
        type="button"
        aria-label={`What is ${label}?`}
        aria-describedby={open ? id : undefined}
        aria-expanded={open}
        className="rounded p-0.5 text-muted-foreground hover:text-foreground"
        onClick={() => setOpen((v) => !v)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
      >
        <Info className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      {open && (
        <span id={id} role="tooltip" className="absolute left-0 top-full z-30 mt-1 w-56 rounded-md border bg-popover p-2 text-xs font-normal text-popover-foreground shadow-lg">
          {text}
        </span>
      )}
    </span>
  );
}
