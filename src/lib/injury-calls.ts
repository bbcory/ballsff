/**
 * Injury desk: the site admin's own call on a player's status (Dec 13, 2026; Cory sees the
 * insiders' posts before ESPN or Sleeper update, e.g. "Gibbs and Swift are out").
 *
 * A call is the final word for the week it was made in: the injury report, headlines and the
 * player sync all leave that player alone until the fantasy week rolls over, then the normal
 * sources take over again by themselves. With no call, nothing here changes anything.
 * Pure rules; storage and writes are in injury-calls.server.ts.
 */
export const CALL_CODES = ["", "Questionable", "Doubtful", "Out"] as const;
export type CallCode = (typeof CALL_CODES)[number];
export const CALL_LABEL: Record<CallCode, string> = { "": "Active", Questionable: "Questionable", Doubtful: "Doubtful", Out: "Out" };

export interface InjuryCall { code: CallCode; at: string; season: number; week: number }
export type CallStore = Record<string, InjuryCall>;

/** Calls that are the final word right now (made in this fantasy week). */
export function activeCalls(store: CallStore | null | undefined, season: number, week: number): CallStore {
  const out: CallStore = {};
  for (const [id, c] of Object.entries(store ?? {})) if (c && c.season === season && c.week === week) out[id] = c;
  return out;
}

/** Calls from an earlier week: their time is up. */
export function expiredCalls(store: CallStore | null | undefined, season: number, week: number): string[] {
  return Object.entries(store ?? {}).filter(([, c]) => !c || c.season !== season || c.week !== week).map(([id]) => id);
}

/** Status writes from the automatic sources, minus every player the admin has called. */
export function withoutCalled(statuses: Map<string, string>, calls: CallStore): Map<string, string> {
  if (!Object.keys(calls).length) return statuses;
  const out = new Map<string, string>();
  for (const [id, s] of statuses) if (!calls[id]) out.set(id, s);
  return out;
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * What a player's tag goes back to when a call ends (expired, or the admin handed him back):
 * the official report's word, else a recent headline's, else healthy. Null = leave the tag
 * alone (it no longer shows the call, so something newer already wrote it).
 */
export function tagAfterCall(call: InjuryCall, current: string, report: string | undefined, news: string | undefined): string | null {
  if (!same(current, call.code)) return null;
  const next = report ?? news ?? "";
  return same(next, current) ? null : next;
}

/** One row on the Injury desk screen. */
export interface DeskPlayer {
  id: string;
  name: string;
  position: string;
  team: string;
  headshot: string | null;
  status: string;
  call: { code: CallCode; at: string } | null;
}

