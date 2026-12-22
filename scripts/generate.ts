/**
 * Deterministic synthetic data generator (fixed seed, no Math.random).
 * `pnpm generate` writes public/data/<scenario>.json (used by tests and docs) and the Parquet
 * files DuckDB-WASM loads in the browser: <scenario>.parquet (work items) and
 * <scenario>.deployments.parquet (deployments).
 * Planted patterns are described in data/README.md.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parquetWriteBuffer } from "hyparquet-writer";
import {
  addDays,
  dayNumber,
  isoFromDayNumber,
  type Deployment,
  type ScenarioData,
  type ScenarioId,
  type WorkItem,
} from "../packages/flow-metrics/src/index";
import { AS_OF, FIRST_WEEK, GENERATOR_NAME, GENERATOR_SEED, SCENARIOS, SCENARIO_IDS, WEEK_COUNT } from "../src/lib/scenarios";

// ---------- seeded randomness ----------
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash32(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

type Rng = () => number;
type Weighted = [value: number, weight: number][];

function randInt(rng: Rng, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

// ---------- team behaviour ----------
type DeployPlan = { batch: number[]; failRate: number };

type Profile = {
  startsPerWeek: number;
  dev: Weighted;
  review: Weighted;
  test: Weighted;
  deploysPerWeek: number;
  deploy: DeployPlan;
};

/** Planted pattern for one team. Week numbers are 1-based (week 1 starts FIRST_WEEK). */
type Pattern = {
  /** Extra days in review for work entering review in this week. */
  reviewShift?: (week: number) => number;
  /** From `fromWeek`, a share of items waits a long time in Testing (manual regression). */
  testStuck?: { fromWeek: number; share: number; days: [number, number] };
  /** Override the deployment plan from a given week. */
  deployFrom?: { week: number; plan: DeployPlan };
};

/**
 * Items per week and the length of the duration lists divide evenly (12 per week, lists of 24),
 * so an unchanged team repeats the same pattern every 2 weeks and snapshots 4 weeks apart match.
 */
const LIST_SIZE = 24;

const STEADY: Profile = {
  startsPerWeek: 12,
  dev: [[2, 25], [3, 35], [4, 25], [5, 15]],
  review: [[3, 15], [4, 30], [5, 30], [6, 25]],
  test: [[1, 30], [2, 40], [3, 30]],
  deploysPerWeek: 5,
  deploy: { batch: [2, 2, 3, 1, 2], failRate: 0.08 },
};

const PATTERNS: Record<ScenarioId, Record<string, Pattern>> = {
  "nexus-bank": {
    // Review time climbs steadily from week 14.
    "Team Alpha": { reviewShift: (week) => (week >= 14 ? Math.round((week - 13) * 1.5) : 0) },
  },
  "apex-fintech": {
    // Step change at week 21: bigger deployments, more failures.
    "Team Alpha": { deployFrom: { week: 21, plan: { batch: [5, 4, 6, 5, 5], failRate: 0.3 } } },
  },
  "aero-logistics": {
    // From week 18, a third of the work waits behind manual regression.
    "Team Alpha": { testStuck: { fromWeek: 18, share: 0.35, days: [30, 70] } },
  },
};

/** Start generating before week 1 so the earliest analysis windows have data. */
const GENERATION_START = "2025-09-15";

function weekNumber(iso: string): number {
  return Math.floor((dayNumber(iso) - dayNumber(FIRST_WEEK)) / 7) + 1;
}

function isWeekday(day: number): boolean {
  // 1970-01-01 (day 0) was a Thursday.
  return (day + 3) % 7 < 5;
}

function slug(team: string): string {
  return team.toLowerCase().replace(/\s+/g, "-");
}

/**
 * A shuffled list of exactly `size` values, each appearing in proportion to its weight
 * (largest-remainder rounding). Items walk through these lists in turn, so every run of
 * `size` items has the same mix and the metrics of an unchanged team stay steady: the control
 * team must not raise false alarms.
 */
function spread(rng: Rng, table: Weighted, size = LIST_SIZE): number[] {
  const total = table.reduce((sum, [, w]) => sum + w, 0);
  const shares = table.map(([value, weight]) => ({ value, exact: (weight / total) * size, count: 0 }));
  for (const share of shares) share.count = Math.floor(share.exact);
  let missing = size - shares.reduce((sum, share) => sum + share.count, 0);
  for (const share of [...shares].sort((x, y) => y.exact - Math.floor(y.exact) - (x.exact - Math.floor(x.exact)))) {
    if (missing-- <= 0) break;
    share.count++;
  }
  const list = shares.flatMap((share) => Array.from({ length: share.count }, () => share.value));
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j] as number, list[i] as number];
  }
  return list;
}

