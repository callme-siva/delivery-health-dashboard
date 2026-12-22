# Contributing

Issues and small pull requests are welcome. For a larger change, please open an issue first.

You need Node.js 22 and pnpm 10. Before you open a pull request, run:

```bash
pnpm lint && pnpm typecheck && pnpm test
pnpm test:e2e     # real browser, including accessibility checks
```

Three rules keep the app honest:

- Numbers come from `packages/flow-metrics`, never from an AI model.
- Texts say what *may* contribute. Words such as "root cause" and "guaranteed" are blocked by a test.
- API keys stay in memory.
