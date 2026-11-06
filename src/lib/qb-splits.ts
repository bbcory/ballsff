/**
 * QB splits: how a pass catcher or back produced with each quarterback, what a
 * quarterback's offenses looked like, and a labeled outlook for a QB he has
 * rarely or never played with.
 *
 * Source: nflverse weekly player game lines (stats_player_week_<season>.csv),
 * matched by gsis id → ESPN id, never by names. A game belongs to a QB only
 * when he took at least CLEAN_SHARE of the team's dropbacks (attempts + sacks);
 * games split between QBs are kept apart as "mixed" and never credited to one.
 *
 * The outlook is an observational estimate built from both QBs' recorded
 * offenses, pulled toward "no change" for small samples. It is never fed into
 * projections. Pure: no I/O.
 */
import type { ScoringRules } from "./league-settings";
import { scoreProjection, scoreStatLine, type StatLine } from "./scoring";
import { canonicalTeamCode } from "./nfl-team-codes";

/** Share of the team's dropbacks a QB needs for the game to count as his. */
export const CLEAN_SHARE = 0.75;
/** Seasons kept: the current one plus this many before it. */
export const SPLIT_SEASONS_BACK = 4;
export const SKILL_POSITIONS = ["QB", "RB", "WR", "TE", "FB"] as const;

export interface GameLine {
  season: number;
  week: number;
  post: boolean;
  game: string;
  team: string;
  opp: string;
  /** nflverse gsis id. */
  id: string;
  espn: string | null;
  name: string;
  pos: string;
  s: StatLine;
}

export type Sample = "tiny" | "small" | "solid";
export const sampleOf = (games: number): Sample => (games < 3 ? "tiny" : games < 6 ? "small" : "solid");

/* ------------------------------- CSV import ------------------------------- */

/** nflverse column → our stat key (keys match the app's stats_json where they exist). */
const STAT_COLUMNS: [string, string][] = [
  ["pass_att", "attempts"],
  ["pass_cmp", "completions"],
  ["pass_yd", "passing_yards"],
  ["pass_td", "passing_tds"],
  ["pass_int", "passing_interceptions"],
  ["pass_fd", "passing_first_downs"],
  ["pass_2pt", "passing_2pt_conversions"],
  ["pass_air", "passing_air_yards"],
  ["pass_epa", "passing_epa"],
  ["sacked", "sacks_suffered"],
  ["rush_att", "carries"],
  ["rush_yd", "rushing_yards"],
  ["rush_td", "rushing_tds"],
  ["rush_fd", "rushing_first_downs"],
  ["rush_2pt", "rushing_2pt_conversions"],
  ["rush_epa", "rushing_epa"],
  ["rec_tgt", "targets"],
  ["rec", "receptions"],
  ["rec_yd", "receiving_yards"],
  ["rec_td", "receiving_tds"],
  ["rec_fd", "receiving_first_downs"],
  ["rec_2pt", "receiving_2pt_conversions"],
  ["rec_air", "receiving_air_yards"],
  ["rec_yac", "receiving_yards_after_catch"],
  ["rec_epa", "receiving_epa"],
  ["tgt_share", "target_share"],
  ["air_share", "air_yards_share"],
  ["st_td", "special_teams_tds"],
  ["kr_yd", "kickoff_return_yards"],
  ["pr_yd", "punt_return_yards"],
  ["fum", "fumbles_total"],
];
const FUMBLES_LOST = ["sack_fumbles_lost", "rushing_fumbles_lost", "receiving_fumbles_lost"];

/** Split one CSV line, honouring quotes. */
export function splitCsv(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i += 1) {
    const c = line[i];
    if (c === '"') {
      if (q && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else q = !q;
    } else if (c === "," && !q) {
      out.push(cur);
      cur = "";
    } else cur += c;
  }
  out.push(cur);
  return out;
}

