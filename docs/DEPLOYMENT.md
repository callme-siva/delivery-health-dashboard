# Deployment

The app is a standard Next.js site. These are the steps for Vercel; it has not been deployed publicly yet.

1. Import the repository in Vercel. The build command is `pnpm build`.
2. The build copies DuckDB into `public/duckdb` and downloads its Parquet extension once, so the build needs internet access.
3. Set `NEXT_PUBLIC_SITE_URL` to the final address, so the preview image works.
4. Check that `/api/health` answers.

No API keys are needed on the server. The live app never reads provider keys from environment variables; visitors bring their own. Only `scripts/record-fixtures.ts` reads keys from `.env.local`.

Before you open the app to many people, add rate limiting for `/api/narrate`.
