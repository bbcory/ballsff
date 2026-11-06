/**
 * Weekly import of nflverse play-by-play into season-to-date matchup context
 * (nfl_pbp_context), one row per "through week" so a past week can be
 * replayed without seeing the future. Source:
 * github.com/nflverse/nflverse-data releases, pbp/play_by_play_<season>.csv.gz
 */
import { canonicalTeamCode } from "./nfl-team-codes";
import type { DefenseAgg, OffenseAgg, PbpContext, ReceiverAgg } from "./projection-layers";
import { emptyKickAgg, KICK_RANGE_YARDLINE, type KickAgg } from "./kicker-streams";
import { emptyScoringAgg, emptyTeamAgg, xTdChance, type ScoringAgg, type TeamAgg } from "./team-context";

const BASE = "https://github.com/nflverse/nflverse-data/releases/download";
const COLS = [
  "game_id", "week", "season_type", "posteam", "defteam", "yardline_100", "play_type",
  "pass_location", "air_yards", "epa", "qb_hit", "pass_attempt", "sack", "receiver_player_id",
  "fixed_drive", "fixed_drive_result", "field_goal_result", "kick_distance", "extra_point_result",
  "rusher_player_id", "td_player_id", "td_team", "touchdown", "two_point_attempt", "success", "interception",
  "fumble_lost", "passing_yards", "rushing_yards", "home_team", "away_team", "total_home_score", "total_away_score",
] as const;
type Col = (typeof COLS)[number];

/** Split one CSV line, honouring quotes. */
function splitCsv(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i += 1) {
    const c = line[i];
    if (c === '"') {
      if (q && line[i + 1] === '"') { cur += '"'; i += 1; } else q = !q;
    } else if (c === "," && !q) { out.push(cur); cur = ""; } else cur += c;
  }
  out.push(cur);
  return out;
}

async function* lines(stream: ReadableStream<Uint8Array>) {
  const reader = (stream as unknown as ReadableStream<BufferSource>).pipeThrough(new DecompressionStream("gzip")).pipeThrough(new TextDecoderStream()).getReader();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += value;
    let i: number;
    while ((i = buf.indexOf("\n")) >= 0) {
      yield buf.slice(0, i);
      buf = buf.slice(i + 1);
    }
  }
  if (buf) yield buf;
}

const team = (t: string) => canonicalTeamCode(t) ?? t;
const num = (v: string | undefined) => (v === undefined || v === "" || v === "NA" ? null : Number(v));

