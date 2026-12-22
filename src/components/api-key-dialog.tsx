"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { SUPPORTED_PROVIDERS, type ProviderId } from "@/lib/ai/types";
import { defaultModel, useKey, useUi } from "./providers";

const PROVIDER_IDS = Object.keys(SUPPORTED_PROVIDERS) as ProviderId[];

export function ApiKeyDialog() {
  const { keyOpen, setKeyOpen, notify } = useUi();
  const { config, saveKey, clearKey } = useKey();
  const [providerId, setProviderId] = React.useState<ProviderId>("groq");
  const [modelId, setModelId] = React.useState(defaultModel("groq"));
  const [apiKey, setApiKey] = React.useState("");

  // Show what is currently held each time the dialog opens.
  React.useEffect(() => {
    if (!keyOpen) return;
    setProviderId(config?.providerId ?? "groq");
    setModelId(config?.modelId ?? defaultModel(config?.providerId ?? "groq"));
    setApiKey(config?.apiKey ?? "");
  }, [keyOpen, config]);

  const provider = SUPPORTED_PROVIDERS[providerId];
  const canSave = !provider.requiresKey || apiKey.trim() !== "";

  return (
    <Dialog open={keyOpen} onOpenChange={setKeyOpen}>
      <DialogContent closeLabel="Close API key panel">
        <DialogTitle className="text-lg font-bold">API key (optional)</DialogTitle>
        <DialogDescription className="mt-1 text-sm text-muted-foreground">
          Everything works without a key. Add your own to get an AI-written brief for the findings.
        </DialogDescription>

        <form
          className="mt-4 space-y-4 text-sm"
          onSubmit={(e) => {
            e.preventDefault();
            if (!canSave) return;
            saveKey({ providerId, modelId: modelId.trim() || provider.defaultModel, apiKey: apiKey.trim() });
            setKeyOpen(false);
            notify("toast.key_saved");
          }}
        >
          <div className="space-y-1.5">
            <label htmlFor="key-provider" className="font-medium">
              Provider
            </label>
            <select
              id="key-provider"
              className="h-10 w-full rounded-md border bg-surface px-2"
              value={providerId}
              onChange={(e) => {
                const next = e.target.value as ProviderId;
                setProviderId(next);
                setModelId(defaultModel(next));
              }}
            >
              {PROVIDER_IDS.map((id) => (
                <option key={id} value={id}>
                  {SUPPORTED_PROVIDERS[id].name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="key-model" className="font-medium">
              Model
            </label>
            <input
              id="key-model"
              className="h-10 w-full rounded-md border bg-surface px-3 font-mono text-xs"
              value={modelId}
              onChange={(e) => setModelId(e.target.value)}
              list="key-models"
            />
            <datalist id="key-models">
              {provider.models.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="key-input" className="font-medium">
              {provider.requiresKey ? "Your API key" : "API key (not needed)"}
            </label>
            <input
              id="key-input"
              data-testid="api-key-input"
              type="password"
              autoComplete="off"
              spellCheck={false}
              disabled={!provider.requiresKey}
              placeholder={provider.requiresKey ? "Paste your key" : "Ollama runs on your computer"}
              className="h-10 w-full rounded-md border bg-surface px-3 font-mono text-xs disabled:opacity-60"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
            />
            {providerId === "ollama" && (
              <p className="text-muted-foreground">Ollama works only when you run this app on your own computer, not on the hosted demo.</p>
            )}
          </div>

          <p className="rounded-md bg-surface-raised p-3 text-muted-foreground">
            Only the computed findings are sent to the provider, never your raw items. Your key is kept in memory for this tab only: it is not stored, logged or put in
            a link, and it disappears when you reload.
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" data-testid="api-key-save" disabled={!canSave}>
              Use this key
            </Button>
            {config && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  clearKey();
                  setApiKey("");
                  setKeyOpen(false);
                  notify("toast.key_cleared");
                }}
              >
                Remove key
              </Button>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
