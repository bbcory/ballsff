/**
 * QB splits I/O: imports nflverse weekly player game lines into nfl_game_lines
 * (current season + SPLIT_SEASONS_BACK before it) and assembles one player's
 * splits, his team's quarterbacks and their recorded offenses. Pure math lives
 * in qb-splits.ts. Never uses PFF data.
 */
import { DEFAULT_SCORING, type ScoringRules } from "./league-settings";
import { canonicalTeamCode } from "./nfl-team-codes";
import {
  SPLIT_SEASONS_BACK,
  espnByGsisFromCsv,
  parseWeeklyStats,
  playerQbSplits,
  qbOutlook,
  qbProfile,
  teamGameKey,
  teamGames,
  type GameLine,
  type PlayerSplits,
  type QbOutlook,
  type QbProfile,
  type QbRef,
  type QbSplit,
} from "./qb-splits";

const BASE = "https://github.com/nflverse/nflverse-data/releases/download";
const MARKER_KEY = "qb-splits:marker";
const CURRENT_MAX_AGE = 20 * 3600_000;
/** Stop starting new seasons after this long, so a run stays inside its lease. */
const RUN_BUDGET_MS = 60_000;
const UA = { "user-agent": "bb-sports-qb-splits" };

// The generated database types don't list this table yet.
async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

interface Marker {
  /** season → ISO time of its last import. */
  seasons: Record<string, string>;
}

async function readMarker(): Promise<Marker> {
  const { data } = await (await db()).from("lab_cache").select("payload").eq("key", MARKER_KEY).maybeSingle();
  const p = data?.payload as Marker | null;
  return p && typeof p === "object" && p.seasons ? p : { seasons: {} };
}

async function writeMarker(m: Marker) {
  await (await db()).from("lab_cache").upsert({ key: MARKER_KEY, payload: m, built_at: new Date().toISOString() }, { onConflict: "key" });
}

let playersMap: { at: number; map: Map<string, string> } | null = null;
async function espnMap() {
  if (playersMap && Date.now() - playersMap.at < 6 * 3600_000) return playersMap.map;
  const res = await fetch(`${BASE}/players/players.csv`, { headers: UA });
  if (!res.ok) throw new Error(`players.csv: ${res.status}`);
  playersMap = { at: Date.now(), map: espnByGsisFromCsv(await res.text()) };
  return playersMap.map;
}

/** Import (or refresh) one season. Returns rows written. */
export async function importGameLines(season: number): Promise<number> {
  const res = await fetch(`${BASE}/stats_player/stats_player_week_${season}.csv`, { headers: UA });
  if (res.status === 404) return 0;
  if (!res.ok) throw new Error(`weekly stats ${season}: ${res.status}`);
  const lines = parseWeeklyStats(await res.text(), await espnMap()).filter((l) => l.season === season);
  const now = new Date().toISOString();
  const rows = lines.map((l) => ({
    game_id: l.game,
    gsis_id: l.id,
    season: l.season,
    week: l.week,
    postseason: l.post,
    team: l.team,
    opponent: l.opp,
    team_game: teamGameKey(l),
    espn_id: l.espn,
    name: l.name,
    position: l.pos,
    stats: l.s,
    updated_at: now,
  }));
  const conn = await db();
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await conn.from("nfl_game_lines").upsert(rows.slice(i, i + 500), { onConflict: "game_id,gsis_id" });
    if (error) throw new Error(`nfl_game_lines ${season}: ${error.message}`);
  }
  return rows.length;
}

/**
 * Scheduled sync (every 10 minutes): refreshes the current season when its
 * copy is over 20 hours old, then loads every missing past season that fits in
 * the run's time budget — normally all of them on the first run. Seasons that
 * fell out of the window are deleted. Runs with nothing to do exit after two
 * small reads.
 */