export async function importPbpContext(season: number): Promise<{ plays: number; weeks: number }> {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const [res, playersCsv] = await Promise.all([
    fetch(`${BASE}/pbp/play_by_play_${season}.csv.gz`),
    fetch(`${BASE}/players/players.csv`).then((r) => r.text()),
  ]);
  if (!res.ok || !res.body) throw new Error(`play-by-play ${season}: ${res.status}`);

  // gsis → espn → our id.
  const pl = playersCsv.split("\n");
  const ph = splitCsv(pl[0] ?? "");
  const gi = ph.indexOf("gsis_id"), ei = ph.indexOf("espn_id");
  const espnByGsis = new Map<string, string>();
  for (const l of pl.slice(1)) {
    const r = splitCsv(l);
    if (r[gi] && r[ei]) espnByGsis.set(r[gi]!, r[ei]!);
  }
  const ours = new Map<string, string>();
  for (let page = 0; page < 10; page += 1) {
    const { data } = await db.from("nfl_players").select("id, espn_id").not("espn_id", "is", null).range(page * 1000, page * 1000 + 999);
    for (const r of data ?? []) if (r.espn_id) ours.set(String(r.espn_id), r.id);
    if ((data ?? []).length < 1000) break;
  }

  // Per-week aggregates.
  type WeekAgg = { defense: Map<string, DefenseAgg>; offense: Map<string, OffenseAgg>; receivers: Map<string, ReceiverAgg> };
  const weeks = new Map<number, WeekAgg>();
  const games = new Map<number, Set<string>>();
  let idx: Record<Col, number> | null = null;
  let plays = 0;
  // Kicking context: every drive, whether it reached field-goal range (a snap at
  // the opponent's 35 or closer) and how it ended; kicks by team.
  type Drive = { week: number; game: string; off: string; def: string; inRange: boolean; inRz: boolean; result: string; fga: boolean };
  const drives = new Map<string, Drive>();
  const kicks = new Map<string, { week: number; game: string; off: string; def: string; fga: number; fgm: number; xpa: number; xpm: number }>();
  // Team efficiency / defense context and player scoring chances, per week.
  const teamWeeks = new Map<number, { off: Map<string, TeamAgg>; def: Map<string, TeamAgg> }>();
  const teamCounted = new Set<string>();
  const teamSide = (week: number, side: "off" | "def", t: string, game: string) => {
    let tw = teamWeeks.get(week);
    if (!tw) teamWeeks.set(week, (tw = { off: new Map(), def: new Map() }));
    const a = tw[side].get(t) ?? emptyTeamAgg();
    if (!teamCounted.has(`${side}|${game}|${t}`)) { teamCounted.add(`${side}|${game}|${t}`); a.games += 1; }
    tw[side].set(t, a);
    return a;
  };
  const scoringWeeks = new Map<number, Map<string, ScoringAgg>>();
  const scoringSeen = new Set<string>();
  const finals = new Map<string, { week: number; home: string; away: string; hs: number; as: number }>();
  const defTds: { week: number; game: string; team: string }[] = [];
  for await (const line of lines(res.body)) {
    const row = splitCsv(line);
    if (!idx) {
      idx = Object.fromEntries(COLS.map((c) => [c, row.indexOf(c)])) as Record<Col, number>;
      continue;
    }
    const g = (c: Col) => row[idx![c]];
    if (g("season_type") !== "REG") continue;
    const type = g("play_type");
    const week = Number(g("week"));
    const off = team(g("posteam") ?? ""), def = team(g("defteam") ?? "");
    if (!week || !off || !def) continue;
    const gameId = `${g("game_id")}`;
    const hs = num(g("total_home_score")), aw = num(g("total_away_score"));
    if (hs !== null && aw !== null) {
      const f = finals.get(gameId) ?? { week, home: team(g("home_team") ?? ""), away: team(g("away_team") ?? ""), hs: 0, as: 0 };
      f.hs = Math.max(f.hs, hs); f.as = Math.max(f.as, aw);
      finals.set(gameId, f);
    }
    const tdTeam = team(g("td_team") ?? "");
    if (g("touchdown") === "1" && tdTeam && tdTeam !== "NA" && tdTeam !== off) defTds.push({ week, game: gameId, team: tdTeam });
    const driveNo = g("fixed_drive");
    const driveKey = driveNo && driveNo !== "NA" ? `${g("game_id")}|${off}|${driveNo}` : null;
    if (driveKey) {
      const d = drives.get(driveKey) ?? { week, game: `${g("game_id")}`, off, def, inRange: false, inRz: false, result: "", fga: false };
      const result = g("fixed_drive_result");
      if (!d.result && result && result !== "NA") d.result = result;
      if ((type === "pass" || type === "run") && (num(g("yardline_100")) ?? 100) <= KICK_RANGE_YARDLINE) d.inRange = true;
      if ((type === "pass" || type === "run") && (num(g("yardline_100")) ?? 100) <= 20) d.inRz = true;
      if (type === "field_goal") d.fga = true;
      drives.set(driveKey, d);
    }
    if (type === "field_goal" || type === "extra_point") {
      const kk = `${g("game_id")}|${off}`;
      const k = kicks.get(kk) ?? { week, game: `${g("game_id")}`, off, def, fga: 0, fgm: 0, xpa: 0, xpm: 0 };
      if (type === "field_goal") { k.fga += 1; if (g("field_goal_result") === "made") k.fgm += 1; }
      else { k.xpa += 1; if (g("extra_point_result") === "good") k.xpm += 1; }
      kicks.set(kk, k);
    }
    if (type !== "pass" && type !== "run") continue;
    plays += 1;
    {
      // Team efficiency (offense = what it did, defense = what it allowed / took away).
      const isSack = g("sack") === "1";
      const isPass = type === "pass" || isSack;
      const epa = num(g("epa")) ?? 0;
      const yards = (num(g("passing_yards")) ?? 0) + (num(g("rushing_yards")) ?? 0);
      for (const [side, t] of [["off", off], ["def", def]] as const) {
        const a = teamSide(week, side, t, gameId);
        a.plays += 1;
        if (isPass) { a.passPlays += 1; a.passEpa += epa; } else { a.runPlays += 1; a.runEpa += epa; }
        if (g("success") === "1") a.success += 1;
        if (isSack) a.sacks += 1;
        if (g("interception") === "1") a.ints += 1;
        if (g("fumble_lost") === "1") a.fumLost += 1;
        a.yds += yards;
      }
      // Player scoring chances: carries and targets, weighted by distance to the end zone.
      if (g("two_point_attempt") !== "1") {
        const kind = type === "run" ? "rush" : g("pass_attempt") === "1" && !isSack ? "target" : null;
        const pid = kind === "rush" ? g("rusher_player_id") : kind === "target" ? g("receiver_player_id") : null;
        const espnId = pid && pid !== "NA" ? espnByGsis.get(pid) : undefined;
        const ourId = espnId ? ours.get(espnId) : undefined;
        if (kind && ourId) {
          const yl = num(g("yardline_100")) ?? 100;
          let sw = scoringWeeks.get(week);
          if (!sw) scoringWeeks.set(week, (sw = new Map()));
          const a = sw.get(ourId) ?? emptyScoringAgg(off);
          a.team = off;
          if (!scoringSeen.has(`${gameId}|${ourId}`)) { scoringSeen.add(`${gameId}|${ourId}`); a.games += 1; }
          if (kind === "rush") a.carries += 1; else a.targets += 1;
          if (yl <= 20) a.rz += 1;
          if (kind === "rush" && yl <= 5) a.gl += 1;
          a.xTd += xTdChance(kind, yl);
          if (g("touchdown") === "1" && g("td_player_id") === pid) a.td += 1;
          sw.set(ourId, a);
        }
      }
    }
    let w = weeks.get(week);
    if (!w) weeks.set(week, (w = { defense: new Map(), offense: new Map(), receivers: new Map() }));
    const gameKey = `${g("game_id")}`;
    const seen = games.get(week) ?? new Set();
    games.set(week, seen);
    const d = w.defense.get(def) ?? { midTgt: 0, midEpa: 0, outTgt: 0, outEpa: 0, dropbacks: 0, pressures: 0, plays: 0, games: 0 };
    const o = w.offense.get(off) ?? { plays: 0, games: 0, dropbacks: 0, pressures: 0, targets: 0, air: 0, rzTargets: 0 };
    w.defense.set(def, d);
    w.offense.set(off, o);
    if (!seen.has(`${gameKey}|${off}`)) { seen.add(`${gameKey}|${off}`); o.games = 1; }
    if (!seen.has(`${gameKey}|d${def}`)) { seen.add(`${gameKey}|d${def}`); d.games = 1; }
    d.plays += 1;
    o.plays += 1;
    const dropback = g("pass_attempt") === "1" || g("sack") === "1";
    if (dropback) {
      const pressured = g("sack") === "1" || g("qb_hit") === "1";
      d.dropbacks += 1; o.dropbacks += 1;
      if (pressured) { d.pressures += 1; o.pressures += 1; }
    }
    const recv = g("receiver_player_id");
    const loc = g("pass_location");
    if (type === "pass" && recv && recv !== "NA") {
      const epa = num(g("epa")) ?? 0;
      const air = num(g("air_yards")) ?? 0;
      const rz = (num(g("yardline_100")) ?? 100) <= 20;
      const mid = loc === "middle";
      if (loc === "middle") { d.midTgt += 1; d.midEpa += epa; }
      else if (loc === "left" || loc === "right") { d.outTgt += 1; d.outEpa += epa; }
      o.targets += 1; o.air += air; if (rz) o.rzTargets += 1;
      const espn = espnByGsis.get(recv);
      const id = espn ? ours.get(espn) : undefined;
      if (id) {
        const r = w.receivers.get(id) ?? { team: off, targets: 0, midTargets: 0, air: 0, rzTargets: 0, games: 1 };
        r.targets += 1; r.air += air; if (mid) r.midTargets += 1; if (rz) r.rzTargets += 1; r.team = off;
        w.receivers.set(id, r);
      }
    }
  }

  // Kicking aggregates per week: offense keyed by the team with the ball, defense by the team allowing it.
  const kickWeeks = new Map<number, { off: Map<string, KickAgg>; def: Map<string, KickAgg> }>();
  const kickSide = (week: number) => {
    let k = kickWeeks.get(week);
    if (!k) kickWeeks.set(week, (k = { off: new Map(), def: new Map() }));
    return k;
  };
  const counted = new Set<string>();
  const bump = (week: number, game: string, off: string, def: string, f: (a: KickAgg) => void) => {
    const k = kickSide(week);
    for (const [side, t] of [["off", off], ["def", def]] as const) {
      const map = k[side];
      const a = map.get(t) ?? emptyKickAgg();
      if (!counted.has(`${side}|${game}|${t}`)) { counted.add(`${side}|${game}|${t}`); a.games += 1; }
      f(a);
      map.set(t, a);
    }
  };
  for (const d of drives.values()) {
    const td = d.result === "Touchdown";
    bump(d.week, d.game, d.off, d.def, (a) => {
      a.drives += 1;
      if (d.inRange) { a.rng += 1; if (td) a.rngTd += 1; if (d.fga) a.rngFga += 1; }
      else { if (td) a.outTd += 1; if (d.fga) a.outFga += 1; }
    });
  }
  for (const k of kicks.values()) bump(k.week, k.game, k.off, k.def, (a) => { a.fga += k.fga; a.fgm += k.fgm; a.xpa += k.xpa; a.xpm += k.xpm; });

  // Red-zone trips, final scores and defensive/return TDs into the team totals.
  for (const d of drives.values()) {
    if (!d.inRz) continue;
    const td = d.result === "Touchdown";
    for (const [side, t] of [["off", d.off], ["def", d.def]] as const) {
      const a = teamSide(d.week, side, t, d.game);
      a.rzTrips += 1; if (td) a.rzTd += 1;
    }
  }
  for (const [gameId, f] of finals) {
    if (!f.home || !f.away) continue;
    teamSide(f.week, "off", f.home, gameId).pts += f.hs;
    teamSide(f.week, "def", f.home, gameId).pts += f.as;
    teamSide(f.week, "off", f.away, gameId).pts += f.as;
    teamSide(f.week, "def", f.away, gameId).pts += f.hs;
  }
  for (const t of defTds) teamSide(t.week, "def", t.team, t.game).dtd += 1;

  // Season-to-date snapshots through each week.
  const total: PbpContext = { defense: {}, offense: {}, receivers: {}, kicking: { off: {}, def: {} }, teams: { off: {}, def: {} }, scoring: {} };
  const add = <T extends object>(into: Record<string, T>, from: Map<string, T>) => {
    for (const [k, v] of from) {
      const cur = (into[k] ?? {}) as Record<string, unknown>;
      for (const [f, x] of Object.entries(v)) cur[f] = typeof x === "number" ? Number(cur[f] ?? 0) + x : x;
      into[k] = cur as T;
    }
  };
  const rows: Array<{ season: number; through_week: number; data: never; updated_at: string }> = [];
  const now = new Date().toISOString();
  for (const wk of [...weeks.keys()].sort((a, b) => a - b)) {
    const w = weeks.get(wk)!;
    add(total.defense, w.defense);
    add(total.offense, w.offense);
    add(total.receivers, w.receivers);
    const kw = kickWeeks.get(wk);
    if (kw) { add(total.kicking!.off, kw.off); add(total.kicking!.def, kw.def); }
    const tw = teamWeeks.get(wk);
    if (tw) { add(total.teams!.off, tw.off); add(total.teams!.def, tw.def); }
    const sw = scoringWeeks.get(wk);
    if (sw) add(total.scoring!, sw);
    rows.push({ season, through_week: wk, data: JSON.parse(JSON.stringify(total)) as never, updated_at: now });
  }
  for (const r of rows) {
    const { error } = await db.from("nfl_pbp_context").upsert(r, { onConflict: "season,through_week" });
    if (error) throw new Error(error.message);
  }
  return { plays, weeks: rows.length };
}

/** Latest snapshot through `throughWeek` (or earlier), null if none. */
export async function loadPbpContext(season: number, throughWeek: number): Promise<PbpContext | null> {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data } = await db
    .from("nfl_pbp_context")
    .select("data")
    .eq("season", season)
    .lte("through_week", throughWeek)
    .order("through_week", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data?.data as unknown as PbpContext) ?? null;
}

/**
 * One-time catch-up: if this season's latest snapshot predates the kicking
 * and team/scoring fields, re-import so Kicker streams has drive data before the next Tuesday.
 * Cheap check on every call; the import itself runs at most once.
 */
export async function backfillKickingContext(season: number): Promise<"imported" | "current" | "none"> {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  // Read only the kicking field, not the whole snapshot.
  const { data } = await db.from("nfl_pbp_context").select("through_week, kicking:data->kicking, teams:data->teams").eq("season", season).order("through_week", { ascending: false }).limit(1).maybeSingle();
  if (!data) return "none";
  const have = data as { kicking?: unknown; teams?: unknown };
  if (have.kicking && have.teams) return "current";
  await importPbpContext(season);
  return "imported";
}
