/**
 * Ball-knowledge games built from the pack: Mystery Player, Grid, Career Path,
 * Teammate Chain, Higher or Lower, Stat Match and Blind Rank. Every puzzle is
 * generated from a seed (so a Daily is the same for everyone) and checked here
 * the same way on the phone and the server. Players are compared by index into
 * the pack (source IDs), never by name.
 */
import { makeRng, mixSeed, type Rng } from "./rng";
import { SPORT_GAMES, seasonLabel, type GameSport } from "./sports";
import { careerPath, player, row, rowStat, teamSeason, type PackIndex, type PackRow } from "./pack";
import { overall, ratingCache } from "./ratings";
import { nflGroup } from "./strength";

// ---------- player pools ----------

/** "now": players from the last two seasons in the data (the default); "all": every season on record. */
export type Scope = "now" | "all";

export function isScope(v: unknown): v is Scope {
  return v === "now" || v === "all";
}

/** First season that counts as "now". */
export function nowFrom(index: PackIndex): number {
  const last = index.seasons[index.seasons.length - 1] ?? 0;
  return last - 1;
}

// ---------- career facts ----------

export interface CareerFacts {
  p: number;
  name: string;
  pos: string;
  /** Franchises (team indexes) in order of first appearance. */
  teams: number[];
  /** Franchise with the most games. */
  main: number;
  first: number;
  last: number;
  seasons: number;
  games: number;
  /** Fame: how well-known the player is (drives difficulty tiers). */
  fame: number;
  /** Fame from the last three seasons only (who's known right now). */
  recent: number;
  titles: number;
  mvps: number;
  /** Per-game career averages (basketball) or per-season bests (football). */
  stat: Record<string, number>;
  best: Record<string, number>;
}

const factCache = new WeakMap<PackIndex, CareerFacts[]>();

export function careerFacts(index: PackIndex): CareerFacts[] {
  const hit = factCache.get(index);
  if (hit) return hit;
  const nfl = index.pack.sport === "nfl";
  const recentFrom = (index.seasons[index.seasons.length - 1] ?? 0) - 2;
  const out: CareerFacts[] = index.pack.players.map((pl, p) => {
    const rows = (index.byPlayer[p] ?? []).map((i) => row(index, i));
    const games = new Map<number, number>();
    const teams: number[] = [];
    let fame = 0;
    let recent = 0;
    let titles = 0;
    let gp = 0;
    const seasons = new Set<number>();
    const sum: Record<string, number> = {};
    const best: Record<string, number> = {};
    let first = 9999;
    let last = 0;
    for (const r of rows) {
      const t = teamSeason(index, r.ts);
      if (!teams.includes(t.t)) teams.push(t.t);
      games.set(t.t, (games.get(t.t) ?? 0) + rowStat(r, "gp"));
      seasons.add(t.s);
      first = Math.min(first, t.s);
      last = Math.max(last, t.s);
      gp += rowStat(r, "gp");
      const f = Math.max(0, overall(index, r.i) - 62) * Math.min(1, rowStat(r, "gp") / (nfl ? 12 : 50));
      fame += f;
      if (t.s >= recentFrom) recent += f;
      if (t.po === 4 && rowStat(r, "gp") >= (nfl ? 4 : 20)) titles++;
      for (const c of index.pack.cols) sum[c] = (sum[c] ?? 0) + rowStat(r, c);
    }
    // Season bests (all teams combined that season).
    for (const s of seasons) {
      const rs = rows.filter((r) => teamSeason(index, r.ts).s === s);
      const tot = (c: string) => rs.reduce((n, r) => n + rowStat(r, c), 0);
      const g = Math.max(1, tot("gp"));
      for (const [k, v] of Object.entries(seasonStats(index.pack.sport, tot, g))) best[k] = Math.max(best[k] ?? -Infinity, v);
    }
    const mvps = Object.entries(index.pack.mvp).filter(([, idx]) => idx === p).length;
    let main = teams[0] ?? 0;
    let mainGames = -1;
    for (const [t, g] of games) if (g > mainGames) {
      main = t;
      mainGames = g;
    }
    const stat: Record<string, number> = {};
    if (!nfl) {
      const g = Math.max(1, sum["gp"] ?? 0);
      stat["ppg"] = (sum["pts"] ?? 0) / g;
      stat["rpg"] = ((sum["orb"] ?? 0) + (sum["drb"] ?? 0)) / g;
      stat["apg"] = (sum["ast"] ?? 0) / g;
    } else {
      stat["pyd"] = sum["pyd"] ?? 0;
      stat["ryd"] = sum["ryd"] ?? 0;
      stat["wyd"] = sum["wyd"] ?? 0;
      stat["sacks"] = sum["sacks"] ?? 0;
      stat["dint"] = sum["dint"] ?? 0;
      stat["td"] = (sum["ptd"] ?? 0) + (sum["rtd"] ?? 0) + (sum["wtd"] ?? 0);
    }
    return { p, name: pl.n, pos: pl.p, teams, main, first, last, seasons: seasons.size, games: gp, fame: Math.round(fame * 10) / 10, recent: Math.round(recent * 10) / 10, titles, mvps, stat, best };
  });
  factCache.set(index, out);
  return out;
}