export async function syncQbSplits(opts: { force?: boolean } = {}) {
  const { currentWeek } = await import("./lineup.server");
  const { season } = await currentWeek();
  const marker = await readMarker();
  const done: { season: number; rows: number }[] = [];
  const first = season - SPLIT_SEASONS_BACK;
  const missing = Array.from({ length: SPLIT_SEASONS_BACK }, (_, i) => season - 1 - i).filter((s) => !marker.seasons[String(s)]);
  const started = Date.now();
  const cur = marker.seasons[String(season)];
  // Current season first (it's what most screens need), then every missing past
  // season, newest first, as long as the run has time left.
  if (opts.force || !cur || Date.now() - Date.parse(cur) > CURRENT_MAX_AGE) {
    done.push({ season, rows: await importGameLines(season) });
    marker.seasons[String(season)] = new Date().toISOString();
    await writeMarker(marker);
  }
  let filled = 0;
  for (const past of missing) {
    if (Date.now() - started > RUN_BUDGET_MS) break;
    done.push({ season: past, rows: await importGameLines(past) });
    marker.seasons[String(past)] = new Date().toISOString();
    await writeMarker(marker);
    filled += 1;
  }
  const stale = Object.keys(marker.seasons).filter((k) => Number(k) < first);
  if (!done.length && !stale.length) return { season, imported: done, remaining: 0 };
  for (const k of stale) delete marker.seasons[k];
  await writeMarker(marker);
  if (stale.length) await (await db()).from("nfl_game_lines").delete().lt("season", first);
  rawCache.clear();
  return { season, imported: done, remaining: missing.length - filled };
}

/* --------------------------------- Reads --------------------------------- */

interface Row {
  game_id: string;
  gsis_id: string;
  season: number;
  week: number;
  postseason: boolean;
  team: string;
  opponent: string;
  espn_id: string | null;
  name: string;
  position: string;
  stats: Record<string, number> | null;
}
const COLS = "game_id, gsis_id, season, week, postseason, team, opponent, espn_id, name, position, stats";
const toLine = (r: Row): GameLine => ({ season: r.season, week: r.week, post: r.postseason, game: r.game_id, team: r.team, opp: r.opponent, id: r.gsis_id, espn: r.espn_id, name: r.name, pos: r.position, s: r.stats ?? {} });

async function pageRows(make: (conn: any) => any): Promise<Row[]> {
  const conn = await db();
  const out: Row[] = [];
  for (let page = 0; page < 20; page += 1) {
    const { data, error } = await make(conn).range(page * 1000, page * 1000 + 999);
    if (error) throw new Error(error.message);
    out.push(...((data ?? []) as Row[]));
    if ((data ?? []).length < 1000) break;
  }
  return out;
}

/** Every line from the given team-games, in parallel chunks. */
async function linesIn(teamGameKeys: string[], first: number, onlyQb = false): Promise<GameLine[]> {
  const keys = [...new Set(teamGameKeys)];
  const chunks: string[][] = [];
  for (let i = 0; i < keys.length; i += 70) chunks.push(keys.slice(i, i + 70));
  const out: GameLine[] = [];
  for (let i = 0; i < chunks.length; i += 4) {
    const batch = await Promise.all(
      chunks.slice(i, i + 4).map((c) =>
        pageRows((conn) => {
          let q = conn.from("nfl_game_lines").select(COLS).gte("season", first).in("team_game", c);
          if (onlyQb) q = q.eq("position", "QB");
          return q.order("game_id").order("gsis_id");
        }),
      ),
    );
    for (const rows of batch) out.push(...rows.map(toLine));
  }
  return out;
}

export interface TeamQb {
  playerId: string;
  name: string;
  espn: string | null;
  headshot: string | null;
  injury: string;
  rank: number | null;
  team: string;
}

export interface QbChoice {
  qb: QbRef;
  /** Our nfl_players id, when linked. */
  playerId: string | null;
  headshot: string | null;
  injury: string;
  /** On the player's team right now. */
  onTeam: boolean;
  /** Clean starts for the player's team this season. */
  startsNow: number;
  split: QbSplit | null;
  profile: QbProfile | null;
  outlook: QbOutlook | null;
  /** Picked by search, not on the team or in his history. */
  custom: boolean;
  /** His NFL team now, when known. */
  teamNow: string | null;
}

export interface QbSplitsView {
  player: { id: string; name: string; pos: string; team: string; espn: string | null };
  seasonFrom: number;
  seasonTo: number;
  /** False until the first import has run. */
  ready: boolean;
  splits: PlayerSplits | null;
  usual: QbRef | null;
  choices: QbChoice[];
  /** The selected/default QB's id in `choices`. */
  focus: string | null;
  /** When the player is a QB: his own starts and his targets. */
  self: QbProfile | null;
  updatedAt: string | null;
}

