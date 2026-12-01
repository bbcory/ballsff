/**
 * Bracket challenges I/O. Results come from the cached postseason feed
 * (getPostseason) merged with any admin overrides; every entry's score and
 * rank is written back so leaderboards are one read. Refreshed nightly and,
 * at most every 5 minutes per event, when someone opens it.
 */
import { pagedQuery } from "@/lib/paged-read";
import {
  bracketTemplate, cleanPicks, mergeResults, rankEntries, resultsFromFeed, scoreBracket, scorePickem, structureReady, totalRounds,
  BRACKET_NAMES, type BracketResults, type BracketSport, type BracketStructure, type BracketTeam, type PickemStructure,
} from "./brackets";

/* eslint-disable @typescript-eslint/no-explicit-any */
async function db() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin as any;
}

export interface BracketEventRow {
  id: string; slug: string; sport: string; season: number; kind: "bracket" | "pickem"; name: string;
  status: "draft" | "open" | "locked" | "final"; lock_at: string | null; structure: any; results: BracketResults;
  manual_results: Partial<BracketResults>; promo: boolean; entries_count: number; refreshed_at: string | null;
}

const COLS = "id, slug, sport, season, kind, name, status, lock_at, structure, results, manual_results, promo, entries_count, refreshed_at";

function locked(ev: BracketEventRow, now = Date.now()) {
  return ev.status === "locked" || ev.status === "final" || (!!ev.lock_at && Date.parse(ev.lock_at) <= now);
}

export async function listEvents(opts: { sport?: string | undefined; userId?: string | null | undefined; includeDrafts?: boolean }) {
  const conn = await db();
  let q = conn.from("bracket_events").select(COLS).order("season", { ascending: false }).order("created_at", { ascending: false }).limit(60);
  if (opts.sport) q = q.eq("sport", opts.sport);
  if (!opts.includeDrafts) q = q.neq("status", "draft");
  const { data, error } = await q;
  if (error) return [];
  const events = (data ?? []) as BracketEventRow[];
  let mine = new Map<string, any>();
  if (opts.userId && events.length) {
    const { data: e } = await conn.from("bracket_entries").select("event_id, score, rank, complete, correct, decided").eq("user_id", opts.userId).in("event_id", events.map((x) => x.id));
    mine = new Map(((e ?? []) as any[]).map((r) => [r.event_id, r]));
  }
  return events.map((ev) => ({
    id: ev.id, slug: ev.slug, sport: ev.sport, season: ev.season, kind: ev.kind, name: ev.name, status: locked(ev) && ev.status === "open" ? "locked" as const : ev.status,
    lockAt: ev.lock_at, promo: ev.promo, entries: ev.entries_count,
    mine: mine.get(ev.id) ? { score: mine.get(ev.id).score, rank: mine.get(ev.id).rank, complete: mine.get(ev.id).complete, correct: mine.get(ev.id).correct, decided: mine.get(ev.id).decided } : null,
  }));
}

async function eventBySlug(slug: string): Promise<BracketEventRow | null> {
  const { data } = await (await db()).from("bracket_events").select(COLS).eq("slug", slug).maybeSingle();
  return (data ?? null) as BracketEventRow | null;
}

const lastRefresh = new Map<string, number>();