/** Season stat marks used by Grid, Higher or Lower, Stat Match and Blind Rank. */
function seasonStats(sport: GameSport, tot: (c: string) => number, g: number): Record<string, number> {
  if (sport === "nfl") {
    return {
      pyd: tot("pyd"),
      ptd: tot("ptd"),
      ryd: tot("ryd"),
      rtd: tot("rtd"),
      wyd: tot("wyd"),
      rec: tot("rec"),
      wtd: tot("wtd"),
      sacks: tot("sacks"),
      dint: tot("dint"),
      ppr: tot("ppr"),
      td: tot("ptd") + tot("rtd") + tot("wtd"),
    };
  }
  const enough = g >= (sport === "wnba" ? 20 : 40);
  return {
    ppg: enough ? tot("pts") / g : 0,
    rpg: enough ? (tot("orb") + tot("drb")) / g : 0,
    apg: enough ? tot("ast") / g : 0,
    bpg: enough ? tot("blk") / g : 0,
    spg: enough ? tot("stl") / g : 0,
    tpm: tot("tpm"),
    pts: tot("pts"),
  };
}

/**
 * Players worth asking about at a difficulty: 0 = stars only, 1 = starters,
 * 2 = anyone with a real career. "now" ranks today's players by what they've
 * done lately, so a third-year star counts as a star.
 */
export function knowledgePool(index: PackIndex, tier: 0 | 1 | 2, extra?: (f: CareerFacts) => boolean, scope: Scope = "all"): number[] {
  const facts = careerFacts(index);
  const from = nowFrom(index);
  const minGames = index.pack.sport === "nfl" ? 16 : 60;
  if (scope === "now") {
    const active = facts.filter((f) => f.last >= from && f.games >= minGames / 2 && f.recent > 0).sort((a, b) => b.recent - a.recent);
    const cut = tier === 0 ? 0.12 : tier === 1 ? 0.35 : 0.7;
    return active
      .slice(0, Math.max(20, Math.round(active.length * cut)))
      .filter((f) => !extra || extra(f))
      .map((f) => f.p);
  }
  const sorted = facts.filter((f) => f.games >= minGames).sort((a, b) => b.fame - a.fame);
  const cut = tier === 0 ? 0.08 : tier === 1 ? 0.25 : 0.6;
  return sorted
    .slice(0, Math.max(30, Math.round(sorted.length * cut)))
    .filter((f) => !extra || extra(f))
    .map((f) => f.p);
}

// ---------- player search (shared by every guess box) ----------

export interface SearchHit {
  p: number;
  name: string;
  detail: string;
}

const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, "")
    .trim();

const searchCache = new WeakMap<PackIndex, Array<{ p: number; key: string; fame: number }>>();

/** Name search over the whole player base, best-known first. */
export function searchPlayers(index: PackIndex, text: string, limit = 8): SearchHit[] {
  let list = searchCache.get(index);
  if (!list) {
    const facts = careerFacts(index);
    list = index.pack.players.map((pl, p) => ({ p, key: normalize(pl.n), fame: facts[p]?.fame ?? 0 }));
    searchCache.set(index, list);
  }
  const q = normalize(text);
  if (q.length < 2) return [];
  const parts = q.split(" ").filter(Boolean);
  const hits = list.filter((e) => parts.every((part) => e.key.split(" ").some((w) => w.startsWith(part)) || e.key.includes(part)));
  hits.sort((a, b) => b.fame - a.fame);
  const facts = careerFacts(index);
  return hits.slice(0, limit).map((h) => {
    const f = facts[h.p];
    const team = f ? index.pack.teams[f.main]?.a ?? "" : "";
    return { p: h.p, name: index.pack.players[h.p]?.n ?? "", detail: f ? `${f.pos} · ${team} · ${f.first === f.last ? f.first : `${f.first}–${f.last}`}` : "" };
  });
}

// ---------- Mystery Player ----------

export type TileState = "hit" | "close" | "miss";

export interface MysteryTile {
  key: string;
  label: string;
  value: string;
  state: TileState;
  /** Arrow for numeric tiles: the target is higher (up) or lower (down). */
  arrow: "up" | "down" | null;
}

