import * as React from "react";
import { FolderOpen } from "lucide-react";
import { msg, type MessageCode } from "@/lib/messages";
import { cn } from "@/lib/utils";

type Props = {
  /** Catalog key in src/messages/en.json; wording never lives in components. */
  code: MessageCode;
  vars?: Record<string, string | number>;
  /** Actions (buttons, file input) shown under the text. */
  children?: React.ReactNode;
  className?: string;
};

/** Explains why there is nothing to show and offers one way forward. Never fake numbers. */
export function EmptyState({ code, vars, children, className }: Props) {
  const m = msg(code, vars);
  return (
    <div
      data-testid="empty-state"
      data-message-code={code}
      className={cn("flex flex-col items-center rounded-lg border-2 border-dashed bg-surface p-8 text-center", className)}
    >
      <FolderOpen className="mb-3 h-8 w-8 text-muted-foreground" aria-hidden="true" />
      <h3 className="text-base font-bold">{m.title}</h3>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">{m.detail}</p>
      {children && <div className="mt-5 flex flex-wrap items-center justify-center gap-3">{children}</div>}
    </div>
  );
}
