/**
 * Near-instant NFL news and injury feed.
 *
 * Three public sources are polled together, whichever breaks first wins:
 *  - ESPN league-wide injury report (fastest for official designation changes)
 *  - ESPN headline feed
 *  - Google News search RSS (picks up beat-reporter posts within a minute)
 *
 * Everything is matched to our own players, stored once in `news_items`, and
 * anyone following (or rostering) that player gets a push.
 */
import type { TeamWeek } from "./injury-news";
import { NEWS_PUSH_WINDOW_MS } from "./notify-burst";
import { fetchWithTimeout } from "./http-timeout.server";
import { espnAthleteId, statusText } from "./injury-report";

const INJURY_FEED = "https://site.api.espn.com/apis/site/v2/sports/football/nfl/injuries";
const HEADLINE_FEED = "https://site.api.espn.com/apis/site/v2/sports/football/nfl/news?limit=50";
const GOOGLE_FEED =
  "https://news.google.com/rss/search?q=NFL+(injury+OR+injured+OR+out+OR+questionable+OR+doubtful+OR+activated+OR+%22ruled+out%22)+when:1d&hl=en-US&gl=US&ceid=US:en";
/** Game-day inactive lists (posted about 90 minutes before kickoff): the first query rarely caught them. */
const INACTIVES_FEED =
  "https://news.google.com/rss/search?q=NFL+(inactive+OR+inactives+OR+%22won%27t+play%22+OR+%22will+not+play%22+OR+%22is+active%22)+when:1d&hl=en-US&gl=US&ceid=US:en";

/** How stale the feed may be before a read triggers a refresh. */
const FRESH_MS = 25_000;

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export interface IncomingItem {
  source: string;
  externalId: string;
  headline: string;
  summary: string;
  url: string;
  severity: "injury" | "news";
  publishedAt: string;
  playerIds: string[];
}

/* ---------- player name matching ---------- */

interface NameIndex {
  builtAt: number;
  byName: Map<string, string>;
  lastNames: Map<string, string[]>;
  /** ESPN athlete id → our player id (the injury report is matched by this). */
  byEspn: Map<string, string>;
  /** "name|TEAM" → player id, only when exactly one player has that name on that team. */
  byNameTeam: Map<string, string | null>;
  /** Player id → his normalized name, only when no other active player shares it. */
  uniqueName: Map<string, string>;
}

let nameIndex: NameIndex | null = null;

