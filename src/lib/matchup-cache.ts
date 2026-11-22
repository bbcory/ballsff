/**
 * Keeps the last-seen fantasy scoreboard and matchup team weeks on the device
 * so Matchups paint instantly on open and quietly refresh behind it
 * (same approach as My Team's snapshot).
 */
import type { QueryClient, QueryKey } from "@tanstack/react-query";

import { outdatedCopy } from "./stale-copy";

const KEY = "bb.last-matchups";
const MAX = 24;

type Store = Record<string, { at: number; data: unknown }>;

function read(): Store {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Store;
  } catch {
    return {};
  }
}

const id = (key: QueryKey) => JSON.stringify(key);

export function rememberQuery(key: QueryKey, data: unknown) {
  if (typeof window === "undefined" || data == null) return;
  try {
    const store = read();
    store[id(key)] = { at: Date.now(), data };
    const entries = Object.entries(store).sort((a, b) => b[1].at - a[1].at).slice(0, MAX);
    window.localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    /* storage full or blocked — the live fetch still fills the screen */
  }
}

/**
 * Seed the query cache from the device copy (marked stale so it refreshes).
 * A copy the games have moved past is never shown (stale-copy.ts): not the
 * device copy, and not one left in memory from earlier, which is dropped so
 * the screen shows its loading state until the fresh read lands.
 */
export function seedQuery(qc: QueryClient, key: QueryKey) {
  const state = qc.getQueryState(key);
  if (state?.data !== undefined) {
    if (!(state.dataUpdatedAt > 0 && outdatedCopy(state.data, state.dataUpdatedAt))) return;
    // Clears the old copy and, if a screen is already showing it, fetches again.
    void qc.resetQueries({ queryKey: key, exact: true });
  }
  const hit = read()[id(key)];
  if (hit && !outdatedCopy(hit.data, hit.at)) qc.setQueryData(key, hit.data, { updatedAt: 0 });
}

/** Your own home-screen matchup, per league. */
export function rememberMatchup(leagueId: string | null, data: unknown) {
  if (leagueId) rememberQuery(["my-matchup", leagueId], data);
}

export function lastMatchup<T>(leagueId: string | null): T | undefined {
  if (!leagueId) return undefined;
  const hit = read()[id(["my-matchup", leagueId])];
  return hit && !outdatedCopy(hit.data, hit.at) ? (hit.data as T) : undefined;
}
