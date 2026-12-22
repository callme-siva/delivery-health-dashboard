import type { NextConfig } from "next";
import pkg from "./package.json";

const isDev = process.env.NODE_ENV !== "production";

// Everything is served from this origin (DuckDB-WASM, its extension, fonts, data), so the policy can be strict.
// 'unsafe-inline' scripts: the theme script in <head> and Next.js's inline bootstrap. 'wasm-unsafe-eval': DuckDB-WASM.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ""}`,
  "worker-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self'${isDev ? " ws:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  // The metrics package ships as TypeScript source inside this workspace.
  transpilePackages: ["@moatlab/flow-metrics"],
  // DuckDB-WASM only runs in the browser (in a worker); keep it out of the server bundle.
  serverExternalPackages: ["@duckdb/duckdb-wasm"],
  env: {
    NEXT_PUBLIC_APP_VERSION: pkg.version,
  },
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
