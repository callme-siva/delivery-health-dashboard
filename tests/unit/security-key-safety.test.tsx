import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { redactKeys, redactDeep } from "@/lib/security/redactor";
import { safeLogger } from "@/lib/security/logger";
import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import { ApiKeyDialog } from "@/components/api-key-dialog";
import { Providers, useKey, useUi } from "@/components/providers";

describe("Security & Key-Safety Baseline", () => {
  const SENSITIVE_KEYS = [
    "sk-proj-abc1234567890abcdef1234567890",
    "sk-ant-api03-abcdefghijklmnopqrstuvwxyz1234567890",
    "AIzaSyD1234567890abcdefghijklmnopqrstuv",
    "gsk_1234567890abcdefghijklmnopqrstuvwxyz",
  ];

  describe("API Key Redaction", () => {
    it("redacts known API key prefixes from strings", () => {
      for (const key of SENSITIVE_KEYS) {
        const text = `Attempting request with authorization: Bearer ${key} to host`;
        const sanitized = redactKeys(text);
        expect(sanitized).not.toContain(key);
        expect(sanitized).toContain("[REDACTED_KEY]");
      }
    });

    it("redacts keys from deep nested structures and arrays", () => {
      const payload = {
        meta: {
          authHeader: "Bearer sk-proj-abc1234567890abcdef1234567890",
          keys: ["sk-ant-api03-abcdefghijklmnopqrstuvwxyz1234567890"],
        },
      };

      const sanitized = redactDeep(payload);
      expect(JSON.stringify(sanitized)).not.toContain("sk-proj");
      expect(JSON.stringify(sanitized)).not.toContain("sk-ant");
      expect(sanitized.meta.authHeader).toBe("Bearer [REDACTED_KEY]");
      expect(sanitized.meta.keys[0]).toBe("[REDACTED_KEY]");
    });

    it("redacts sensitive keys from Error instances without stripping other message context", () => {
      const err = new Error(
        "Request failed for key sk-ant-api03-abcdefghijklmnopqrstuvwxyz1234567890 with code 401"
      );
      const sanitized = redactDeep(err);
      expect(sanitized.message).not.toContain("sk-ant-");
      expect(sanitized.message).toBe("Request failed for key [REDACTED_KEY] with code 401");
    });
  });

  describe("Safe Logger", () => {
    let consoleSpy: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
      consoleSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    });

    afterEach(() => {
      consoleSpy.mockRestore();
    });

    it("sanitizes arguments passed to safeLogger.info", () => {
      safeLogger.info("Executing call with", { key: SENSITIVE_KEYS[0] });
      expect(consoleSpy).toHaveBeenCalled();
      const calledArgs = consoleSpy.mock.calls[0];
      const serialized = JSON.stringify(calledArgs);
      expect(serialized).not.toContain(SENSITIVE_KEYS[0]);
      expect(serialized).toContain("[REDACTED_KEY]");
    });
  });

  describe("Key Storage & Transport Isolation", () => {
    const SECRET = "sk-ant-api03-abcdefghijklmnopqrstuvwxyz1234567890";

    function Harness() {
      const { setKeyOpen } = useUi();
      const { status, config } = useKey();
      return (
        <>
          <button type="button" onClick={() => setKeyOpen(true)}>
            open
          </button>
          <p data-testid="state">{status}</p>
          <p data-testid="held">{config?.apiKey ?? ""}</p>
          <ApiKeyDialog />
        </>
      );
    }

    beforeEach(() => {
      localStorage.clear();
      sessionStorage.clear();
    });

    it("holds the key in memory only: not in localStorage, sessionStorage, cookies or the URL", () => {
      render(
        <Providers>
          <Harness />
        </Providers>,
      );
      fireEvent.click(screen.getByText("open"));
      fireEvent.change(screen.getByTestId("api-key-input"), { target: { value: SECRET } });
      fireEvent.click(screen.getByTestId("api-key-save"));

      expect(screen.getByTestId("state").textContent).toBe("live");
      expect(screen.getByTestId("held").textContent).toBe(SECRET);

      expect(JSON.stringify({ ...localStorage })).not.toContain(SECRET);
      expect(JSON.stringify({ ...sessionStorage })).not.toContain(SECRET);
      expect(document.cookie).not.toContain(SECRET);
      expect(window.location.href).not.toContain(SECRET);
    });

    it("only UI preferences are ever written to localStorage", () => {
      render(
        <Providers>
          <Harness />
        </Providers>,
      );
      fireEvent.click(screen.getByText("open"));
      fireEvent.change(screen.getByTestId("api-key-input"), { target: { value: SECRET } });
      fireEvent.click(screen.getByTestId("api-key-save"));
      for (const key of Object.keys(localStorage)) expect(["dh-theme", "dh-text-size", "dh-intro-done"]).toContain(key);
    });

    it("removes the key from memory when Remove key is clicked", () => {
      render(
        <Providers>
          <Harness />
        </Providers>,
      );
      fireEvent.click(screen.getByText("open"));
      fireEvent.change(screen.getByTestId("api-key-input"), { target: { value: SECRET } });
      fireEvent.click(screen.getByTestId("api-key-save"));
      fireEvent.click(screen.getByText("open"));
      fireEvent.click(screen.getByText("Remove key"));
      expect(screen.getByTestId("state").textContent).toBe("none");
      expect(screen.getByTestId("held").textContent).toBe("");
    });
  });
});