export async function getEvent(slug: string, userId: string | null, opts: { admin: boolean; scope: "all" | "leagues" }) {
  let ev = await eventBySlug(slug);
  if (!ev || (ev.status === "draft" && !opts.admin)) return null;
  if (ev.status !== "draft" && Date.now() - (lastRefresh.get(ev.id) ?? 0) > 5 * 60_000) {
    lastRefresh.set(ev.id, Date.now());
    await refreshEvent(ev.id).catch((e) => console.error("bracket refresh", e));
    ev = (await eventBySlug(slug)) ?? ev;
  }
  const conn = await db();
  const isLocked = locked(ev);
  const { data: mine } = userId ? await conn.from("bracket_entries").select("*").eq("event_id", ev.id).eq("user_id", userId).maybeSingle() : { data: null };
  let board: any[] = [];
  if (isLocked || ev.status === "final") {
    let q = conn.from("bracket_entries").select("user_id, name, score, correct, decided, max_possible, rank, complete").eq("event_id", ev.id).order("rank", { ascending: true, nullsFirst: false }).limit(100);
    if (opts.scope === "leagues" && userId) {
      const ids = await leagueMateIds(userId);
      q = q.in("user_id", ids.length ? ids : [userId]);
    }
    const { data } = await q;
    board = (data ?? []) as any[];
  } else if (opts.scope === "leagues" && userId) {
    // Before the lock, show who from your leagues is in (no picks).
    const ids = await leagueMateIds(userId);
    const { data } = await conn.from("bracket_entries").select("user_id, name, complete").eq("event_id", ev.id).in("user_id", ids.length ? ids : [userId]).limit(100);
    board = (data ?? []) as any[];
  }
  return {
    event: {
      id: ev.id, slug: ev.slug, sport: ev.sport, season: ev.season, kind: ev.kind, name: ev.name,
      status: isLocked && ev.status === "open" ? "locked" : ev.status, lockAt: ev.lock_at, promo: ev.promo,
      entries: ev.entries_count, structure: ev.structure, results: mergeResults(ev.results ?? { won: {}, out: {} }, ev.manual_results), refreshedAt: ev.refreshed_at,
    },
    mine: mine ? { picks: mine.picks ?? {}, tiebreak: mine.tiebreak, name: mine.name, score: mine.score, correct: mine.correct, decided: mine.decided, maxPossible: mine.max_possible, rank: mine.rank, complete: mine.complete } : null,
    board,
    locked: isLocked,
  };
}

/** A league-mate's picks, only after the lock. */
export async function getEntryPicks(slug: string, entryUserId: string) {
  const ev = await eventBySlug(slug);
  if (!ev || !locked(ev)) return null;
  const { data } = await (await db()).from("bracket_entries").select("name, picks, score, rank, tiebreak").eq("event_id", ev.id).eq("user_id", entryUserId).maybeSingle();
  return data ?? null;
}

async function leagueMateIds(userId: string): Promise<string[]> {
  const conn = await db();
  const { data: mine } = await conn.from("league_members").select("league_id").eq("user_id", userId).eq("status", "active");
  const ids = ((mine ?? []) as any[]).map((r) => r.league_id);
  if (!ids.length) return [userId];
  const { data: mates } = await pagedQuery(conn.from("league_members").select("user_id").in("league_id", ids).eq("status", "active"), 2000);
  return [...new Set([userId, ...((mates ?? []) as any[]).map((r) => r.user_id as string)])];
}

export async function saveEntry(userId: string, slug: string, input: { picks: Record<string, string>; tiebreak: number | null; name: string }) {
  const ev = await eventBySlug(slug);
  if (!ev || ev.status === "draft") throw new Error("This bracket isn't open.");
  const now = Date.now();
  const conn = await db();
  const { data: existing } = await conn.from("bracket_entries").select("id, picks").eq("event_id", ev.id).eq("user_id", userId).maybeSingle();
  let picks: Record<string, string>;
  let complete = false;
  if (ev.kind === "pickem") {
    // Each game locks at its own kickoff: started games keep whatever was saved before.
    const st = ev.structure as PickemStructure;
    if (ev.status === "final") throw new Error("This pick'em is over.");
    const prev = (existing?.picks ?? {}) as Record<string, string>;
    picks = {};
    for (const g of st.games ?? []) {
      const started = Date.parse(g.date) <= now;
      const p = started ? prev[g.id] : input.picks[g.id];
      if (p && (p === g.home.code || p === g.away.code)) picks[g.id] = p;
    }
    complete = (st.games ?? []).every((g) => picks[g.id]);
  } else {
    if (locked(ev, now)) throw new Error("Picks are locked — the games have started.");
    const st = ev.structure as BracketStructure;
    picks = cleanPicks(st, input.picks);
    complete = scoreBracket(st, picks, { won: {}, out: {} }).complete;
  }
  const { hasBlockedName } = await import("./word-filter");
  const name = input.name.trim().slice(0, 40);
  if (name && hasBlockedName(name)) throw new Error("Pick a different bracket name.");
  const row = { event_id: ev.id, user_id: userId, picks, tiebreak: input.tiebreak, name, complete, updated_at: new Date().toISOString() };
  const { error } = existing
    ? await conn.from("bracket_entries").update(row).eq("id", existing.id)
    : await conn.from("bracket_entries").insert(row);
  if (error) throw new Error("Couldn't save your picks. Try again.");
  if (!existing) {
    const { count } = await conn.from("bracket_entries").select("id", { count: "exact", head: true }).eq("event_id", ev.id);
    await conn.from("bracket_events").update({ entries_count: count ?? 0 }).eq("id", ev.id);
  }
  return { saved: true, complete, picks };
}