export type MysteryPool = "current" | "all" | "legends";

export function mysteryTarget(index: PackIndex, seed: number, pool: MysteryPool): number {
  const rng = makeRng(mixSeed(seed, "mystery"));
  const last = index.seasons[index.seasons.length - 1] ?? 0;
  const list =
    pool === "current"
      ? knowledgePool(index, 1, (f) => f.last >= last - 1, "now")
      : pool === "legends"
        ? knowledgePool(index, 0)
        : knowledgePool(index, 1);
  return list[rng.int(list.length)] ?? 0;
}

const POS_ORDER: Record<string, number> = { PG: 1, SG: 2, SF: 3, PF: 4, C: 5, QB: 1, RB: 2, FB: 2, WR: 3, TE: 4 };

export function mysteryTiles(index: PackIndex, guess: number, target: number): MysteryTile[] {
  const facts = careerFacts(index);
  const g = facts[guess];
  const t = facts[target];
  if (!g || !t) return [];
  const gp = player(index, guess);
  const tp = player(index, target);
  const team = (i: number) => index.pack.teams[i];
  const gTeam = team(g.main);
  const tTeam = team(t.main);
  const num = (key: string, label: string, gv: number, tv: number, near: number, fmt: (n: number) => string): MysteryTile => ({
    key,
    label,
    value: gv > 0 ? fmt(gv) : "—",
    state: gv === tv ? "hit" : gv > 0 && tv > 0 && Math.abs(gv - tv) <= near ? "close" : "miss",
    arrow: gv === tv || gv <= 0 || tv <= 0 ? null : tv > gv ? "up" : "down",
  });
  const tiles: MysteryTile[] = [
    { key: "team", label: "Team", value: gTeam?.a ?? "", state: g.main === t.main ? "hit" : t.teams.includes(g.main) ? "close" : "miss", arrow: null },
    { key: "conf", label: "Conf", value: gTeam?.conf ?? "", state: gTeam?.conf && gTeam.conf === tTeam?.conf ? "hit" : "miss", arrow: null },
  ];
  if (gTeam?.div || tTeam?.div) tiles.push({ key: "div", label: "Div", value: gTeam?.div ?? "", state: gTeam?.div && gTeam.div === tTeam?.div && gTeam.conf === tTeam?.conf ? "hit" : "miss", arrow: null });
  const gpos = g.pos;
  const tpos = t.pos;
  const nfl = index.pack.sport === "nfl";
  const sameGroup = nfl ? nflGroup(gpos) === nflGroup(tpos) : false;
  const adjacent = Math.abs((POS_ORDER[gpos] ?? 0) - (POS_ORDER[tpos] ?? 0)) === 1;
  tiles.push({ key: "pos", label: "Pos", value: gpos, state: gpos === tpos ? "hit" : sameGroup || adjacent ? "close" : "miss", arrow: null });
  tiles.push(num("jersey", "#", Number(gp.j) || 0, Number(tp.j) || 0, 2, (n) => String(n)));
  if (nfl) {
    tiles.push(num("height", "Ht", gp.ht, tp.ht, 1, (n) => `${Math.floor(n / 12)}'${n % 12}"`));
    tiles.push({ key: "college", label: "College", value: gp.col || "—", state: gp.col && gp.col === tp.col ? "hit" : "miss", arrow: null });
    tiles.push(num("draft", "Draft", gp.dy, tp.dy, 2, (n) => String(n)));
  } else {
    tiles.push(num("ppg", "PPG", Math.round(g.stat["ppg"] ?? 0), Math.round(t.stat["ppg"] ?? 0), 2, (n) => String(n)));
  }
  tiles.push(num("debut", "Debut", g.first, t.first, 2, (n) => (index.pack.sport === "nba" ? seasonLabel("nba", n) : String(n))));
  return tiles;
}

export const MYSTERY_GUESSES = 8;

/** Free hints after guesses 3, 5 and 7. */
export function mysteryHints(index: PackIndex, target: number): string[] {
  const t = careerFacts(index)[target];
  const pl = player(index, target);
  if (!t) return [];
  const teams = t.teams.map((i) => index.pack.teams[i]?.a).filter(Boolean);
  const hints: string[] = [];
  if (index.pack.sport === "nfl") hints.push(pl.col ? `College: ${pl.col}` : `${t.seasons} seasons in the data`);
  else hints.push(`${t.seasons} seasons, ${t.games} games`);
  if (index.pack.sport === "nfl") {
    const k = nflGroup(t.pos);
    hints.push(k === "QB" ? `Career passing yards: ${Math.round(t.stat["pyd"] ?? 0).toLocaleString("en-US")}` : k === "RB" ? `Career rushing yards: ${Math.round(t.stat["ryd"] ?? 0).toLocaleString("en-US")}` : k === "EDGE" ? `Career sacks: ${(t.stat["sacks"] ?? 0).toFixed(1)}` : k === "DB" ? `Career interceptions: ${t.stat["dint"] ?? 0}` : `Career receiving yards: ${Math.round(t.stat["wyd"] ?? 0).toLocaleString("en-US")}`);
  } else hints.push(`Career: ${(t.stat["ppg"] ?? 0).toFixed(1)} PPG, ${(t.stat["rpg"] ?? 0).toFixed(1)} RPG, ${(t.stat["apg"] ?? 0).toFixed(1)} APG`);
  hints.push(`Teams: ${teams.join(", ")}`);
  return hints;
}

