/**
 * Shared, ready-made copies of fantasy screens (docs/fantasy-speed-plan.md,
 * Phases 1–3). Rules live in fantasy-copy.ts; the screen builders in
 * fantasy-copy-builders.server.ts.
 *
 * Reading a screen costs two small lookups (the league's data version + the
 * copy) instead of a full build. A copy from before a league change is never
 * shown; an older one is shown at once while a new one builds after the reply,
 * and the screen asks again shortly (`refreshing`). Every rebuild touches the
 * league's live signal, so open screens refresh at once.
 *
 * Before migration 0275 is applied the tables don't exist: every read builds
 * directly, as before.
 */
import { copyKey, decideCopy, storable, type CopyKind, type StoredCopy } from "./fantasy-copy";
import { runAfterReply, runInBackground } from "./background.server";
import { recordPerf } from "./perf.server";

export interface CopySpec<T> {
  kind: CopyKind;
  leagueId: string;
  teamId?: string | null | undefined;
  week?: number | null | undefined;
  /** Name on the Speed panel. */
  screen: string;
  build: () => Promise<T>;
  /** Players this answer shows, so a stat change rebuilds only the copies it touches. */
  playerIds: (data: T) => Promise<string[]> | string[];
  /** A finished week: when it ended (ms). Its copy is served at once and refreshed behind the reply (decideCopy). */
  finalSince?: number | null | undefined;
}

async function conn() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

type Read = { version: number; copy: (StoredCopy & { readAt: number }) | null };

/** null = the tables aren't there (or the lookup failed): build directly. */
async function readState(key: string, leagueId: string): Promise<Read | null> {
  const db = await conn();
  const [v, c] = await Promise.all([
    db.from("league_data_versions").select("version").eq("league_id", leagueId).maybeSingle(),
    db.from("fantasy_copies").select("version, built_at, read_at, payload").eq("key", key).maybeSingle(),
  ]);
  if (v.error || c.error) return null;
  return {
    version: Number(v.data?.version ?? 0),
    copy: c.data
      ? { version: Number(c.data.version), builtAt: Date.parse(c.data.built_at), readAt: Date.parse(c.data.read_at), data: c.data.payload }
      : null,
  };
}

async function currentVersion(leagueId: string): Promise<number | null> {
  const db = await conn();
  const { data, error } = await db.from("league_data_versions").select("version").eq("league_id", leagueId).maybeSingle();
  return error ? null : Number(data?.version ?? 0);
}

/* ---------- live signal (Phase 3) ---------- */

const SIGNAL_GAP_MS = 1_000;
const lastSignal = new Map<string, number>();

/** Tell open screens in this league that fresh copies are ready (at most once a second per server). */
export async function signalLeague(leagueId: string, opts: { force?: boolean } = {}) {
  const now = Date.now();
  // force = "this league's whole batch is rebuilt": always sent, so it can't be swallowed by a signal a moment earlier.
  if (!opts.force && now - (lastSignal.get(leagueId) ?? 0) < SIGNAL_GAP_MS) return;
  lastSignal.set(leagueId, now);
  const db = await conn();
  await db.from("fantasy_live_signals").upsert({ league_id: leagueId, at: new Date(now).toISOString() }, { onConflict: "league_id" }).then(() => null, () => null);
}

/* ---------- builds ---------- */

const builds = new Map<string, { job: Promise<unknown>; version: Promise<number | null> }>();

/**
 * Build one copy and store it. One build per key per server at a time.
 *
 * `want` is the league's data version the caller just read. A build already running that started from an OLDER
 * version is not good enough for that caller: it may have read the lineup before (or halfway through) the save the
 * caller is asking about. The caller waits for it and builds again. This is what made a just-saved lineup snap back
 * to the old one on screen now and then.
 */