/* ------------------------------------------------------------ results + ranks */

export async function refreshEvent(eventId: string) {
  const conn = await db();
  const { data } = await conn.from("bracket_events").select(COLS).eq("id", eventId).maybeSingle();
  const ev = data as BracketEventRow | null;
  if (!ev || ev.status === "draft") return { updated: 0 };
  const { getPostseason } = await import("./postseason.server");
  const feed = await getPostseason(ev.sport as never, ev.season).catch(() => null);
  let results: BracketResults = { won: {}, out: {} };
  if (ev.kind === "pickem") {
    const games: Record<string, string> = {};
    for (const r of feed?.rounds ?? []) for (const m of r.matchups) for (const g of m.games) {
      if (g.status !== "post") continue;
      const w = g.home.winner ? g.home.code : g.away.winner ? g.away.code : null;
      if (w) games[g.id] = w;
    }
    results = { won: {}, out: {}, games };
  } else if (feed) {
    results = resultsFromFeed(ev.structure as BracketStructure, feed.rounds as never);
    // Tiebreaker: total points in the final once it's played.
    const last = (feed.rounds ?? []).filter((r) => !["Play-In", "First Four", "Bowls"].includes(r.name)).at(totalRounds(ev.structure) - 1);
    const fg = last?.matchups?.[0]?.games?.at(-1);
    if (fg && fg.status === "post" && fg.home.score !== null && fg.away.score !== null) results.tiebreak = Number(fg.home.score) + Number(fg.away.score);
  }
  const merged = mergeResults(results, ev.manual_results);

  const now = Date.now();
  let status = ev.status;
  if (status === "open" && ev.lock_at && Date.parse(ev.lock_at) <= now && ev.kind === "bracket") status = "locked";
  if (ev.kind === "bracket" && (merged.won[String(totalRounds(ev.structure) - 1)] ?? []).length > 0) status = "final";
  if (ev.kind === "pickem") {
    const st = ev.structure as PickemStructure;
    if (st.games?.length && st.games.every((g) => merged.games?.[g.id])) status = "final";
  }

  const rows: any[] = [];
  for (let from = 0; from < 50_000; from += 1000) {
    const { data: part } = await conn.from("bracket_entries").select("id, picks, tiebreak, submitted_at, score, correct, decided, max_possible, rank").eq("event_id", ev.id).range(from, from + 999);
    if (!part?.length) break;
    rows.push(...part);
    if (part.length < 1000) break;
  }
  const scored = rows.map((r) => {
    const s = ev.kind === "pickem" ? scorePickem(ev.structure as PickemStructure, r.picks ?? {}, merged) : scoreBracket(ev.structure as BracketStructure, r.picks ?? {}, merged);
    return { id: r.id as string, score: s.score, correct: s.correct, decided: s.decided, maxPossible: s.maxPossible, tiebreak: (r.tiebreak ?? null) as number | null, submittedAt: String(r.submitted_at) };
  });
  const ranked = rankEntries(scored, merged.tiebreak ?? null);
  // Only write rows whose numbers changed.
  const before = new Map(rows.map((r) => [r.id as string, r]));
  for (const r of ranked) {
    const b = before.get(r.id);
    if (b && b.score === r.score && b.correct === r.correct && b.decided === r.decided && b.max_possible === r.maxPossible && b.rank === r.rank) continue;
    await conn.from("bracket_entries").update({ score: r.score, correct: r.correct, decided: r.decided, max_possible: r.maxPossible, rank: r.rank }).eq("id", r.id);
  }
  await conn.from("bracket_events").update({ results, status, entries_count: rows.length, refreshed_at: new Date().toISOString() }).eq("id", ev.id);
  if (status === "final" && ev.status !== "final") await notifyFinal(ev, ranked).catch(() => null);
  return { updated: ranked.length };
}

