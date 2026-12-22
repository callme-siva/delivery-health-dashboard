// Acceptance tests: written before the feature and kept stable.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { analyzeScenario, kpiSummary, type ScenarioData, type ScenarioId } from "../../packages/flow-metrics/src/index";

const SCENARIOS: ScenarioId[] = ["nexus-bank", "apex-fintech", "aero-logistics"];
const FAKE_KEY = "sk-acceptance-test-not-a-real-key-0000";

function data(id: ScenarioId): ScenarioData {
  return JSON.parse(readFileSync(path.resolve(__dirname, `../../public/data/${id}.json`), "utf-8")) as ScenarioData;
}

const KPI_IDS = {
  cycle_time_p85: "kpi-cycle-time-p85",
  throughput_per_week: "kpi-throughput",
  wip: "kpi-wip",
  change_failure_rate: "kpi-cfr",
} as const;

async function expectKpis(page: Page, expected: Record<keyof typeof KPI_IDS, number | null>) {
  for (const [key, testId] of Object.entries(KPI_IDS)) {
    const value = expected[key as keyof typeof KPI_IDS];
    await expect(page.getByTestId(testId)).toHaveAttribute("data-value", value === null ? "null" : String(value));
  }
}

test.describe("numbers on screen are the engine's numbers", () => {
  for (const id of SCENARIOS) {
    test(`KPI strip matches kpiSummary: ${id}`, async ({ page }) => {
      await page.goto(`/?scenario=${id}`);
      await expect(page.getByTestId("scenario-select")).toHaveAttribute("data-value", id);
      await expectKpis(page, kpiSummary(data(id)));
    });

    test(`every finding has a card and Team Delta shows no change: ${id}`, async ({ page }) => {
      await page.goto(`/?scenario=${id}`);
      const analysis = analyzeScenario(data(id));
      for (const f of analysis.findings) {
        await expect(page.locator(`[data-testid="change-card"][data-finding-id="${f.id}"]`)).toHaveCount(1);
      }
      const delta = page.locator('[data-testid="change-card"][data-team="Team Delta"]');
      await expect(delta).toHaveCount(7);
      for (const status of await delta.evaluateAll((els) => els.map((e) => e.getAttribute("data-status")))) {
        expect(status).toBe("no_change");
      }
    });
  }

  test("team filter from the URL recomputes the KPIs for that team", async ({ page }) => {
    await page.goto("/?scenario=nexus-bank&team=Team%20Alpha");
    await expect(page.getByTestId("team-select")).toHaveAttribute("data-value", "Team Alpha");
    await expectKpis(page, kpiSummary(data("nexus-bank"), { team: "Team Alpha" }));
  });

  test("time travel: at week 13 the Nexus Bank review finding is not there yet", async ({ page }) => {
    const id = '[data-testid="change-card"][data-finding-id="nexus-bank:team-alpha:time_in_review_p85"]';
    await page.goto("/?scenario=nexus-bank");
    await expect(page.locator(id)).toHaveCount(1);
    await page.goto("/?scenario=nexus-bank&week=13");
    await expect(page.getByTestId("week-scrubber")).toHaveAttribute("data-value", "13");
    await expect(page.locator(id)).toHaveCount(0);
    await expectKpis(page, kpiSummary(data("nexus-bank"), { asOf: "2026-03-29" }));
  });

  test("clicking a finding cross-filters to its team and keeps it in the URL", async ({ page }) => {
    await page.goto("/?scenario=nexus-bank");
    await page.locator('[data-testid="change-card"][data-finding-id="nexus-bank:team-alpha:cycle_time_p85"]').click();
    await expect(page.getByTestId("team-select")).toHaveAttribute("data-value", "Team Alpha");
    expect(new URL(page.url()).searchParams.get("team")).toBe("Team Alpha");
    await page.reload();
    await expect(page.getByTestId("team-select")).toHaveAttribute("data-value", "Team Alpha");
  });
});