function normalize(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

async function getNameIndex(): Promise<NameIndex> {
  // The active-player list barely changes during a day; rebuilding it every 10 minutes was a top-10 database read.
  if (nameIndex && Date.now() - nameIndex.builtAt < 6 * 60 * 60_000) return nameIndex;
  const db = await admin();
  const byName = new Map<string, string>();
  const lastNames = new Map<string, string[]>();
  const byEspn = new Map<string, string>();
  const byNameTeam = new Map<string, string | null>();
  const nameCount = new Map<string, number>();
  const nameOf = new Map<string, string>();
  const { canonicalTeamCode } = await import("./nfl-team-codes");
  let from = 0;
  for (;;) {
    const { data } = await db
      .from("nfl_players")
      .select("id, full_name, espn_id, nfl_team")
      .eq("is_active", true)
      .eq("is_fantasy", true)
      .range(from, from + 999);
    const rows = data ?? [];
    for (const row of rows) {
      const name = normalize(row.full_name);
      if (!name) continue;
      if (!byName.has(name)) byName.set(name, row.id);
      nameCount.set(name, (nameCount.get(name) ?? 0) + 1);
      nameOf.set(row.id, name);
      if (row.espn_id) byEspn.set(String(row.espn_id), row.id);
      const key = `${name}|${canonicalTeamCode(row.nfl_team ?? "")}`;
      byNameTeam.set(key, byNameTeam.has(key) ? null : row.id);
      const last = name.split(" ").slice(-1)[0] ?? "";
      if (last.length > 3) {
        const list = lastNames.get(last) ?? [];
        list.push(row.id);
        lastNames.set(last, list);
      }
    }
    if (rows.length < 1000) break;
    from += 1000;
  }
  const uniqueName = new Map([...nameOf].filter(([, n]) => nameCount.get(n) === 1));
  nameIndex = { builtAt: Date.now(), byName, lastNames, byEspn, byNameTeam, uniqueName };
  return nameIndex;
}

/** Players named in a headline. Full-name matches only, to avoid false alarms. */
async function matchPlayers(text: string): Promise<string[]> {
  const index = await getNameIndex();
  const haystack = ` ${normalize(text)} `;
  const hits: string[] = [];
  for (const [name, id] of index.byName) {
    if (name.includes(" ") && haystack.includes(` ${name} `)) hits.push(id);
  }
  return [...new Set(hits)].slice(0, 6);
}

/* ---------- sources ---------- */

interface EspnInjuryGroup {
  injuries?: {
    athlete?: {
      id?: string;
      displayName?: string;
      links?: { href?: string }[];
      headshot?: { href?: string };
      team?: { abbreviation?: string };
    };
    status?: string | { name?: string; type?: string };
    date?: string;
    type?: { description?: string };
    details?: { type?: string; detail?: string; returnDate?: string };
    longComment?: string;
    shortComment?: string;
  }[];
}

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetchWithTimeout(url, { headers: { accept: "application/json" } });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/** Map ESPN's official designation onto the short codes our player rows use. */
function officialCode(status: string): string | null {
  const s = status.toLowerCase();
  if (/injured reserve|\bir\b/.test(s)) return "IR";
  if (/suspen/.test(s)) return "Sus";
  if (/pup|physically unable/.test(s)) return "PUP";
  if (/^out\b|ruled out/.test(s)) return "Out";
  if (/doubtful/.test(s)) return "Doubtful";
  if (/questionable/.test(s)) return "Questionable";
  // Upgraded to active (e.g. after a pregame workout) clears the tag.
  if (/^(active|probable|available)\b/.test(s)) return "";
  return null;
}

/** Latest official statuses seen in the injury report, applied after each poll. */
let pendingStatuses = new Map<string, { code: string; at: string }>();
/** True only when the last poll read a real, complete report (so drop-offs can be trusted). */
let pendingComplete = false;

async function injuryItems(): Promise<IncomingItem[]> {
  const data = await fetchJson<{ injuries?: EspnInjuryGroup[] }>(INJURY_FEED);
  if (!data?.injuries) return [];
  const out: IncomingItem[] = [];
  const index = await getNameIndex();
  const { canonicalTeamCode } = await import("./nfl-team-codes");
  let rowsSeen = 0;
  for (const group of data.injuries) {
    for (const row of group.injuries ?? []) {
      const name = row.athlete?.displayName?.trim();
      const status = statusText(row);
      if (!name || !status) continue;
      rowsSeen += 1;
      // Match by ESPN id; a name only counts when it's unique on the same team.
      // Name-only matching tagged the wrong player (a "Justin Jefferson" on another
      // team's report marked the Vikings WR out, with a push to his managers).
      const espnId = espnAthleteId(row.athlete);
      const team = canonicalTeamCode(row.athlete?.team?.abbreviation ?? "");
      let playerId: string | null = espnId ? (index.byEspn.get(espnId) ?? null) : null;
      if (!playerId && team) playerId = index.byNameTeam.get(`${normalize(name)}|${team}`) ?? null;
      const code = officialCode(status);
      const when = row.date ?? new Date().toISOString();
      if (code !== null && playerId) pendingStatuses.set(playerId, { code, at: when });
      const detail = (row.shortComment ?? row.longComment ?? row.details?.detail ?? "").trim();
      out.push({
        source: "espn_injury",
        externalId: `${espnId ?? name}:${status}:${when.slice(0, 16)}`,
        headline: `${name} — ${status}${row.details?.type ? ` (${row.details.type})` : ""}`,
        summary: detail,
        url: "",
        severity: "injury",
        publishedAt: when,
        playerIds: playerId ? [playerId] : [],
      });
    }
  }
  // A league-wide report always has hundreds of rows; a tiny one is a bad read.
  pendingComplete = rowsSeen >= 100;
  return out;
}

const REPORT_KEY = "espn_injury_report";

type Db = Awaited<ReturnType<typeof admin>>;

async function loadReport(db: Db): Promise<Record<string, string>> {
  const { data } = await db.from("site_settings").select("value").eq("key", REPORT_KEY).maybeSingle();
  return ((data?.value as { ids?: Record<string, string> } | null)?.ids ?? {}) as Record<string, string>;
}

export interface StatusChange { playerId: string; from: string; to: string; source: "report" | "news" | "sleeper" | "admin"; headline?: string | undefined }

/** Write statuses where they differ; returns how many rows changed and what changed (for alerts). */
async function writeStatuses(db: Db, incoming: Map<string, string>, source: StatusChange["source"] = "report", headlines?: Map<string, string>) {
  // Injury desk (injury-calls.ts): a player the site admin has called this week is left alone by
  // every automatic source. The entry is dropped, not rewritten, so nothing counts as a change
  // and no rebuild is asked for, however many times the job runs. A failed read blocks nothing.
  let statuses = incoming;
  if (source !== "admin" && incoming.size) {
    const calls = await import("./injury-calls.server").then((m) => m.loadActiveCalls(db)).catch(() => ({}));
    statuses = (await import("./injury-calls")).withoutCalled(incoming, calls);
  }
  const ids = [...statuses.keys()];
  let updated = 0;
  const changes: StatusChange[] = [];
  for (let i = 0; i < ids.length; i += 300) {
    const { data } = await db.from("nfl_players").select("id, injury_status").in("id", ids.slice(i, i + 300));
    for (const row of data ?? []) {
      const next = statuses.get(row.id);
      if (next === undefined || (row.injury_status ?? "") === next) continue;
      const { error } = await db.from("nfl_players").update({ injury_status: next }).eq("id", row.id);
      if (!error) {
        updated += 1;
        changes.push({ playerId: row.id, from: row.injury_status ?? "", to: next, source, headline: headlines?.get(row.id) });
      }
    }
  }
  // Managers hear about it right away (rostered players only; deduped per player + status).
  if (changes.length) {
    await import("./injury-alerts.server").then((m) => m.notifyStatusChanges(changes)).catch(() => null);
  }
  return updated;
}

/* ---------- statuses read from news (faster than the official report) ---------- */

const NEWS_KEY = "news_injury_status";
const NEWS_TTL_MS = 4 * 86400_000;
/** How long a headline-set tag (other than IR) can overrule the official report that lists the player. */
const NEWS_HOLD_MS = 18 * 3600_000;
type NewsStatusMap = Record<string, { code: string; at: string; headline: string; /** 2 = set under the strict IR rule (Dec 6, 2026). The undo below only looks at holds without it. */ v?: number }>;

async function loadNewsStatuses(db: Db): Promise<NewsStatusMap> {
  const { data } = await db.from("site_settings").select("value").eq("key", NEWS_KEY).maybeSingle();
  const all = ((data?.value as { ids?: NewsStatusMap } | null)?.ids ?? {}) as NewsStatusMap;
  const now = Date.now();
  return Object.fromEntries(Object.entries(all).filter(([, v]) => now - Date.parse(v.at) < NEWS_TTL_MS));
}
async function saveNewsStatuses(db: Db, ids: NewsStatusMap) {
  await db.from("site_settings").upsert({ key: NEWS_KEY, value: { ids }, updated_at: new Date().toISOString() }, { onConflict: "key" });
}

/**
 * A clear headline about one player (unique name, last 6 hours) sets his status now:
 * "ruled out", "placed on IR", "listed doubtful", "will play". See injury-news.ts.
 */
async function applyNewsStatuses(db: Db, items: IncomingItem[]) {
  const { statusForPlayer, newsStatusApplies, statusFromHeadline, aboutAFinishedGame } = await import("./injury-news");
  const index = await getNameIndex();
  // Undo IR tags an older, looser reading took from a headline about someone else (Dec 6, 2026:
  // "How is Bucky Irving affected by Kenny Gainwell heading to IR?" put Irving on IR). A held IR
  // whose headline says IR, but not about him by today's rule, is cleared now and no longer held.
  // Runs every time, new items or not.
  const undone = await (async () => {
    const held = await loadNewsStatuses(db);
    const wrong = Object.entries(held).filter(([id, n]) => {
      const name = index.uniqueName.get(id);
      // ONLY holds from before the strict rule (no `v`). A hold the strict rule set itself must never
      // be undone here: its IR may come from the summary, which isn't kept, so this check (headline
      // only) would clear it, the next run would set it again, and every flip rebuilt the whole
      // week's projections. That loop, once a minute, took the app down on Dec 6, 2026.
      return !n.v && n.code === "IR" && Boolean(name) && statusFromHeadline(n.headline) === "IR" && statusForPlayer(n.headline, "", name!, true) !== "IR";
    });
    if (!wrong.length) return 0;
    const { data } = await db.from("nfl_players").select("id, injury_status").in("id", wrong.map(([id]) => id).slice(0, 300));
    const clear = new Map<string, string>();
    for (const r of data ?? []) if ((r.injury_status ?? "") === "IR") clear.set(r.id, "");
    for (const [id] of wrong) delete held[id];
    // Everything left has now been checked once: mark it so it is never looked at again.
    for (const n of Object.values(held)) n.v = 2;
    await saveNewsStatuses(db, held);
    const n = clear.size ? await writeStatuses(db, clear, "news") : 0;
    if (n > 0) await rebuildThisWeek();
    return n;
  })().catch(() => 0);
  const since = Date.now() - 6 * 3600_000;
  const found = new Map<string, { code: string; at: string; headline: string }>();
  // Items about one player, and inactive lists naming several: each named player's own clause.
  for (const item of items) {
    if (item.source === "espn_injury" || item.playerIds.length === 0 || item.playerIds.length > 12) continue;
    const at = Date.parse(item.publishedAt);
    if (!Number.isFinite(at) || at < since) continue;
    const only = item.playerIds.length === 1;
    const text = normalize(`${item.headline} ${item.summary ?? ""}`);
    for (const id of item.playerIds) {
      const name = index.uniqueName.get(id);
      if (!name || !text.includes(name)) continue;
      const code = statusForPlayer(item.headline, item.summary ?? "", name, only);
      if (code === null) continue;
      const prev = found.get(id);
      if (!prev || Date.parse(prev.at) < at) found.set(id, { code, at: new Date(at).toISOString(), headline: item.headline });
    }
  }
  if (!found.size) return undone;
  const stored = await loadNewsStatuses(db);
  const { data: rows } = await db.from("nfl_players").select("id, injury_status, nfl_team").in("id", [...found.keys()]);
  // News feeds re-date old stories. A game status that names a game already played is not news (see aboutAFinishedGame).
  const teamWeeks = await teamWeeksNow(db).catch(() => new Map<string, TeamWeek>());
  const { canonicalTeamCode } = await import("./nfl-team-codes");
  const writes = new Map<string, string>();
  const heads = new Map<string, string>();
  for (const row of rows ?? []) {
    const f = found.get(row.id)!;
    const seen = stored[row.id];
    if (seen && Date.parse(seen.at) >= Date.parse(f.at)) continue; // already acted on this (or newer) news
    if (aboutAFinishedGame(f.code, f.headline, teamWeeks.get(canonicalTeamCode(row.nfl_team ?? "")))) continue;
    if (!newsStatusApplies(row.injury_status ?? "", f.code as never, f.headline)) continue;
    writes.set(row.id, f.code);
    heads.set(row.id, f.headline);
    stored[row.id] = { ...f, v: 2 };
  }
  if (!writes.size) return undone;
  await saveNewsStatuses(db, stored);
  const n = await writeStatuses(db, writes, "news", heads);
  if (n > 0) await rebuildThisWeek();
  return n + undone;
}

/** Each team's opponent and kickoff this week, and its opponent last week. */
async function teamWeeksNow(db: Db): Promise<Map<string, TeamWeek>> {
  const { currentWeek } = await import("./lineup.server");
  const { canonicalTeamCode } = await import("./nfl-team-codes");
  const { season, week } = await currentWeek();
  const { data } = await db.from("nfl_games").select("week, home_team, away_team, kickoff").eq("season", season).gte("week", week - 1).lte("week", week);
  const out = new Map<string, TeamWeek>();
  const at = (code: string) => { const c = canonicalTeamCode(code); if (!out.has(c)) out.set(c, {}); return out.get(c)!; };
  for (const g of data ?? []) {
    for (const [mine, theirs] of [[g.home_team, g.away_team], [g.away_team, g.home_team]] as Array<[string, string]>) {
      const t = at(mine), opp = canonicalTeamCode(theirs);
      if (g.week === week) { t.opp = opp; t.kickoff = g.kickoff ?? null; } else t.prevOpp = opp;
    }
  }
  return out;
}

/**
 * Write official injury designations straight onto player rows, only where they
 * changed. A player who was on the last report and is off this one is cleared
 * (back to healthy) — but only if we set his tag and nobody changed it since.
 */
async function applyOfficialStatuses(db: Db) {
  const statuses = pendingStatuses;
  const complete = pendingComplete;
  pendingStatuses = new Map();
  pendingComplete = false;
  if (statuses.size === 0) return 0;

  const previous = await loadReport(db);
  // News that is newer than the report row wins until the report catches up.
  const news = await loadNewsStatuses(db);
  let newsChanged = false;
  const writes = new Map<string, string>();
  for (const [id, s] of statuses) {
    const n = news[id];
    // News beats the report because the report trails it by minutes or hours. Past 18 hours the
    // report has had its chance: if it still says something different, the report is right
    // (Dec 9, 2026: an in-game "ruled out" kept Gibbs at Out against an official Questionable).
    // IR holds are left alone: the report can list an old game status for days after an IR move.
    const fresh = n ? Date.now() - Date.parse(n.at) < NEWS_HOLD_MS || n.code === "IR" : false;
    if (n && fresh && Date.parse(n.at) > Date.parse(s.at) && n.code !== s.code) continue;
    if (n) { delete news[id]; newsChanged = true; }
    writes.set(id, s.code);
  }
  if (complete) {
    // A tag we set from a headline, a day or more ago, for a player the full official report
    // doesn't list: the headline was wrong or he is fine again. Clear it (only if nobody changed
    // it since) and stop holding it. Before Dec 5, 2026 nothing ever undid a wrong headline read
    // for a healthy player; it was put back after every player sync for four days.
    const stale = Object.entries(news).filter(([id, n]) => !statuses.has(id) && Date.now() - Date.parse(n.at) > 24 * 3600_000);
    for (let i = 0; i < stale.length; i += 300) {
      const part = stale.slice(i, i + 300);
      const { data } = await db.from("nfl_players").select("id, injury_status").in("id", part.map(([id]) => id));
      const cur = new Map((data ?? []).map((r) => [r.id, r.injury_status ?? ""]));
      for (const [id, n] of part) {
        if (cur.get(id) === n.code && n.code !== "") writes.set(id, "");
        delete news[id];
        newsChanged = true;
      }
    }
  }
  if (newsChanged) await saveNewsStatuses(db, news);
  if (complete) {
    const gone = Object.keys(previous).filter((id) => !statuses.has(id) && previous[id] && !news[id]);
    for (let i = 0; i < gone.length; i += 300) {
      const { data } = await db.from("nfl_players").select("id, injury_status").in("id", gone.slice(i, i + 300));
      for (const row of data ?? []) if ((row.injury_status ?? "") === previous[row.id]) writes.set(row.id, "");
    }
  }
  const updated = await writeStatuses(db, writes);
  if (complete) {
    const ids: Record<string, string> = {};
    for (const [id, s] of statuses) if (s.code) ids[id] = s.code;
    await db.from("site_settings").upsert({ key: REPORT_KEY, value: { ids, at: new Date().toISOString() }, updated_at: new Date().toISOString() }, { onConflict: "key" });
  }
  // A status change (e.g. Questionable → Active) changes a player's outlook,
  // so recalculate this week's projections right away instead of waiting for
  // the next scheduled rebuild.
  if (updated > 0) await rebuildThisWeek();
  return updated;
}

/** A call usually changes next week as much as this one: this week now, next week after the reply. */
async function rebuildAfterCalls() {
  await rebuildThisWeek();
  try {
    const { currentWeek } = await import("./lineup.server");
    const { runInBackground } = await import("./background.server");
    const { season, week } = await currentWeek();
    if (week >= 18) return;
    const next = async () => { await (await import("./projection.server")).rebuildProjections(season, week + 1); };
    if (!runInBackground(next)) await next();
  } catch {
    // The calls are saved; the next scheduled rebuild picks them up.
  }
}

/** Something outside the news job changed what projections rest on (the outside weekly number moved a lot). Same gate as a tag change. */
export async function requestProjectionRebuild() {
  await rebuildThisWeek();
}

/**
 * New model code is live (a Publish) but the saved projections were built by the old one: rebuild
 * this week now and next week after the reply. Before Dec 12, 2026 a published fix did nothing
 * until the next scheduled rebuild or injury change, so nobody could tell whether it had worked.
 * One small read a minute; the rebuild itself goes through the usual gate. Not during games.
 */
export async function rebuildIfModelChanged(): Promise<boolean> {
  try {
    const { PROJECTION_MODEL_VERSION } = await import("./projection-model");
    const db = await admin();
    const { data } = await db.from("site_settings").select("value").eq("key", "projection_built_version").maybeSingle();
    const seen = (data?.value ?? {}) as { version?: string; at?: string };
    if (seen.version === PROJECTION_MODEL_VERSION) return false;
    // A rebuild that failed is tried again every ten minutes, not every minute.
    if (seen.version === "failed" && Date.now() - (Date.parse(seen.at ?? "") || 0) < 600_000) return false;
    if ((await import("./busy-window")).nflBusyWindow()) return false;
    const { currentWeek } = await import("./lineup.server");
    const { rebuildProjections } = await import("./projection.server");
    const { season, week } = await currentWeek();
    // Claim first so two servers don't both rebuild; a failed rebuild clears the claim and the next minute retries.
    await db.from("site_settings").upsert({ key: "projection_built_version", value: { version: PROJECTION_MODEL_VERSION, at: new Date().toISOString() } as never, updated_at: new Date().toISOString() }, { onConflict: "key" });
    try {
      await rebuildProjections(season, week);
    } catch (e) {
      await db.from("site_settings").upsert({ key: "projection_built_version", value: { version: "failed", at: new Date().toISOString() } as never, updated_at: new Date().toISOString() }, { onConflict: "key" });
      throw e;
    }
    if (week < 18) {
      const next = async () => { await rebuildProjections(season, week + 1).catch(() => null); };
      const { runInBackground } = await import("./background.server");
      if (!runInBackground(next)) await next();
    }
    return true;
  } catch (e) {
    console.error("[projections] rebuild after publish failed", e);
    return false;
  }
}

/** For injury-calls.server.ts: write tags through the same path (alerts included). */
export async function writeStatusesFor(statuses: Map<string, string>, source: StatusChange["source"]) {
  return writeStatuses(await admin(), statuses, source);
}
/** What the automatic sources currently say: the saved official report and recent headline reads. */
export async function currentStatusSources(): Promise<{ report: Record<string, string>; headlines: Record<string, string> }> {
  const db = await admin();
  const [report, news] = await Promise.all([loadReport(db), loadNewsStatuses(db)]);
  return { report, headlines: Object.fromEntries(Object.entries(news).map(([id, n]) => [id, n.code])) };
}
/**
 * The site admin changed a status by hand: have the news job rebuild this week on its next run
 * (within a minute), waiting only 60 seconds after the last rebuild instead of the usual 3 or 10
 * minutes. Nothing is rebuilt inside the admin's own tap, so several calls in a row cost one rebuild.
 */
export async function askForRebuild() {
  const db = await admin();
  const { data } = await db.from("site_settings").select("value").eq("key", "news_rebuild").maybeSingle();
  const v = (data?.value ?? {}) as { at?: string; pending?: boolean; urgent?: boolean };
  if (v.pending && v.urgent) return;
  await db.from("site_settings").upsert({ key: "news_rebuild", value: { at: v.at ?? new Date(0).toISOString(), pending: true, urgent: true }, updated_at: new Date().toISOString() }, { onConflict: "key" });
}

const REBUILD_GAP_MS = 180_000;
/** A rebuild the admin asked for by hand waits only this long after the last one. */
const URGENT_GAP_MS = 60_000;
/**
 * At most one news-triggered rebuild every three minutes, whatever asked for it. A rebuild
 * redoes the whole week's projections; the news job runs every minute, so anything that keeps
 * finding "changes" would otherwise stack rebuilds until the database stops answering. A
 * skipped one is remembered and run by the next news job once the gap has passed.
 */
async function rebuildThisWeek(fromPending = false) {
  try {
    const db = await admin();
    const { data } = await db.from("site_settings").select("value").eq("key", "news_rebuild").maybeSingle();
    const v = (data?.value ?? {}) as { at?: string; pending?: boolean; urgent?: boolean };
    const last = Date.parse(v.at ?? "") || 0;
    if (fromPending && !v.pending) return;
    // While games are on, a rebuild at most every ten minutes: teams that have kicked off are final anyway.
    // One the admin asked for by hand (askForRebuild) only waits a minute.
    const gap = v.urgent ? URGENT_GAP_MS : (await import("./busy-window")).nflBusyWindow() ? 600_000 : REBUILD_GAP_MS;
    if (Date.now() - last < gap) {
      if (!v.pending) await db.from("site_settings").upsert({ key: "news_rebuild", value: { at: v.at ?? new Date().toISOString(), pending: true }, updated_at: new Date().toISOString() }, { onConflict: "key" });
      return;
    }
    await db.from("site_settings").upsert({ key: "news_rebuild", value: { at: new Date().toISOString(), pending: false }, updated_at: new Date().toISOString() }, { onConflict: "key" });
    const { currentWeek } = await import("./lineup.server");
    const { rebuildProjections } = await import("./projection.server");
    const { season, week } = await currentWeek();
    await rebuildProjections(season, week);
  } catch {
    // A failed rebuild must not lose the status updates themselves.
  }
}

/** After a Sleeper sync, put ESPN's current report back on top (it's fresher on game days). */
export async function reapplyInjuryReport() {
  const db = await admin();
  const [report, news] = await Promise.all([loadReport(db), loadNewsStatuses(db)]);
  // Statuses read from newer news stay until the report catches up.
  const merged = new Map(Object.entries(report));
  for (const [id, n] of Object.entries(news)) merged.set(id, n.code);
  return writeStatuses(db, merged, "sleeper");
}

async function headlineItems(): Promise<IncomingItem[]> {
  const data = await fetchJson<{
    articles?: {
      id?: number;
      headline?: string;
      description?: string;
      published?: string;
      links?: { web?: { href?: string } };
    }[];
  }>(HEADLINE_FEED);
  const out: IncomingItem[] = [];
  for (const article of data?.articles ?? []) {
    const headline = (article.headline ?? "").trim();
    if (!headline) continue;
    const ids = await matchPlayers(`${headline} ${article.description ?? ""}`);
    if (ids.length === 0) continue;
    out.push({
      source: "espn_news",
      externalId: String(article.id ?? headline),
      headline,
      summary: (article.description ?? "").trim(),
      url: article.links?.web?.href ?? "",
      severity: /injur|out |questionable|doubtful|ruled out|IR\b/i.test(headline) ? "injury" : "news",
      publishedAt: article.published ?? new Date().toISOString(),
      playerIds: ids,
    });
  }
  return out;
}

function decodeEntities(value: string) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/<[^>]+>/g, "")
    .trim();
}