async function notifyFinal(ev: BracketEventRow, ranked: { id: string; rank: number }[]) {
  const conn = await db();
  const top = ranked.filter((r) => r.rank <= 3);
  if (!top.length) return;
  const { data } = await conn.from("bracket_entries").select("id, user_id, rank").in("id", top.map((t) => t.id));
  const n = await import("./notify.server");
  for (const r of (data ?? []) as any[]) {
    if (!(await n.once(`bracket-final:${ev.id}:${r.user_id}`))) continue;
    await n.notify([r.user_id], "brackets", {
      title: `${ev.name}: you finished #${r.rank}`,
      body: `Out of ${ev.entries_count.toLocaleString("en-US")} brackets. Nice work.`,
      path: `/brackets/${ev.slug}`,
    });
  }
}

/** Nightly: refresh every open or locked event, then create the bowl pick'em when bowl matchups appear. */
export async function refreshActiveEvents() {
  const conn = await db();
  const { data } = await conn.from("bracket_events").select("id").in("status", ["open", "locked"]).limit(50);
  let n = 0;
  for (const r of (data ?? []) as any[]) { await refreshEvent(r.id).catch(() => null); n++; }
  await ensureBowlPickem().catch((e) => console.error("bowl pickem", e));
  await lockReminders().catch((e) => console.error("bracket reminders", e));
  return n;
}

/** The day before a bracket locks: nudge anyone whose bracket isn't finished. */
async function lockReminders() {
  const conn = await db();
  const soon = new Date(Date.now() + 36 * 3_600_000).toISOString();
  const { data } = await conn.from("bracket_events").select("id, slug, name, lock_at").eq("status", "open").eq("kind", "bracket").lte("lock_at", soon).gte("lock_at", new Date().toISOString());
  const n = await import("./notify.server");
  for (const ev of (data ?? []) as any[]) {
    const { data: rows } = await pagedQuery(conn.from("bracket_entries").select("user_id").eq("event_id", ev.id).eq("complete", false), 5000);
    const ids: string[] = [];
    for (const r of (rows ?? []) as any[]) if (await n.once(`bracket-remind:${ev.id}:${r.user_id}`)) ids.push(r.user_id);
    if (ids.length) await n.notify(ids, "brackets", { title: `${ev.name}: finish your bracket`, body: "Picks lock at the first game. Anything left empty can't score.", path: `/brackets/${ev.slug}` });
  }
}

/* ------------------------------------------------------------ admin */

export function slugFor(sport: string, season: number, kind: "bracket" | "pickem") {
  return kind === "pickem" ? `${sport}-${season}-bowls` : `${sport}-${season}`;
}

export async function createBracketEvent(sport: BracketSport, season: number) {
  const conn = await db();
  const slug = slugFor(sport, season, "bracket");
  const { data: have } = await conn.from("bracket_events").select("id").eq("slug", slug).maybeSingle();
  if (have) return { id: have.id, slug };
  const structure = bracketTemplate(sport);
  const { data, error } = await conn.from("bracket_events").insert({
    slug, sport, season, kind: "bracket", name: `${season} ${BRACKET_NAMES[sport]}`, status: "draft", structure,
    promo: sport === "ncaam" || sport === "ncaaw" || sport === "ncaaf",
  }).select("id").single();
  if (error) throw new Error(error.message);
  return { id: data.id as string, slug };
}

