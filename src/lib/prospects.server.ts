/**
 * Prospects I/O (Rookie Research Center, phase 1: storage). Rules in prospects.ts.
 *
 *  - syncBoards: draft_prospects (the boards the mock already uses) → one `prospects` row
 *    per player, keyed by the draft-board id. Players who leave a board are kept, off-board.
 *  - snapshotRanks: one rank-history row per prospect per Eastern day (board rank + where
 *    the newest stored weekly mock sends him). History starts the day this first runs.
 *  - enrich: a few prospects' college pages per run (stats, career, game log), stalest
 *    first, saved on the row so lists never fetch while someone waits.
 *  - linkCollegePff: football prospects ↔ college charting players (prospects.ts linkPff),
 *    season line saved in prospect_pff. Service-role only; never sent to a screen.
 *
 * prospectsTick (hook refresh-prospects, every 10 min) runs the daily steps once per day
 * and an enrich batch every time. Before migration 0289 every step returns "not ready".
 */
import { TIER_LABEL } from "./prospect-profile";
import { coverage, linkPff, nameVariants, pickPool, poolGroup, poolScore, PROSPECT_SPORTS, rankDay, refreshOrder, seasonFromWeeks, weekTrend, type BoardRow, type HomeNews, type LightWeek, type NewsItem, type ProspectBoard, type ProspectDetail, type ProspectSport, type RankPoint } from "./prospects";

/* eslint-disable @typescript-eslint/no-explicit-any */
async function db() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin as any;
}
const missing = (e: { message?: string; code?: string } | null | undefined) => Boolean(e && (e.code === "42P01" || e.code === "PGRST205" || /does not exist|schema cache/i.test(String(e.message ?? ""))));

const ENRICH_EVERY_MS = 6 * 86_400_000;
/** The college-page batch runs at most this often, whatever the job's own schedule is. */
const ENRICH_FLOOR_MS = 3 * 3_600_000;
const ENRICH_AT_KEY = "prospects:enrich-at";
const DAILY_KEY = "prospects:daily";
const HEAVY_KEY = "prospects:heavy";

/** Boards → prospect rows, for the current class and the three before it (whatever is stored). */
export async function syncBoards(): Promise<{ ready: boolean; rows: number; offBoard: number }> {
  const conn = await db();
  const { draftYear } = await import("./real-mock");
  let rows = 0, offBoard = 0;
  for (const sport of PROSPECT_SPORTS) {
    const year = draftYear(sport);
    // The board file that ships with the app, when it is newer than what is stored.
    await import("./real-mock.server").then((m) => m.importFromFile(sport, year)).catch(() => 0);
    const { data: board, error } = await conn.from("draft_prospects").select("*").eq("sport", sport).gte("draft_year", year - 3).order("draft_year").order("rank").limit(1000);
    if (error) continue;
    const byYear = new Map<number, any[]>();
    for (const r of (board ?? []) as any[]) if (r.espn_id) (byYear.get(r.draft_year) ?? byYear.set(r.draft_year, []).get(r.draft_year)!).push(r);
    for (const [y, list] of byYear) {
      // A half-loaded board (an import cut short) must not push a class off the board.
      if (list.length < 20) continue;
      const now = new Date().toISOString();
      const up = list.map((r) => ({
        sport, draft_year: y, espn_id: String(r.espn_id), name: String(r.name), position: String(r.position ?? ""), school: String(r.school ?? ""),
        board_rank: Number(r.rank), on_board: true, info: (r.info ?? {}) as Record<string, unknown>,
        athlete_id: /^\d+$/.test(String(r.info?.athleteId ?? "")) ? String(r.info.athleteId) : null, updated_at: now,
      }));
      for (let i = 0; i < up.length; i += 200) {
        const { error: e } = await conn.from("prospects").upsert(up.slice(i, i + 200), { onConflict: "sport,draft_year,espn_id" });
        if (missing(e)) return { ready: false, rows: 0, offBoard: 0 };
        if (!e) rows += Math.min(200, up.length - i);
      }
      const keep = new Set(up.map((r) => r.espn_id));
      const { data: have } = await conn.from("prospects").select("id, espn_id").eq("sport", sport).eq("draft_year", y).eq("on_board", true).limit(1000);
      // Pool rows ("c:<college id>") aren't on the outside board by definition; one leaves only when the board lists the same player.
      const boardAthletes = new Set(up.map((r) => r.athlete_id).filter(Boolean));
      const gone = ((have ?? []) as { id: string; espn_id: string }[]).filter((r) => (r.espn_id.startsWith("c:") ? boardAthletes.has(r.espn_id.slice(2)) : !keep.has(r.espn_id))).map((r) => r.id);
      if (gone.length) { await conn.from("prospects").update({ on_board: false, board_rank: null, updated_at: now }).in("id", gone); offBoard += gone.length; }
    }
  }
  return { ready: true, rows, offBoard };
}