async function googleItems(): Promise<IncomingItem[]> {
  const read = async (url: string) => {
    try {
      const res = await fetchWithTimeout(url, { headers: { accept: "application/rss+xml" } });
      return res.ok ? await res.text() : "";
    } catch {
      return "";
    }
  };
  const [main, inactives] = await Promise.all([read(GOOGLE_FEED), read(INACTIVES_FEED)]);
  if (!main && !inactives) return [];
  const out: IncomingItem[] = [];
  const blocks = [...main.split("<item>").slice(1, 41), ...inactives.split("<item>").slice(1, 31)];
  for (const block of blocks) {
    const title = decodeEntities(/<title>([\s\S]*?)<\/title>/.exec(block)?.[1] ?? "");
    const link = decodeEntities(/<link>([\s\S]*?)<\/link>/.exec(block)?.[1] ?? "");
    const guid = decodeEntities(/<guid[^>]*>([\s\S]*?)<\/guid>/.exec(block)?.[1] ?? link);
    const pub = decodeEntities(/<pubDate>([\s\S]*?)<\/pubDate>/.exec(block)?.[1] ?? "");
    const sourceName = decodeEntities(/<source[^>]*>([\s\S]*?)<\/source>/.exec(block)?.[1] ?? "");
    if (!title) continue;
    const ids = await matchPlayers(title);
    if (ids.length === 0) continue;
    const when = pub ? new Date(pub) : new Date();
    out.push({
      source: "google_news",
      externalId: guid || title,
      headline: title.replace(/\s-\s[^-]*$/, "").trim(),
      summary: sourceName,
      url: link,
      severity: /injur|out|questionable|doubtful|ruled out|IR\b|surgery|carted/i.test(title)
        ? "injury"
        : "news",
      publishedAt: (Number.isNaN(when.getTime()) ? new Date() : when).toISOString(),
      playerIds: ids,
    });
  }
  return out;
}