// ---------- Grid ----------

export interface GridClue {
  key: string;
  label: string;
  /** "team" clues show the team's colors. */
  kind: "team" | "mark" | "award" | "career";
  team?: number;
}

interface ClueDef extends GridClue {
  fits: (f: CareerFacts) => boolean;
}

function clueDefs(index: PackIndex): ClueDef[] {
  const sport = index.pack.sport;
  const facts = careerFacts(index);
  void facts;
  const defs: ClueDef[] = index.pack.teams.map((t, i) => ({ key: `team:${i}`, label: t.n, kind: "team" as const, team: i, fits: (f: CareerFacts) => f.teams.includes(i) }));
  const mark = (key: string, label: string, stat: string, min: number): ClueDef => ({ key, label, kind: "mark", fits: (f) => (f.best[stat] ?? 0) >= min });
  if (sport === "nfl") {
    defs.push(
      mark("m:pyd4000", "4,000+ pass yd season", "pyd", 4000),
      mark("m:ryd1000", "1,000+ rush yd season", "ryd", 1000),
      mark("m:wyd1000", "1,000+ rec yd season", "wyd", 1000),
      mark("m:sacks10", "10+ sack season", "sacks", 10),
      mark("m:dint5", "5+ INT season (defense)", "dint", 5),
      mark("m:td15", "15+ TD season", "td", 15),
      { key: "a:mvp", label: "MVP", kind: "award", fits: (f) => f.mvps > 0 },
      { key: "a:ring", label: "Won a Super Bowl", kind: "award", fits: (f) => f.titles > 0 },
      { key: "c:first", label: "1st-round pick", kind: "career", fits: (f) => player(index, f.p).dr === 1 },
      { key: "c:undrafted", label: "Undrafted", kind: "career", fits: (f) => player(index, f.p).dy === 0 && player(index, f.p).dr === 0 },
      { key: "c:12", label: "12+ seasons", kind: "career", fits: (f) => f.seasons >= 12 },
    );
    const colleges = new Map<string, number>();
    for (const pl of index.pack.players) if (pl.col) colleges.set(pl.col, (colleges.get(pl.col) ?? 0) + 1);
    for (const [col] of [...colleges].sort((a, b) => b[1] - a[1]).slice(0, 12)) defs.push({ key: `col:${col}`, label: `College: ${col}`, kind: "career", fits: (f) => player(index, f.p).col === col });
  } else {
    const wnba = sport === "wnba";
    defs.push(
      mark("m:ppg", wnba ? "20+ PPG season" : "25+ PPG season", "ppg", wnba ? 20 : 25),
      mark("m:rpg", "10+ RPG season", "rpg", 10),
      mark("m:apg", wnba ? "6+ APG season" : "8+ APG season", "apg", wnba ? 6 : 8),
      mark("m:bpg", wnba ? "2+ BPG season" : "2.5+ BPG season", "bpg", wnba ? 2 : 2.5),
      mark("m:spg", "2+ SPG season", "spg", 2),
      mark("m:tpm", wnba ? "80+ threes in a season" : "200+ threes in a season", "tpm", wnba ? 80 : 200),
      { key: "a:mvp", label: "MVP", kind: "award", fits: (f) => f.mvps > 0 },
      { key: "a:ring", label: "Won a title", kind: "award", fits: (f) => f.titles > 0 },
      { key: "c:15", label: wnba ? "12+ seasons" : "15+ seasons", kind: "career", fits: (f) => f.seasons >= (wnba ? 12 : 15) },
      { key: "c:5teams", label: "Played for 5+ teams", kind: "career", fits: (f) => f.teams.length >= 5 },
    );
  }
  return defs;
}

export interface GridPuzzle {
  cols: GridClue[];
  rows: GridClue[];
  /** answers[r][c] = player indexes that fit both clues. */
  answers: number[][][];
}

const gridDefCache = new WeakMap<PackIndex, ClueDef[]>();

