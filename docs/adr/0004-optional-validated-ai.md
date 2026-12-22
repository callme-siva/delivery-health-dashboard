# ADR-0004: AI is optional, and its output is validated before it is shown

## Status
Accepted

## Date
2026-10-06

## Context & Problem Statement
A model can turn findings into a readable brief, but a model can also invent a finding, state a cause as fact, or promise results.

## Decision Outcome
- Everything works without a key: the engine, rule-based coaching questions and pre-written sample briefs, each labelled as such.
- With a person's own key, the browser sends only the computed findings (never raw work items) to `/api/narrate`. The server asks the provider for a structured answer, then validates it: schema, every finding covered, no finding that the engine did not produce, no banned phrases. One retry carries the validator's reasons; after that the answer is discarded and the person sees a clear message with a way back to the offline content.
- The model name and token counts are read from the provider's response, and latency is measured around the call. Cost is not estimated, because prices change and an estimate would be invented.
- The key lives in React state for one tab. It is not stored, logged, or put in a URL, and error text is redacted.

### Trade-offs
- A strict validator means some model answers are thrown away. That is intended: a refused answer is better than a wrong one.
- Ollama works only when the app runs locally, because the hosted site cannot reach a model on the visitor's computer.