/* ---------- injury push de-duplication ---------- */

/** The status word a headline is really about, so repeats can be recognized. */
function injuryStatusKey(text: string): string {
  const t = text.toLowerCase();
  if (/activated|cleared|full participant|returns? to practice/.test(t)) return "cleared";
  if (/ruled out|\bout\b|sidelined|miss(?:es|ing)?\b/.test(t)) return "out";
  if (/\bir\b|injured reserve|placed on/.test(t)) return "ir";
  if (/season[- ]ending|torn|surgery/.test(t)) return "out";
  if (/doubtful/.test(t)) return "doubtful";
  if (/questionable/.test(t)) return "questionable";
  if (/injur|hurt|carted|left the game|exited/.test(t)) return "injured";
  return "other";
}

/**
 * Same injury story shows up in three feeds at once; only push it to a user once.
 * A player is re-alerted when the status actually changes (questionable → out)
 * or after the story has been quiet for a day and a half.
 */
async function filterInjuryPush(
  db: Awaited<ReturnType<typeof admin>>,
  item: { headline: string; playerIds: string[] },
): Promise<string[]> {
  const status = injuryStatusKey(item.headline);
  const { data: state } = await db
    .from("player_injury_alert_state")
    .select("player_id, last_status, last_alerted_at")
    .in("player_id", item.playerIds);
  const byPlayer = new Map((state ?? []).map((row) => [row.player_id as string, row]));
  const quietMs = 36 * 60 * 60_000;
  const sendTo = item.playerIds.filter((id) => {
    const prev = byPlayer.get(id);
    if (!prev) return true;
    const age = Date.now() - new Date(prev.last_alerted_at as string).getTime();
    if (age > quietMs) return true;
    return prev.last_status !== status;
  });
  if (sendTo.length > 0) {
    await db.from("player_injury_alert_state").upsert(
      sendTo.map((id) => ({
        player_id: id,
        last_status: status,
        last_headline: item.headline.slice(0, 300),
        last_alerted_at: new Date().toISOString(),
      })),
    );
  }
  return sendTo;
}