function gridDefs(index: PackIndex): ClueDef[] {
  let d = gridDefCache.get(index);
  if (!d) {
    d = clueDefs(index);
    gridDefCache.set(index, d);
  }
  return d;
}

/** Generate a grid where every square has at least `minAnswers` valid players. */
export function makeGrid(index: PackIndex, seed: number, minAnswers = 3, scope: Scope = "all"): GridPuzzle {
  const defs = gridDefs(index);
  const from = nowFrom(index);
  const facts = careerFacts(index).filter((f) => f.games >= (index.pack.sport === "nfl" ? 4 : 10) && (scope === "all" || f.last >= from));
  const teams = defs.filter((d) => d.kind === "team");
  const others = defs.filter((d) => d.kind !== "team");
  const both = (a: ClueDef, b: ClueDef) => facts.filter((f) => a.fits(f) && b.fits(f)).map((f) => f.p);
  for (let attempt = 0; attempt < 200; attempt++) {
    const rng = makeRng(mixSeed(seed, `grid-${attempt}`));
    const cols = rng.shuffle(teams).slice(0, 3);
    // Rows: two teams and one mark, or one team and two marks.
    const nMarks = 1 + rng.int(2);
    const rowTeams = rng.shuffle(teams.filter((t) => !cols.includes(t))).slice(0, 3 - nMarks);
    const rowMarks = rng.shuffle(others).slice(0, nMarks);
    const rows = rng.shuffle([...rowTeams, ...rowMarks]);
    const answers = rows.map((r) => cols.map((c) => both(r, c)));
    if (answers.every((line) => line.every((cell) => cell.length >= minAnswers))) {
      const strip = (d: ClueDef): GridClue => ({ key: d.key, label: d.label, kind: d.kind, ...(d.team !== undefined ? { team: d.team } : {}) });
      return { cols: cols.map(strip), rows: rows.map(strip), answers };
    }
  }
  // Fallback: three teams by three teams with the most shared players.
  const rng = makeRng(seed);
  const cols = rng.shuffle(teams).slice(0, 3);
  const rows = rng.shuffle(teams.filter((t) => !cols.includes(t))).slice(0, 3);
  const strip = (d: ClueDef): GridClue => ({ key: d.key, label: d.label, kind: d.kind, ...(d.team !== undefined ? { team: d.team } : {}) });
  return { cols: cols.map(strip), rows: rows.map(strip), answers: rows.map((r) => cols.map((c) => both(r, c))) };
}

/** Rarity estimate for a correct answer when there aren't enough real answers yet: share of the cell's fame. */
export function estimatedRarity(index: PackIndex, cell: readonly number[], p: number): number {
  const facts = careerFacts(index);
  const weight = (i: number) => Math.pow(1 + (facts[i]?.fame ?? 0), 1.6);
  const total = cell.reduce((n, i) => n + weight(i), 0);
  return total > 0 ? Math.max(0.1, Math.round((weight(p) / total) * 1000) / 10) : 100;
}

// ---------- Career Path ----------

export interface PathPuzzle {
  target: number;
  stops: Array<{ team: number; abbr: string; name: string; from: number; to: number }>;
  /** Clues revealed one per miss. */
  clues: string[];
}

export function makePath(index: PackIndex, seed: number, tier: 0 | 1 | 2, scope: Scope = "all"): PathPuzzle {
  const rng = makeRng(mixSeed(seed, "path"));
  const facts = careerFacts(index);
  let list = knowledgePool(index, tier, (f) => f.teams.length >= 3, scope);
  if (list.length < 10) list = knowledgePool(index, tier, (f) => f.teams.length >= 2, scope);
  const target = list[rng.int(list.length)] ?? 0;
  const stops = careerPath(index, target);
  const f = facts[target];
  const pl = player(index, target);
  const sport = index.pack.sport;
  const clues: string[] = [];
  clues.push(`Position: ${f?.pos ?? pl.p}`);
  clues.push(`Debut: ${seasonLabel(sport, f?.first ?? 0)}`);
  if (sport === "nfl") {
    const g = nflGroup(f?.pos ?? "");
    clues.push(
      g === "QB"
        ? `Career passing yards: ${Math.round(f?.stat["pyd"] ?? 0).toLocaleString("en-US")}`
        : g === "RB"
          ? `Career rushing yards: ${Math.round(f?.stat["ryd"] ?? 0).toLocaleString("en-US")}`
          : g === "EDGE"
            ? `Career sacks: ${(f?.stat["sacks"] ?? 0).toFixed(1)}`
            : g === "DB"
              ? `Career interceptions: ${f?.stat["dint"] ?? 0}`
              : `Career receiving yards: ${Math.round(f?.stat["wyd"] ?? 0).toLocaleString("en-US")}`,
    );
  } else clues.push(`Career: ${(f?.stat["ppg"] ?? 0).toFixed(1)} PPG, ${(f?.stat["rpg"] ?? 0).toFixed(1)} RPG, ${(f?.stat["apg"] ?? 0).toFixed(1)} APG`);
  clues.push(`Initials: ${pl.n.split(" ").map((w) => w[0]).join(".")}.`);
  return { target, stops, clues };
}

