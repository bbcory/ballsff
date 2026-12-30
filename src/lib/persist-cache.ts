/**
 * Device copy of safe, slow-changing screens so they paint instantly on open
 * and refresh quietly behind it. Copies belong to one signed-in account and are
 * always restored as stale, so a fresh fetch runs every time.
 *
 * WHEN A COPY IS THROWN AWAY (Dec 14, 2026 speed pass, Phase 1)
 * Before: every Publish wiped every copy (they were tied to the build), so after each Publish
 * everyone opened to loading screens. Now, with the `keepScreens` speed switch on, a copy
 * survives a Publish and is only dropped when its DATA SHAPE changed: each family of saved
 * screens has a version number in SHAPE_VERSIONS below.
 *
 *   >>> If you change what a saved query returns (rename or remove a field, change a type),
 *   >>> bump that family's number in SHAPE_VERSIONS. That is the whole rule.
 *
 * Adding a field needs no bump if the screen copes with it missing on an old copy.
 * A missed bump is caught by the safety net: if a screen crashes while it is showing a saved copy,
 * `recoverFromSavedCopy` drops the copies and the screen refetches (components/app-error.tsx).
 * With the switch off, copies are tied to the build exactly as before.
 */
import type { Query, QueryClient, QueryKey } from "@tanstack/react-query";
import { speedOn } from "./speed-switches";

export const PERSIST_KEY = "bb.screen-cache";
/** The format of the saved blob itself (2 = entries carry their own build and shape version). */
export const PERSIST_VERSION = 2;

/**
 * Data-shape version per saved family (longest matching key prefix wins; everything else is 1).
 * Bump a number when that query's returned data changes shape.
 */
export const SHAPE_VERSIONS: Array<[string[], number]> = [
  [["engine"], 1],
  [["lab"], 1],
  [["cards"], 1],
];

export function shapeVersion(key: QueryKey): number {
  let best = -1, version = 1;
  for (const [prefix, v] of SHAPE_VERSIONS) {
    if (prefix.length > best && prefix.every((p, i) => key[i] === p)) { best = prefix.length; version = v; }
  }
  return version;
}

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
/** Fixed for the launch: the `keepScreens` speed switch as this phone last heard it. */
const KEEP = speedOn("keepScreens");

/** Is this saved copy safe to show to the code that is running now? */
export function copyFits(e: { key: QueryKey; s?: number; b?: string }, opts: { keep: boolean; build: string } = { keep: KEEP, build: BUILD }): boolean {
  // Kept across Publishes: only the data shape has to match. Otherwise: the exact build, as before.
  return opts.keep ? e.s === shapeVersion(e.key) : (e.b ?? "") === opts.build;
}
/** A copy must be plain saved data: something real, and not a broken half-write. */
function looksSound(e: unknown): e is Entry {
  const x = e as Entry | null;
  return Boolean(x) && Array.isArray(x!.key) && typeof x!.at === "number" && x!.data !== undefined && x!.data !== null;
}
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
  ["engine", "scoreboard"], ["engine", "teamweek"], ["engine", "my-team-open"], ["engine", "my-matchup"], ["engine", "projection-moves"],
  // Dynasty HQ: shown from the phone at once on open, then checked with the server.
  ["engine", "dynasty"], ["engine", "dynasty-rankings"], ["engine", "dynasty-report"], ["engine", "dynasty-forecast"], ["engine", "rookie-scouting"], ["engine", "scouting-hub"], ["engine", "value-timeline"],
  // Trade HQ (Dec 26, 2026): rosters, values and the block, so the builder opens at once. No offers are in it
  // ("trades" stays unsaved), and the server checks every player and team again when an offer is sent.
  ["engine", "trade-hub"],
  ["lab", "intel"], ["lab", "intel-extra"], ["lab", "pool"], ["lab", "trending"], ["lab", "breakout-calls"], ["lab", "daily"],
  ["lab", "leagues"], ["lab", "league"],
  ["awards"], ["badges"], ["standings"], ["team-page"], ["team-roster"], ["team-stats"], ["player-page"],
  ["player-stats"], ["player-history"], ["player-rankings"], ["weekly-player-rankings"], ["ranking-board"],
  ["status-board"], ["status-extras"], ["usage-trend"], ["postseason"], ["member-profile"], ["profile-honors"],
  ["stubs"], ["ufc", "rankings"], ["ufc", "fighter"], ["news", "scores"], ["news", "player"],
  ["projection-accuracy"], ["auto-team-ranks"], ["team-branding"], ["sport-prefs"],
  ["cards", "locker"], ["cards", "home"], ["cards", "showcase"], ["cards", "public"], ["cards", "owned"],
  // Speed pass (Dec 2026): both are on the first screen, so their saved copy shows at once and
  // is then checked with the server. Left out on purpose: ["league", id] (membership and roles
  // must come from the server) and ["points", "me"] (a balance must never show an old number).
  ["cards", "pack-badge"], ["news", "breaking"],
];