/* ---------- storage + dispatch ---------- */

async function recipientsFor(playerIds: string[], headline = "") {
  const db = await admin();
  const [{ data: follows }, { data: spots }, { data: sportFollows }] = await Promise.all([
    db.from("player_news_follows").select("user_id").in("player_id", playerIds),
    db.from("roster_spots").select("teams_v2(owner_user_id)").in("player_id", playerIds),
    // Players followed from the Scores side are matched on the name in the headline.
    headline
      ? db.from("sports_follows").select("user_id, display_name, alerts").eq("kind", "player")
      : Promise.resolve({ data: [] as Array<{ user_id: string; display_name: string; alerts: unknown }> }),
  ]);
  const ids = new Set<string>();
  for (const row of follows ?? []) if (row.user_id) ids.add(row.user_id);
  for (const row of spots ?? []) {
    const team = row.teams_v2 as { owner_user_id: string | null } | null;
    if (team?.owner_user_id) ids.add(team.owner_user_id);
  }
  const text = headline.toLowerCase();
  for (const row of sportFollows ?? []) {
    const name = String(row.display_name ?? "").toLowerCase();
    if (!name || name.length < 4 || !text.includes(name)) continue;
    if ((row.alerts as Record<string, boolean> | null)?.['news'] === false) continue;
    if (row.user_id) ids.add(row.user_id as string);
  }
  return [...ids];
}