/** Today's rank row for every prospect on a current board. Safe to run more than once a day. */
export async function snapshotRanks(): Promise<number> {
  const conn = await db();
  const { draftYear } = await import("./real-mock");
  const { isScoutSport } = await import("./scouting");
  const day = rankDay();
  let wrote = 0;
  for (const sport of PROSPECT_SPORTS) {
    const year = draftYear(sport);
    const { data, error } = await conn.from("prospects").select("id, espn_id, board_rank").eq("sport", sport).eq("draft_year", year).eq("on_board", true).limit(1000);
    if (error || !data?.length) continue;
    const edition = isScoutSport(sport) ? await import("./scouting.server").then((m) => m.latestStoredEdition(sport)).catch(() => null) : null;
    const mock = new Map((edition && edition.year === year ? edition.picks : []).map((p) => [p.prospect.id, p]));
    const rows = (data as { id: string; espn_id: string; board_rank: number | null }[]).map((r) => {
      const m = mock.get(r.espn_id);
      return { prospect_id: r.id, day, board_rank: r.board_rank, mock_pick: m?.overall ?? null, mock_team: m?.team.code ?? null };
    });
    for (let i = 0; i < rows.length; i += 500) {
      const { error: e } = await conn.from("prospect_rank_history").upsert(rows.slice(i, i + 500), { onConflict: "prospect_id,day" });
      if (!e) wrote += Math.min(500, rows.length - i);
    }
  }
  return wrote;
}

/** Read and save the college page of the next few prospects due for it. */
export async function enrich(limit = 8): Promise<{ tried: number; saved: number }> {
  const conn = await db();
  const { draftYear } = await import("./real-mock");
  const { COLLEGE_SPORT } = await import("./scouting");
  const pool: { id: string; sport: ProspectSport; athleteId: string | null; triedAt: string | null; statsAt: string | null; boardRank: number | null }[] = [];
  for (const sport of PROSPECT_SPORTS) {
    if (!COLLEGE_SPORT[sport as keyof typeof COLLEGE_SPORT]) continue;
    const { data, error } = await conn.from("prospects").select("id, athlete_id, tried_at, stats_at, board_rank, pool_order:info->poolOrder").eq("sport", sport).eq("draft_year", draftYear(sport)).eq("on_board", true).not("athlete_id", "is", null).order("tried_at", { ascending: true, nullsFirst: true }).limit(700);
    if (error) continue;
    for (const r of (data ?? []) as any[]) pool.push({ id: r.id, sport, athleteId: r.athlete_id, triedAt: r.tried_at, statsAt: r.stats_at, boardRank: r.board_rank ?? 1000 + (Number(r.pool_order) || 999) });
  }
  const ids = refreshOrder(pool, Date.now(), ENRICH_EVERY_MS, limit);
  const pick = ids.map((id) => pool.find((p) => p.id === id)!);
  const { getPlayerPage } = await import("./sports-players.server");
  let saved = 0;
  for (let i = 0; i < pick.length; i += 4) {
    await Promise.all(pick.slice(i, i + 4).map(async (p) => {
      const now = new Date().toISOString();
      const page = await getPlayerPage(COLLEGE_SPORT[p.sport as keyof typeof COLLEGE_SPORT] as never, p.athleteId!).catch(() => null);
      // A failed read keeps what was saved before; only the try is recorded, so he goes to the back of the line.
      if (!page) { await conn.from("prospects").update({ tried_at: now }).eq("id", p.id); return; }
      const bio = { headshot: page.profile.headshot, height: page.profile.height, weight: page.profile.weight, age: page.profile.age, classYear: page.profile.experience, birthPlace: (page.profile as any).birthPlace ?? "", jersey: page.profile.jersey, news: (page.news ?? []).slice(0, 6) };
      const stats = {
        season: page.season ? { title: page.season.title, seasonLabel: page.season.seasonLabel, labels: page.season.labels, values: page.season.values } : null,
        career: page.career ? { title: page.career.title, labels: page.career.labels, rows: page.career.rows } : null,
      };
      const game_log = { labels: page.gameLog.labels, rows: page.gameLog.rows.slice(0, 40) };
      const { error } = await conn.from("prospects").update({ bio, stats, game_log, stats_at: now, tried_at: now, updated_at: now }).eq("id", p.id);
      if (!error) saved++;
    }));
  }
  return { tried: pick.length, saved };
}

/**
 * Football: tie prospects to their college charting season. Only rows whose name matches a
 * prospect are read (the season holds every college player), then linkPff decides.
 * `season` = the fall the class last played (draft year − 1).
 */