export async function rebuildCopy<T>(spec: CopySpec<T>, opts: { fromRead: boolean; want?: number | undefined; /** A job made the first copy of this key: don't let it count as opened (live refresh only keeps opened copies current). */ unopened?: boolean; /** With `unopened`: the read time to give a new row (ms). Default: never. */ readAt?: number; /** false = the caller signals the league itself once its whole batch is done. */ signal?: boolean | undefined }): Promise<T> {
  const key = copyKey(spec.kind, spec.leagueId, spec.teamId, spec.week);
  for (let i = 0; i < 3; i++) {
    const running = builds.get(key);
    if (!running) break;
    if (opts.want === undefined) return running.job as Promise<T>;
    const v = await running.version.catch(() => null);
    if (v !== null && v >= opts.want) return running.job as Promise<T>;
    await running.job.catch(() => null);
  }
  // The version is read BEFORE building: a change that lands mid-build leaves
  // this copy tagged older, so the next read builds again.
  const versionP = currentVersion(spec.leagueId).catch(() => null);
  const job = (async () => {
    const version = await versionP;
    const data = await spec.build();
    if (version !== null) {
      const clean = storable(data);
      const ids = await Promise.resolve(spec.playerIds(clean)).catch(() => [] as string[]);
      const now = new Date().toISOString();
      const db = await conn();
      await db
        .from("fantasy_copies")
        .upsert(
          {
            key,
            league_id: spec.leagueId,
            kind: spec.kind,
            team_id: spec.teamId ?? null,
            week: spec.week ?? null,
            version,
            built_at: now,
            ...(opts.fromRead ? { read_at: now } : opts.unopened ? { read_at: new Date(opts.readAt ?? 0).toISOString() } : {}),
            live: Boolean((clean as { live?: unknown } | null)?.live),
            player_ids: ids,
            payload: clean,
          },
          { onConflict: "key" },
        )
        .then(() => null, () => null);
      if (opts.signal !== false) void signalLeague(spec.leagueId).catch(() => null);
    }
    return data;
  })();
  const entry = { job, version: versionP };
  builds.set(key, entry);
  void job.then(() => null, () => null).finally(() => { if (builds.get(key) === entry) builds.delete(key); });
  return job;
}

/**
 * A copy for a background job (alerts): the stored one when it matches the league's version and is under
 * `maxAgeMs` old, otherwise built and stored. Never marks the copy as opened and records no screen speed.
 * Dec 21, 2026: the lineup-alert sweep built every playing team's week from scratch every 15 minutes and threw
 * the result away; now it reuses a recent copy, and what it builds is kept for the next person who opens it.
 */
export async function jobCopy<T>(spec: CopySpec<T>, maxAgeMs: number): Promise<T> {
  const key = copyKey(spec.kind, spec.leagueId, spec.teamId, spec.week);
  const state = await readState(key, spec.leagueId).catch(() => null);
  const copy = state?.copy;
  if (copy && copy.data != null && copy.version === state.version && Date.now() - copy.builtAt < maxAgeMs) return copy.data as T;
  // No copy yet: the row a job creates must not count as "opened today" (read_at defaults to now), or live
  // refresh would keep rebuilding every team the alert sweep looked at all game long.
  return rebuildCopy(spec, { fromRead: false, want: state?.version, unopened: Boolean(state && !copy) });
}

/* ---------- reads ---------- */

/** "Opened within the day" (prebuild scope) is the copy's read time; refresh it at most once a minute. */
const READ_TOUCH_MS = 60_000;

function touchRead(key: string, readAt: number) {
  if (Date.now() - readAt < READ_TOUCH_MS) return;
  const run = async () => {
    const db = await conn();
    await db.from("fantasy_copies").update({ read_at: new Date().toISOString() }).eq("key", key).then(() => null, () => null);
  };
  if (!runInBackground(run)) void run().catch(() => null);
}

/**
 * The copy's two lookups, started early (Dec 28, 2026). Every trip from this server to the database costs about half a
 * second however small the read is (the read itself takes 2 ms there), and a screen's request used to make four to six
 * of them one after another: membership, sport, the week, then these. Handlers now start this at once and do their
 * checks beside it; `sharedCopy(spec, ahead)` picks the answer up. Nothing is shown from it until the checks pass.
 */
export interface CopyAhead { key: string; at: number; state: Promise<Read | null> }
export function readAhead(kind: CopyKind, leagueId: string, teamId?: string | null, week?: number | null): CopyAhead {
  const key = copyKey(kind, leagueId, teamId, week);
  const state = readState(key, leagueId).catch(() => null);
  return { key, at: Date.now(), state };
}

/**
 * The screen's answer from its shared copy. `refreshing: true` means an older
 * copy was shown while a new one builds; screens ask again in a couple of seconds.
 */