test.describe("honesty", () => {
  test("Custom with no file is an empty state, never zeros", async ({ page }) => {
    await page.goto("/?scenario=custom");
    await expect(page.getByTestId("empty-state")).toBeVisible();
    await expect(page.getByTestId("empty-state")).toHaveAttribute("data-message-code", "empty.custom_no_file");
    await expectKpis(page, { cycle_time_p85: null, throughput_per_week: null, wip: null, change_failure_rate: null });
    await expect(page.getByTestId("change-card")).toHaveCount(0);
  });

  test("a CSV without a done column shows the catalog error with a way out", async ({ page }) => {
    await page.goto("/?scenario=custom");
    await page.getByTestId("csv-input").setInputFiles({
      name: "no-done-column.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("id,team,created,started\nW-1,Team Alpha,2026-01-01,2026-01-05\n"),
    });
    const error = page.locator('[data-testid="error-state"][data-message-code="error.import_missing_column"]');
    await expect(error).toBeVisible();
    await expect(error).toContainText("done");
    await expect(page.getByTestId("kpi-cycle-time-p85")).toHaveAttribute("data-value", "null");
  });

  test("a month-first CSV is recognised, previewed and imported", async ({ page }) => {
    await page.goto("/?scenario=custom");
    const csv = "Work Item ID,Work Item Type,Created Date,Activated Date,Closed Date\n1,Bug,3/2/2026,3/5/2026 2:14:00 PM,3/17/2026\n2,Task,3/2/2026,3/6/2026,3/9/2026\n";
    await page.getByTestId("csv-input").setInputFiles({ name: "ado.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
    await expect(page.locator("#date-order")).toHaveValue("mdy");
    await expect(page.getByText("2026-03-17")).toBeVisible();
    await page.getByRole("button", { name: "Import 2 rows" }).click();
    await expect(page.getByTestId("kpi-cycle-time-p85")).toBeVisible();
  });

  test("offline: no request leaves the app's origin", async ({ page, baseURL }) => {
    const origin = new URL(baseURL as string).origin;
    const external: string[] = [];
    page.on("request", (r) => {
      const url = r.url();
      if (!url.startsWith("data:") && !url.startsWith("blob:") && new URL(url).origin !== origin) external.push(url);
    });
    for (const id of SCENARIOS) {
      await page.goto(`/?scenario=${id}`);
      await expect(page.getByTestId("kpi-cycle-time-p85")).not.toHaveAttribute("data-value", "null");
    }
    await page.getByTestId("help-button").click();
    expect(external).toEqual([]);
  });

  test("offline narrative is labelled Sample or Rule-based, never AI", async ({ page }) => {
    await page.goto("/?scenario=nexus-bank");
    const panel = page.getByTestId("narrative-panel");
    await expect(panel).toBeVisible();
    expect(["synthetic-prewritten", "rule-based"]).toContain(await panel.getAttribute("data-provenance"));
    await expect(panel).toContainText(/Sample|Rule-based/);
    await expect(panel).not.toContainText(/AI ·/);
  });

  test("API key lives in memory only", async ({ page, context }) => {
    await page.goto("/?scenario=nexus-bank");
    await expect(page.getByTestId("api-key-status")).toHaveAttribute("data-state", "none");
    await page.getByTestId("api-key-button").click();
    await page.getByTestId("api-key-input").fill(FAKE_KEY);
    await page.getByTestId("api-key-save").click();
    await expect(page.getByTestId("api-key-status")).toHaveAttribute("data-state", "live");

    const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }));
    expect(stored).not.toContain(FAKE_KEY);
    expect(JSON.stringify(await context.cookies())).not.toContain(FAKE_KEY);
    expect(page.url()).not.toContain(FAKE_KEY);

    await page.reload();
    await expect(page.getByTestId("api-key-status")).toHaveAttribute("data-state", "none");
  });
});

test.describe("UI baseline", () => {
  test("theme: light, dark and system, persisted", async ({ page }) => {
    await page.goto("/?scenario=nexus-bank");
    const html = page.locator("html");
    await page.getByTestId("theme-dark").click();
    await expect(html).toHaveAttribute("data-theme", "dark");
    await page.reload();
    await expect(html).toHaveAttribute("data-theme", "dark");
    await page.getByTestId("theme-light").click();
    await expect(html).toHaveAttribute("data-theme", "light");
    await page.emulateMedia({ colorScheme: "dark" });
    await page.getByTestId("theme-system").click();
    await expect(html).toHaveAttribute("data-theme", "dark");
    await page.emulateMedia({ colorScheme: "light" });
    await expect(html).toHaveAttribute("data-theme", "light");
  });

  test("text size changes the root font size and persists", async ({ page }) => {
    await page.goto("/?scenario=nexus-bank");
    const rootPx = () => page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
    await page.getByTestId("text-size-md").click();
    const md = await rootPx();
    await page.getByTestId("text-size-lg").click();
    const lg = await rootPx();
    expect(lg).toBeGreaterThan(md);
    await page.reload();
    expect(await rootPx()).toBe(lg);
    await page.getByTestId("text-size-sm").click();
    expect(await rootPx()).toBeLessThan(md);
  });

  test("? opens Help", async ({ page }) => {
    await page.goto("/?scenario=nexus-bank");
    await page.locator("body").click({ position: { x: 1, y: 1 } });
    await page.keyboard.press("?");
    await expect(page.getByRole("dialog", { name: /help/i })).toBeVisible();
  });

  test("375 px: no sideways scroll, header controls reachable", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/?scenario=apex-fintech");
    await page.getByTestId("text-size-lg").click();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    for (const id of ["api-key-button", "help-button", "theme-dark", "text-size-sm"]) {
      await expect(page.getByTestId(id)).toBeVisible();
    }
  });

  test("print view has a cover with the data date and the synthetic note", async ({ page }) => {
    await page.goto("/print?scenario=apex-fintech");
    await expect(page.locator("body")).toContainText("2026-06-28");
    await expect(page.locator("body")).toContainText(/synthetic/i);
  });

  test("unknown routes return a 404 page", async ({ page }) => {
    const res = await page.goto("/this-page-does-not-exist");
    expect(res?.status()).toBe(404);
  });

  for (const theme of ["light", "dark"] as const) {
    test(`axe: no serious or critical violations (${theme})`, async ({ page }) => {
      await page.goto("/?scenario=nexus-bank");
      await page.getByTestId(`theme-${theme}`).click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      const results = await new AxeBuilder({ page }).analyze();
      const bad = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(bad.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
    });
  }
});
