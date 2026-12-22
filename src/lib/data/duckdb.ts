import type { ScenarioData, ScenarioId } from "@moatlab/flow-metrics";
import { buildScenarioData, type DeploymentRow, type ItemRow } from "./build";

/**
 * DuckDB-WASM runs in a worker and reads the Parquet seed files. Its files are self-hosted in
 * /duckdb (copied at build time), so loading the app never contacts another origin.
 */
type DuckModule = typeof import("@duckdb/duckdb-wasm");
type Db = import("@duckdb/duckdb-wasm").AsyncDuckDB;

let dbPromise: Promise<Db> | null = null;
let initMs: number | null = null;
const loaded = new Map<ScenarioId, Promise<ScenarioData>>();

/** Milliseconds DuckDB-WASM took to start (null until it has started). */
export function duckdbInitMs(): number | null {
  return initMs;
}

/** Generous: the engine is about 34 MB, and a slow connection must still get there. */
const START_TIMEOUT_MS = 60_000;

/**
 * A worker that fails to load, or a WASM file that fails to compile inside it, never answers,
 * so DuckDB's own promises would wait forever. Fail instead, so the error state and Retry appear.
 */
function guardStart<T>(work: Promise<T>, worker: Worker): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const done = () => {
      window.clearTimeout(timer);
      worker.removeEventListener("error", onError);
    };
    const fail = (reason: string) => {
      done();
      worker.terminate();
      reject(new Error(reason));
    };
    const onError = (e: ErrorEvent) => fail(e.message || "the database worker could not be loaded");
    const timer = window.setTimeout(() => fail(`it did not start within ${START_TIMEOUT_MS / 1000} seconds`), START_TIMEOUT_MS);
    worker.addEventListener("error", onError);
    work.then(
      (value) => {
        done();
        resolve(value);
      },
      (err: unknown) => fail(err instanceof Error ? err.message : String(err)),
    );
  });
}

function getDb(): Promise<Db> {
  dbPromise ??= (async () => {
    const started = performance.now();
    const duck: DuckModule = await import("@duckdb/duckdb-wasm");
    const base = new URL("/duckdb/", window.location.origin).href;
    const worker = new Worker(`${base}duckdb-browser-eh.worker.js`);
    const db = new duck.AsyncDuckDB(new duck.ConsoleLogger(duck.LogLevel.WARNING), worker);
    await guardStart(
      (async () => {
        await db.instantiate(`${base}duckdb-eh.wasm`);
        // Parquet is an extension. Install it from our own origin so nothing is fetched from extensions.duckdb.org.
        const conn = await db.connect();
        try {
          await conn.query(`SET custom_extension_repository='${base}extensions'`);
          await conn.query("INSTALL parquet");
          await conn.query("LOAD parquet");
        } finally {
          await conn.close();
        }
      })(),
      worker,
    );
    initMs = performance.now() - started;
    performance.measure("dh-duckdb-init", { start: started, end: started + initMs });
    return db;
  })();
  // A failed start must not be cached, or every later attempt would fail too.
  dbPromise.catch(() => {
    dbPromise = null;
  });
  return dbPromise;
}

async function fetchBytes(url: string): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} returned ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
}

async function queryRows<T>(db: Db, sql: string): Promise<T[]> {
  const conn = await db.connect();
  try {
    const result = await conn.query(sql);
    return result.toArray().map((row) => row.toJSON() as T);
  } finally {
    await conn.close();
  }
}

async function loadScenario(id: ScenarioId): Promise<ScenarioData> {
  const requested = performance.now();
  const db = await getDb();
  const itemsFile = `${id}.parquet`;
  const deploymentsFile = `${id}.deployments.parquet`;
  const [itemBytes, deploymentBytes] = await Promise.all([
    fetchBytes(`/data/${itemsFile}`),
    fetchBytes(`/data/${deploymentsFile}`),
  ]);
  await db.registerFileBuffer(itemsFile, itemBytes);
  await db.registerFileBuffer(deploymentsFile, deploymentBytes);

  const items = await queryRows<ItemRow>(
    db,
    `SELECT CAST(idx AS INTEGER) AS idx, id, team, type, created, started, done,
            CAST(blocked_days AS INTEGER) AS blocked_days, state_history
     FROM read_parquet('${itemsFile}') ORDER BY idx`,
  );
  const deployments = await queryRows<DeploymentRow>(
    db,
    `SELECT CAST(idx AS INTEGER) AS idx, id, team, deploy_at, change_ids, failed, restored_at
     FROM read_parquet('${deploymentsFile}') ORDER BY idx`,
  );
  const data = buildScenarioData(id, items, deployments);
  performance.measure(`dh-load-${id}`, { start: requested, end: performance.now() });
  return data;
}

/** Loads (once) and returns a scenario. Rejects if DuckDB-WASM or a data file fails. */
export function loadScenarioData(id: ScenarioId): Promise<ScenarioData> {
  let promise = loaded.get(id);
  if (!promise) {
    promise = loadScenario(id);
    loaded.set(id, promise);
    promise.catch(() => loaded.delete(id));
  }
  return promise;
}