export async function adminGetEvent(id: string) {
  const { data } = await (await db()).from("bracket_events").select(COLS).eq("id", id).maybeSingle();
  return data as BracketEventRow | null;
}

export async function adminUpdateEvent(id: string, patch: { name?: string | undefined; lockAt?: string | null | undefined; promo?: boolean | undefined; structure?: BracketStructure | PickemStructure | undefined; status?: BracketEventRow["status"] | undefined; manual?: Partial<BracketResults> | undefined }) {
  const conn = await db();
  const ev = await adminGetEvent(id);
  if (!ev) throw new Error("Event not found.");
  const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.name !== undefined) row["name"] = patch.name.slice(0, 80);
  if (patch.lockAt !== undefined) row["lock_at"] = patch.lockAt;
  if (patch.promo !== undefined) row["promo"] = patch.promo;
  if (patch.manual !== undefined) row["manual_results"] = patch.manual;
  if (patch.structure !== undefined) {
    if (ev.status !== "draft" && ev.entries_count > 0 && ev.kind === "bracket") throw new Error("People have already filled this bracket out; teams can't change now.");
    row["structure"] = patch.structure;
  }
  if (patch.status !== undefined) {
    if (patch.status === "open") {
      const st = (patch.structure ?? ev.structure) as BracketStructure & PickemStructure;
      if (ev.kind === "bracket" && !structureReady(st)) throw new Error("Fill every slot before opening the bracket.");
      if (!(patch.lockAt ?? ev.lock_at) && ev.kind === "bracket") throw new Error("Set when picks lock first.");
    }
    row["status"] = patch.status;
  }
  const { error } = await conn.from("bracket_events").update(row).eq("id", id);
  if (error) throw new Error(error.message);
  if (patch.status === "open" && ev.status === "draft") await announceEvent(id).catch(() => null);
  if (patch.manual !== undefined) await refreshEvent(id).catch(() => null);
  return { ok: true };
}

async function announceEvent(id: string) {
  const ev = await adminGetEvent(id);
  if (!ev) return;
  const n = await import("./notify.server");
  if (!(await n.once(`bracket-open:${id}`))) return;
  const conn = await db();
  // Fans of the sport (favorite teams set) hear about it; everyone sees it in Scores.
  const { data } = await pagedQuery(conn.from("user_sport_prefs").select("user_id, favorite_teams"), 20000);
  const ids = ((data ?? []) as any[]).filter((r) => ((r.favorite_teams ?? {})[ev.sport] ?? []).length > 0).map((r) => r.user_id as string);
  if (!ids.length) return;
  await n.notify(ids, "brackets", {
    title: `${ev.name} is open`,
    body: ev.kind === "pickem" ? "Pick every bowl game. Each one locks at kickoff." : "Fill out your bracket before the first game. Picks lock at tip-off.",
    path: `/brackets/${ev.slug}`,
  });
}