/** Fetch every source, store what is new, and push the fresh player news out. */
export async function refreshNews() {
  const db = await admin();
  const groups = await Promise.all([injuryItems(), headlineItems(), googleItems()]);
  const items = groups.flat().filter((item) => item.playerIds.length > 0);
  // A rebuild that was held back by the three-minute gap runs now, if the gap has passed.
  await rebuildThisWeek(true).catch(() => undefined);
  // Injury desk calls from an earlier week end here; those players go back to the normal sources.
  await import("./injury-calls.server").then((m) => m.settleExpiredCalls()).catch((err) => { console.error("[news] injury desk settle skipped", err); return 0; });
  const statusesUpdated = (await applyOfficialStatuses(db).catch(() => 0)) + (await applyNewsStatuses(db, items).catch(() => 0));
  // Return weeks ("won't play until at least Week 14") and quarterbacks named the starter.
  const callsChanged = await getNameIndex()
    .then(async (index) => (await import("./news-calls.server")).applyNewsCalls(db, items, index.uniqueName, normalize))
    .catch((err) => { console.error("[news] calls skipped", err); return 0; });
  if (callsChanged > 0) await rebuildAfterCalls();

  let stored = 0;
  const fresh: { headline: string; summary: string; playerIds: string[]; severity: string }[] = [];
  // Only push genuinely fresh stories; older catch-up items are stored silently.
  const cutoff = Date.now() - NEWS_PUSH_WINDOW_MS;

  // One read for what's already stored, one batched insert for what's new —
  // this used to be a round trip per item every run (tens of thousands a day).
  const keyOf = (source: string, externalId: string) => `${source}\u0000${externalId}`;
  const rows = new Map<string, { source: string; external_id: string; headline: string; summary: string; url: string; severity: string; player_ids: string[]; published_at: string }>();
  for (const item of items) {
    const row = {
      source: item.source,
      external_id: item.externalId.slice(0, 300),
      headline: item.headline.slice(0, 300),
      summary: item.summary.slice(0, 800),
      url: item.url.slice(0, 1000),
      severity: item.severity,
      player_ids: item.playerIds,
      published_at: item.publishedAt,
    };
    rows.set(keyOf(row.source, row.external_id), row);
  }
  const existing = new Set<string>();
  const all = [...rows.values()];
  for (let i = 0; i < all.length; i += 200) {
    const chunk = all.slice(i, i + 200);
    const { data } = await db
      .from("news_items")
      .select("source, external_id")
      .in("external_id", chunk.map((r) => r.external_id));
    for (const r of data ?? []) existing.add(keyOf(r.source as string, r.external_id as string));
  }
  const toInsert = all.filter((r) => !existing.has(keyOf(r.source, r.external_id)));
  const notifyIds: string[] = [];
  for (let i = 0; i < toInsert.length; i += 200) {
    const { data } = await db
      .from("news_items")
      .upsert(toInsert.slice(i, i + 200), { onConflict: "source,external_id", ignoreDuplicates: true })
      .select("id, source, external_id, notified, published_at");
    for (const r of data ?? []) {
      stored += 1;
      const row = rows.get(keyOf(r.source as string, r.external_id as string));
      if (!row || r.notified || new Date(row.published_at).getTime() <= cutoff) continue;
      fresh.push({ headline: row.headline, summary: row.summary, playerIds: row.player_ids, severity: row.severity });
      notifyIds.push(r.id as string);
    }
  }
  if (notifyIds.length) await db.from("news_items").update({ notified: true }).in("id", notifyIds);

  await db.from("news_sync_state").upsert({ id: true, fetched_at: new Date().toISOString() });

  if (fresh.length > 0) {
    const { notifyDigest } = await import("./notify.server");
    const entries: Array<{ users: string[]; item: { title: string; body: string; path: string } }> = [];
    for (const item of fresh.slice(0, 25)) {
      // Injury pushes are de-duped per player so one story only pings you once.
      const playerIds =
        item.severity === "injury" ? await filterInjuryPush(db, item) : item.playerIds;
      if (playerIds.length === 0) continue;
      const users = await recipientsFor(playerIds, item.headline);
      if (users.length === 0) continue;
      entries.push({
        users,
        item: {
          title: item.severity === "injury" ? "Injury update" : "Player news",
          body: item.headline.slice(0, 150),
          path: "/players",
        },
      });
    }
    // One bundled push per user per run, every item kept in Activity.
    if (entries.length > 0) await notifyDigest("player_news", entries, "Team news");
  }

  return { checked: items.length, stored, alerted: fresh.length, statusesUpdated };
}

