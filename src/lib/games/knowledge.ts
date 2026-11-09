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
import { isUnit, knowledgeProfile, type CareerFacts, type ClueDef, type GridClue, type MysteryTile, type StatPack } from "./knowledge-sports";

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

export type { CareerFacts, ClueDef, GridClue, MysteryTile, StatPack, TileState } from "./knowledge-sports";
export { isUnit, knowledgeProfile } from "./knowledge-sports";

const factCache = new WeakMap<PackIndex, CareerFacts[]>();

export function careerFacts(index: PackIndex): CareerFacts[] {
  const hit = factCache.get(index);
  if (hit) return hit;
  const prof = knowledgeProfile(index.pack.sport);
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
      const f = Math.max(0, overall(index, r.i) - 62) * Math.min(1, rowStat(r, "gp") / prof.fullSeason);
      fame += f;
      if (t.s >= recentFrom) recent += f;
      if (t.po === 4 && rowStat(r, "gp") >= prof.titleGames) titles++;
      for (const c of index.pack.cols) sum[c] = (sum[c] ?? 0) + rowStat(r, c);
    }
    // Season bests (all teams combined that season).
    for (const s of seasons) {
      const rs = rows.filter((r) => teamSeason(index, r.ts).s === s);
      const tot = (c: string) => rs.reduce((n, r) => n + rowStat(r, c), 0);
      const g = Math.max(1, tot("gp"));
      for (const [k, v] of Object.entries(prof.season(tot, g))) best[k] = Math.max(best[k] ?? -Infinity, v);
    }
    const mvps = Object.values(index.pack.mvp).filter((idx) => (Array.isArray(idx) ? idx.includes(p) : idx === p)).length;
    let main = teams[0] ?? 0;
    let mainGames = -1;
    for (const [t, g] of games) if (g > mainGames) {
      main = t;
      mainGames = g;
    }
    const stat = prof.career((c) => sum[c] ?? 0);
    // A team unit (college defense) never counts as a known player.
    if (pl.p === "DEF") fame = recent = 0;
    return { p, name: pl.n, pos: pl.p, teams, main, first, last, seasons: seasons.size, games: gp, fame: Math.round(fame * 10) / 10, recent: Math.round(recent * 10) / 10, titles, mvps, stat, best };
  });
  factCache.set(index, out);
  return out;
}

/**
 * Players worth asking about at a difficulty: 0 = stars only, 1 = starters,
 * 2 = anyone with a real career. "now" ranks today's players by what they've
 * done lately, so a third-year star counts as a star.
 */
export function knowledgePool(index: PackIndex, tier: 0 | 1 | 2, extra?: (f: CareerFacts) => boolean, scope: Scope = "all"): number[] {
  const facts = careerFacts(index);
  const from = nowFrom(index);
  const minGames = knowledgeProfile(index.pack.sport).careerGames;
  if (scope === "now") {
    const active = facts.filter((f) => f.last >= from && f.games >= minGames / 2 && f.recent > 0).sort((a, b) => b.recent - a.recent);
    const cut = tier === 0 ? 0.12 : tier === 1 ? 0.35 : 0.7;
    return active
      .slice(0, Math.max(20, Math.round(active.length * cut)))
      .filter((f) => !extra || extra(f))
      .map((f) => f.p);
  }
  const sorted = facts.filter((f) => f.games >= minGames && f.fame > 0).sort((a, b) => b.fame - a.fame);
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
    list = index.pack.players.map((pl, p) => ({ p, key: pl.p === "DEF" ? "" : normalize(pl.n), fame: facts[p]?.fame ?? 0 })).filter((e) => e.key);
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
const HOCKEY_POS_ORDER: Record<string, number> = { L: 1, C: 2, R: 3, D: 5, G: 7 };
const BASE_POS_ORDER: Record<string, number> = { C: 1, "1B": 3, "2B": 4, SS: 5, "3B": 6, OF: 8, DH: 10, SP: 20, RP: 21 };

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
  const sport = index.pack.sport;
  const family = SPORT_GAMES[sport].family;
  const tiles: MysteryTile[] = [{ key: "team", label: family === "hoops" && knowledgeProfile(sport).college ? "School" : "Team", value: gTeam?.a ?? "", state: g.main === t.main ? "hit" : t.teams.includes(g.main) ? "close" : "miss", arrow: null }];
  if (gTeam?.conf || tTeam?.conf) tiles.push({ key: "conf", label: family === "baseball" ? "Lg" : "Conf", value: gTeam?.conf ?? "", state: gTeam?.conf && gTeam.conf === tTeam?.conf ? "hit" : "miss", arrow: null });
  if (gTeam?.div || tTeam?.div) tiles.push({ key: "div", label: "Div", value: gTeam?.div ?? "", state: gTeam?.div && gTeam.div === tTeam?.div && gTeam.conf === tTeam?.conf ? "hit" : "miss", arrow: null });
  const gpos = g.pos;
  const tpos = t.pos;
  const order = family === "hockey" ? HOCKEY_POS_ORDER : family === "baseball" ? BASE_POS_ORDER : POS_ORDER;
  const sameGroup =
    family === "football" ? nflGroup(gpos) === nflGroup(tpos) : family === "hockey" ? (gpos === "G") === (tpos === "G") && (gpos === "D") === (tpos === "D") : family === "baseball" ? ["SP", "RP"].includes(gpos) === ["SP", "RP"].includes(tpos) : false;
  const adjacent = Math.abs((order[gpos] ?? 0) - (order[tpos] ?? 0)) === 1;
  tiles.push({ key: "pos", label: "Pos", value: gpos, state: gpos === tpos ? "hit" : sameGroup || adjacent ? "close" : "miss", arrow: null });
  if (gp.j || tp.j) tiles.push(num("jersey", "#", Number(gp.j) || 0, Number(tp.j) || 0, 2, (n) => String(n)));
  tiles.push(...knowledgeProfile(sport).mysteryTiles(index, g, t, gp, tp, num));
  tiles.push(num("debut", "Debut", g.first, t.first, 2, (n) => (SPORT_GAMES[sport].splitYear ? seasonLabel(sport, n) : String(n))));
  return tiles;
}