const num = (v: string | undefined) => {
  if (v === undefined || v === "" || v === "NA") return 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/** gsis id → ESPN id from nflverse players.csv. */
export function espnByGsisFromCsv(csv: string): Map<string, string> {
  const lines = csv.split("\n");
  const head = splitCsv((lines[0] ?? "").replace(/\r$/, ""));
  const gi = head.indexOf("gsis_id");
  const ei = head.indexOf("espn_id");
  const out = new Map<string, string>();
  if (gi < 0 || ei < 0) return out;
  for (const l of lines.slice(1)) {
    if (!l) continue;
    const r = splitCsv(l.replace(/\r$/, ""));
    const g = r[gi], e = r[ei];
    if (g && e && e !== "NA") out.set(g, e.replace(/\.0$/, ""));
  }
  return out;
}

/** Offensive skill-player game lines (regular season + playoffs) from one season file. */
export function parseWeeklyStats(csv: string, espnByGsis: Map<string, string>): GameLine[] {
  const lines = csv.split("\n");
  const head = splitCsv((lines[0] ?? "").replace(/\r$/, ""));
  const at = (c: string) => head.indexOf(c);
  const idx = {
    id: at("player_id"),
    name: at("player_display_name"),
    pos: at("position"),
    season: at("season"),
    week: at("week"),
    type: at("season_type"),
    game: at("game_id"),
    team: at("team"),
    opp: at("opponent_team"),
  };
  if (Object.values(idx).some((i) => i < 0)) throw new Error("weekly stats: unexpected columns");
  const statIdx = STAT_COLUMNS.map(([key, col]) => [key, at(col)] as const).filter(([, i]) => i >= 0);
  const lostIdx = FUMBLES_LOST.map(at).filter((i) => i >= 0);
  const skill = new Set<string>(SKILL_POSITIONS);
  const out: GameLine[] = [];
  for (const raw of lines.slice(1)) {
    if (!raw) continue;
    const r = splitCsv(raw.replace(/\r$/, ""));
    const pos = r[idx.pos] ?? "";
    const type = r[idx.type] ?? "";
    if (!skill.has(pos) || (type !== "REG" && type !== "POST")) continue;
    const id = r[idx.id] ?? "";
    const game = r[idx.game] ?? "";
    if (!id || !game) continue;
    const s: StatLine = {};
    for (const [key, i] of statIdx) {
      const v = num(r[i]);
      if (v !== 0) s[key] = Math.round(v * 1000) / 1000;
    }
    const lost = lostIdx.reduce((sum, i) => sum + num(r[i]), 0);
    if (lost) s["fum_lost"] = lost;
    if (!Object.keys(s).length) continue;
    out.push({
      season: num(r[idx.season]),
      week: num(r[idx.week]),
      post: type === "POST",
      game,
      team: canonicalTeamCode(r[idx.team]),
      opp: canonicalTeamCode(r[idx.opp]),
      id,
      espn: espnByGsis.get(id) ?? null,
      name: r[idx.name] ?? "",
      pos: pos === "FB" ? "RB" : pos,
      s,
    });
  }
  return out;
}

/* ---------------------------- Who threw it ---------------------------- */

export const teamGameKey = (l: { game: string; team: string }) => `${l.game}|${l.team}`;
const n = (s: StatLine, k: string) => {
  const v = s[k];
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
};
const lastName = (name: string) => name.split(" ").filter((p) => !/^(jr\.?|sr\.?|ii|iii|iv|v)$/i.test(p)).slice(-1)[0] ?? name;

export interface QbRef {
  id: string;
  espn: string | null;
  name: string;
}
export interface QbTake extends QbRef {
  att: number;
  /** Dropbacks: attempts + sacks taken. */
  db: number;
}
export interface TeamGame {
  key: string;
  season: number;
  week: number;
  post: boolean;
  team: string;
  opp: string;
  qbs: QbTake[];
  primary: QbTake | null;
  /** The primary QB's share of team dropbacks (0–1). */
  share: number;
  clean: boolean;
  /** Team pass attempts by quarterbacks. */
  passAtt: number;
}

/** One entry per team-game from the quarterbacks' own lines. */
export function teamGames(lines: GameLine[]): Map<string, TeamGame> {
  const out = new Map<string, TeamGame>();
  for (const l of lines) {
    if (l.pos !== "QB") continue;
    const db = n(l.s, "pass_att") + n(l.s, "sacked");
    if (db <= 0) continue;
    const key = teamGameKey(l);
    const g = out.get(key) ?? { key, season: l.season, week: l.week, post: l.post, team: l.team, opp: l.opp, qbs: [], primary: null, share: 0, clean: false, passAtt: 0 };
    if (g.qbs.some((q) => q.id === l.id)) continue;
    g.qbs.push({ id: l.id, espn: l.espn, name: l.name, att: n(l.s, "pass_att"), db });
    out.set(key, g);
  }
  for (const g of out.values()) {
    g.qbs.sort((a, b) => b.db - a.db || b.att - a.att);
    const total = g.qbs.reduce((s, q) => s + q.db, 0);
    g.primary = g.qbs[0] ?? null;
    g.share = g.primary && total > 0 ? g.primary.db / total : 0;
    g.clean = g.share >= CLEAN_SHARE;
    g.passAtt = g.qbs.reduce((s, q) => s + q.att, 0);
  }
  return out;
}

const qbNote = (g: TeamGame) => g.qbs.map((q) => `${lastName(q.name)} ${q.att} att`).join(", ");

/* ------------------------------ Player splits ------------------------------ */

export interface SplitGame {
  season: number;
  week: number;
  post: boolean;
  team: string;
  opp: string;
  pts: number;
  s: StatLine;
  /** "Burrow 13 att, Browning 32 att". */
  qbs: string;
  teamAtt: number;
}

export interface SplitSummary {
  games: number;
  pts: number;
  tgt: number;
  rec: number;
  recYd: number;
  recTd: number;
  car: number;
  rushYd: number;
  rushTd: number;
  passYd: number;
  passTd: number;
  /** Targets ÷ team QB attempts in those games. */
  tgtShare: number | null;
  catchRate: number | null;
  ydsPerTgt: number | null;
  teamAtt: number;
  /** Share of games ≥ 1.5× (boom) or ≤ 0.5× (bust) his overall average. */
  boom: number;
  bust: number;
  best: number;
  worst: number;
}

export interface QbSplit {
  qb: QbRef;
  games: number;
  seasons: number[];
  teams: string[];
  sample: Sample;
  sum: SplitSummary;
  /** Newest first. */
  log: SplitGame[];
}

export interface PlayerSplits {
  pos: string;
  /** All games with a known passer (clean + mixed). */
  overall: SplitSummary | null;
  /** Most games, newest first. */
  splits: QbSplit[];
  /** Games split between QBs, newest first. */
  mixed: SplitGame[];
  /** The QB he has played with most in his latest season. */
  usual: string | null;
}

const r1 = (x: number) => Math.round(x * 10) / 10;
const r2 = (x: number) => Math.round(x * 100) / 100;
const newestFirst = (a: { season: number; week: number }, b: { season: number; week: number }) => b.season - a.season || b.week - a.week;

export function summarize(games: SplitGame[], baseline: number): SplitSummary | null {
  if (!games.length) return null;
  const c = games.length;
  const tot = (k: string) => games.reduce((s, g) => s + n(g.s, k), 0);
  const tgt = tot("rec_tgt"), rec = tot("rec"), recYd = tot("rec_yd");
  const teamAtt = games.reduce((s, g) => s + g.teamAtt, 0);
  const pts = games.map((g) => g.pts);
  return {
    games: c,
    pts: r1(pts.reduce((a, b) => a + b, 0) / c),
    tgt: r1(tgt / c),
    rec: r1(rec / c),
    recYd: r1(recYd / c),
    recTd: r2(tot("rec_td") / c),
    car: r1(tot("rush_att") / c),
    rushYd: r1(tot("rush_yd") / c),
    rushTd: r2(tot("rush_td") / c),
    passYd: r1(tot("pass_yd") / c),
    passTd: r2(tot("pass_td") / c),
    tgtShare: teamAtt > 0 && tgt > 0 ? r2(tgt / teamAtt) : null,
    catchRate: tgt > 0 ? r2(rec / tgt) : null,
    ydsPerTgt: tgt > 0 ? r1(recYd / tgt) : null,
    teamAtt: r1(teamAtt / c),
    boom: baseline > 0 ? r2(pts.filter((p) => p >= baseline * 1.5).length / c) : 0,
    bust: baseline > 0 ? r2(pts.filter((p) => p <= baseline * 0.5).length / c) : 0,
    best: r1(Math.max(...pts)),
    worst: r1(Math.min(...pts)),
  };
}

/** A player's production split by the quarterback who took the team's dropbacks. */
export function playerQbSplits(lines: GameLine[], games: Map<string, TeamGame>, rules: ScoringRules): PlayerSplits {
  const own = [...lines].sort(newestFirst);
  const pos = own[0]?.pos ?? "";
  const byQb = new Map<string, { qb: QbRef; log: SplitGame[] }>();
  const mixed: SplitGame[] = [];
  const all: SplitGame[] = [];
  for (const l of own) {
    const g = games.get(teamGameKey(l));
    if (!g?.primary) continue;
    const row: SplitGame = { season: l.season, week: l.week, post: l.post, team: l.team, opp: l.opp, pts: r1(scoreStatLine(l.s, l.pos, rules)), s: l.s, qbs: qbNote(g), teamAtt: g.passAtt };
    all.push(row);
    if (!g.clean) {
      mixed.push(row);
      continue;
    }
    // A QB's own games are his split with himself — skip.
    if (g.primary.id === l.id) continue;
    const e = byQb.get(g.primary.id) ?? { qb: { id: g.primary.id, espn: g.primary.espn, name: g.primary.name }, log: [] };
    e.log.push(row);
    byQb.set(g.primary.id, e);
  }
  const baseline = all.length ? all.reduce((s, g) => s + g.pts, 0) / all.length : 0;
  const splits: QbSplit[] = [...byQb.values()].map(({ qb, log }) => ({
    qb,
    games: log.length,
    seasons: [...new Set(log.map((g) => g.season))].sort((a, b) => b - a),
    teams: [...new Set(log.map((g) => g.team))],
    sample: sampleOf(log.length),
    sum: summarize(log, baseline)!,
    log,
  }));
  splits.sort((a, b) => b.games - a.games || newestFirst(a.log[0]!, b.log[0]!));
  return { pos, overall: summarize(all, baseline), splits, mixed, usual: usualQb(splits, own[0]?.team ?? "") };
}

/**
 * The QB he usually plays with: clean games on his latest team, this season
 * counted double and older seasons fading, so a three-week fill-in doesn't
 * replace the regular starter.
 */
export function usualQb(splits: QbSplit[], team: string): string | null {
  const latest = Math.max(0, ...splits.flatMap((s) => s.seasons));
  let usual: string | null = null;
  let best = 0;
  for (const s of splits) {
    const w = s.log.filter((g) => g.team === team).reduce((sum, g) => sum + (g.season === latest ? 2 : g.season === latest - 1 ? 1 : 0.25), 0);
    if (w > best) {
      best = w;
      usual = s.qb.id;
    }
  }
  return usual;
}

/* ------------------------------- QB profiles ------------------------------- */

export type RolePos = "WR" | "TE" | "RB";
export const rolePos = (pos: string): RolePos | null => (pos === "WR" || pos === "TE" ? pos : pos === "RB" || pos === "FB" ? "RB" : null);

export interface PosRates {
  /** Targets to the position per game. */
  tgt: number;
  catchRate: number;
  ydsPerRec: number;
  tdPerTgt: number;
}

export interface RoleLeader {
  id: string;
  espn: string | null;
  name: string;
  pos: string;
  team: string;
  season: number;
  games: number;
  tgt: number;
  rec: number;
  recYd: number;
  car: number;
  pts: number;
}

export interface RoleAvg {
  role: string;
  games: number;
  pts: number;
  tgt: number;
  names: string[];
}

export interface QbStint {
  team: string;
  season: number;
  games: number;
  /** Top three targets in his starts, by targets. */
  leaders: RoleLeader[];
}

export interface QbProfile {
  qb: QbRef;
  /** Clean starts on record. */
  games: number;
  sample: Sample;
  seasons: number[];
  stints: QbStint[];
  passAtt: number;
  cmpPct: number | null;
  ydsPerAtt: number | null;
  tdRate: number | null;
  intRate: number | null;
  sacks: number;
  epaPerDb: number | null;
  passYd: number;
  passTd: number;
  rushYd: number;
  /** His own fantasy points per start. */
  pts: number;
  byPos: Partial<Record<RolePos, PosRates>>;
  /** What his WR1/WR2/TE1/RB1 (by targets within each stint) averaged per game. */
  roles: RoleAvg[];
}

/**
 * A quarterback's recorded offenses: every clean start, the team's passing
 * game in those starts, and what his top targets did. `lines` must include
 * every skill line of the team-games he started (plus his own lines).
 */
export function qbProfile(qbId: string, games: Map<string, TeamGame>, lines: GameLine[], rules: ScoringRules): QbProfile | null {
  const starts = [...games.values()].filter((g) => g.clean && g.primary?.id === qbId);
  if (!starts.length) return null;
  const keys = new Set(starts.map((g) => g.key));
  const inStarts = lines.filter((l) => keys.has(teamGameKey(l)));
  const own = inStarts.filter((l) => l.id === qbId);
  const ref = starts[0]!.primary!;
  const c = starts.length;
  const tot = (rows: GameLine[], k: string) => rows.reduce((s, l) => s + n(l.s, k), 0);
  const att = tot(own, "pass_att"), cmp = tot(own, "pass_cmp"), sacks = tot(own, "sacked");
  const epa = own.filter((l) => l.s["pass_epa"] !== undefined);
  const byPos: Partial<Record<RolePos, PosRates>> = {};
  for (const p of ["WR", "TE", "RB"] as const) {
    const rows = inStarts.filter((l) => rolePos(l.pos) === p);
    const tgt = tot(rows, "rec_tgt"), rec = tot(rows, "rec");
    if (tgt < 10 || rec < 5) continue;
    byPos[p] = { tgt: r1(tgt / c), catchRate: r2(rec / tgt), ydsPerRec: r1(tot(rows, "rec_yd") / rec), tdPerTgt: Math.round((tot(rows, "rec_td") / tgt) * 1000) / 1000 };
  }
  // Stints: one per team-season.
  const stintMap = new Map<string, TeamGame[]>();
  for (const g of starts) {
    const k = `${g.season}|${g.team}`;
    stintMap.set(k, [...(stintMap.get(k) ?? []), g]);
  }
  const roleBuckets = new Map<string, { pts: number; tgt: number; games: number; names: Set<string> }>();
  const stints: QbStint[] = [...stintMap.values()]
    .map((gs) => {
      const sk = new Set(gs.map((g) => g.key));
      const rows = inStarts.filter((l) => sk.has(teamGameKey(l)) && l.id !== qbId && rolePos(l.pos));
      const per = new Map<string, GameLine[]>();
      for (const l of rows) per.set(l.id, [...(per.get(l.id) ?? []), l]);
      const leaders: RoleLeader[] = [...per.values()].map((ls) => {
        const f = ls[0]!;
        return {
          id: f.id,
          espn: f.espn,
          name: f.name,
          pos: f.pos,
          team: f.team,
          season: f.season,
          games: ls.length,
          tgt: tot(ls, "rec_tgt"),
          rec: tot(ls, "rec"),
          recYd: tot(ls, "rec_yd"),
          car: tot(ls, "rush_att"),
          pts: r1(ls.reduce((s, l) => s + scoreStatLine(l.s, l.pos, rules), 0) / ls.length),
        };
      });
      // Role order inside the stint: targets for WR/TE, touches for RB.
      for (const p of ["WR", "TE", "RB"] as const) {
        const ranked = leaders
          .filter((x) => rolePos(x.pos) === p)
          .sort((a, b) => (p === "RB" ? b.car + b.tgt - (a.car + a.tgt) : b.tgt - a.tgt));
        const count = p === "WR" ? 2 : 1;
        ranked.slice(0, count).forEach((x, i) => {
          const role = `${p}${i + 1}`;
          const b = roleBuckets.get(role) ?? { pts: 0, tgt: 0, games: 0, names: new Set<string>() };
          b.pts += x.pts * x.games;
          b.tgt += x.tgt;
          b.games += x.games;
          b.names.add(x.name);
          roleBuckets.set(role, b);
        });
      }
      const top = [...leaders].sort((a, b) => b.tgt - a.tgt).slice(0, 3).map((x) => ({ ...x, tgt: r1(x.tgt / x.games), rec: r1(x.rec / x.games), recYd: r1(x.recYd / x.games), car: r1(x.car / x.games) }));
      return { team: gs[0]!.team, season: gs[0]!.season, games: gs.length, leaders: top };
    })
    .sort((a, b) => b.season - a.season || b.games - a.games);
  const roles: RoleAvg[] = ["WR1", "WR2", "TE1", "RB1"].flatMap((role) => {
    const b = roleBuckets.get(role);
    return b && b.games ? [{ role, games: b.games, pts: r1(b.pts / b.games), tgt: r1(b.tgt / b.games), names: [...b.names] }] : [];
  });
  return {
    qb: { id: ref.id, espn: ref.espn, name: ref.name },
    games: c,
    sample: sampleOf(c),
    seasons: [...new Set(starts.map((g) => g.season))].sort((a, b) => b - a),
    stints,
    passAtt: r1(att / c),
    cmpPct: att > 0 ? r2(cmp / att) : null,
    ydsPerAtt: att > 0 ? r1(tot(own, "pass_yd") / att) : null,
    tdRate: att > 0 ? Math.round((tot(own, "pass_td") / att) * 1000) / 1000 : null,
    intRate: att > 0 ? Math.round((tot(own, "pass_int") / att) * 1000) / 1000 : null,
    sacks: r1(sacks / c),
    epaPerDb: epa.length >= 2 && att + sacks > 0 ? r2(tot(epa, "pass_epa") / (tot(epa, "pass_att") + tot(epa, "sacked"))) : null,
    passYd: r1(tot(own, "pass_yd") / c),
    passTd: r2(tot(own, "pass_td") / c),
    rushYd: r1(tot(own, "rush_yd") / c),
    pts: r1(own.reduce((s, l) => s + scoreStatLine(l.s, "QB", rules), 0) / c),
    byPos,
    roles,
  };
}

/* --------------------------------- Outlook --------------------------------- */

export interface OutlookFactor {
  key: "volume" | "catch" | "yards" | "td";
  label: string;
  usual: number;
  next: number;
  /** Multiplier actually applied after pulling toward 1 for sample size. */
  applied: number;
}

export interface QbOutlook {
  qb: QbRef;
  usualQb: QbRef;
  /** Points per game with the usual QB (actual) and the estimate with the new one. */
  usualPts: number;
  pts: number;
  delta: number;
  /** Estimated per-game line (rounded). */
  line: { tgt: number; rec: number; recYd: number; recTd: number; car: number; rushYd: number; rushTd: number };
  factors: OutlookFactor[];
  /** The new QB's clean starts behind the estimate. */
  games: number;
  sample: Sample;
}

/** Pull a ratio toward 1 by sample size; bounded so one odd stint can't swing it. */
export function shrinkRatio(ratio: number, games: number, k: number) {
  if (!Number.isFinite(ratio) || ratio <= 0) return 1;
  const r = Math.max(0.6, Math.min(1.4, ratio));
  return 1 + (r - 1) * (games / (games + k));
}

/**
 * Labeled estimate: the player's own per-game line with his usual QB, adjusted
 * by how the new QB's offenses differed from the usual QB's at his position
 * (pass volume, catch rate, yards per catch, TDs per target). Rushing stays at
 * his usual level. Needs 2+ games with the usual QB and 2+ starts by the new one.
 */
export function qbOutlook(base: QbSplit, pos: string, usual: QbProfile, next: QbProfile, rules: ScoringRules): QbOutlook | null {
  const p = rolePos(pos);
  if (!p || base.games < 2 || next.games < 2 || usual.qb.id === next.qb.id) return null;
  const u = usual.byPos[p], x = next.byPos[p];
  if (!u || !x || usual.passAtt <= 0) return null;
  const sample = Math.min(next.games, usual.games);
  const volume = shrinkRatio(next.passAtt / usual.passAtt, sample, 6);
  const catchR = shrinkRatio(x.catchRate / u.catchRate, sample, 6);
  const yards = shrinkRatio(x.ydsPerRec / u.ydsPerRec, sample, 6);
  const td = u.tdPerTgt > 0 ? shrinkRatio(x.tdPerTgt / u.tdPerTgt, sample, 12) : 1;
  const g = base.log.length;
  const avg = (k: string) => base.log.reduce((s, row) => s + n(row.s, k), 0) / g;
  const usualLine: StatLine = {};
  for (const k of ["rec_tgt", "rec", "rec_yd", "rec_td", "rec_fd", "rec_2pt", "rush_att", "rush_yd", "rush_td", "rush_fd", "rush_2pt", "fum_lost"]) usualLine[k] = avg(k);
  const est: StatLine = { ...usualLine };
  est["rec_tgt"] = n(usualLine, "rec_tgt") * volume;
  est["rec"] = n(usualLine, "rec") * volume * catchR;
  est["rec_yd"] = n(usualLine, "rec_yd") * volume * catchR * yards;
  est["rec_fd"] = n(usualLine, "rec_fd") * volume * catchR * yards;
  est["rec_td"] = n(usualLine, "rec_td") * volume * td;
  const a = scoreProjection(usualLine, pos, rules), b = scoreProjection(est, pos, rules);
  if (a <= 0) return null;
  const usualPts = base.sum.pts;
  const pts = r1(usualPts * (b / a));
  return {
    qb: next.qb,
    usualQb: usual.qb,
    usualPts,
    pts,
    delta: r1(pts - usualPts),
    line: {
      tgt: r1(n(est, "rec_tgt")),
      rec: r1(n(est, "rec")),
      recYd: r1(n(est, "rec_yd")),
      recTd: r2(n(est, "rec_td")),
      car: r1(n(est, "rush_att")),
      rushYd: r1(n(est, "rush_yd")),
      rushTd: r2(n(est, "rush_td")),
    },
    factors: [
      { key: "volume", label: "Pass attempts per game", usual: usual.passAtt, next: next.passAtt, applied: r2(volume) },
      { key: "catch", label: `Catch rate to ${p}s`, usual: u.catchRate, next: x.catchRate, applied: r2(catchR) },
      { key: "yards", label: `Yards per catch to ${p}s`, usual: u.ydsPerRec, next: x.ydsPerRec, applied: r2(yards) },
      { key: "td", label: `TDs per ${p} target`, usual: u.tdPerTgt, next: x.tdPerTgt, applied: r2(td) },
    ],
    games: next.games,
    sample: sampleOf(next.games),
  };
}
