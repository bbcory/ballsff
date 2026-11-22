/**
 * Device copy of safe, slow-changing screens so they paint instantly on open
 * and refresh quietly behind it. Copies belong to one signed-in account and are
 * always restored as stale, so a fresh fetch runs every time.
 */
import type { Query, QueryClient, QueryKey } from "@tanstack/react-query";

import { outdatedCopy } from "./stale-copy";

export const PERSIST_KEY = "bb.screen-cache";
export const PERSIST_VERSION = 1;

/**
 * The published build this copy came from (the app's script bundle path). Copies
 * from an older build are dropped: a screen's data can change shape between
 * builds, and an old copy painted into new code crashes the page.
 */
export function currentBuild(): string {
  if (typeof document === "undefined") return "";
  try {
    const src = Array.from(document.querySelectorAll<HTMLScriptElement>("script[src*='/assets/']")).map((x) => new URL(x.src, location.origin).pathname).sort();
    return src[0] ?? "";
  } catch {
    return "";
  }
}
const BUILD = currentBuild();
const MAX_AGE = 3 * 24 * 60 * 60_000;
const MAX_ENTRY_CHARS = 350_000;
const MAX_TOTAL_CHARS = 3_000_000;
const MAX_ENTRIES = 120;

/** Key prefixes that may be saved. */
const ALLOW: string[][] = [
  ["engine", "league"], ["engine", "leagues"], ["engine", "featured-league"], ["engine", "team-owners"],
  ["engine", "pool"], ["engine", "rosters"], ["engine", "week"], ["engine", "standings"],
  ["engine", "schedule"], ["engine", "settings"], ["engine", "playoffs"], ["engine", "projected-bracket"],
  ["engine", "transactions"], ["engine", "player"], ["engine", "watchlist"], ["engine", "recap"],
  ["engine", "recap-list"], ["engine", "draft-recap"], ["engine", "trade-news"], ["engine", "game-of-week"],
  ["engine", "scoreboard"], ["engine", "teamweek"], ["engine", "my-team-open"], ["engine", "my-matchup"],
  ["lab", "intel"], ["lab", "pool"], ["lab", "trending"], ["lab", "breakout-calls"], ["lab", "daily"],
  ["lab", "leagues"], ["lab", "league"],
  ["awards"], ["badges"], ["standings"], ["team-page"], ["team-roster"], ["team-stats"], ["player-page"],
  ["player-stats"], ["player-history"], ["player-rankings"], ["weekly-player-rankings"], ["ranking-board"],
  ["status-board"], ["status-extras"], ["usage-trend"], ["postseason"], ["member-profile"], ["profile-honors"],
  ["stubs"], ["ufc", "rankings"], ["ufc", "fighter"], ["news", "scores"], ["news", "player"],
  ["projection-accuracy"], ["auto-team-ranks"], ["team-branding"], ["sport-prefs"],
  ["cards", "locker"], ["cards", "home"], ["cards", "showcase"], ["cards", "public"], ["cards", "owned"],
];

/** Never saved, even if a prefix above matches (live, private, exact-state data). */
const DENY = ["draft", "draft-queue", "draft-room", "waivers", "trades", "trade-hub", "chat", "predict", "bank",
  "wallet", "admin", "score-game", "live", "plays", "boxscore", "social-inbox", "contact-state", "mock-room", "shop"];

export function isPersistable(key: QueryKey): boolean {
  const parts = key.map((k) => (typeof k === "string" ? k : ""));
  if (parts.some((p) => DENY.includes(p) || p.startsWith("live-"))) return false;
  return ALLOW.some((prefix) => prefix.every((p, i) => parts[i] === p));
}

/** Fantasy screens that carry game state: a saved copy the games have moved past is not restored. */
const GAME_STATE: string[][] = [["engine", "scoreboard"], ["engine", "teamweek"], ["engine", "my-matchup"], ["engine", "week"]];
const showsGames = (key: QueryKey) => GAME_STATE.some((prefix) => prefix.every((p, i) => key[i] === p));

type Entry = { key: QueryKey; at: number; data: unknown };
export type Blob = { v: number; owner: string; build?: string; entries: Record<string, Entry> };

export function readBlob(): Blob | null {
  if (typeof window === "undefined") return null;
  try {
    return JSON.parse(window.localStorage.getItem(PERSIST_KEY) ?? "null") as Blob | null;
  } catch {
    return null;
  }
}

/** Entries usable for this account right now (version, owner and age checked). */
export function usableEntries(blob: Blob | null, owner: string, now = Date.now()): Entry[] {
  if (!blob || blob.v !== PERSIST_VERSION || blob.owner !== owner || (blob.build ?? "") !== BUILD) return [];
  return Object.values(blob.entries ?? {}).filter((e) => now - e.at < MAX_AGE && isPersistable(e.key) && !(showsGames(e.key) && outdatedCopy(e.data, e.at, now)));
}

