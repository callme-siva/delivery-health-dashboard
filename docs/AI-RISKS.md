# AI risks and what the app does about them

| Risk | What the app does | How it is tested |
|---|---|---|
| The model invents numbers | All numbers are computed in code first. The model only writes about them | Formula tests with worked examples |
| The model invents a finding | The answer may only refer to findings the engine produced, and must cover all of them | Tests with invented finding IDs |
| The model sounds too certain | Phrases such as "root cause" and "guaranteed" are rejected | Banned-phrase tests |
| The answer is still wrong after one retry | It is thrown away, and a clear message is shown | Tests with repeated bad answers |
| A key leaks | It stays in memory, and logs and errors hide it | Tests on storage, cookies, addresses, logs and errors |
| The provider is down | Everything except the AI brief keeps working | Tests for rejected keys, limits and timeouts |

**What remains:** the check confirms *which* findings an answer talks about, not every number in its sentences. A model could still quote a number wrongly. The computed values stay visible next to the text, and AI text is always labelled.
