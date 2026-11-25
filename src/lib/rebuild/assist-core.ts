/**
 * Rebuild — Assistant GM state (kept free of other imports so any module can log to it).
 */
import type { RebuildSave } from "./season";

/** Jobs the assistant can take over. It never trades, never makes a cut that costs cap space, and never makes promises. */
export type AssistJob = "roster" | "depth" | "scout" | "resign" | "fa" | "draft" | "udfa" | "cutdown" | "staff";

export interface AssistState {
  on: Partial<Record<AssistJob, boolean>>;
  /** What it did, newest last. */
  log: { s: number; w: number; job: AssistJob; txt: string }[];
}

export const ASSIST_LOG_MAX = 120;

export const assists = (save: RebuildSave, job: AssistJob) => !!save.assist?.on[job];

export function assistLog(save: RebuildSave, job: AssistJob, txt: string) {
  if (!save.assist) return;
  save.assist.log.push({ s: save.season, w: save.week, job, txt });
  if (save.assist.log.length > ASSIST_LOG_MAX) save.assist.log.splice(0, save.assist.log.length - ASSIST_LOG_MAX);
}

/** Run `fn` and copy every move it made for your team into the assistant's log. */
export function tracked(save: RebuildSave, job: AssistJob, fn: () => void) {
  const n = save.tx.length;
  fn();
  for (const x of save.tx.slice(n)) if (x.t.includes(save.team)) assistLog(save, job, x.txt);
}

/** "Not my team" filter used by the AI routines: a team to skip, or `{ only }` to run for one team. */
export type Skip = number | { only: number };
export const skipped = (s: Skip, t: number) => (typeof s === "number" ? t === s : t !== s.only);
