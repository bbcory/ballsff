/**
 * Keeps the last-seen fantasy scoreboard and matchup team weeks on the device
 * so Matchups paint instantly on open and quietly refresh behind it
 * (same approach as My Team's snapshot).
 */
import type { QueryClient, QueryKey } from "@tanstack/react-query";

import { settleFinishedGames } from "./stale-copy";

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
 * The copy always shows at once; a game in it that ended long ago is shown as
 * finished, never as still being played (stale-copy.ts). Same for a copy left
 * in memory from earlier.
 */
export function seedQuery(qc: QueryClient, key: QueryKey) {
  const held = qc.getQueryData(key);
  if (held) {
    const settled = settleFinishedGames(held);
    if (settled !== held) qc.setQueryData(key, settled, { updatedAt: 0 });
    return;
  }
  const hit = read()[id(key)];
  if (hit) qc.setQueryData(key, settleFinishedGames(hit.data), { updatedAt: 0 });
}

/** Your own home-screen matchup, per league. */
export function rememberMatchup(leagueId: string | null, data: unknown) {
  if (leagueId) rememberQuery(["my-matchup", leagueId], data);
}

export function lastMatchup<T>(leagueId: string | null): T | undefined {
  if (!leagueId) return undefined;
  return read()[id(["my-matchup", leagueId])]?.data as T | undefined;
}