export async function sharedCopy<T>(spec: CopySpec<T>, ahead?: CopyAhead): Promise<T & { refreshing: boolean }> {
  const key = copyKey(spec.kind, spec.leagueId, spec.teamId, spec.week);
  const t0 = ahead?.key === key ? ahead.at : Date.now();
  const state = await (ahead?.key === key ? ahead.state : readState(key, spec.leagueId).catch(() => null));
  if (!state) {
    const data = await spec.build();
    recordPerf({ source: "server", screen: spec.screen, path: "nocache", ms: Date.now() - t0, buildMs: Date.now() - t0, leagueId: spec.leagueId });
    return { ...(data as object), refreshing: false } as T & { refreshing: boolean };
  }
  const decision = decideCopy(state.copy, state.version, Date.now(), spec.finalSince ?? null);
  if (decision !== "miss" && state.copy) {
    touchRead(key, state.copy.readAt);
    let refreshing = false;
    if (decision === "stale") {
      // Show it now; build the new one after the reply. A server that can't work
      // after replying builds now instead, so the copy never goes stale for good.
      if (runAfterReply(() => rebuildCopy(spec, { fromRead: false }))) refreshing = true;
      else {
        const tb = Date.now();
        const data = await rebuildCopy(spec, { fromRead: true });
        recordPerf({ source: "server", screen: spec.screen, path: "miss", ms: Date.now() - t0, buildMs: Date.now() - tb, leagueId: spec.leagueId });
        return { ...(data as object), refreshing: false } as T & { refreshing: boolean };
      }
    }
    recordPerf({ source: "server", screen: spec.screen, path: decision, ms: Date.now() - t0, leagueId: spec.leagueId });
    return { ...(state.copy.data as object), refreshing } as T & { refreshing: boolean };
  }
  const tb = Date.now();
  const start = () => rebuildCopy(spec, { fromRead: true, want: state.version });
  // A saved copy from before the league changed (or an old one): never make the person wait on the
  // rebuild (Dec 18, 2026: these waits ran 30-110 s during games). Answer with the saved copy marked
  // refreshing and keep building after the reply; the league signal pushes the new one to open screens,
  // and they re-ask every 3 s as a backup (engine-queries copyPoll).
  if (state.copy && state.copy.data != null) {
    // Dec 26, 2026: the rebuild starts just after the reply. Started before it, it slowed this very answer
    // (median 1.5 s held against 0.4 s for the same read with no rebuild).
    const kept = runAfterReply(start);
    // Dec 21, 2026: the 2 s head start almost never paid off. From Dec 18 to 21, 661 reads waited it out and 7
    // builds made it in time (builds take 10 s and more), and a busy build held the timer up, so the wait was
    // ~4 s. With somewhere to keep building, answer with the saved copy at once; the new one arrives through the
    // league signal and the screen's quick re-ask. A just-saved lineup is safe: My Team keeps showing what was saved.
    if (kept) {
      touchRead(key, state.copy.readAt);
      recordPerf({ source: "server", screen: spec.screen, path: "held", ms: Date.now() - t0, leagueId: spec.leagueId });
      return { ...(state.copy.data as object), refreshing: true } as T & { refreshing: boolean };
    }
    const job = start();
    const quick = await Promise.race([
      job.then((d) => ({ d }), () => null),
      new Promise<null>((r) => setTimeout(() => r(null), MISS_HEAD_START_NO_BG_MS)),
    ]);
    if (quick) {
      recordPerf({ source: "server", screen: spec.screen, path: "miss", ms: Date.now() - t0, buildMs: Date.now() - tb, leagueId: spec.leagueId });
      return { ...(quick.d as object), refreshing: false } as T & { refreshing: boolean };
    }
  }
  // (One build per key at a time: this joins the one above if it is still going.)
  const data = await start();
  recordPerf({ source: "server", screen: spec.screen, path: "miss", ms: Date.now() - t0, buildMs: Date.now() - tb, leagueId: spec.leagueId });
  return { ...(data as object), refreshing: false } as T & { refreshing: boolean };
}

/** A server that can't keep working after replying: wait longer, then still answer (the build keeps running). */
const MISS_HEAD_START_NO_BG_MS = 8_000;