export const PATH_MAX_POINTS = 5;

// ---------- Teammate Chain ----------

export interface ChainPuzzle {
  from: number;
  to: number;
  /** Shortest number of links (from → … → to). */
  best: number;
  bestPath: number[];
}

/** Teammates with a real overlap (both played 5+ games for the same team-season; 2+ in football). */
export function realTeammates(index: PackIndex, p: number): Set<number> {
  const min = index.pack.sport === "nfl" ? 2 : 5;
  const out = new Set<number>();
  for (const ri of index.byPlayer[p] ?? []) {
    const r = row(index, ri);
    if (rowStat(r, "gp") < min) continue;
    for (const oi of index.byTeamSeason[r.ts] ?? []) {
      const o = row(index, oi);
      if (o.p !== p && rowStat(o, "gp") >= min) out.add(o.p);
    }
  }
  return out;
}

/**
 * Shortest teammate path (players), or null past maxDepth links. Walks the
 * player ↔ team-season graph so every team-season is opened once: fast even
 * across 40,000 football rows.
 */
export function shortestChain(index: PackIndex, from: number, to: number, maxDepth = 5): number[] | null {
  if (from === to) return [from];
  const min = index.pack.sport === "nfl" ? 2 : 5;
  const prevPlayer = new Map<number, number>([[from, -1]]);
  const openedTs = new Set<number>();
  let frontier = [from];
  for (let depth = 0; depth < maxDepth && frontier.length; depth++) {
    const next: number[] = [];
    for (const p of frontier) {
      for (const ri of index.byPlayer[p] ?? []) {
        const r = row(index, ri);
        if (rowStat(r, "gp") < min || openedTs.has(r.ts)) continue;
        openedTs.add(r.ts);
        for (const oi of index.byTeamSeason[r.ts] ?? []) {
          const o = row(index, oi);
          if (rowStat(o, "gp") < min || prevPlayer.has(o.p)) continue;
          prevPlayer.set(o.p, p);
          if (o.p === to) {
            const path = [to];
            let cur = p;
            while (cur !== -1) {
              path.unshift(cur);
              cur = prevPlayer.get(cur) ?? -1;
            }
            return path;
          }
          next.push(o.p);
        }
      }
    }
    frontier = next;
  }
  return null;
}

export function makeChain(index: PackIndex, seed: number, scope: Scope = "all"): ChainPuzzle {
  const pool = knowledgePool(index, 0, undefined, scope);
  for (let attempt = 0; attempt < 80; attempt++) {
    const rng = makeRng(mixSeed(seed, `chain-${attempt}`));
    const a = pool[rng.int(pool.length)] ?? 0;
    const b = pool[rng.int(pool.length)] ?? 0;
    if (a === b || realTeammates(index, a).has(b)) continue;
    const path = shortestChain(index, a, b, 4);
    if (path && path.length >= 3 && path.length <= 4) return { from: a, to: b, best: path.length - 1, bestPath: path };
  }
  const a = pool[0] ?? 0;
  const path = [a];
  return { from: a, to: a, best: 0, bestPath: path };
}

/** Check a submitted chain: starts and ends right and every neighbor pair were real teammates. */
export function checkChain(index: PackIndex, puzzle: ChainPuzzle, chain: readonly number[]): { ok: boolean; badLink: number } {
  if (chain[0] !== puzzle.from || chain[chain.length - 1] !== puzzle.to) return { ok: false, badLink: -1 };
  for (let i = 0; i + 1 < chain.length; i++) {
    const a = chain[i] ?? -1;
    const b = chain[i + 1] ?? -1;
    if (!realTeammates(index, a).has(b)) return { ok: false, badLink: i };
  }
  return { ok: true, badLink: -1 };
}

/** The team-season two players shared (for showing why a link counts). */
export function sharedTeam(index: PackIndex, a: number, b: number): string {
  for (const ri of index.byPlayer[a] ?? []) {
    const r = row(index, ri);
    if ((index.byTeamSeason[r.ts] ?? []).some((oi) => row(index, oi).p === b)) {
      const t = teamSeason(index, r.ts);
      return `${seasonLabel(index.pack.sport, t.s)} ${t.n}`;
    }
  }
  return "";
}