export function clearPersisted() {
  if (typeof window === "undefined") return;
  try { window.localStorage.removeItem(PERSIST_KEY); } catch { /* ignore */ }
  void bigClear();
}

/* Large Lab boards (player pool, usage intel) are too big for localStorage, so
 * they go to IndexedDB under the same owner/version/age rules. */
const BIG_MAX_CHARS = 4_000_000;
const BIG_PREFIXES = [["lab", "pool"], ["lab", "intel"]];
const isBig = (key: QueryKey) => BIG_PREFIXES.some((p) => p.every((x, i) => key[i] === x));
const IDB = "bb-screen-cache";

function idb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore("entries");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function bigPut(id: string, value: { owner: string; v: number; build?: string; entry: Entry }) {
  const db = await idb();
  if (!db) return;
  try { db.transaction("entries", "readwrite").objectStore("entries").put(value, id); } catch { /* ignore */ }
}

async function bigAll(): Promise<Array<{ owner: string; v: number; build?: string; entry: Entry }>> {
  const db = await idb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const req = db.transaction("entries", "readonly").objectStore("entries").getAll();
      req.onsuccess = () => resolve(req.result ?? []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

async function bigClear() {
  const db = await idb();
  if (!db) return;
  try { db.transaction("entries", "readwrite").objectStore("entries").clear(); } catch { /* ignore */ }
}

/** Put saved copies into the query cache, marked stale so they refetch. */
export function restore(qc: QueryClient, owner: string) {
  for (const e of usableEntries(readBlob(), owner)) {
    if (qc.getQueryData(e.key) === undefined) qc.setQueryData(e.key, e.data, { updatedAt: 0 });
  }
  void bigAll().then((rows) => {
    const now = Date.now();
    for (const r of rows) {
      if (r.owner !== owner || r.v !== PERSIST_VERSION || (r.build ?? "") !== BUILD || now - r.entry.at >= MAX_AGE) continue;
      if (qc.getQueryData(r.entry.key) === undefined) qc.setQueryData(r.entry.key, r.entry.data, { updatedAt: 0 });
    }
  });
}

/** Start saving successful allowlisted queries for this account. Returns stop(). */
export function startPersisting(qc: QueryClient, owner: string): () => void {
  const pending = new Map<string, Entry>();
  let timer: ReturnType<typeof setTimeout> | null = null;

  const flush = () => {
    timer = null;
    if (!pending.size) return;
    const prev = readBlob();
    const entries = prev && prev.v === PERSIST_VERSION && prev.owner === owner && (prev.build ?? "") === BUILD ? { ...prev.entries } : {};
    for (const [id, e] of pending) entries[id] = e;
    pending.clear();
    let list = Object.entries(entries).sort((a, b) => b[1].at - a[1].at).slice(0, MAX_ENTRIES);
    let json = "";
    while (list.length) {
      json = JSON.stringify({ v: PERSIST_VERSION, owner, build: BUILD, entries: Object.fromEntries(list) } satisfies Blob);
      if (json.length <= MAX_TOTAL_CHARS) break;
      list = list.slice(0, Math.floor(list.length * 0.75));
    }
    try {
      window.localStorage.setItem(PERSIST_KEY, json);
    } catch {
      clearPersisted(); // storage full — the live fetch still fills screens
    }
  };

  const unsub = qc.getQueryCache().subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "success") return;
    const q = event.query as Query;
    if (!isPersistable(q.queryKey) || q.state.data === undefined || q.state.dataUpdatedAt === 0) return;
    let size = 0;
    try { size = JSON.stringify(q.state.data).length; } catch { return; }
    if (isBig(q.queryKey)) {
      if (size <= BIG_MAX_CHARS) void bigPut(q.queryHash, { owner, v: PERSIST_VERSION, build: BUILD, entry: { key: q.queryKey, at: Date.now(), data: q.state.data } });
      return;
    }
    if (size > MAX_ENTRY_CHARS) return;
    pending.set(q.queryHash, { key: q.queryKey, at: Date.now(), data: q.state.data });
    if (!timer) timer = setTimeout(flush, 1500);
  });

  const onHide = () => { if (document.visibilityState === "hidden") flush(); };
  document.addEventListener("visibilitychange", onHide);
  return () => {
    unsub();
    document.removeEventListener("visibilitychange", onHide);
    if (timer) clearTimeout(timer);
    flush();
  };
}

/** The account the device copy belongs to, for restoring before sign-in resolves. */
export function persistedOwner(): string | null {
  return readBlob()?.owner ?? null;
}
