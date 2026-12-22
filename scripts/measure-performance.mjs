// Measures real timings against a running production build (default http://127.0.0.1:3100).
//   pnpm build && pnpm exec next start -p 3100   (in another terminal)
//   node scripts/measure-performance.mjs
// Prints the median of several runs. Timings come from this machine; hosted numbers will differ.
import { chromium } from "@playwright/test";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3100";
const RUNS = Number(process.env.RUNS ?? 5);
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const tile = '[data-testid="kpi-cycle-time-p85"]';

async function waitForValue(page, expectedNot) {
  await page.waitForFunction(
    ([sel, not]) => {
      const v = document.querySelector(sel)?.getAttribute("data-value");
      return v !== undefined && v !== null && v !== "null" && v !== not;
    },
    [tile, expectedNot],
    { polling: "raf", timeout: 15000 },
  );
}

const browser = await chromium.launch();
const results = { init: [], firstRender: [], loadMeasure: [], switchNew: [], switchCached: [], scrubber: [] };

for (let i = 0; i < RUNS; i++) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`${BASE}/?scenario=nexus-bank`);
  await waitForValue(page, "");
  results.firstRender.push(await page.evaluate(() => performance.now()));
  const measures = await page.evaluate(() => performance.getEntriesByType("measure").map((m) => [m.name, m.duration]));
  results.init.push(measures.find(([n]) => n === "dh-duckdb-init")?.[1] ?? NaN);

  const read = () => page.locator(tile).getAttribute("data-value");
  let before = await read();
  let t0 = Date.now();
  await page.getByTestId("scenario-select").selectOption("apex-fintech");
  await waitForValue(page, before);
  results.switchNew.push(Date.now() - t0);

  before = await read();
  t0 = Date.now();
  await page.getByTestId("scenario-select").selectOption("nexus-bank");
  await waitForValue(page, before);
  results.switchCached.push(Date.now() - t0);

  before = await read();
  t0 = Date.now();
  await page.getByTestId("week-scrubber").fill("14");
  await waitForValue(page, before);
  results.scrubber.push(Date.now() - t0);
  await context.close();
}
await browser.close();

for (const [name, values] of Object.entries(results)) {
  if (values.length === 0 || values.every(Number.isNaN)) continue;
  console.info(`${name}: median ${Math.round(median(values))} ms (runs: ${values.map((v) => Math.round(v)).join(", ")})`);
}