export async function linkCollegePff(): Promise<{ linked: number; candidates: number; season: number }> {
  const conn = await db();
  const { draftYear } = await import("./real-mock");
  const year = draftYear("nfl");
  const season = year - 1;
  const { data: ps, error } = await conn.from("prospects").select("id, name, position, school").eq("sport", "nfl").eq("draft_year", year).eq("on_board", true).limit(1000).order("id");
  if (error || !ps?.length) return { linked: 0, candidates: 0, season };
  const names = [...new Set((ps as { name: string }[]).flatMap((p) => nameVariants(p.name)))];
  const weeks = new Map<number, { name: string; position: string; team: string; rows: Record<string, number>[] }>();
  for (let i = 0; i < names.length; i += 80) {
    const { pageAll } = await import("./paged-read");
    const part = await pageAll<any>((from, to) => conn.from("pff_weekly").select("pff_id, week, player_name, position, team, stats").eq("league", "ncaa").eq("season", season).in("player_name", names.slice(i, i + 80)).order("pff_id").order("week").range(from, to)).catch(() => [] as any[]);
    for (const r of part) {
      const cur = weeks.get(Number(r.pff_id)) ?? weeks.set(Number(r.pff_id), { name: String(r.player_name ?? ""), position: String(r.position ?? ""), team: String(r.team ?? ""), rows: [] }).get(Number(r.pff_id))!;
      cur.team = String(r.team ?? cur.team);
      cur.rows.push((r.stats ?? {}) as Record<string, number>);
    }
  }
  const links = linkPff(ps as { id: string; name: string; position: string; school: string }[], [...weeks.entries()].map(([pffId, w]) => ({ pffId, name: w.name, position: w.position, team: w.team })));
  const now = new Date().toISOString();
  const rows = links.map((l) => {
    const s = seasonFromWeeks(weeks.get(l.pffId)!.rows);
    return { prospect_id: l.prospectId, season, pff_id: l.pffId, matched_by: l.by, games: s.games, stats: s.stats, updated_at: now };
  });
  let linked = 0;
  for (let i = 0; i < rows.length; i += 100) {
    const { error: e } = await conn.from("prospect_pff").upsert(rows.slice(i, i + 100), { onConflict: "prospect_id,season" });
    if (!e) linked += Math.min(100, rows.length - i);
  }
  return { linked, candidates: weeks.size, season };
}

/* ---------------- The wider pool (football) ---------------- */

const LIGHT = "pff_id, player_name, position, team, og1:stats->rec_grades_offense, og2:stats->rush_grades_offense, og3:stats->pass_grades_offense, r:stats->rec_routes, ra:stats->rush_attempts, d:stats->pass_dropbacks, pb:stats->pblk_snap_counts_pass_block, pbg:stats->pblk_grades_pass_block, pr:stats->prsh_snap_counts_pass_rush, prg:stats->prsh_grades_pass_rush_defense, rd:stats->rdef_snap_counts_run, rdg:stats->rdef_grades_run_defense, cv:stats->cov_snap_counts_coverage, cvg:stats->cov_grades_coverage_defense";
const POOL_CAP = 520;

/**
 * Football: add draft-eligible college players beyond the outside board (which lists 50).
 * Who is eligible and their college ids come from the roster file (free college feed, by id);
 * who is worth a page is decided behind the scenes from the charting season (pickPool).
 * Players are only ever added (a pool that reshuffled daily would lose rank history), up to
 * POOL_CAP. Nothing from charting is saved on the row except his place in the pool's order.
 */