interface Raw {
  player: QbSplitsView["player"];
  seasonFrom: number;
  seasonTo: number;
  ready: boolean;
  updatedAt: string | null;
  own: GameLine[];
  teamQbs: TeamQb[];
  /** gsis ids of QBs on his team now, by our player id. */
  teamQbGsis: Record<string, string>;
  custom: (TeamQb & { gsis: string | null }) | null;
  /** Our player rows for QBs in his history, by ESPN id. */
  known: Record<string, TeamQb>;
  /** All lines from his games and every candidate QB's starts. */
  lines: GameLine[];
}

const rawCache = new Map<string, { at: number; raw: Raw }>();
const RAW_TTL = 30 * 60_000;

async function loadRaw(playerId: string, customQbId: string | null): Promise<Raw | null> {
  const key = `${playerId}:${customQbId ?? ""}`;
  const hit = rawCache.get(key);
  if (hit && Date.now() - hit.at < RAW_TTL) return hit.raw;
  const conn = await db();
  const { currentWeek } = await import("./lineup.server");
  const [{ season }, marker, { data: p }] = await Promise.all([
    currentWeek(),
    readMarker(),
    conn.from("nfl_players").select("id, full_name, position, nfl_team, espn_id").eq("id", playerId).maybeSingle(),
  ]);
  if (!p) return null;
  const first = season - SPLIT_SEASONS_BACK;
  const team = canonicalTeamCode(p.nfl_team as string);
  const player = { id: p.id as string, name: p.full_name as string, pos: p.position as string, team, espn: (p.espn_id as string | null) ?? null };
  const ready = Object.keys(marker.seasons).length > 0;
  const stamps = Object.values(marker.seasons).sort();
  const base: Raw = { player, seasonFrom: first, seasonTo: season, ready, updatedAt: stamps[stamps.length - 1] ?? null, own: [], teamQbs: [], teamQbGsis: {}, custom: null, known: {}, lines: [] };
  if (!player.espn || !ready) return base;

  // His lines, his team's QBs now, and the searched QB.
  const [ownRows, { data: qbRows }, customRow] = await Promise.all([
    pageRows((c) => c.from("nfl_game_lines").select(COLS).eq("espn_id", player.espn).gte("season", first).order("season").order("week")),
    team
      ? conn.from("nfl_players").select("id, full_name, espn_id, headshot_url, injury_status, ppr_rank, nfl_team").eq("position", "QB").eq("nfl_team", p.nfl_team).eq("is_active", true).limit(8)
      : Promise.resolve({ data: [] }),
    customQbId ? conn.from("nfl_players").select("id, full_name, espn_id, headshot_url, injury_status, ppr_rank, nfl_team, position").eq("id", customQbId).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const toQb = (r: any): TeamQb => ({ playerId: r.id, name: r.full_name, espn: r.espn_id ?? null, headshot: r.headshot_url ?? null, injury: r.injury_status ?? "", rank: r.ppr_rank ?? null, team: canonicalTeamCode(r.nfl_team ?? "") });
  const teamQbs = ((qbRows ?? []) as any[]).filter((r) => r.id !== player.id).map(toQb);
  const own = ownRows.map(toLine);
  const custom = customRow?.data && customRow.data.position === "QB" && customRow.data.id !== player.id ? toQb(customRow.data) : null;

  // QB espn → gsis via their own QB lines.
  const espns = [...new Set([...teamQbs, ...(custom ? [custom] : [])].map((q) => q.espn).filter((e): e is string => Boolean(e)))];
  const qbOwn = espns.length
    ? (await pageRows((c) => c.from("nfl_game_lines").select(COLS).in("espn_id", espns).eq("position", "QB").gte("season", first).order("game_id"))).map(toLine)
    : [];
  const gsisByEspn = new Map(qbOwn.map((l) => [l.espn ?? "", l.id]));

  // Who threw in his games — then every candidate QB's starts in full.
  const ownQbLines = await linesIn(own.map(teamGameKey), first, true);
  const firstPass = teamGames([...ownQbLines, ...qbOwn]);
  const candidates = new Set<string>();
  const sp = playerQbSplits(own, firstPass, DEFAULT_SCORING);
  if (player.pos === "QB" && own[0]) candidates.add(own[0].id);
  if (sp.usual) candidates.add(sp.usual);
  for (const s of sp.splits.slice(0, 6)) candidates.add(s.qb.id);
  for (const l of qbOwn) candidates.add(l.id);
  const startKeys = [...firstPass.values()].filter((g) => g.primary && candidates.has(g.primary.id)).map((g) => g.key);
  // QB lines from his games only cover games he was in; add every start of the candidates.
  const candidateRows = candidates.size
    ? (await pageRows((c) => c.from("nfl_game_lines").select("team_game").in("gsis_id", [...candidates]).eq("position", "QB").gte("season", first).order("team_game"))) as unknown as { team_game: string }[]
    : [];
  const historyEspns = [...new Set(sp.splits.map((s) => s.qb.espn).filter((e): e is string => Boolean(e) && !espns.includes(e!)))];
  const [lines, { data: knownRows }] = await Promise.all([
    linesIn([...startKeys, ...candidateRows.map((r) => r.team_game), ...own.map(teamGameKey)], first),
    historyEspns.length
      ? conn.from("nfl_players").select("id, full_name, espn_id, headshot_url, injury_status, ppr_rank, nfl_team").in("espn_id", historyEspns).eq("position", "QB")
      : Promise.resolve({ data: [] }),
  ]);
  const known: Record<string, TeamQb> = {};
  for (const r of (knownRows ?? []) as any[]) if (r.espn_id) known[r.espn_id as string] = toQb(r);

  const teamQbGsis: Record<string, string> = {};
  for (const q of teamQbs) {
    const g = q.espn ? gsisByEspn.get(q.espn) : undefined;
    if (g) teamQbGsis[q.playerId] = g;
  }
  const raw: Raw = { ...base, own, teamQbs, teamQbGsis, known, custom: custom ? { ...custom, gsis: custom.espn ? gsisByEspn.get(custom.espn) ?? null : null } : null, lines };
  rawCache.set(key, { at: Date.now(), raw });
  if (rawCache.size > 200) rawCache.delete(rawCache.keys().next().value as string);
  return raw;
}

/** Everything the QB splits panel shows, scored with the given rules. */
export async function getQbSplitsView(playerId: string, rules: ScoringRules, customQbId: string | null): Promise<QbSplitsView | null> {
  const raw = await loadRaw(playerId, customQbId);
  if (!raw) return null;
  const view: QbSplitsView = { player: raw.player, seasonFrom: raw.seasonFrom, seasonTo: raw.seasonTo, ready: raw.ready, splits: null, usual: null, choices: [], focus: null, self: null, updatedAt: raw.updatedAt };
  if (!raw.own.length) return view;
  const games = teamGames(raw.lines);
  const splits = playerQbSplits(raw.own, games, rules);
  view.splits = splits;
  const profiles = new Map<string, QbProfile | null>();
  const profile = (gsis: string) => {
    if (!profiles.has(gsis)) profiles.set(gsis, qbProfile(gsis, games, raw.lines, rules));
    return profiles.get(gsis) ?? null;
  };
  if (raw.player.pos === "QB") {
    view.self = profile(raw.own[0]!.id);
    return view;
  }
  const usualSplit = splits.splits.find((s) => s.qb.id === splits.usual) ?? null;
  view.usual = usualSplit?.qb ?? null;
  const usualProfile = usualSplit ? profile(usualSplit.qb.id) : null;
  const outlook = (gsis: string, split: QbSplit | null) => {
    const next = profile(gsis);
    if (!usualSplit || !usualProfile || !next || gsis === usualSplit.qb.id) return null;
    // Enough games together already: the real split is the answer.
    if (split && split.games >= 6) return null;
    return qbOutlook(usualSplit, splits.pos, usualProfile, next, rules);
  };
  const season = raw.seasonTo;
  const startsNow = (gsis: string | null) =>
    gsis ? [...games.values()].filter((g) => g.clean && g.primary?.id === gsis && g.team === raw.player.team && g.season === season).length : 0;

  const seen = new Set<string>();
  const choices: QbChoice[] = [];
  // 1. His team's QBs now (the starter and the backups), most starts this season first.
  const team = raw.teamQbs
    .map((q) => ({ q, gsis: raw.teamQbGsis[q.playerId] ?? null }))
    .map((x) => ({ ...x, starts: startsNow(x.gsis) }))
    .sort((a, b) => b.starts - a.starts || (a.q.rank ?? 9999) - (b.q.rank ?? 9999));
  for (const { q, gsis, starts } of team) {
    const split = gsis ? splits.splits.find((s) => s.qb.id === gsis) ?? null : null;
    const id = gsis ?? `p:${q.playerId}`;
    seen.add(id);
    choices.push({
      qb: split?.qb ?? { id, espn: q.espn, name: q.name },
      playerId: q.playerId,
      headshot: q.headshot,
      injury: q.injury,
      onTeam: true,
      startsNow: starts,
      split,
      profile: gsis ? profile(gsis) : null,
      outlook: gsis ? outlook(gsis, split) : null,
      custom: false,
      teamNow: raw.player.team,
    });
  }
  // 2. Every other QB he has played with.
  for (const s of splits.splits) {
    if (seen.has(s.qb.id)) continue;
    seen.add(s.qb.id);
    const k = s.qb.espn ? raw.known[s.qb.espn] : undefined;
    choices.push({ qb: s.qb, playerId: k?.playerId ?? null, headshot: k?.headshot ?? null, injury: k?.injury ?? "", onTeam: false, startsNow: 0, split: s, profile: profile(s.qb.id), outlook: outlook(s.qb.id, s), custom: false, teamNow: k?.team || null });
  }
  // 3. A QB picked by search.
  if (raw.custom) {
    const gsis = raw.custom.gsis;
    const id = gsis ?? `p:${raw.custom.playerId}`;
    const existing = choices.find((c) => c.qb.id === id || c.playerId === raw.custom!.playerId);
    if (existing) view.focus = existing.qb.id;
    else {
      const split = gsis ? splits.splits.find((s) => s.qb.id === gsis) ?? null : null;
      choices.push({ qb: { id, espn: raw.custom.espn, name: raw.custom.name }, playerId: raw.custom.playerId, headshot: raw.custom.headshot, injury: raw.custom.injury, onTeam: false, startsNow: 0, split, profile: gsis ? profile(gsis) : null, outlook: gsis ? outlook(gsis, split) : null, custom: true, teamNow: raw.custom.team || null });
      view.focus = id;
    }
  }
  view.choices = choices;
  if (!view.focus) {
    // Default: the first healthy QB on his team who isn't the usual starter (the "if he gets hurt" case), else the usual QB.
    const out = (inj: string) => /^(out|ir|injured reserve|pup|nfi|suspended)/i.test(inj.trim());
    const backup = choices.find((c) => c.onTeam && c.qb.id !== view.usual?.id && !out(c.injury)) ?? choices.find((c) => c.onTeam && c.qb.id !== view.usual?.id);
    view.focus = backup?.qb.id ?? view.usual?.id ?? choices[0]?.qb.id ?? null;
  }
  return view;
}

export interface TeamStarter { gsis: string; espn: string | null; name: string; week: number }

/**
 * Who took the dropbacks in each team's most recent game this season (from the
 * same game lines as the splits), plus gsis ids for the given ESPN ids. Used by
 * the projection engine to spot a new starter.
 */
export async function lastTeamStarters(season: number, teams: string[], espnIds: string[]): Promise<{ starters: Map<string, TeamStarter>; gsisByEspn: Map<string, string> }> {
  const wanted = new Set(teams.map((t) => canonicalTeamCode(t) ?? t));
  const rows = wanted.size
    ? await pageRows((c) => c.from("nfl_game_lines").select(COLS).eq("season", season).eq("position", "QB").in("team", [...wanted]).order("game_id").order("gsis_id"))
    : [];
  const starters = new Map<string, TeamStarter>();
  for (const g of teamGames(rows.map(toLine)).values()) {
    if (!g.primary) continue;
    const prev = starters.get(g.team);
    if (!prev || g.week > prev.week) starters.set(g.team, { gsis: g.primary.id, espn: g.primary.espn, name: g.primary.name, week: g.week });
  }
  const gsisByEspn = new Map<string, string>();
  const ids = [...new Set(espnIds.filter(Boolean))];
  if (ids.length) {
    const qbRows = await pageRows((c) => c.from("nfl_game_lines").select("gsis_id, espn_id").in("espn_id", ids).eq("position", "QB").order("game_id"));
    for (const r of qbRows) if (r.espn_id) gsisByEspn.set(r.espn_id, r.gsis_id);
  }
  return { starters, gsisByEspn };
}
