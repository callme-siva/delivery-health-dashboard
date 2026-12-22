import type { Analysis, Finding, MetricId } from "@moatlab/flow-metrics";
import type { NarrativeOutput } from "./ai/narrative";
import { judge } from "./metrics-meta";

type Card = { retro_questions: [string, string, string]; experiment: string };

/**
 * Rule-based coaching: fixed questions chosen by what the engine found. No AI, no key.
 * Wording says "may be contributing", never "the cause".
 */
const WHEN_WORSE: Record<MetricId, Card> = {
  cycle_time_p85: {
    retro_questions: [
      "Where does a finished item spend most of its calendar time, and has that changed recently?",
      "Which items took longest in this period, and what did they have in common?",
      "If we could remove one wait from the flow, which would shorten cycle time the most?",
    ],
    experiment: "For two weeks, note how many days each item spends in every state and look at the three longest waits in each retrospective.",
  },
  time_in_review_p85: {
    retro_questions: [
      "Who can review our work today, and how many reviews does each person hold at once?",
      "What does an item need before a reviewer can approve it the first time?",
      "Which reviews wait on someone outside the team, and who could unblock them sooner?",
    ],
    experiment: "For two weeks, agree that a review starts within one working day, and write down each time that agreement is missed and why.",
  },
  item_age_p85: {
    retro_questions: [
      "Which open items are oldest today, and does anyone know what each one is waiting for?",
      "What would we need to decide to finish or drop each of the oldest items?",
      "How do we find out when an item has been stuck for two weeks?",
    ],
    experiment: "For two weeks, look at the five oldest open items in every stand-up and agree one next step for each.",
  },
  throughput: {
    retro_questions: [
      "What took the team's time in this period besides finishing items?",
      "Did the size of the items we finish change, or only the number?",
      "What interrupted the team most often?",
    ],
    experiment: "For two weeks, write down every interruption and see which kind comes up most.",
  },
  wip: {
    retro_questions: [
      "How many items are open per person right now, and what happens when one is blocked?",
      "What makes us start something new before finishing what we have?",
      "Which open items could we pause without anyone noticing?",
    ],
    experiment: "For two weeks, limit open items to the level of a month ago and choose in each stand-up which item to finish first.",
  },
  change_failure_rate: {
    retro_questions: [
      "What did the failed deployments of this period have in common?",
      "How quickly did we notice each failure, and what did we do next?",
      "Which check would have caught the most failures before release?",
    ],
    experiment: "For two weeks, hold a ten-minute review after every failed deployment and write down one change to the release steps.",
  },
  batch_size: {
    retro_questions: [
      "When did our deployments start carrying more changes together, and why?",
      "What would it take to release each change on its own once it is ready?",
      "Which approvals or checks make us wait and bundle changes?",
    ],
    experiment: "For two weeks, release finished changes the same day where possible and record how many changes each deployment carries.",
  },
};

const WHEN_BETTER: Card = {
  retro_questions: [
    "What did we change in this period that may be helping?",
    "How will we notice if this improvement starts to fade?",
    "Who else could learn from what this team did?",
  ],
  experiment: "For two weeks, keep the new way of working and write down one thing that could make it stop working.",
};

export type CoachingItem = NarrativeOutput["items"][number];

export function ruleBasedItem(finding: Finding): CoachingItem {
  const card = judge(finding.metric, finding.direction) === "better" ? WHEN_BETTER : WHEN_WORSE[finding.metric];
  return { finding_id: finding.id, retro_questions: [...card.retro_questions], experiment: card.experiment };
}

export function ruleBasedItems(analysis: Analysis): CoachingItem[] {
  return analysis.findings.map(ruleBasedItem);
}