export async function widenPool(): Promise<{ added: number; pool: number; rosters: number; charted: number; linked: number; note?: string }> {
  const conn = await db();
  const { draftYear } = await import("./real-mock");
  const year = draftYear("nfl"), season = year - 1;
  const file = (await import("./prospect-data/cfb-rosters")).default;
  const none = { added: 0, pool: 0, rosters: file.rows.length, charted: 0, linked: 0 };
  if (file.rows.length < 1500) return { ...none, note: "The roster file isn't in this build yet." };
  const { pageAll } = await import("./paged-read");
  const weeks = new Map<number, { name: string; position: string; team: string; rows: LightWeek[] }>();
  const num = (v: unknown) => (typeof v === "number" ? v : null);
  const light = await pageAll<any>((from, to) => conn.from("pff_weekly").select(LIGHT).eq("league", "ncaa").eq("season", season).order("pff_id").order("week").range(from, to), 120_000);
  for (const r of light) {
    const cur = weeks.get(Number(r.pff_id)) ?? weeks.set(Number(r.pff_id), { name: String(r.player_name ?? ""), position: String(r.position ?? ""), team: String(r.team ?? ""), rows: [] }).get(Number(r.pff_id))!;
    cur.rows.push({ offGrade: num(r.og1) ?? num(r.og2) ?? num(r.og3), routes: num(r.r), carries: num(r.ra), dropbacks: num(r.d), pbSnaps: num(r.pb), pbGrade: num(r.pbg), prSnaps: num(r.pr), prGrade: num(r.prg), rdSnaps: num(r.rd), rdGrade: num(r.rdg), cvSnaps: num(r.cv), cvGrade: num(r.cvg) });
  }
  if (weeks.size < 500) return { ...none, charted: weeks.size, note: "College charting isn't loaded far enough yet." };
  const roster = file.rows.filter((r) => poolGroup(r[2]));
  const links = linkPff(roster.map((r) => ({ id: r[0], name: r[1], position: r[2], school: r[3] })), [...weeks.entries()].map(([pffId, w]) => ({ pffId, name: w.name, position: w.position, team: w.team })));
  const byAthlete = new Map(roster.map((r) => [r[0], r]));
  const cands = links.map((l) => { const s = poolScore(weeks.get(l.pffId)!.rows); return { athleteId: l.prospectId, group: poolGroup(byAthlete.get(l.prospectId)![2])!, score: s.score, volume: s.volume }; });
  const { data: have } = await conn.from("prospects").select("espn_id, athlete_id, info").eq("sport", "nfl").eq("draft_year", year).limit(2000);
  const rows = (have ?? []) as { espn_id: string; athlete_id: string | null; info: Record<string, unknown> | null }[];
  const taken = new Set(rows.map((r) => r.athlete_id).filter((x): x is string => Boolean(x)));
  const inPool = rows.filter((r) => r.espn_id.startsWith("c:")).length;
  let next = rows.reduce((m, r) => Math.max(m, Number(r.info?.["poolOrder"]) || 0), 0);
  const room = Math.max(0, POOL_CAP - inPool);
  const picks = pickPool(cands, taken).slice(0, room);
  const now = new Date().toISOString();
  const up = picks.map((c) => {
    const r = byAthlete.get(c.athleteId)!;
    const feet = r[5] ? `${Math.floor(r[5] / 12)}' ${r[5] % 12}"` : "";
    return {
      sport: "nfl", draft_year: year, espn_id: `c:${r[0]}`, athlete_id: r[0], name: r[1], position: r[2], school: r[3], board_rank: null, on_board: true, updated_at: now,
      info: { pool: true, poolOrder: ++next, athleteId: r[0], classYear: r[4], size: [feet, r[6] ? `${r[6]} lbs` : ""].filter(Boolean).join(" · "), ...(r[5] ? { heightIn: r[5] } : {}), ...(r[6] ? { weightLb: r[6] } : {}) },
    };
  });
  let added = 0;
  for (let i = 0; i < up.length; i += 200) {
    const { error } = await conn.from("prospects").upsert(up.slice(i, i + 200), { onConflict: "sport,draft_year,espn_id", ignoreDuplicates: true });
    if (!error) added += Math.min(200, up.length - i);
  }
  return { added, pool: inPool + added, rosters: file.rows.length, charted: weeks.size, linked: links.length };
}

/**
 * College charting weeks loaded before Dec 4, 2026 hold skill players only. This re-reads
 * a couple of weeks a call (linemen and defenders included) until the season is done over.
 */
export async function reloadCollegeCharting(maxWeeks = 2): Promise<{ done: number[]; left: number; season: number }> {
  const conn = await db();
  const { draftYear } = await import("./real-mock");
  const season = draftYear("nfl") - 1;
  const key = `pff-ncaa-reload:v1:${season}`;
  const [{ data: mark }, { data: tw }] = await Promise.all([
    conn.from("lab_cache").select("payload").eq("key", key).maybeSingle(),
    conn.from("pff_team_weekly").select("week").eq("league", "ncaa").eq("season", season).order("week", { ascending: false }).limit(1),
  ]);
  const last = Number((tw ?? [])[0]?.week ?? 0);
  const done = new Set<number>(((mark?.payload as { weeks?: number[] } | null)?.weeks ?? []) as number[]);
  const todo = Array.from({ length: last }, (_, i) => i + 1).filter((w) => !done.has(w)).slice(0, maxWeeks);
  const { importPffWeek } = await import("./pff.server");
  const did: number[] = [];
  for (const w of todo) { await importPffWeek("ncaa", season, w); done.add(w); did.push(w); }
  if (did.length) await conn.from("lab_cache").upsert({ key, payload: { weeks: [...done] }, built_at: new Date().toISOString() }, { onConflict: "key" });
  return { done: did, left: Math.max(0, last - done.size), season };
}

/** The daily steps, in order. Each one fails on its own. */
export async function prospectsDaily() {
  const why = (e: unknown) => (e instanceof Error ? e.message : String(e));
  const sync = await syncBoards().catch(() => ({ ready: true, rows: 0, offBoard: 0 }));
  if (!sync.ready) return { ready: false as const };
  const ranks: number | string = await snapshotRanks().catch(why);
  const pff: { linked: number; candidates: number; season: number } | string = await linkCollegePff().catch(why);
  return { ready: true as const, sync, ranks, pff };
}

