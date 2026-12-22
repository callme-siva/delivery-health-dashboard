"use client";

import * as React from "react";
import { Upload } from "lucide-react";
import type { ScenarioData } from "@moatlab/flow-metrics";
import { Button } from "@/components/ui/button";
import { FIELDS, FIELD_LABEL, REQUIRED_FIELDS, detectDateOrder, detectMapping, importWorkItems, missingRequired, parseCsv, parseDate, type DateOrder, type Field, type ImportSummary, type Mapping } from "@/lib/data/csv";
import { EmptyState } from "./empty-state";
import { ErrorState } from "./error-state";

type Props = {
  onImported: (data: ScenarioData, summary: ImportSummary) => void;
  onUseSample: () => void;
};

/** `order` is what the person chose; until then the order worked out from the file is used. */
type Parsed = { file: string; rows: string[][]; mapping: Mapping; order?: DateOrder };

const isDateField = (f: Field) => f === "created" || f === "started" || f === "done";

/** Large enough for years of Jira or Azure DevOps history; larger files would freeze the tab while parsing. */
const MAX_FILE_MB = 20;

/** Upload, map columns, preview, import. Everything happens in the browser; nothing is uploaded. */
export function CsvWizard({ onImported, onUseSample }: Props) {
  const [parsed, setParsed] = React.useState<Parsed | null>(null);
  const [unreadable, setUnreadable] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setUnreadable(null);
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      setParsed(null);
      setUnreadable(`it is larger than ${MAX_FILE_MB} MB`);
      return;
    }
    try {
      const rows = parseCsv(await file.text());
      if (rows.length < 2 || (rows[0]?.length ?? 0) < 2) {
        setParsed(null);
        setUnreadable("it has no header row and data rows");
        return;
      }
      setParsed({ file: file.name, rows, mapping: detectMapping(rows[0] as string[]) });
    } catch {
      setParsed(null);
      setUnreadable("the browser couldn't read it as text");
    }
  };

  const missing = parsed ? missingRequired(parsed.mapping) : [];
  const headers = parsed?.rows[0] ?? [];
  const detected = React.useMemo(() => (parsed ? detectDateOrder(parsed.rows, parsed.mapping) : null), [parsed]);
  const order = parsed?.order ?? detected?.order ?? "dmy";

  return (
    <div className="space-y-4">
      <EmptyState code="empty.custom_no_file">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground focus-within:outline focus-within:outline-2 focus-within:outline-offset-2">
          <Upload className="h-4 w-4" aria-hidden="true" />
          Upload CSV
          <input
            ref={inputRef}
            data-testid="csv-input"
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(e) => {
              void onFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        <Button type="button" variant="outline" onClick={onUseSample}>
          Use a sample instead
        </Button>
      </EmptyState>

      {unreadable && <ErrorState code="error.import_unreadable" vars={{ reason: unreadable }} onFallbackToOffline={onUseSample} />}

      {parsed && (
        <section aria-labelledby="map-title" className="space-y-4 rounded-lg border bg-card p-4">
          <h3 id="map-title" className="text-sm font-semibold">
            Match the columns in {parsed.file}
          </h3>

          {missing.length > 0 && <ErrorState code="error.import_missing_column" vars={{ column: missing[0] as string }} onFallbackToOffline={onUseSample} />}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {FIELDS.map((field) => (
              <div key={field} className="space-y-1">
                <label htmlFor={`map-${field}`} className="text-xs font-medium">
                  {FIELD_LABEL[field]}
                  {REQUIRED_FIELDS.includes(field) ? " (required)" : ""}
                </label>
                <select
                  id={`map-${field}`}
                  className="h-9 w-full rounded-md border bg-surface px-2 text-sm"
                  value={parsed.mapping[field] ?? ""}
                  onChange={(e) => {
                    const mapping = { ...parsed.mapping };
                    if (e.target.value === "") delete mapping[field];
                    else mapping[field] = Number(e.target.value);
                    setParsed({ ...parsed, mapping });
                  }}
                >
                  <option value="">Not in this file</option>
                  {headers.map((h, i) => (
                    <option key={`${h}-${i}`} value={i}>
                      {h || `(column ${i + 1})`}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          {detected && (
            <div className="space-y-1">
              <label htmlFor="date-order" className="text-xs font-medium">
                How are dates like 05/03/2026 written?
              </label>
              <select
                id="date-order"
                aria-describedby="date-order-hint"
                className="h-9 w-full rounded-md border bg-surface px-2 text-sm sm:w-80"
                value={order}
                onChange={(e) => setParsed({ ...parsed, order: e.target.value as DateOrder })}
              >
                <option value="dmy">Day first (5 March 2026)</option>
                <option value="mdy">Month first (May 3, 2026)</option>
              </select>
              <p id="date-order-hint" className="text-xs text-muted-foreground">
                {detected.certain ? "Worked out from the dates in your file." : "The dates in your file fit both. Please check this before you import."}
              </p>
            </div>
          )}

          <div tabIndex={0} role="region" aria-label="Preview of the first rows" className="overflow-x-auto rounded-md border">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-raised">
                <tr>
                  {FIELDS.filter((f) => parsed.mapping[f] !== undefined).map((f) => (
                    <th key={f} scope="col" className="px-3 py-1.5 font-semibold">
                      {FIELD_LABEL[f]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {parsed.rows.slice(1, 6).map((row, i) => (
                  <tr key={i} className="border-t">
                    {FIELDS.filter((f) => parsed.mapping[f] !== undefined).map((f) => (
                      <td key={f} className="num px-3 py-1">
                        {row[parsed.mapping[f] as number]}
                        {isDateField(f) && row[parsed.mapping[f] as number]?.trim() ? (
                          <span className="block text-muted-foreground">{parseDate(row[parsed.mapping[f] as number] as string, order) ?? "not recognised"}</span>
                        ) : null}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Button
            type="button"
            disabled={missing.length > 0}
            onClick={() => {
              const { data, summary } = importWorkItems(parsed.rows, parsed.mapping, parsed.file, order);
              onImported(data, summary);
              setParsed(null);
            }}
          >
            Import {parsed.rows.length - 1} rows
          </Button>
        </section>
      )}
    </div>
  );
}
