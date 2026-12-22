# Delivery Health Dashboard

See what changed in your team's delivery, what may be behind it, and what to ask the team next.

[![CI](https://github.com/callme-siva/delivery-health-dashboard/actions/workflows/ci.yml/badge.svg)](https://github.com/callme-siva/delivery-health-dashboard/actions/workflows/ci.yml)
[![Licence: MIT](https://img.shields.io/badge/Licence-MIT-blue.svg)](LICENSE)

![The dashboard compares the last 4 weeks with the 8 weeks before and shows which team changed](docs/images/dashboard.png)

## The problem

Most delivery dashboards show charts and leave the thinking to you. In a quarterly review, people ask different questions: is delivery getting better or worse, why might that be, and what should we talk about?

This dashboard answers those questions from work-item and deployment data. It is also honest about what it doesn't know: it says "Not enough data" when there is too little to compare, and "may be contributing" instead of naming a cause.

## What you can do

- **See what changed.** The last 4 weeks are compared with the 8 weeks before, per team and measure. Only large changes with enough data are flagged.
- **Check the evidence.** Every change opens its formula, periods and observations.
- **Go back in time.** Move the week slider and watch a problem appear.
- **Prepare the conversation.** Each finding comes with three retrospective questions and a two-week experiment.
- **Take it to a review.** Print a one-page report, or export the findings.
- **Use your own data.** Load a CSV export from Jira or Azure DevOps. The file stays in your browser.

The three sample organisations (Nexus Bank, Apex FinTech and AeroLogistics) are fictional. Each has a different problem hidden in its data.

## Run it

You need [Node.js 22 or newer](https://nodejs.org) and [pnpm 10](https://pnpm.io/installation).

```bash
git clone https://github.com/callme-siva/delivery-health-dashboard.git
cd delivery-health-dashboard
pnpm install
pnpm dev
```

Open http://localhost:3000. No account or API key is needed. The first start downloads one small database extension.

## Use your own data

Export your work items as CSV and choose **Your CSV file** in the header. You need two dates per item: when work **started** and when it was **done**. Team, type and created date are optional.

The app shows how it reads your dates before you import, and lists every row it had to skip. Jira has no "started" date by default, so add a start-date field to your export.

## How it works

```mermaid
flowchart LR
    D[Sample data or your CSV] --> E[Metrics engine<br/>plain TypeScript]
    E --> F[Findings with evidence]
    F --> U[Charts, questions, report]
    F -.->|optional, with your own key| A[AI model writes a brief]
    A -.-> V[Code checks the brief]
    V -.-> U
```

- **Code computes every number.** Fixed rules decide what counts as a change. There is no machine learning.
- **AI is optional.** It receives only the findings, never your work items. An answer that mentions an invented finding or claims certainty is thrown away.
- **Every block has a label:** Calculated, Rule-based, Sample (pre-written) or AI with the model name.

More: [metrics and formulas](docs/METRICS.md), [architecture](docs/ARCHITECTURE.md), [AI risks](docs/AI-RISKS.md), [decisions](docs/adr).

## How it is tested

```bash
pnpm test        # formulas, change detection, CSV import, key safety
pnpm test:e2e    # the real app in a desktop and a mobile browser, with accessibility checks
```

Formulas are checked against worked examples. Each sample organisation has a planted problem that must be found, and a control team that must stay quiet. Both suites run on every push.

## Limitations

- **The AI brief has not been tested with a live provider yet,** only with fake answers.
- **Lead time is an approximation.** There are no commit times, so the app uses cycle time and says so.
- **Your own CSV has no deployment data,** so the DORA measures are shown only for the samples.
- **Thresholds are fixed** and don't adapt to how much a team normally varies.
- **There is no hosted demo yet.**

Full list: [limitations](docs/LIMITATIONS.md).

## Author and licence

Built by **Sivakumar Periasamy** ([@callme-siva](https://github.com/callme-siva)), an Agile Coach who builds with AI.

[MIT](LICENSE) © 2026 Sivakumar Periasamy. All sample data is synthetic.
