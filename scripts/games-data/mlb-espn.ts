/**
 * MLB seasons after the Lahman database ends (2023+), from ESPN game logs
 * (WalrusQuant/sportsleader-data Parquet release assets).
 *
 * The player game logs carry AB, H, HR, R, RBI, BB and SO only. Doubles,
 * triples, steals, caught stealing, hit-by-pitch and sac flies come from the
 * team's line for the same game and are split among that game's batters
 * (extra-base hits by non-homer hits, steals by times on base, HBP/SF by plate
 * appearances). Within one game that split is close; over a season it lands
 * near the real totals. Pitcher HBP is split the same way by batters faced.
 * Regular season only (Lahman's batting/pitching tables are regular season too);
 * postseason games give the playoff result.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { readParquet } from "./parquet";

type Cell = number | string | boolean | null;
type Row = Record<string, Cell>;

export interface EspnTeamSeason {
  teamId: number;
  abbr: string;
  name: string;
  w: number;
  l: number;
  pf: number;
  pa: number;
  /** 4 champion, 3 lost the World Series, 2 won a series, 1 made the playoffs. */
  po: number;
}

export interface EspnPlayerSeason {
  espnId: number;
  name: string;
  teamId: number;
  /** Values in BASEBALL_COLS order (pos is a bit mask). */
  v: number[];
}

export interface EspnSeason {
  year: number;
  teams: EspnTeamSeason[];
  rows: EspnPlayerSeason[];
}

const n = (v: Cell | undefined) => (typeof v === "number" ? v : 0);

function load(dir: string, dataset: string, year: number): Row[] | null {
  const f = join(dir, `mlb_${dataset}_${year}.parquet`);
  if (!existsSync(f)) return null;
  return readParquet(new Uint8Array(readFileSync(f)));
}

/** Seasons present in the folder (all four data sets needed). */
export function espnMlbYears(dir: string): number[] {
  const out: number[] = [];
  for (let y = 2021; y <= 2100; y++) {
    if (["batting_game_logs", "pitching_game_logs", "games", "team_game_stats"].every((d) => existsSync(join(dir, `mlb_${d}_${y}.parquet`)))) out.push(y);
  }
  return out;
}

/** Spread `total` across items by weight (nothing if every weight is zero). */
function spread(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (!(total > 0) || sum <= 0) return weights.map(() => 0);
  return weights.map((w) => (total * w) / sum);
}