/** Every 10 minutes: the daily steps once per Eastern day, then one batch of college pages. */
export async function prospectsTick() {
  // Nothing here is urgent: stay out of the way while NFL games are on and the app is busiest.
  if ((await import("./busy-window")).nflBusyWindow()) return { skipped: "NFL games are on; prospect work waits." };
  const conn = await db();
  const day = rankDay();
  const { data } = await conn.from("lab_cache").select("payload").eq("key", DAILY_KEY).maybeSingle();
  let daily: unknown = "done earlier today";
  if ((data?.payload as { day?: string } | null)?.day !== day) {
    const r = await prospectsDaily();
    if (!r.ready) return { ready: false, note: "Migration 0289 isn't applied yet." };
    await conn.from("lab_cache").upsert({ key: DAILY_KEY, payload: { day, result: r }, built_at: new Date().toISOString() }, { onConflict: "key" });
    daily = r;
    // Ranks for today are saved: tell people what moved on their watchlists.
    await import("./prospect-tools.server").then((m) => m.runWatchAlerts()).catch(() => undefined);
  }
  // The slow steps get a run of their own, one per tick, once a day each: a charting reload
  // (two weeks) and then the wider pool with a fresh charting link. Marked before running, so a
  // step that runs out of time waits for tomorrow (or the admin button) and never blocks the rest.
  const { data: h } = await conn.from("lab_cache").select("payload").eq("key", HEAVY_KEY).maybeSingle();
  const heavy = ((h?.payload as { day?: string; did?: string[] } | null)?.day === day ? (h!.payload as { did: string[] }).did : []) as string[];
  const nextHeavy = ["reload", "pool"].find((x) => !heavy.includes(x));
  if (nextHeavy && daily === "done earlier today") {
    await conn.from("lab_cache").upsert({ key: HEAVY_KEY, payload: { day, did: [...heavy, nextHeavy] }, built_at: new Date().toISOString() }, { onConflict: "key" });
    const why = (e: unknown) => (e instanceof Error ? e.message : String(e));
    if (nextHeavy === "reload") return { ready: true, daily, reload: await reloadCollegeCharting(2).catch(why) };
    const pool = await widenPool().catch(why);
    const pff = await linkCollegePff().catch(why);
    await refreshProspectCopies().catch(() => undefined);
    return { ready: true, daily, pool, pff };
  }
  // Dec 11, 2026 (database traffic was using up Cory's Lovable credits): this job is called every ten
  // minutes around the clock, and each college-page batch read the whole board and then rebuilt every
  // saved prospect copy. A player's page is only re-read every six days, so the batch now runs at most
  // once every three hours with a batch twice the size: the same players stay just as fresh on about
  // a tenth of the reads. Every other call returns after the two small checks above.
  const { data: last } = await conn.from("lab_cache").select("built_at").eq("key", ENRICH_AT_KEY).maybeSingle();
  if (last?.built_at && Date.now() - new Date(last.built_at).getTime() < ENRICH_FLOOR_MS) return { ready: true, daily, enrich: "waiting: runs every three hours" };
  await conn.from("lab_cache").upsert({ key: ENRICH_AT_KEY, payload: {}, built_at: new Date().toISOString() }, { onConflict: "key" });
  const enriched = await enrich(16);
  // Written reads cost AI credits, so they are NEVER written by this automatic job: only when the
  // site admin taps the button on Admin → Prospect data. (Until Dec 7, 2026 this wrote one every
  // ten minutes, retrying a failed player forever, and used up Cory's AI credits.)
  const reads = "Reads are written from the admin button only.";
  if (enriched.saved) await refreshProspectCopies().catch(() => undefined);
  // (Past college charting for the grade's back-test is run from the admin button only: it was taken
  // off this automatic job on Dec 6, 2026 to keep background load down.)
  return { ready: true, daily, enrich: enriched, reads };
}

/** Admin data check: how complete each class is, how fresh each source is, and what the board file holds. */
export async function prospectCoverage() {
  const conn = await db();
  const { pageAll } = await import("./paged-read");
  let ready = true;
  const rows = await pageAll<any>(async (from, to) => {
    const r = await conn.from("prospects").select("id, sport, draft_year, on_board, athlete_id, stats_at, tried_at, log_game:game_log->rows->0->>gameId").order("id").range(from, to);
    if (missing(r.error)) ready = false;
    return r;
  }).catch(() => [] as any[]);
  if (!ready) return { ready: false as const };
  const [{ data: pffRows }, { data: boards }, { data: daily }, { data: histDays }, { data: ncaaWeeks }] = await Promise.all([
    conn.from("prospect_pff").select("prospect_id").limit(1000),
    conn.from("draft_prospects").select("sport, draft_year, source, updated_at").eq("rank", 1),
    conn.from("lab_cache").select("payload, built_at").eq("key", DAILY_KEY).maybeSingle(),
    conn.from("prospect_rank_history").select("day").order("day", { ascending: false }).limit(1),
    conn.from("pff_team_weekly").select("week, season").eq("league", "ncaa").order("season", { ascending: false }).order("week", { ascending: false }).limit(1),
  ]);
  const hasPff = new Set(((pffRows ?? []) as { prospect_id: string }[]).map((r) => r.prospect_id));
  const classes = coverage(rows.map((r) => ({ sport: r.sport, draftYear: r.draft_year, onBoard: r.on_board, athleteId: r.athlete_id, hasStats: Boolean(r.stats_at), hasLog: Boolean(r.log_game), hasPff: hasPff.has(r.id), triedAt: r.tried_at })));
  const lastSaved = rows.reduce((m: string | null, r) => (r.stats_at && (!m || r.stats_at > m) ? r.stats_at : m), null as string | null);
  return {
    ready: true as const,
    classes,
    boards: ((boards ?? []) as { sport: string; draft_year: number; source: string; updated_at: string }[]).sort((a, b) => b.draft_year - a.draft_year || a.sport.localeCompare(b.sport)).slice(0, 12),
    lastDaily: (daily?.built_at as string | null) ?? null,
    lastStatsSaved: lastSaved,
    lastRankDay: ((histDays ?? [])[0]?.day as string | undefined) ?? null,
    collegeCharting: (ncaaWeeks ?? [])[0] ? { season: Number(ncaaWeeks[0].season), week: Number(ncaaWeeks[0].week) } : null,
  };
}