/** Refresh only when the feed has gone stale, so reads stay cheap and current. */
export async function ensureFreshNews() {
  const db = await admin();
  const { data } = await db.from("news_sync_state").select("fetched_at").eq("id", true).maybeSingle();
  const last = data?.fetched_at ? new Date(data.fetched_at).getTime() : 0;
  if (Date.now() - last < FRESH_MS) return;
  await refreshNews().catch(() => null);
}

export interface FeedRow {
  id: string;
  headline: string;
  summary: string;
  url: string;
  severity: string;
  publishedAt: string;
  source: string;
  /** Our player ids named in the item (NFL wire, matched by ESPN id). */
  playerIds?: string[];
  /** ESPN athlete ids tagged on the article (daily sports use these as player ids). */
  athleteIds?: string[];
}

/** ESPN tags each article with the athletes it covers; never match headlines by name. */
function articleAthleteIds(a: { categories?: { type?: string; athleteId?: number | string; athlete?: { id?: number | string } }[] }): string[] {
  const ids = (a.categories ?? [])
    .filter((c) => c?.type === "athlete")
    .map((c) => String(c.athleteId ?? c.athlete?.id ?? ""))
    .filter(Boolean);
  return [...new Set(ids)];
}

function toRow(r: {
  id: string;
  headline: string;
  summary: string;
  url: string;
  severity: string;
  published_at: string;
  source: string;
  player_ids?: string[] | null;
}): FeedRow {
  return {
    playerIds: r.player_ids ?? [],
    id: r.id,
    headline: r.headline,
    summary: r.summary,
    url: r.url,
    severity: r.severity,
    publishedAt: r.published_at,
    source: r.source,
  };
}