export function espnMlbSeason(dir: string, year: number, cols: readonly string[], posBit: Record<string, number>): EspnSeason | null {
  const bat = load(dir, "batting_game_logs", year);
  const pit = load(dir, "pitching_game_logs", year);
  const games = load(dir, "games", year);
  const tgs = load(dir, "team_game_stats", year);
  if (!bat || !pit || !games || !tgs) return null;
  const col = (c: string) => cols.indexOf(c);
  const done = games.filter((g) => g["completed"] === true && g["home_score"] !== null && g["away_score"] !== null);
  // Teams and records (regular season).
  const teams = new Map<number, EspnTeamSeason>();
  const team = (id: number, abbr: string, name: string) => {
    let t = teams.get(id);
    if (!t) teams.set(id, (t = { teamId: id, abbr, name, w: 0, l: 0, pf: 0, pa: 0, po: 0 }));
    return t;
  };
  for (const g of done) {
    if (g["season_type"] !== "regular") continue;
    const h = team(n(g["home_team_id"]), String(g["home_team_abbr"]), String(g["home_team_name"]));
    const a = team(n(g["away_team_id"]), String(g["away_team_abbr"]), String(g["away_team_name"]));
    const hs = n(g["home_score"]);
    const as = n(g["away_score"]);
    h.pf += hs;
    h.pa += as;
    a.pf += as;
    a.pa += hs;
    if (hs > as) {
      h.w++;
      a.l++;
    } else if (as > hs) {
      a.w++;
      h.l++;
    }
  }
  // Playoffs: series = consecutive games between the same two teams.
  const post = done.filter((g) => g["season_type"] === "postseason").sort((x, y) => String(x["game_date"]).localeCompare(String(y["game_date"])) || n(x["start_time"]) - n(y["start_time"]));
  type Series = { a: number; b: number; wins: Map<number, number>; last: string };
  const series = new Map<string, Series>();
  for (const g of post) {
    const h = n(g["home_team_id"]);
    const a = n(g["away_team_id"]);
    const key = [h, a].sort((x, y) => x - y).join("-");
    let s = series.get(key);
    if (!s) series.set(key, (s = { a: h, b: a, wins: new Map([[h, 0], [a, 0]]), last: "" }));
    const winner = n(g["home_score"]) > n(g["away_score"]) ? h : a;
    s.wins.set(winner, (s.wins.get(winner) ?? 0) + 1);
    s.last = String(g["game_date"]);
  }
  const all = [...series.values()].sort((x, y) => x.last.localeCompare(y.last));
  const final = all.at(-1);
  for (const s of all) {
    const [wa, wb] = [s.wins.get(s.a) ?? 0, s.wins.get(s.b) ?? 0];
    for (const id of [s.a, s.b]) {
      const t = teams.get(id);
      if (t) t.po = Math.max(t.po, 1);
    }
    const winner = wa > wb ? s.a : wb > wa ? s.b : 0;
    const t = teams.get(winner);
    if (t && s !== final) t.po = Math.max(t.po, 2);
  }
  if (final) {
    for (const id of [final.a, final.b]) {
      const t = teams.get(id);
      if (t) t.po = Math.max(t.po, 3);
    }
    const champ = [...final.wins].find(([, w]) => w >= 4)?.[0];
    const t = champ !== undefined ? teams.get(champ) : undefined;
    if (t) t.po = 4;
  }
  // Players: regular-season lines, team extras split game by game.
  const tgKey = new Map<string, Row>();
  for (const t of tgs) if (t["season_type"] === "regular") tgKey.set(`${t["game_id"]}-${t["team_id"]}`, t);
  const acc = new Map<string, EspnPlayerSeason & { games: Set<number>; posG: Map<string, number>; spG: number }>();
  const get = (pid: number, name: string, teamId: number) => {
    const k = `${pid}|${teamId}`;
    let a = acc.get(k);
    if (!a) acc.set(k, (a = { espnId: pid, name, teamId, v: new Array(cols.length).fill(0), games: new Set(), posG: new Map(), spG: 0 }));
    return a;
  };
  const byGame = <T extends Row>(rows: T[]) => {
    const m = new Map<string, T[]>();
    for (const r of rows) {
      if (r["season_type"] !== "regular") continue;
      const k = `${r["game_id"]}-${r["team_id"]}`;
      const list = m.get(k);
      if (list) list.push(r);
      else m.set(k, [r]);
    }
    return m;
  };
  const OF = new Set(["LF", "CF", "RF"]);
  for (const [k, list] of byGame(bat)) {
    const tg = tgKey.get(k);
    const ab = list.map((r) => n(r["at_bats"]));
    const bb = list.map((r) => n(r["walks"]));
    const nonHr = list.map((r) => Math.max(0, n(r["hits"]) - n(r["home_runs"])));
    const paW = list.map((_, i) => ab[i]! + bb[i]!);
    const d = spread(n(tg?.["doubles"]), nonHr);
    const t = spread(n(tg?.["triples"]), nonHr);
    const onW = list.map((_, i) => nonHr[i]! + bb[i]!);
    const sb = spread(n(tg?.["stolen_bases"]), onW);
    const cs = spread(n(tg?.["caught_stealing"]), onW);
    const hbp = spread(n(tg?.["hit_by_pitch"]), paW);
    const sf = spread(n(tg?.["sac_flies"]), ab);
    list.forEach((r, i) => {
      const a = get(n(r["player_id"]), String(r["player_name"] ?? ""), n(r["team_id"]));
      const add = (c: string, x: number) => (a.v[col(c)]! += x);
      a.games.add(n(r["game_id"]));
      add("pa", ab[i]! + bb[i]! + hbp[i]! + sf[i]!);
      add("ab", ab[i]!);
      add("h", n(r["hits"]));
      add("d", d[i]!);
      add("t", t[i]!);
      add("hr", n(r["home_runs"]));
      add("r", n(r["runs"]));
      add("rbi", n(r["rbi"]));
      add("sb", sb[i]!);
      add("cs", cs[i]!);
      add("bb", bb[i]!);
      add("so", n(r["strikeouts"]));
      add("hbp", hbp[i]!);
      add("sf", sf[i]!);
      const p = String(r["position"] ?? "");
      const pos = OF.has(p) ? "OF" : p;
      if (posBit[pos] !== undefined && pos !== "SP" && pos !== "RP") a.posG.set(pos, (a.posG.get(pos) ?? 0) + 1);
    });
  }
  for (const [k, list] of byGame(pit)) {
    const tg = tgKey.get(k);
    const bf = list.map((r) => n(r["outs"]) + n(r["hits_allowed"]) + n(r["walks"]));
    const hbp = spread(n(tg?.["hit_batters"]), bf);
    list.forEach((r, i) => {
      const a = get(n(r["player_id"]), String(r["player_name"] ?? ""), n(r["team_id"]));
      const add = (c: string, x: number) => (a.v[col(c)]! += x);
      a.games.add(n(r["game_id"]));
      add("pg", 1);
      if (r["starter"] === true) add("gs", 1);
      const dec = r["decision"];
      if (dec === "W") add("w", 1);
      else if (dec === "L") add("l", 1);
      else if (dec === "S") add("sv", 1);
      add("ipo", n(r["outs"]));
      add("ph", n(r["hits_allowed"]));
      add("per", n(r["earned_runs"]));
      add("phr", n(r["home_runs_allowed"]));
      add("pbb", n(r["walks"]));
      add("pso", n(r["strikeouts"]));
      add("phbp", hbp[i]!);
      add("pr", n(r["runs_allowed"]));
    });
  }
  const rows: EspnPlayerSeason[] = [];
  for (const a of acc.values()) {
    const v = a.v;
    v[col("gp")] = a.games.size;
    const gAll = Math.max(1, a.games.size);
    let mask = 0;
    let best = "";
    let bestG = 0;
    for (const [pos, g] of a.posG) {
      if (g > bestG) [best, bestG] = [pos, g];
      if (g >= Math.max(10, 0.2 * gAll)) mask |= posBit[pos]!;
    }
    const gp = v[col("pg")]!;
    const gs = v[col("gs")]!;
    if (gs >= 10 || (gp >= 0.5 * gAll && gs >= 0.5 * gp)) mask |= posBit["SP"]!;
    if (gp - gs >= 15 || (gp >= 0.5 * gAll && gs < 0.5 * gp)) mask |= posBit["RP"]!;
    if (!mask && best) mask |= posBit[best]!;
    if (!mask && gp > 0) mask |= gs >= 0.5 * gp ? posBit["SP"]! : posBit["RP"]!;
    v[col("pos")] = mask;
    rows.push({ espnId: a.espnId, name: a.name, teamId: a.teamId, v });
  }
  return { year, teams: [...teams.values()], rows };
}

/** Name key for linking the two sources (build time only, always checked against team and season). */
export function nameKey(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\b(jr|sr|ii|iii|iv)\b\.?/g, "")
    .replace(/[^a-z]/g, "");
}