/* ---------------- Reads for the Prospects screens (phase 2) ---------------- */

const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));

function toRow(r: any, mock: Map<string, { overall: number; team: string }>, trend: number | null): BoardRow {
  const info = (r.info ?? {}) as Record<string, unknown>, bio = (r.bio ?? {}) as Record<string, unknown>;
  const season = (r.stats?.season ?? null) as { title?: string; seasonLabel?: string; labels?: string[]; values?: string[] } | null;
  const m = mock.get(String(r.espn_id));
  const size = str(info["size"]) || [str(bio["height"]), str(bio["weight"])].filter(Boolean).join(" · ");
  return {
    id: r.id, name: r.name, pos: r.position, school: r.school, rank: r.board_rank ?? null,
    espnId: r.espn_id && !String(r.espn_id).startsWith("c:") ? String(r.espn_id) : undefined,
    order: r.board_rank ?? 1000 + (Number(info["poolOrder"]) || 999),
    posRank: Number(info["posRank"]) > 0 ? Number(info["posRank"]) : null,
    size, headshot: str(bio["headshot"]) || str(info["headshot"]) || null, age: str(bio["age"]), classYear: str(bio["classYear"]) || str(info["classYear"]),
    mockPick: m?.overall ?? null, mockTeam: m?.team ?? null, trend,
    stat: season?.labels?.length ? { title: str(season.title), seasonLabel: str(season.seasonLabel), labels: season.labels, values: season.values ?? [] } : null,
  };
}

export async function mockMap(sport: ProspectSport, year: number) {
  const { isScoutSport } = await import("./scouting");
  const edition = isScoutSport(sport) ? await import("./scouting.server").then((m) => m.latestStoredEdition(sport)).catch(() => null) : null;
  return { edition, map: new Map((edition && edition.year === year ? edition.picks : []).map((p) => [p.prospect.id, { overall: p.overall, team: p.team.name }])) };
}

/** A class's board: every stored prospect with his saved season line, mock slot and week trend. Saved copy, 5 min. */
export async function prospectBoard(sport: ProspectSport, wantYear?: number, prime = false): Promise<ProspectBoard> {
  const { draftYear } = await import("./real-mock");
  const { durableLab } = await import("./lab-cache.server");
  const year = wantYear ?? draftYear(sport);
  const KEY = `prospects:board:v4:${sport}:${year}`;
  const { primeLab } = await import("./lab-cache.server");
  const build = async (): Promise<ProspectBoard> => {
    const conn = await db();
    const current = year === draftYear(sport);
    let q = conn.from("prospects").select("id, espn_id, name, position, school, board_rank, info, bio, stats, updated_at").eq("sport", sport).eq("draft_year", year).order("board_rank", { ascending: true, nullsFirst: false }).limit(1000);
    if (current) q = q.eq("on_board", true);
    const [{ data, error }, { data: yrs }, mock] = await Promise.all([q, conn.from("prospects").select("draft_year").eq("sport", sport).eq("board_rank", 1), mockMap(sport, year)]);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as any[];
    // One read of the last ten days of ranks for the whole class.
    const since = new Date(Date.now() - 11 * 86_400_000).toISOString().slice(0, 10);
    const hist = new Map<string, RankPoint[]>();
    if (current && rows.length) {
      const { pageAll } = await import("./paged-read");
      const ids = rows.map((r) => r.id as string);
      for (let i = 0; i < ids.length; i += 200) {
        const part = await pageAll<any>((from, to) => conn.from("prospect_rank_history").select("prospect_id, day, board_rank, mock_pick").in("prospect_id", ids.slice(i, i + 200)).gte("day", since).order("prospect_id").order("day").range(from, to)).catch(() => [] as any[]);
        for (const h of part) (hist.get(h.prospect_id) ?? hist.set(h.prospect_id, []).get(h.prospect_id)!).push({ day: h.day, rank: h.board_rank, pick: h.mock_pick });
      }
    }
    const today = rankDay();
    const years = [...new Set([year, ...((yrs ?? []) as { draft_year: number }[]).map((y) => y.draft_year)])].sort((a, b) => b - a);
    const updatedAt = rows.reduce((m: string | null, r) => (!m || r.updated_at > m ? r.updated_at : m), null as string | null);
    const rm = await import("./prospect-report.server");
    const [tags, grades] = await Promise.all([rm.boardTags(sport, year, rows).catch(() => new Map<string, string>()), rm.classGrades(sport, year, prime).catch(() => new Map<string, import("./prospect-grade").Grade>())]);
    const gradeOf = (id: string) => { const g = grades.get(id); return g ? { letter: g.letter, rank: g.rank, posRank: g.posRank, of: g.of } : undefined; };
    return { sport, year, years, rows: rows.map((r) => ({ ...toRow(r, mock.map, weekTrend(hist.get(r.id) ?? [], today)), tag: tags.get(r.id), grade: gradeOf(r.id) })).sort((a, b) => a.order - b.order), updatedAt };
  };
  if (prime) await primeLab(KEY, build).catch(() => undefined);
  return durableLab(KEY, 5 * 60_000, 6 * 3_600_000, build);
}

