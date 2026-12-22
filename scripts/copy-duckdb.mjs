// Self-hosts everything DuckDB-WASM needs, so the app never fetches from another origin at run time:
//  - the WASM engine and its worker, copied from node_modules (about 36 MB);
//  - the Parquet extension, downloaded once from DuckDB's official extension repository.
// Runs before `dev` and `build`. The output in public/duckdb is git-ignored.
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

// The DuckDB core version bundled in @duckdb/duckdb-wasm 1.33.1-dev57.0. The extension must match it.
// If this is wrong, the browser asks extensions.duckdb.org for the right file and the offline E2E test fails.
const DUCKDB_CORE_VERSION = "v1.5.4";
const PLATFORM = "wasm_eh";

const dist = path.resolve("node_modules/@duckdb/duckdb-wasm/dist");
const target = path.resolve("public/duckdb");
const engineFiles = ["duckdb-eh.wasm", "duckdb-browser-eh.worker.js"];

mkdirSync(target, { recursive: true });
for (const file of engineFiles) {
  const source = path.join(dist, file);
  if (!existsSync(source)) throw new Error(`DuckDB-WASM file not found: ${source}`);
  copyFileSync(source, path.join(target, file));
}
console.info(`Copied ${engineFiles.join(", ")} to public/duckdb`);

const extensionDir = path.join(target, "extensions", DUCKDB_CORE_VERSION, PLATFORM);
const extensionFile = path.join(extensionDir, "parquet.duckdb_extension.wasm");
if (!existsSync(extensionFile)) {
  const url = `https://extensions.duckdb.org/${DUCKDB_CORE_VERSION}/${PLATFORM}/parquet.duckdb_extension.wasm`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not download the Parquet extension (${res.status}) from ${url}`);
  mkdirSync(extensionDir, { recursive: true });
  writeFileSync(extensionFile, Buffer.from(await res.arrayBuffer()));
  console.info(`Downloaded the Parquet extension for DuckDB ${DUCKDB_CORE_VERSION}`);
}