/** Never saved, even if a prefix above matches (live, private, exact-state data). */
const DENY = ["draft", "draft-queue", "draft-room", "waivers", "trades", "chat", "predict", "bank",
  "wallet", "admin", "score-game", "live", "plays", "boxscore", "social-inbox", "contact-state", "mock-room", "shop"];

export function isPersistable(key: QueryKey): boolean {
  const parts = key.map((k) => (typeof k === "string" ? k : ""));
  if (parts.some((p) => DENY.includes(p) || p.startsWith("live-"))) return false;
  return ALLOW.some((prefix) => prefix.every((p, i) => parts[i] === p));
}

/** s = the family's shape version when saved, b = the build that saved it. */
type Entry = { key: QueryKey; at: number; data: unknown; s?: number; b?: string };
export type Blob = { v: number; owner: string; entries: Record<string, Entry> };

export function readBlob(): Blob | null {
  if (typeof window === "undefined") return null;
  try {
    return JSON.parse(window.localStorage.getItem(PERSIST_KEY) ?? "null") as Blob | null;
  } catch {
    return null;
  }
}

/** Entries usable for this account right now (version, owner and age checked). */
export function usableEntries(blob: Blob | null, owner: string, now = Date.now(), opts: { keep: boolean; build: string } = { keep: KEEP, build: BUILD }): Entry[] {
  if (!blob || blob.v !== PERSIST_VERSION || blob.owner !== owner) return [];
  return Object.values(blob.entries ?? {}).filter((e) => looksSound(e) && now - e.at < MAX_AGE && isPersistable(e.key) && copyFits(e, opts));
}

export function clearPersisted() {
  if (typeof window === "undefined") return;
  try { window.localStorage.removeItem(PERSIST_KEY); } catch { /* ignore */ }
  void bigClear();
}

/* Large Lab boards (player pool, usage intel) are too big for localStorage, so
 * they go to IndexedDB under the same owner/version/age rules. */
const BIG_MAX_CHARS = 4_000_000;
const BIG_PREFIXES = [["lab", "pool"], ["lab", "intel"], ["lab", "intel-extra"]];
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

async function bigPut(id: string, value: { owner: string; v: number; entry: Entry }) {
  const db = await idb();
  if (!db) return;
  try { db.transaction("entries", "readwrite").objectStore("entries").put(value, id); } catch { /* ignore */ }
}

