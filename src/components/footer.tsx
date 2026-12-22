import { ExternalLink } from "lucide-react";

export function Footer() {
  return (
    <footer className="no-print mt-12 border-t bg-surface-raised">
      <div className="mx-auto grid max-w-[1500px] gap-6 px-4 py-8 text-sm sm:px-6 md:grid-cols-[2fr_1fr]">
        <div className="space-y-2">
          <p className="font-semibold">About</p>
          <p className="text-muted-foreground">
            Built by Sivakumar Periasamy, Agile Coach (
            <a className="inline-flex items-center gap-1 text-primary underline" href="https://moatlab.in" target="_blank" rel="noreferrer">
              moatlab.in <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
            ).
          </p>
          <p className="text-muted-foreground">
            <span className="font-medium text-foreground">Why I built this:</span> I replaced Excel QBR tracking with ADO dashboards for 14 squads. Charts weren&apos;t the hard
            part. Helping people ask the right question about the chart was.
          </p>
        </div>
        <ul className="space-y-1.5 text-muted-foreground">
          <li>
            <a
              className="inline-flex items-center gap-1 text-primary underline"
              href="https://github.com/callme-siva/delivery-health-dashboard"
              target="_blank"
              rel="noreferrer"
            >
              GitHub <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </li>
          <li>Version {process.env.NEXT_PUBLIC_APP_VERSION ?? "0.1.0"}</li>
          <li>All sample data is synthetic.</li>
          <li>Your API key stays in this browser tab&apos;s memory and is never stored.</li>
        </ul>
      </div>
    </footer>
  );
}