export const MYSTERY_GUESSES = 8;

/** Free hints after guesses 3, 5 and 7. */
export function mysteryHints(index: PackIndex, target: number): string[] {
  const t = careerFacts(index)[target];
  const pl = player(index, target);
  if (!t) return [];
  const teams = t.teams.map((i) => index.pack.teams[i]?.a).filter(Boolean);
  const prof = knowledgeProfile(index.pack.sport);
  const hints: string[] = [prof.firstHint(t, pl), prof.careerLine(t)];
  hints.push(`Teams: ${teams.join(", ")}`);
  return hints;
}

// ---------- Grid ----------

function clueDefs(index: PackIndex): ClueDef[] {
  const prof = knowledgeProfile(index.pack.sport);
  const defs: ClueDef[] = index.pack.teams.map((t, i) => ({ key: `team:${i}`, label: t.n, kind: "team" as const, team: i, fits: (f: CareerFacts) => f.teams.includes(i) }));
  return [...defs, ...prof.clues(index)];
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
  const prof = knowledgeProfile(index.pack.sport);
  // College careers are short: "today's players" there means the last six seasons.
  const from = prof.college ? (index.seasons[index.seasons.length - 1] ?? 0) - 5 : nowFrom(index);
  const facts = careerFacts(index).filter((f) => f.games >= prof.gridGames && !isUnit(index, f.p) && (scope === "all" || f.last >= from));
  const teams = defs.filter((d) => d.kind === "team");
  const strip = (d: ClueDef): GridClue => ({ key: d.key, label: d.label, kind: d.kind, ...(d.team !== undefined ? { team: d.team } : {}) });
  if (prof.college) {
    // Hundreds of schools: pick three marks, then three schools that have enough answers under every one.
    const marks = defs.filter((d) => d.kind !== "team");
    for (let attempt = 0; attempt < 200; attempt++) {
      const rng = makeRng(mixSeed(seed, `grid-${attempt}`));
      const rows = rng.shuffle(marks).slice(0, 3);
      const counts = rows.map(() => new Map<number, number[]>());
      for (const f of facts) {
        rows.forEach((r, k) => {
          if (!r.fits(f)) return;
          for (const t of f.teams) {
            const list = counts[k]!.get(t) ?? [];
            list.push(f.p);
            counts[k]!.set(t, list);
          }
        });
      }
      const ok = teams.filter((t) => counts.every((m) => (m.get(t.team ?? -1)?.length ?? 0) >= minAnswers));
      if (ok.length < 3) continue;
      const cols = rng.shuffle(ok).slice(0, 3);
      return { cols: cols.map(strip), rows: rows.map(strip), answers: rows.map((_, k) => cols.map((c) => counts[k]!.get(c.team ?? -1) ?? [])) };
    }
  }
  const others = defs.filter((d) => d.kind !== "team");
  const both = (a: ClueDef, b: ClueDef) => facts.filter((f) => a.fits(f) && b.fits(f)).map((f) => f.p);
  for (let attempt = 0; attempt < 200; attempt++) {
    const rng = makeRng(mixSeed(seed, `grid-${attempt}`));
    const cols = rng.shuffle(teams).slice(0, 3);
    // Rows: two teams and one mark, or one team and two marks (college: three marks).
    const nMarks = prof.college ? 3 : 1 + rng.int(2);
    const rowTeams = rng.shuffle(teams.filter((t) => !cols.includes(t))).slice(0, 3 - nMarks);
    const rowMarks = rng.shuffle(others).slice(0, nMarks);
    const rows = rng.shuffle([...rowTeams, ...rowMarks]);
    const answers = rows.map((r) => cols.map((c) => both(r, c)));
    if (answers.every((line) => line.every((cell) => cell.length >= minAnswers))) {
      return { cols: cols.map(strip), rows: rows.map(strip), answers };
    }
  }
  // Fallback: three teams by three teams with the most shared players.
  const rng = makeRng(seed);
  const cols = rng.shuffle(teams).slice(0, 3);
  const rows = rng.shuffle(teams.filter((t) => !cols.includes(t))).slice(0, 3);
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
  if (f) clues.push(knowledgeProfile(sport).careerLine(f));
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
  const min = knowledgeProfile(index.pack.sport).chainGames;
  const out = new Set<number>();
  if (isUnit(index, p)) return out;
  for (const ri of index.byPlayer[p] ?? []) {
    const r = row(index, ri);
    if (rowStat(r, "gp") < min) continue;
    for (const oi of index.byTeamSeason[r.ts] ?? []) {
      const o = row(index, oi);
      if (o.p !== p && rowStat(o, "gp") >= min && !isUnit(index, o.p)) out.add(o.p);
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
  const min = knowledgeProfile(index.pack.sport).chainGames;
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
          if (rowStat(o, "gp") < min || prevPlayer.has(o.p) || isUnit(index, o.p)) continue;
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

export function statPacks(sport: GameSport): StatPack[] {
  return knowledgeProfile(sport).statPacks;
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
  index.pack.players.forEach((pl, p) => {
    if (pl.p === "DEF") return;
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