// ---------- stat packs (Higher or Lower, Stat Match, Blind Rank) ----------

export interface StatPack {
  key: string;
  label: string;
  /** Short unit after numbers. */
  unit: string;
  dp: number;
  /** Season value for a player-season (sum over teams), or null when he doesn't qualify. */
  value: (tot: (c: string) => number) => number | null;
  /** "Fantasy" pack is the app's signature one. */
  fantasy?: boolean;
}

export function statPacks(sport: GameSport): StatPack[] {
  if (sport === "nfl") {
    return [
      { key: "pyd", label: "Passing yards", unit: "YDS", dp: 0, value: (t) => (t("att") >= 150 ? t("pyd") : null) },
      { key: "ptd", label: "Passing TDs", unit: "TD", dp: 0, value: (t) => (t("att") >= 150 ? t("ptd") : null) },
      { key: "ryd", label: "Rushing yards", unit: "YDS", dp: 0, value: (t) => (t("car") >= 80 ? t("ryd") : null) },
      { key: "wyd", label: "Receiving yards", unit: "YDS", dp: 0, value: (t) => (t("tgt") >= 50 ? t("wyd") : null) },
      { key: "rec", label: "Receptions", unit: "REC", dp: 0, value: (t) => (t("tgt") >= 50 ? t("rec") : null) },
      { key: "sacks", label: "Sacks", unit: "SACKS", dp: 1, value: (t) => (t("sacks") >= 3 ? t("sacks") : null) },
      { key: "ppr", label: "Fantasy points (PPR)", unit: "PTS", dp: 1, fantasy: true, value: (t) => (t("ppr") >= 80 ? t("ppr") : null) },
    ];
  }
  const g = (t: (c: string) => number) => Math.max(1, t("gp"));
  const min = sport === "wnba" ? 20 : 40;
  return [
    { key: "ppg", label: "Points per game", unit: "PPG", dp: 1, value: (t) => (t("gp") >= min ? t("pts") / g(t) : null) },
    { key: "rpg", label: "Rebounds per game", unit: "RPG", dp: 1, value: (t) => (t("gp") >= min ? (t("orb") + t("drb")) / g(t) : null) },
    { key: "apg", label: "Assists per game", unit: "APG", dp: 1, value: (t) => (t("gp") >= min ? t("ast") / g(t) : null) },
    { key: "tpm", label: "Threes made", unit: "3PM", dp: 0, value: (t) => (t("gp") >= min && t("tpm") >= 20 ? t("tpm") : null) },
    { key: "bpg", label: "Blocks per game", unit: "BPG", dp: 1, value: (t) => (t("gp") >= min ? t("blk") / g(t) : null) },
    {
      key: "fpts",
      label: "Fantasy points per game",
      unit: "FPTS",
      dp: 1,
      fantasy: true,
      // Points-league scoring: PTS 1, REB 1.2, AST 1.5, STL 3, BLK 3, TOV −1.
      value: (t) => (t("gp") >= min ? (t("pts") + 1.2 * (t("orb") + t("drb")) + 1.5 * t("ast") + 3 * t("stl") + 3 * t("blk") - t("tov")) / g(t) : null),
    },
  ];
}

export interface StatEntry {
  p: number;
  season: number;
  /** Team abbreviation(s) that season. */
  team: string;
  value: number;
}

const entryCache = new WeakMap<PackIndex, Map<string, StatEntry[]>>();

/** Every qualifying player-season for a stat pack, best first. */
export function statEntries(index: PackIndex, packKey: string): StatEntry[] {
  let m = entryCache.get(index);
  if (!m) {
    m = new Map();
    entryCache.set(index, m);
  }
  const hit = m.get(packKey);
  if (hit) return hit;
  const pack = statPacks(index.pack.sport).find((s) => s.key === packKey);
  if (!pack) return [];
  const out: StatEntry[] = [];
  index.pack.players.forEach((_, p) => {
    const bySeason = new Map<number, PackRow[]>();
    for (const ri of index.byPlayer[p] ?? []) {
      const r = row(index, ri);
      const s = teamSeason(index, r.ts).s;
      bySeason.set(s, [...(bySeason.get(s) ?? []), r]);
    }
    for (const [season, rs] of bySeason) {
      const tot = (c: string) => rs.reduce((n, r) => n + rowStat(r, c), 0);
      const v = pack.value(tot);
      if (v === null || !Number.isFinite(v)) continue;
      const team = rs.map((r) => teamSeason(index, r.ts).a).join("/");
      out.push({ p, season, team, value: Math.round(v * 10 ** pack.dp) / 10 ** pack.dp });
    }
  });
  out.sort((a, b) => b.value - a.value);
  m.set(packKey, out);
  return out;
}