function generateItems(rng: Rng, team: string, pattern: Pattern): WorkItem[] {
  const profile = STEADY;
  const devList = spread(rng, profile.dev);
  const reviewList = spread(rng, profile.review);
  const testList = spread(rng, profile.test);
  const items: WorkItem[] = [];
  const last = dayNumber(AS_OF);
  let stuckDebt = 0;
  let k = 0;

  for (let day = dayNumber(GENERATION_START); day <= last; day++) {
    if (!isWeekday(day)) continue;
    // Whole-number split of the week's starts across Mon–Fri (12 per week → 2,2,3,2,3).
    const weekday = (day + 3) % 7;
    const count =
      Math.floor(((weekday + 1) * profile.startsPerWeek) / 5) - Math.floor((weekday * profile.startsPerWeek) / 5);
    for (let n = 0; n < count; n++, k++) {
      const start = isoFromDayNumber(day);
      const created = addDays(start, -randInt(rng, 1, 8));
      const dev = devList[k % devList.length] as number;
      const reviewEnters = addDays(start, dev);
      const review = Math.max(
        1,
        (reviewList[(k * 7 + 3) % reviewList.length] as number) + (pattern.reviewShift?.(weekNumber(reviewEnters)) ?? 0),
      );
      let test = testList[(k * 5 + 1) % testList.length] as number;
      if (pattern.testStuck && weekNumber(start) >= pattern.testStuck.fromWeek) {
        stuckDebt += pattern.testStuck.share;
        if (stuckDebt >= 1) {
          stuckDebt -= 1;
          test = randInt(rng, pattern.testStuck.days[0], pattern.testStuck.days[1]);
        }
      }

      const history: { state: string; at: string }[] = [
        { state: "Backlog", at: created },
        { state: "In Progress", at: start },
      ];
      let cursor = dayNumber(start) + dev;
      history.push({ state: "In Review", at: isoFromDayNumber(cursor) });
      if (review >= 2 && k % 6 === 2) {
        // Sent back once: review, rework, review again. Total time in review stays `review`.
        const firstReview = Math.ceil(review / 2);
        cursor += firstReview;
        history.push({ state: "In Progress", at: isoFromDayNumber(cursor) });
        cursor += k % 4 === 0 ? 2 : 1;
        history.push({ state: "In Review", at: isoFromDayNumber(cursor) });
        cursor += review - firstReview;
      } else {
        cursor += review;
      }
      history.push({ state: "Testing", at: isoFromDayNumber(cursor) });
      cursor += test;
      const done = isoFromDayNumber(cursor);
      const finished = done <= AS_OF;
      if (finished) history.push({ state: "Done", at: done });

      const kind = rng();
      items.push({
        id: "",
        team,
        type: kind < 0.7 ? "story" : kind < 0.9 ? "bug" : "task",
        created,
        started: start,
        done: finished ? done : null,
        blocked_days: rng() < 0.15 ? randInt(rng, 1, 3) : 0,
        state_history: history.filter((h) => h.at <= AS_OF),
      });
    }
  }
  return items;
}

function generateDeployments(rng: Rng, team: string, pattern: Pattern, prefix: string): Deployment[] {
  const out: Deployment[] = [];
  const last = dayNumber(AS_OF);
  let failureDebt = 0;
  let counter = hash32(team) % 5;
  let changeNo = 0;

  for (let weekStart = dayNumber(GENERATION_START); weekStart <= last; weekStart += 7) {
    const weekDays = Array.from({ length: 5 }, (_, d) => weekStart + d).filter((d) => d <= last && isWeekday(d));
    const perWeek = STEADY.deploysPerWeek;
    const days: number[] = [];
    for (let j = 0; j < perWeek; j++) days.push(weekDays[Math.floor(rng() * weekDays.length)] ?? weekStart);
    days.sort((a, b) => a - b);
    for (const day of days) {
      if (day > last) continue;
      const iso = isoFromDayNumber(day);
      const plan = pattern.deployFrom && weekNumber(iso) >= pattern.deployFrom.week ? pattern.deployFrom.plan : STEADY.deploy;
      const batch = plan.batch[counter % plan.batch.length] ?? 1;
      counter++;
      failureDebt += plan.failRate;
      const failed = failureDebt >= 1;
      if (failed) failureDebt -= 1;
      const restored = failed ? addDays(iso, randInt(rng, 1, 3)) : null;
      out.push({
        id: "",
        team,
        deploy_at: iso,
        change_ids: Array.from({ length: batch }, () => `${prefix}-C${++changeNo}-${slug(team)}`),
        failed,
        restored_at: restored !== null && restored <= AS_OF ? restored : null,
      });
    }
  }
  return out;
}

