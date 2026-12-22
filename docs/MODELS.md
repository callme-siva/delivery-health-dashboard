# AI providers and models

AI is optional. The list of providers and models lives in one file: [`src/lib/ai/types.ts`](../src/lib/ai/types.ts). You can also type any other model name in the app.

| Provider | Key needed | Note |
|---|---|---|
| Anthropic, OpenAI, Google, Groq | Yes, your own | Used only for the brief |
| Ollama | No | Works only when you run the app in development mode on your own computer |

Model names change often. Check the provider's own documentation before you update the file, then run `pnpm test`.

**Not tested with a live provider yet.** The tests use fake provider answers.