/** Team directory for the admin picker (ESPN codes). */
export async function teamDirectory(sport: BracketSport): Promise<BracketTeam[]> {
  const { sportConfig } = await import("./sports-config");
  const path = sportConfig(sport as never).path;
  const groups = sport === "ncaaf" ? "&groups=80" : sport === "ncaam" || sport === "ncaaw" ? "&groups=50" : "";
  const { espnJsonAny } = await import("./espn-http.server");
  const body = await espnJsonAny<any>([`https://site.api.espn.com/apis/site/v2/sports/${path}/teams?limit=1000${groups}`]).catch(() => null);
  return ((body?.sports?.[0]?.leagues?.[0]?.teams ?? []) as any[]).map(({ team: t }) => ({
    code: String(t.abbreviation ?? t.id), name: String(t.shortDisplayName ?? t.displayName ?? t.abbreviation), logo: String(t.logos?.[0]?.href ?? ""), seed: null,
  })).sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Best-effort fill from the postseason feed: first-round matchups placed by seed and
 * region where the feed carries them (March Madness and college: seeds; pro leagues:
 * the admin places teams). Returns how many slots were filled and the earliest start.
 */
export async function fillFromFeed(id: string) {
  const ev = await adminGetEvent(id);
  if (!ev || ev.kind !== "bracket") throw new Error("Event not found.");
  const { getPostseason } = await import("./postseason.server");
  const feed = await getPostseason(ev.sport as never, ev.season);
  const st = structuredClone(ev.structure) as BracketStructure;
  const first = (feed?.rounds ?? []).find((r) => !["Play-In", "First Four", "Bowls"].includes(r.name));
  let filled = 0;
  let earliest: string | null = null;
  for (const m of first?.matchups ?? []) {
    const g = m.games[0];
    if (!g) continue;
    if (!earliest || g.date < earliest) earliest = g.date;
    const regionIdx = st.regions.findIndex((r) => m.region && r.name.toLowerCase().startsWith(m.region.toLowerCase().slice(0, 4)));
    const ri = regionIdx >= 0 ? regionIdx : st.regions.length === 1 ? 0 : -1;
    if (ri < 0) continue;
    const reg = st.regions[ri]!;
    for (const t of [g.home, g.away]) {
      if (!t.seed || t.code === "TBD") continue;
      const idx = (reg.seeds ?? []).findIndex((s) => s === t.seed);
      if (idx < 0 || reg.slots[idx]) continue;
      reg.slots[idx] = { code: t.code, name: t.name, logo: t.logo, seed: t.seed };
      filled++;
    }
  }
  await (await db()).from("bracket_events").update({ structure: st, ...(earliest && !ev.lock_at ? { lock_at: earliest } : {}), updated_at: new Date().toISOString() }).eq("id", id);
  return { filled, earliest };
}

/** College bowl pick'em, built from the feed's bowl games once they have real teams. */
export async function ensureBowlPickem() {
  const { postseasonSeason, getPostseason } = await import("./postseason.server");
  const season = postseasonSeason("ncaaf" as never);
  const m = new Date().getUTCMonth();
  if (m !== 11 && m !== 0) return { created: false };
  const conn = await db();
  const slug = slugFor("ncaaf", season, "pickem");
  const { data: have } = await conn.from("bracket_events").select("id, structure, status").eq("slug", slug).maybeSingle();
  const feed = await getPostseason("ncaaf" as never, season);
  const bowls = (feed?.rounds ?? []).find((r) => r.name === "Bowls");
  const games = (bowls?.matchups ?? []).map((mm) => mm.games[0]).filter((g): g is NonNullable<typeof g> => !!g && g.home.code !== "TBD" && g.away.code !== "TBD")
    .map((g) => ({ id: g.id, name: bowlName(g.note ?? ""), date: g.date, home: { code: g.home.code, name: g.home.name, logo: g.home.logo, seed: null }, away: { code: g.away.code, name: g.away.name, logo: g.away.logo, seed: null } }))
    .sort((a, b) => a.date.localeCompare(b.date));
  if (games.length < 8) return { created: false };
  if (have) {
    // New matchups get added as they're set; nothing already listed changes.
    const cur = (have.structure?.games ?? []) as PickemStructure["games"];
    const add = games.filter((g) => !cur.some((c) => c.id === g.id));
    if (add.length && have.status !== "final") await conn.from("bracket_events").update({ structure: { games: [...cur, ...add].sort((a, b) => a.date.localeCompare(b.date)) } }).eq("id", have.id);
    return { created: false, added: add.length };
  }
  await conn.from("bracket_events").insert({ slug, sport: "ncaaf", season, kind: "pickem", name: `${season} Bowl Pick'em`, status: "open", structure: { games }, promo: true, lock_at: games[0]?.date ?? null });
  return { created: true };
}

/** "Rose Bowl Game presented by Prudential" → "Rose Bowl". */
export function bowlName(note: string) {
  const m = /([A-Z][\w.'&-]*(?:\s+[A-Z][\w.'&-]*)*\s+Bowl)/.exec(note);
  return m?.[1] ?? (note.split(/ presented| -/)[0]?.trim() || "Bowl");
}