/** When the wire was last polled. */
export async function lastSyncAt(): Promise<string | null> {
  const db = await admin();
  const { data } = await db.from("news_sync_state").select("fetched_at").eq("id", true).maybeSingle();
  return data?.fetched_at ?? null;
}

/** Latest league-wide headlines. */
export async function latestNews(limit = 20): Promise<FeedRow[]> {
  await ensureFreshNews();
  const db = await admin();
  const { data } = await db
    .from("news_items")
    .select("id, headline, summary, url, severity, published_at, source, player_ids")
    .order("published_at", { ascending: false })
    .limit(limit);
  return (data ?? []).map(toRow);
}

/** Latest headlines that mention one player. */
export async function newsForPlayer(playerId: string, limit = 10): Promise<FeedRow[]> {
  await ensureFreshNews();
  const db = await admin();
  const { data } = await db
    .from("news_items")
    .select("id, headline, summary, url, severity, published_at, source, player_ids")
    .contains("player_ids", [playerId])
    .order("published_at", { ascending: false })
    .limit(limit);
  return (data ?? []).map(toRow);
}

let nbaCache: { at: number; rows: FeedRow[] } | null = null;
/** Basketball headlines and injury notes straight from the public ESPN feed (cached 5 minutes). */
const sportNewsCache = new Map<string, { at: number; rows: FeedRow[] }>();
/** ESPN sport/competition headlines merged with existing curated Bluesky follows. */
export async function latestSportNews(sport: import("./sports-config").SportKey, limit = 15, competition = ""): Promise<FeedRow[]> {
  const { sportConfig } = await import("./sports-config");
  const { normalizeCompetition } = await import("./college-divisions");
  const { isEditorialSportsNews } = await import("./scores-news-filter");
  const scope = normalizeCompetition(sport, competition);
  const key = `${sport}:${scope}`;
  const { blueskyNewsFor, mergeFeeds } = await import("./bluesky-news.server");
  const wireSport = sport === "nfl" || sport === "nba" || sport === "nhl" || sport === "mlb" || sport === "ncaaf" || sport === "soccer" ? sport : null;
  const wire = async () => wireSport ? (await blueskyNewsFor(wireSport, 30)).filter(isEditorialSportsNews) : [];
  const hit = sportNewsCache.get(key);
  if (hit && Date.now() - hit.at < 5 * 60_000) {
    return mergeFeeds(hit.rows, await wire(), limit);
  }
  const path = sport === "soccer" ? `soccer/${scope}` : sportConfig(sport).path;
  try {
    const res = await fetchWithTimeout(`https://site.api.espn.com/apis/site/v2/sports/${path}/news?limit=50`);
    if (!res.ok) throw new Error("News feed unavailable");
    const json = (await res.json()) as { articles?: any[] };
    const rows = (json.articles ?? []).map((a, i): FeedRow => {
      const text = `${a.headline ?? ""} ${a.description ?? ""}`.toLowerCase();
      return {
        id: String(a.id ?? a.dataSourceIdentifier ?? i),
        headline: a.headline ?? "",
        summary: a.description ?? "",
        url: a.links?.web?.href ?? "",
        severity: /injur|injured list|\bil\b|out |day-to-day|surgery|strain|sprain/.test(text) ? "injury" : "news",
        publishedAt: a.published ?? new Date().toISOString(),
        source: "ESPN",
        athleteIds: articleAthleteIds(a),
      };
    }).filter((r) => r.headline && isEditorialSportsNews(r));
    sportNewsCache.set(key, { at: Date.now(), rows });
    return mergeFeeds(rows, await wire(), limit);
  } catch {
    return mergeFeeds(hit?.rows ?? [], await wire(), limit);
  }
}

export async function latestNbaNews(limit = 15): Promise<FeedRow[]> {
  const { blueskyNewsFor, mergeFeeds } = await import("./bluesky-news.server");
  if (!nbaCache || Date.now() - nbaCache.at > 5 * 60_000) {
    try {
      const res = await fetchWithTimeout("https://site.api.espn.com/apis/site/v2/sports/basketball/nba/news?limit=50");
      const json = (await res.json()) as { articles?: any[] };
      const rows = (json.articles ?? []).map((a, i): FeedRow => {
        const text = `${a.headline ?? ""} ${a.description ?? ""}`.toLowerCase();
        return {
          id: String(a.id ?? a.dataSourceIdentifier ?? i),
          headline: a.headline ?? "",
          summary: a.description ?? "",
          url: a.links?.web?.href ?? "",
          severity: /injur|out |questionable|doubtful|sprain|strain|surgery/.test(text) ? "injury" : "news",
          publishedAt: a.published ?? new Date().toISOString(),
          source: "ESPN",
          athleteIds: articleAthleteIds(a),
        };
      }).filter((r) => r.headline);
      nbaCache = { at: Date.now(), rows };
    } catch {
      nbaCache = { at: Date.now(), rows: nbaCache?.rows ?? [] };
    }
  }
  return mergeFeeds(nbaCache.rows, await blueskyNewsFor("nba", limit), limit);
}