async function bigAll(): Promise<Array<{ owner: string; v: number; entry: Entry }>> {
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

/**
 * Saved copies now on screen that the server has not confirmed yet (query hash → key). If a screen
 * crashes while any of these are showing, the copy is the first suspect (recoverFromSavedCopy).
 */
const unconfirmed = new Map<string, QueryKey>();
let watching = false;

function put(qc: QueryClient, e: Entry) {
  if (qc.getQueryData(e.key) !== undefined) return;
  qc.setQueryData(e.key, e.data, { updatedAt: 0 });
  const q = qc.getQueryCache().find({ queryKey: e.key, exact: true });
  if (q) unconfirmed.set(q.queryHash, e.key);
  if (!watching) {
    watching = true;
    // A fresh answer from the server replaces the copy: it is no longer a suspect.
    qc.getQueryCache().subscribe((event) => {
      if (event.type === "updated" && event.action.type === "success" && event.query.state.dataUpdatedAt > 0) unconfirmed.delete(event.query.queryHash);
      if (event.type === "removed") unconfirmed.delete(event.query.queryHash);
    });
  }
}

/** Put saved copies into the query cache, marked stale so they refetch. */
export function restore(qc: QueryClient, owner: string) {
  for (const e of usableEntries(readBlob(), owner)) put(qc, e);
  void bigAll().then((rows) => {
    const now = Date.now();
    for (const r of rows) {
      if (r.owner !== owner || r.v !== PERSIST_VERSION || !looksSound(r.entry) || !copyFits(r.entry) || now - r.entry.at >= MAX_AGE) continue;
      put(qc, r.entry);
    }
  });
}

/**
 * A screen crashed. If saved copies that the server hasn't confirmed are on screen, drop them
 * (from the screen and from the phone) so the screen loads fresh, and say so (true). Returns
 * false when no saved copy is involved, so a real error still shows. It can only fire once per
 * batch of copies: after it runs there are none left to blame.
 */
export function recoverFromSavedCopy(qc: QueryClient): boolean {
  if (!unconfirmed.size) return false;
  const keys = [...unconfirmed.values()];
  unconfirmed.clear();
  for (const key of keys) qc.removeQueries({ queryKey: key, exact: true });
  clearPersisted();
  return true;
}

/** For tests. */
export function unconfirmedCount() { return unconfirmed.size; }

/** The blob this app instance last wrote and its entries as text, so a save only turns what changed into text again. */
let written: { json: string; texts: Map<string, { at: number; text: string }> } | null = null;

/** Entries already on the phone that are still usable, as text. Reads the blob again only if something else changed it. */
function savedTexts(owner: string): Map<string, { at: number; text: string }> {
  let raw: string | null = null;
  try { raw = window.localStorage.getItem(PERSIST_KEY); } catch { /* blocked */ }
  if (written && raw === written.json) return written.texts;
  const out = new Map<string, { at: number; text: string }>();
  const prev = readBlob();
  // Same account; this build, or any build when copies are kept.
  if (prev && prev.v === PERSIST_VERSION && prev.owner === owner) for (const [id, e] of Object.entries(prev.entries ?? {})) if (looksSound(e) && copyFits(e)) out.set(id, { at: e.at, text: JSON.stringify(e) });
  return out;
}

/** At most one write this often while the app is open (and one when it is put away). During games screens refresh every few seconds, and each write of up to 3 MB froze the phone for a moment, taps included (Dec 27, 2026). */
export const FLUSH_GAP_MS = 15_000;

/** Start saving successful allowlisted queries for this account. Returns stop(). */
export function startPersisting(qc: QueryClient, owner: string): () => void {
  const pending = new Map<string, Entry>();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let lastFlush = 0;
  written = null;

  const flush = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    if (!pending.size) return;
    lastFlush = Date.now();
    const texts = new Map(savedTexts(owner));
    for (const [id, e] of pending) {
      let text = "";
      try { text = JSON.stringify(e); } catch { continue; }
      // Too big to keep: the older copy stays, as before.
      if (text.length <= MAX_ENTRY_CHARS) texts.set(id, { at: e.at, text });
    }
    pending.clear();
    let list = [...texts].sort((a, b) => b[1].at - a[1].at).slice(0, MAX_ENTRIES);
    let size = 0;
    const fits = list.findIndex(([id, e]) => (size += id.length + e.text.length + 8) > MAX_TOTAL_CHARS);
    if (fits >= 0) list = list.slice(0, fits);
    const json = `{"v":${PERSIST_VERSION},"owner":${JSON.stringify(owner)},"entries":{${list.map(([id, e]) => `${JSON.stringify(id)}:${e.text}`).join(",")}}}`;
    try {
      window.localStorage.setItem(PERSIST_KEY, json);
      written = { json, texts: new Map(list) };
    } catch {
      clearPersisted(); // storage full — the live fetch still fills screens
      written = null;
    }
  };

  const unsub = qc.getQueryCache().subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "success") return;
    const q = event.query as Query;
    if (!isPersistable(q.queryKey) || q.state.data === undefined || q.state.dataUpdatedAt === 0) return;
    const entry: Entry = { key: q.queryKey, at: Date.now(), data: q.state.data, s: shapeVersion(q.queryKey), b: BUILD };
    if (isBig(q.queryKey)) {
      let size = 0;
      try { size = JSON.stringify(q.state.data).length; } catch { return; }
      if (size <= BIG_MAX_CHARS) void bigPut(q.queryHash, { owner, v: PERSIST_VERSION, entry });
      return;
    }
    pending.set(q.queryHash, entry);
    if (!timer) timer = setTimeout(flush, Math.max(1500, lastFlush + FLUSH_GAP_MS - Date.now()));
  });

  const onHide = () => { if (document.visibilityState === "hidden") flush(); };
  document.addEventListener("visibilitychange", onHide);
  return () => {
    unsub();
    document.removeEventListener("visibilitychange", onHide);
    flush();
  };
}

/** The account the device copy belongs to, for restoring before sign-in resolves. */
export function persistedOwner(): string | null {
  return readBlob()?.owner ?? null;
}
