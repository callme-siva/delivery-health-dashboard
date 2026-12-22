import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AlertCircle, RefreshCw, ShieldAlert, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { msg, type MessageCode } from "@/lib/messages";

interface ErrorStateProps {
  /** Catalog key in src/messages/en.json; wording never lives in components. */
  code: MessageCode;
  vars?: Record<string, string | number>;
  developerDetails?: string;
  onRetry?: () => void;
  onFallbackToOffline?: () => void;
  className?: string;
}

export function ErrorState({
  code,
  vars,
  developerDetails,
  onRetry,
  onFallbackToOffline,
  className,
}: ErrorStateProps) {
  const [showDetails, setShowDetails] = React.useState(false);
  const { title, detail, action } = msg(code, vars);

  return (
    <Card
      className={cn("border-critical/30 bg-critical/5 text-foreground", className)}
      role="alert"
      data-testid="error-state"
      data-message-code={code}
    >
      <CardContent className="p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="rounded-full bg-critical/15 p-2 text-critical shrink-0">
            <AlertCircle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1 flex-1">
            <h3 className="text-sm font-bold text-critical font-display">{title}</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">{detail}</p>
            {action && <p className="text-xs font-medium leading-relaxed">{action}</p>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {onFallbackToOffline && (
            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={onFallbackToOffline}
              className="text-xs gap-1.5"
              data-testid="fallback-offline-btn"
            >
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              Switch to Offline Demo
            </Button>
          )}

          {onRetry && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRetry}
              className="text-xs gap-1.5"
              data-testid="retry-btn"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry Request
            </Button>
          )}

          {developerDetails && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowDetails(!showDetails)}
              className="text-xs text-muted-foreground ml-auto gap-1"
            >
              <span>Developer details</span>
              {showDetails ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </Button>
          )}
        </div>

        {showDetails && developerDetails && (
          <div className="mt-2 rounded-md bg-background/80 p-3 border border-border text-[11px] font-mono text-muted-foreground overflow-x-auto">
            <pre className="whitespace-pre-wrap">{developerDetails}</pre>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