export function generateScenario(id: ScenarioId, seed: number = GENERATOR_SEED): ScenarioData {
  const info = SCENARIOS[id];
  const items: WorkItem[] = [];
  const deployments: Deployment[] = [];

  for (const team of info.teams) {
    const pattern = PATTERNS[id][team] ?? {};
    items.push(...generateItems(mulberry32(hash32(`${seed}:${id}:${team}:items`)), team, pattern));
    deployments.push(...generateDeployments(mulberry32(hash32(`${seed}:${id}:${team}:deploys`)), team, pattern, info.prefix));
  }

  const teamOrder = (team: string) => info.teams.indexOf(team);
  items.sort((a, b) => (a.started as string).localeCompare(b.started as string) || teamOrder(a.team) - teamOrder(b.team));
  items.forEach((item, i) => (item.id = `${info.prefix}-${1001 + i}`));
  deployments.sort((a, b) => a.deploy_at.localeCompare(b.deploy_at) || teamOrder(a.team) - teamOrder(b.team));
  deployments.forEach((d, i) => (d.id = `${info.prefix}-D${1001 + i}`));

  return {
    meta: {
      schema_version: "1.0",
      scenario_id: id,
      organization: info.organization,
      data_classification: "synthetic",
      generator: `${GENERATOR_NAME}@${seed}`,
    },
    as_of: AS_OF,
    weeks: Array.from({ length: WEEK_COUNT }, (_, k) => addDays(FIRST_WEEK, k * 7)),
    teams: info.teams,
    items,
    deployments,
  };
}

// ---------- parquet for DuckDB-WASM ----------
export function parquetBuffers(data: ScenarioData): { items: ArrayBuffer; deployments: ArrayBuffer } {
  const items = parquetWriteBuffer({
    columnData: [
      { name: "idx", data: data.items.map((_, i) => i), type: "INT32" },
      { name: "id", data: data.items.map((i) => i.id), type: "STRING" },
      { name: "team", data: data.items.map((i) => i.team), type: "STRING" },
      { name: "type", data: data.items.map((i) => i.type), type: "STRING" },
      { name: "created", data: data.items.map((i) => i.created), type: "STRING" },
      { name: "started", data: data.items.map((i) => i.started), type: "STRING" },
      { name: "done", data: data.items.map((i) => i.done), type: "STRING" },
      { name: "blocked_days", data: data.items.map((i) => i.blocked_days), type: "INT32" },
      { name: "state_history", data: data.items.map((i) => JSON.stringify(i.state_history)), type: "STRING" },
    ],
  });
  const deployments = parquetWriteBuffer({
    columnData: [
      { name: "idx", data: data.deployments.map((_, i) => i), type: "INT32" },
      { name: "id", data: data.deployments.map((d) => d.id), type: "STRING" },
      { name: "team", data: data.deployments.map((d) => d.team), type: "STRING" },
      { name: "deploy_at", data: data.deployments.map((d) => d.deploy_at), type: "STRING" },
      { name: "change_ids", data: data.deployments.map((d) => JSON.stringify(d.change_ids)), type: "STRING" },
      { name: "failed", data: data.deployments.map((d) => d.failed), type: "BOOLEAN" },
      { name: "restored_at", data: data.deployments.map((d) => d.restored_at), type: "STRING" },
    ],
  });
  return { items, deployments };
}

function main(): void {
  const dir = path.resolve(__dirname, "../public/data");
  mkdirSync(dir, { recursive: true });
  for (const id of SCENARIO_IDS) {
    const data = generateScenario(id);
    writeFileSync(path.join(dir, `${id}.json`), `${JSON.stringify(data)}\n`);
    const parquet = parquetBuffers(data);
    writeFileSync(path.join(dir, `${id}.parquet`), Buffer.from(parquet.items));
    writeFileSync(path.join(dir, `${id}.deployments.parquet`), Buffer.from(parquet.deployments));
    console.info(`${id}: ${data.items.length} items, ${data.deployments.length} deployments`);
  }
}

if (process.argv[1]?.endsWith("generate.ts")) main();