/** Entries weighted toward recognisable seasons (top ~40% of each stat); "now" keeps the last two seasons. */
function topEntries(index: PackIndex, packKey: string, scope: Scope = "all"): StatEntry[] {
  const from = nowFrom(index);
  const all = statEntries(index, packKey).filter((e) => scope === "all" || e.season >= from);
  return all.slice(0, Math.max(40, Math.round(all.length * (scope === "now" ? 0.6 : 0.4))));
}

export interface HigherItem extends StatEntry {
  stat: string;
}

/** A Higher or Lower run: a long sequence; each new item differs from the one before. */
export function higherSequence(index: PackIndex, seed: number, packKey: string, length = 80, scope: Scope = "all"): HigherItem[] {
  const rng = makeRng(mixSeed(seed, `higher-${packKey}`));
  const pool = topEntries(index, packKey, scope);
  const out: HigherItem[] = [];
  const used = new Set<string>();
  let guard = 0;
  while (out.length < length && guard++ < length * 40) {
    const e = pool[rng.int(pool.length)];
    if (!e) break;
    const key = `${e.p}-${e.season}`;
    if (used.has(key)) continue;
    const prev = out[out.length - 1];
    if (prev && (prev.value === e.value || prev.p === e.p)) continue;
    used.add(key);
    out.push({ ...e, stat: packKey });
  }
  return out;
}

export interface MatchPuzzle {
  stat: string;
  label: string;
  entries: StatEntry[];
}

/** Six player-seasons with clearly different values for one stat. */
export function makeMatch(index: PackIndex, seed: number, scope: Scope = "all"): MatchPuzzle {
  const rng = makeRng(mixSeed(seed, "match"));
  const packs = statPacks(index.pack.sport);
  const pack = packs[rng.int(packs.length)] ?? packs[0]!;
  const pool = topEntries(index, pack.key, scope);
  const picked: StatEntry[] = [];
  const players = new Set<number>();
  let guard = 0;
  while (picked.length < 6 && guard++ < 500) {
    const e = pool[rng.int(pool.length)];
    if (!e || players.has(e.p)) continue;
    const tooClose = picked.some((x) => Math.abs(x.value - e.value) < Math.max(1, Math.abs(e.value) * 0.04));
    if (tooClose) continue;
    picked.push(e);
    players.add(e.p);
  }
  return { stat: pack.key, label: pack.label, entries: picked };
}

export interface RankPuzzle {
  stat: string;
  label: string;
  /** Shown one at a time in this order. */
  entries: StatEntry[];
}

export function makeRank(index: PackIndex, seed: number, size = 5, scope: Scope = "all"): RankPuzzle {
  const rng = makeRng(mixSeed(seed, "rank"));
  const packs = statPacks(index.pack.sport);
  const pack = packs[rng.int(packs.length)] ?? packs[0]!;
  const pool = topEntries(index, pack.key, scope).slice(0, 400);
  const picked: StatEntry[] = [];
  const players = new Set<number>();
  let guard = 0;
  while (picked.length < size && guard++ < 500) {
    const e = pool[rng.int(pool.length)];
    if (!e || players.has(e.p)) continue;
    if (picked.some((x) => x.value === e.value)) continue;
    picked.push(e);
    players.add(e.p);
  }
  return { stat: pack.key, label: `Most ${pack.label.toLowerCase()} in a season`, entries: picked };
}

/** Blind Rank score: 2 per exact slot, 1 per slot one away. */
export function rankScore(puzzle: RankPuzzle, placed: readonly number[]): { score: number; truth: number[] } {
  const truth = [...puzzle.entries.map((_, i) => i)].sort((a, b) => (puzzle.entries[b]?.value ?? 0) - (puzzle.entries[a]?.value ?? 0));
  let score = 0;
  placed.forEach((entry, slot) => {
    const trueSlot = truth.indexOf(entry);
    if (trueSlot === slot) score += 2;
    else if (Math.abs(trueSlot - slot) === 1) score += 1;
  });
  return { score, truth };
}

export function entryLabel(index: PackIndex, e: StatEntry): string {
  return `${seasonLabel(index.pack.sport, e.season)} ${e.team}`;
}

/** Helper for UIs: a random pick with a seeded rng. */
export function seededPick<T>(rng: Rng, items: readonly T[]): T | undefined {
  return items[rng.int(items.length)];
}

export { ratingCache, SPORT_GAMES };

/** The stat a Daily Higher or Lower uses (from the day's seed). */
export function dailyHigherStat(sport: GameSport, seed: number): string {
  const packs = statPacks(sport);
  return packs[seed % packs.length]?.key ?? packs[0]?.key ?? "";
}
