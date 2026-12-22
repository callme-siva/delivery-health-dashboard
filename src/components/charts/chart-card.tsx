"use client";

import * as React from "react";
import { Info, Table2 } from "lucide-react";
import { cn } from "@/lib/utils";

export type ChartTable = { columns: string[]; rows: (string | number)[][] };

export type Explain = { what: string; read: string; misread: string };

type Props = {
  id: string;
  title: string;
  subtitle?: string;
  explain: Explain;
  table: ChartTable;
  children: React.ReactNode;
  className?: string;
};

const MAX_TABLE_ROWS = 200;

export function ChartCard({ id, title, subtitle, explain, table, children, className }: Props) {
  const [showTable, setShowTable] = React.useState(false);
  const [showExplain, setShowExplain] = React.useState(false);
  const shown = table.rows.slice(0, MAX_TABLE_ROWS);

  return (
    <section aria-labelledby={`${id}-title`} className={cn("min-w-0 rounded-lg border bg-card p-4", className)}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 id={`${id}-title`} className="text-sm font-semibold">
            {title}
          </h3>
          {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        <div className="no-print flex gap-1.5">
          <button
            type="button"
            aria-expanded={showExplain}
            aria-controls={`${id}-explain`}
            className="inline-flex h-8 items-center gap-1 rounded-md border px-2 text-xs hover:bg-surface-hover"
            onClick={() => setShowExplain((v) => !v)}
          >
            <Info className="h-3.5 w-3.5" aria-hidden="true" /> Explain this chart
          </button>
          <button
            type="button"
            aria-pressed={showTable}
            className="inline-flex h-8 items-center gap-1 rounded-md border px-2 text-xs hover:bg-surface-hover"
            onClick={() => setShowTable((v) => !v)}
          >
            <Table2 className="h-3.5 w-3.5" aria-hidden="true" /> {showTable ? "View as chart" : "View as table"}
          </button>
        </div>
      </div>

      {showExplain && (
        <div id={`${id}-explain`} className="mb-3 space-y-1 rounded-md bg-surface-raised p-3 text-xs text-muted-foreground">
          <p>
            <span className="font-semibold text-foreground">What it shows: </span>
            {explain.what}
          </p>
          <p>
            <span className="font-semibold text-foreground">How to read it: </span>
            {explain.read}
          </p>
          <p>
            <span className="font-semibold text-foreground">A common misreading: </span>
            {explain.misread}
          </p>
        </div>
      )}

      {showTable ? (
        <div tabIndex={0} role="region" aria-label={`${title}, data table`} className="max-h-72 overflow-auto rounded-md border">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-surface-raised">
              <tr>
                {table.columns.map((c) => (
                  <th key={c} scope="col" className="px-3 py-1.5 font-semibold">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((row, i) => (
                <tr key={i} className="border-t">
                  {row.map((cell, j) => (
                    <td key={j} className="num px-3 py-1">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {table.rows.length > MAX_TABLE_ROWS && (
            <p className="p-2 text-xs text-muted-foreground">Showing the first {MAX_TABLE_ROWS} of {table.rows.length} rows.</p>
          )}
        </div>
      ) : (
        children
      )}
    </section>
  );
}