/** One prospect in full: profile, season and career tables, game log, rank history, news. Never charting numbers. */
export async function prospectDetail(id: string): Promise<ProspectDetail | null> {
  const conn = await db();
  const { data: r } = await conn.from("prospects").select("id, sport, draft_year, espn_id, name, position, school, board_rank, info, bio, stats, game_log, stats_at").eq("id", id).maybeSingle();
  if (!r) return null;
  const [{ data: hist }, mock] = await Promise.all([
    conn.from("prospect_rank_history").select("day, board_rank, mock_pick").eq("prospect_id", id).order("day").limit(400),
    mockMap(r.sport, r.draft_year),
  ]);
  const history: RankPoint[] = ((hist ?? []) as any[]).map((h) => ({ day: h.day, rank: h.board_rank, pick: h.mock_pick }));
  const bio = (r.bio ?? {}) as Record<string, unknown>;
  const log = (r.game_log ?? {}) as { labels?: string[]; rows?: any[] };
  const news = (Array.isArray(bio["news"]) ? bio["news"] : []) as NewsItem[];
  const row = toRow(r, mock.map, weekTrend(history, rankDay()));
  const written = await import("./prospect-report.server").then((m) => m.readFor(r, { mockPick: row.mockPick, mockTeam: row.mockTeam, trend: row.trend })).catch(() => null);
  const g = await import("./prospect-report.server").then((m) => m.classGrades(r.sport, r.draft_year)).then((all) => all.get(r.id) ?? null).catch(() => null);
  const comps = r.sport === "nfl" ? await compsFor(r, row).catch(() => null) : null;
  return {
    ...row,
    comps,
    grade: g ? { letter: g.letter, rank: g.rank, posRank: g.posRank, of: g.of } : undefined,
    gradeParts: g?.parts ?? null,
    read: written ? { ...written.read, ai: written.ai, writtenAt: written.writtenAt, tierLabel: TIER_LABEL[written.tier] ?? "", sources: written.sources } : null,
    inClass: (written?.facts.production ?? []).map((f) => ({ name: f.name, value: f.value, rank: f.rank, of: f.of })),
    trajectory: written?.facts.trend ?? [],
    bigGames: written?.facts.games ?? [],
    sport: r.sport, year: r.draft_year, birthPlace: str(bio["birthPlace"]),
    career: (r.stats?.career ?? null) as ProspectDetail["career"],
    gameLog: { labels: log.labels ?? [], rows: (log.rows ?? []).map((g) => ({ date: str(g.date), opponent: str(g.opponent), homeAway: str(g.homeAway), result: str(g.result), score: str(g.score), values: (g.values ?? []) as string[] })) },
    history,
    news: news.filter((n) => n?.headline && /^https:\/\//.test(str(n.link))).map((n) => ({ headline: str(n.headline), description: str(n.description), link: str(n.link), published: str(n.published) })),
    statsAt: r.stats_at ?? null,
  };
}

/** Past NFL draft classes (public feeds, committed by the GitHub job). Loaded only when asked for. */
let pastPool: Promise<import("./prospect-comps").PastPlayer[]> | null = null;
export function pastPlayers() {
  return (pastPool ??= Promise.all([import("./prospect-data/past-classes"), import("./prospect-comps")]).then(([f, c]) => c.fromPastFile(f.default)));
}
async function compsFor(r: any, row: BoardRow): Promise<ProspectDetail["comps"]> {
  const group = poolGroup(r.position);
  if (!group || !row.stat) return null;
  const c = await import("./prospect-comps");
  const info = (r.info ?? {}) as Record<string, unknown>, bio = (r.bio ?? {}) as Record<string, unknown>;
  const parsed = c.parseSize(str(bio["height"]), str(bio["weight"]));
  const now = new Date().getUTCFullYear();
  const found = c.findComps({
    group, rank: r.board_rank ?? null,
    heightIn: parsed.heightIn ?? (Number(info["heightIn"]) || null), weightLb: parsed.weightLb ?? (Number(info["weightLb"]) || null),
    season: c.categorize(row.stat.labels, row.stat.values),
  }, await pastPlayers(), now);
  if (found.length < 3) return null;
  return {
    summary: c.compSummary(found, now), ranked: r.board_rank != null,
    rows: found.map((f) => { const o = c.outcomeOf(f.player, now); return { name: f.player.name, pos: f.player.pos, school: f.player.school, year: f.player.year, pick: f.player.pick, similarity: f.similarity, tier: o.tier, label: o.label, line: o.line }; }),
  };
}
/** One past class for the Past tab. */
export async function pastClass(year?: number) {
  const c = await import("./prospect-comps");
  return c.pastClassView(await pastPlayers(), year, new Date().getUTCFullYear());
}

/** Home: this week's mock headline, its movers, and the newest prospect news across the class. Saved copy, 10 min. */
export async function prospectsHome(sport: ProspectSport, prime = false) {
  const { draftYear } = await import("./real-mock");
  const { durableLab } = await import("./lab-cache.server");
  const year = draftYear(sport);
  const KEY = `prospects:home:v1:${sport}:${year}`;
  const { primeLab } = await import("./lab-cache.server");
  const build = async () => {
    const conn = await db();
    const [{ data }, mock] = await Promise.all([
      conn.from("prospects").select("id, espn_id, name, position, bio->news").eq("sport", sport).eq("draft_year", year).eq("on_board", true).limit(1000),
      mockMap(sport, year),
    ]);
    const rows = (data ?? []) as { id: string; espn_id: string; name: string; position: string; news: NewsItem[] | null }[];
    const byEspn = new Map(rows.map((r) => [String(r.espn_id), r.id]));
    const seen = new Set<string>();
    const news: HomeNews[] = rows.flatMap((r) => (Array.isArray(r.news) ? r.news : []).filter((n) => n?.headline && /^https:\/\//.test(str(n.link))).map((n) => ({ headline: str(n.headline), description: str(n.description), link: str(n.link), published: str(n.published), prospectId: r.id, name: r.name, pos: r.position })))
      .sort((a, b) => Date.parse(b.published || "1970-01-01") - Date.parse(a.published || "1970-01-01"))
      .filter((n) => (seen.has(n.link) ? false : (seen.add(n.link), true))).slice(0, 12);
    const e = mock.edition && mock.edition.year === year ? mock.edition : null;
    const mover = (m: { id: string; name: string; pos: string; from: number; to: number; team?: string; why?: string[] }) => ({ prospectId: byEspn.get(m.id) ?? null, name: m.name, pos: m.pos, from: m.from, to: m.to, team: m.team ?? "", why: m.why?.[0] ?? "" });
    return {
      sport, year, count: rows.length,
      edition: e ? { key: e.month, prev: e.prev ?? null, headline: e.summary?.headline ?? null, lines: e.summary?.lines ?? [] } : null,
      risers: (e?.risers ?? []).slice(0, 3).map(mover), fallers: (e?.fallers ?? []).slice(0, 3).map(mover),
      news,
    };
  };
  if (prime) await primeLab(KEY, build).catch(() => undefined);
  return durableLab(KEY, 10 * 60_000, 6 * 3_600_000, build);
}

/** Whether the Prospects screens are open to everyone yet (site_settings `prospects_live`). */
export async function prospectsLive(): Promise<boolean> {
  const conn = await db();
  const { data } = await conn.from("site_settings").select("value").eq("key", "prospects_live").maybeSingle();
  // Open by default since the Dec 4, 2026 launch; the admin switch can close it again.
  return (data?.value as { live?: boolean } | null)?.live !== false;
}
export async function setProspectsLive(live: boolean) {
  const conn = await db();
  const { error } = await conn.from("site_settings").upsert({ key: "prospects_live", value: { live }, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) throw new Error(`Couldn't save: ${error.message}`);
  return { live };
}
/** Sports open to everyone. The rest stay admin-only until their classes have real data. */
export const PUBLIC_PROSPECT_SPORTS: readonly ProspectSport[] = ["nfl"];
/** A prospect's page from a saved copy (10 min), so public traffic never rebuilds it per view. */
export async function prospectDetailCopy(id: string): Promise<ProspectDetail | null> {
  const { durableLab } = await import("./lab-cache.server");
  const v = await durableLab<{ d: ProspectDetail | null }>(`prospects:detail:v2:${id}`, 10 * 60_000, 6 * 3_600_000, async () => ({ d: await prospectDetail(id) }));
  return v.d;
}

/**
 * Rebuild the saved copies the screens read (peers, board, home) right after the data under
 * them changed, so a sync, a pool run, new stats or new reads show on the next open instead
 * of after the copy ages out.
 */
export async function refreshProspectCopies(sport: ProspectSport = "nfl") {
  const { draftYear } = await import("./real-mock");
  await import("./prospect-report.server").then((m) => m.peerContext(sport, draftYear(sport), true)).catch(() => undefined);
  await import("./prospect-report.server").then((m) => m.classGrades(sport, draftYear(sport), true)).catch(() => undefined);
  await prospectBoard(sport, undefined, true).catch(() => undefined);
  await prospectsHome(sport, true).catch(() => undefined);
}
