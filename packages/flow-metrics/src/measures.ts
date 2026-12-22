import { addDays, dayNumber, diffDays } from "./dates";
import type { Deployment, WorkItem } from "./types";

/** Calendar days from started to done; null if not started or not done. */
export function cycleTimeDays(item: WorkItem): number | null {
  return item.started && item.done ? diffDays(item.started, item.done) : null;
}

/** Calendar days from created to done; null if not done. */
export function leadTimeDays(item: WorkItem): number | null {
  return item.done ? diffDays(item.created, item.done) : null;
}

/** Started on or before `day` and not done by `day` (an item done on `day` is no longer in progress). */
export function isInProgress(item: WorkItem, day: string): boolean {
  return item.started !== null && item.started <= day && (item.done === null || item.done > day);
}

/** Days from started to `today` for items in progress on `today`; null otherwise. */
export function itemAgeDays(item: WorkItem, today: string): number | null {
  return isInProgress(item, today) ? diffDays(item.started as string, today) : null;
}

export function wipOnDay(items: WorkItem[], day: string): number {
  let n = 0;
  for (const item of items) if (isInProgress(item, day)) n++;
  return n;
}

/** Items done in [weekStart, weekStart + 7) for each week start. */
export function throughputByWeek(items: WorkItem[], weekStarts: string[]): number[] {
  return weekStarts.map((start) => {
    const from = dayNumber(start);
    let n = 0;
    for (const item of items) {
      if (item.done === null) continue;
      const d = dayNumber(item.done);
      if (d >= from && d < from + 7) n++;
    }
    return n;
  });
}

/**
 * Days spent in `state`, summed over every visit. A visit lasts until the next history entry,
 * or until `done` for the last entry. A still-open last visit of an unfinished item counts as 0.
 */
export function timeInStateDays(item: WorkItem, state: string): number {
  let total = 0;
  item.state_history.forEach((entry, i) => {
    if (entry.state !== state) return;
    const end = item.state_history[i + 1]?.at ?? item.done;
    if (end) total += Math.max(0, diffDays(entry.at, end));
  });
  return total;
}

/**
 * Active ÷ (active + wait) between started and done. Wait = time in `queueStates`.
 * Null if the item isn't finished or has no elapsed time.
 */
export function flowEfficiency(item: WorkItem, queueStates: string[]): number | null {
  if (!item.started || !item.done) return null;
  let active = 0;
  let wait = 0;
  item.state_history.forEach((entry, i) => {
    const from = entry.at > item.started! ? entry.at : (item.started as string);
    const next = item.state_history[i + 1]?.at ?? item.done!;
    const to = next < item.done! ? next : item.done!;
    if (to <= from) return;
    const days = diffDays(from, to);
    if (queueStates.includes(entry.state)) wait += days;
    else active += days;
  });
  const total = active + wait;
  return total === 0 ? null : active / total;
}

/** Failed ÷ total deployments; null when there are none (never 0%). */
export function changeFailureRate(deploys: Deployment[]): number | null {
  if (deploys.length === 0) return null;
  let failed = 0;
  for (const d of deploys) if (d.failed) failed++;
  return failed / deploys.length;
}

/** Little's Law: average cycle time = WIP ÷ throughput. Zero throughput → null. */
export function littlesLawCycleTimeDays(wip: number, throughputPerDay: number): number | null {
  return throughputPerDay > 0 ? wip / throughputPerDay : null;
}

/** Days from a failed deployment to its restoration; null if not failed or not restored. */
export function recoveryTimeDays(d: Deployment): number | null {
  return d.failed && d.restored_at ? diffDays(d.deploy_at, d.restored_at) : null;
}

export { addDays };
