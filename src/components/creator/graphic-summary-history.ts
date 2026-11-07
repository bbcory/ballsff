/** Device-local, account-scoped wording history; never loaded before hydration. */
const PREFIX = "bb-creator-takes-v1:";
export const TAKE_HISTORY_LIMIT = 300;
export type TakeHistory = string[];
export function readTakeHistory(storage: Pick<Storage, "getItem">, accountId: string): TakeHistory {
  try {
    const value: unknown = JSON.parse(storage.getItem(PREFIX + accountId) ?? "[]");
    return Array.isArray(value) ? value.filter((s): s is string => typeof s === "string" && s.length <= 320) : [];
  } catch { return []; }
}
export function rememberTakes(history: readonly string[], takes: readonly string[]): TakeHistory {
  // Keep the newest 300 so the memory never fills up and blocks Re-draft.
  return [...new Set([...history, ...takes.filter((s) => s.trim().length > 0)])].slice(-TAKE_HISTORY_LIMIT);
}
export function writeTakeHistory(storage: Pick<Storage, "setItem">, accountId: string, history: TakeHistory): boolean {
  try { storage.setItem(PREFIX + accountId, JSON.stringify(history)); return true; } catch { return false; }
}
