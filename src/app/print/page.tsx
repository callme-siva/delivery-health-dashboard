import { Suspense } from "react";
import { PrintReport } from "@/components/print-report";

export const metadata = { title: "Delivery Health · one-page report" };

export default function PrintPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-muted-foreground">Preparing the report…</p>}>
      <PrintReport />
    </Suspense>
  );
}
