/**
 * League lore (pure). One shape for every season — imported ESPN history and
 * native BB seasons — keyed by resolved franchise id (team id or "former:" label).
 */

export interface LoreGame {
  id: string;
  season: number;
  week: number;
  homeId: string;
  awayId: string;
  homePts: number;
  awayPts: number;
  playoff: boolean;
  /** Imported box score available (season-week-espnHome-espnAway). */
  box: boolean;
  /** App seasons: a consolation-bracket game (also playoff: true). Never a title or playoff-trip game. */
  consolation?: boolean;
  /** App seasons: the bracket's own round name ("Quarterfinal", "Consolation Semifinal"). */
  round?: string | null;
  /** App seasons: bracket seeds as the app seeded them. */
  homeSeed?: number | null;
  awaySeed?: number | null;
}

export interface LoreRosterRow {
  season: number;
  week: number;
  /** Daily evidence period, while week remains the fantasy matchup identity. */
  period?: number;
  team: string; // franchise id
  player: string;
  name: string;
  pos: string;
  slot: string; // starter slot label or BE / IR
  pts: number;
}

export interface LoreTrade {
  id: string;
  season: number;
  week: number;
  teamA: string;
  teamB: string;
  aGets: { id: string; name: string; pos: string }[];
  bGets: { id: string; name: string; pos: string }[];
  /** When it happened (ISO), to order trades made in the same week. */
  at?: string;
}

export interface LorePick {
  season: number;
  overall: number;
  round: number;
  team: string;
  player: string;
  name: string;
  pos: string;
}

export const isStarter = (slot: string) => slot !== "BE" && slot !== "BN" && slot !== "IR";
const r1 = (n: number) => Math.round(n * 10) / 10;

// ---------- standings / trophies ----------

export interface SeasonRow { team: string; w: number; l: number; t: number; pf: number; pa: number }

export function standings(games: LoreGame[], season: number): SeasonRow[] {
  const m = new Map<string, SeasonRow>();
  const get = (t: string) => m.get(t) ?? (m.set(t, { team: t, w: 0, l: 0, t: 0, pf: 0, pa: 0 }), m.get(t)!);
  for (const g of games) {
    if (g.season !== season || g.playoff) continue;
    const h = get(g.homeId), a = get(g.awayId);
    h.pf += g.homePts; h.pa += g.awayPts; a.pf += g.awayPts; a.pa += g.homePts;
    if (g.homePts > g.awayPts) { h.w++; a.l++; } else if (g.homePts < g.awayPts) { a.w++; h.l++; } else { h.t++; a.t++; }
  }
  return [...m.values()].map((r) => ({ ...r, pf: r1(r.pf), pa: r1(r.pa) })).sort((x, y) => y.w - x.w || x.l - y.l || y.pf - x.pf);
}

export interface SeasonTrophies { season: number; champion: string | null; runnerUp: string | null; regTop: string | null; last: string | null; playoffTeams: string[] }

export function seasonTrophies(games: LoreGame[], season: number): SeasonTrophies {
  const st = standings(games, season);
  const po = games.filter((g) => g.season === season && g.playoff && !g.consolation);
  const finalWeek = Math.max(0, ...po.map((g) => g.week));
  const finals = po.filter((g) => g.week === finalWeek);
  // The title game is the only playoff game in the last week (other games there are consolation).
  const fin = finals.length === 1 ? finals[0] : null;
  const won = fin && fin.homePts !== fin.awayPts ? (fin.homePts > fin.awayPts ? fin.homeId : fin.awayId) : null;
  return {
    season,
    champion: won,
    runnerUp: fin && won ? (won === fin.homeId ? fin.awayId : fin.homeId) : null,
    regTop: st[0]?.team ?? null,
    last: st[st.length - 1]?.team ?? null,
    playoffTeams: [...new Set(po.flatMap((g) => [g.homeId, g.awayId]))],
  };
}

export const seasonsOf = (games: LoreGame[]) => [...new Set(games.map((g) => g.season))].sort((a, b) => b - a);

// ---------- record book ----------

export interface ScoreRec { game: LoreGame; team: string; opp: string; pts: number; oppPts: number }

function sides(games: LoreGame[]): ScoreRec[] {
  return games.flatMap((g) => [
    { game: g, team: g.homeId, opp: g.awayId, pts: g.homePts, oppPts: g.awayPts },
    { game: g, team: g.awayId, opp: g.homeId, pts: g.awayPts, oppPts: g.homePts },
  ]);
}

export interface Streak { team: string; kind: "W" | "L"; len: number; from: string; to: string }

export function recordBook(games: LoreGame[], top = 5) {
  const s = sides(games).filter((x) => x.pts > 0 || x.oppPts > 0);
  const wins = s.filter((x) => x.pts > x.oppPts);
  const seasonPf = seasonsOf(games).flatMap((yr) => standings(games, yr).map((r) => ({ season: yr, team: r.team, pf: r.pf, w: r.w, l: r.l })));
  return {
    highs: [...s].sort((a, b) => b.pts - a.pts).slice(0, top),
    lows: [...s].sort((a, b) => a.pts - b.pts).slice(0, top),
    blowouts: [...wins].sort((a, b) => b.pts - b.oppPts - (a.pts - a.oppPts)).slice(0, top),
    closest: [...wins].sort((a, b) => a.pts - a.oppPts - (b.pts - b.oppPts)).slice(0, top),
    bestSeasons: [...seasonPf].sort((a, b) => b.pf - a.pf).slice(0, top),
    bestRecords: [...seasonPf].sort((a, b) => b.w - a.w || b.pf - a.pf).slice(0, top),
    streaks: streaks(games).slice(0, top * 2),
    playoffHighs: [...s.filter((x) => x.game.playoff && !x.game.consolation)].sort((a, b) => b.pts - a.pts).slice(0, top),
  };
}

export function streaks(games: LoreGame[]): Streak[] {
  const ordered = [...games].sort((a, b) => a.season - b.season || a.week - b.week);
  const by = new Map<string, { res: "W" | "L" | "T"; label: string }[]>();
  for (const x of sides(ordered)) {
    const res = x.pts > x.oppPts ? "W" : x.pts < x.oppPts ? "L" : "T";
    (by.get(x.team) ?? (by.set(x.team, []), by.get(x.team)!)).push({ res, label: `${x.game.season} W${x.game.week}` });
  }
  const out: Streak[] = [];
  for (const [team, list] of by) {
    for (const kind of ["W", "L"] as const) {
      let best = { len: 0, from: "", to: "" }, len = 0, from = "";
      for (const r of list) {
        if (r.res === kind) { if (!len) from = r.label; len++; if (len > best.len) best = { len, from, to: r.label }; } else len = 0;
      }
      if (best.len >= 2) out.push({ team, kind, ...best });
    }
  }
  return out.sort((a, b) => b.len - a.len);
}

// ---------- careers ----------

export interface Career {
  team: string; seasons: number[]; w: number; l: number; t: number; pf: number; pa: number;
  pw: number; pl: number; titles: number[]; runnerUps: number[]; playoffs: number; lasts: number[];
  best: { season: number; w: number; l: number; pf: number } | null; high: number;
}

export function careers(games: LoreGame[]): Career[] {
  const m = new Map<string, Career>();
  const get = (t: string) =>
    m.get(t) ?? (m.set(t, { team: t, seasons: [], w: 0, l: 0, t: 0, pf: 0, pa: 0, pw: 0, pl: 0, titles: [], runnerUps: [], playoffs: 0, lasts: [], best: null, high: 0 }), m.get(t)!);
  for (const yr of seasonsOf(games)) {
    for (const r of standings(games, yr)) {
      const c = get(r.team);
      c.seasons.push(yr); c.w += r.w; c.l += r.l; c.t += r.t; c.pf += r.pf; c.pa += r.pa;
      if (!c.best || r.w > c.best.w || (r.w === c.best.w && r.pf > c.best.pf)) c.best = { season: yr, w: r.w, l: r.l, pf: r.pf };
    }
    const tr = seasonTrophies(games, yr);
    if (tr.champion) get(tr.champion).titles.push(yr);
    if (tr.runnerUp) get(tr.runnerUp).runnerUps.push(yr);
    if (tr.last) get(tr.last).lasts.push(yr);
    for (const t of tr.playoffTeams) get(t).playoffs++;
  }
  for (const x of sides(games)) {
    const c = get(x.team);
    c.high = Math.max(c.high, x.pts);
    if (x.game.playoff && !x.game.consolation) { if (x.pts > x.oppPts) c.pw++; else if (x.pts < x.oppPts) c.pl++; }
  }
  return [...m.values()].map((c) => ({ ...c, pf: r1(c.pf), pa: r1(c.pa) })).sort((a, b) => b.titles.length - a.titles.length || b.w - a.w);
}

export const winPct = (c: { w: number; l: number; t: number }) => (c.w + c.l + c.t ? (c.w + c.t / 2) / (c.w + c.l + c.t) : 0);

// ---------- head to head ----------

export function headToHead(games: LoreGame[], a: string, b: string) {
  const list = games
    .filter((g) => (g.homeId === a && g.awayId === b) || (g.homeId === b && g.awayId === a))
    .sort((x, y) => y.season - x.season || y.week - x.week)
    .map((g) => {
      const ap = g.homeId === a ? g.homePts : g.awayPts, bp = g.homeId === a ? g.awayPts : g.homePts;
      return { game: g, ap, bp };
    });
  const aw = list.filter((x) => x.ap > x.bp).length, bw = list.filter((x) => x.bp > x.ap).length;
  return { games: list, aw, bw, ties: list.length - aw - bw, apf: r1(list.reduce((s, x) => s + x.ap, 0)), bpf: r1(list.reduce((s, x) => s + x.bp, 0)) };
}

// ---------- optimal lineups ----------

const FLEX: Record<string, string[]> = {
  G: ["PG", "SG"], F: ["SF", "PF"], UTIL: ["PG", "SG", "SF", "PF", "C"],
  FLEX: ["RB", "WR", "TE"], "RB/WR": ["RB", "WR"], "WR/TE": ["WR", "TE"], "RB/WR/TE": ["RB", "WR", "TE"],
  OP: ["QB", "RB", "WR", "TE"], SUPERFLEX: ["QB", "RB", "WR", "TE"], "QB/RB/WR/TE": ["QB", "RB", "WR", "TE"],
};

/** Best possible starting score from a pool given the slot labels a team used. */
export function optimalScore(slots: string[], pool: { player: string; pos: string; pts: number }[]): number {
  const used = new Set<string>();
  const sorted = [...pool].sort((a, b) => b.pts - a.pts);
  const order = [...slots].sort((a, b) => (FLEX[a]?.length ?? 1) - (FLEX[b]?.length ?? 1));
  let total = 0;
  for (const s of order) {
    const ok = FLEX[s] ?? [s];
    const p = sorted.find((x) => !used.has(x.player) && ok.includes(x.pos));
    if (p) { used.add(p.player); total += p.pts; }
  }
  return r1(total);
}

// ---------- trades ----------

/** Rebuild trades from week-to-week roster snapshots: players crossing directly between two teams both ways. */
export function tradesFromRosters(rows: LoreRosterRow[], season: number): LoreTrade[] {
  const byWeek = new Map<number, Map<string, LoreRosterRow>>();
  for (const r of rows) if (r.season === season) (byWeek.get(r.week) ?? (byWeek.set(r.week, new Map()), byWeek.get(r.week)!)).set(r.player, r);
  const weeks = [...byWeek.keys()].sort((a, b) => a - b);
  const out: LoreTrade[] = [];
  for (let i = 1; i < weeks.length; i++) {
    const wk = weeks[i]!;
    const prev = byWeek.get(weeks[i - 1]!)!, cur = byWeek.get(wk)!;
    const pairs = new Map<string, { a: string; b: string; aGets: LoreRosterRow[]; bGets: LoreRosterRow[] }>();
    for (const [pid, now] of cur) {
      const was = prev.get(pid);
      if (!was || was.team === now.team) continue;
      const [a, b] = [was.team, now.team].sort() as [string, string];
      const k = `${a}|${b}`;
      const p = pairs.get(k) ?? (pairs.set(k, { a, b, aGets: [], bGets: [] }), pairs.get(k)!);
      (now.team === a ? p.aGets : p.bGets).push(now);
    }
    for (const p of pairs.values()) {
      if (!p.aGets.length || !p.bGets.length) continue;
      const it = (r: LoreRosterRow) => ({ id: r.player, name: r.name, pos: r.pos });
      out.push({ id: `${season}-${wk}-${p.a}-${p.b}`, season, week: wk, teamA: p.a, teamB: p.b, aGets: p.aGets.map(it), bGets: p.bGets.map(it) });
    }
  }
  return out;
}

/**
 * Weekly rows for traded players in a season without imported box scores (the
 * current BB season): who held each player week to week comes from the trades
 * themselves (the team that gave him up held him from week 1 until his first
 * trade, then each receiver until the next trade moved him on), and the points
 * are his real weekly points in league scoring. Rows count as started (slot
 * "FLEX"), since past weekly lineups aren't kept. Only finished weeks.
 */
export function tradeHoldRows(trades: LoreTrade[], season: number, pts: Map<string, Record<number, number>>, lastFinal: number): LoreRosterRow[] {
  const chron = trades.filter((t) => t.season === season).sort((x, y) => x.week - y.week || (x.at ?? "").localeCompare(y.at ?? "") || x.id.localeCompare(y.id));
  const moves = new Map<string, { week: number; from: string; to: string; name: string; pos: string }[]>();
  for (const t of chron) for (const [gets, to, from] of [[t.aGets, t.teamA, t.teamB], [t.bGets, t.teamB, t.teamA]] as const) {
    for (const p of gets) (moves.get(p.id) ?? (moves.set(p.id, []), moves.get(p.id)!)).push({ week: t.week, from, to, name: p.name, pos: p.pos });
  }
  const out: LoreRosterRow[] = [];
  for (const [player, list] of moves) {
    const weekly = pts.get(player);
    if (!weekly) continue;
    const spans: { team: string; from: number; to: number }[] = [{ team: list[0]!.from, from: 1, to: list[0]!.week - 1 }];
    list.forEach((m, i) => spans.push({ team: m.to, from: m.week, to: (list[i + 1]?.week ?? lastFinal + 1) - 1 }));
    for (const s of spans) for (let w = Math.max(1, s.from); w <= Math.min(s.to, lastFinal); w++) {
      const v = weekly[w];
      if (typeof v === "number") out.push({ season, week: w, team: s.team, player, name: list[0]!.name, pos: list[0]!.pos, slot: "FLEX", pts: v });
    }
  }
  return out;
}

/** Started points each side got from what they received, from the trade week on. */
export function tradeValue(t: LoreTrade, rows: LoreRosterRow[]) {
  const sum = (team: string, ids: string[]) =>
    r1(rows.filter((r) => r.season === t.season && r.week >= t.week && r.team === team && ids.includes(r.player) && isStarter(r.slot)).reduce((s, r) => s + r.pts, 0));
  return { a: sum(t.teamA, t.aGets.map((x) => x.id)), b: sum(t.teamB, t.bGets.map((x) => x.id)) };
}

/** Each team's record had no trade happened: re-score each week with the untraded roster's best lineup. */
export function noTradeRecords(games: LoreGame[], rows: LoreRosterRow[], trades: LoreTrade[], season: number) {
  const seasonRows = rows.filter((r) => r.season === season);
  const key = (team: string, week: number) => `${team}:${week}`;
  const roster = new Map<string, LoreRosterRow[]>();
  const anyWeek = new Map<string, LoreRosterRow>(); // player:week -> row anywhere
  for (const r of seasonRows) {
    (roster.get(key(r.team, r.week)) ?? (roster.set(key(r.team, r.week), []), roster.get(key(r.team, r.week))!)).push(r);
    anyWeek.set(`${r.player}:${r.week}`, r);
  }
  const st = trades.filter((t) => t.season === season).sort((a, b) => a.week - b.week);
  const altScore = (team: string, g: LoreGame, actual: number) => {
    const list = roster.get(key(team, g.week));
    if (!list) return actual;
    const gained = new Set<string>(), lost = new Set<string>();
    for (const t of st) {
      if (t.week > g.week) break;
      const mine = t.teamA === team ? t.aGets : t.teamB === team ? t.bGets : null;
      const theirs = t.teamA === team ? t.bGets : t.teamB === team ? t.aGets : null;
      if (!mine || !theirs) continue;
      for (const p of mine) { if (lost.has(p.id)) lost.delete(p.id); else gained.add(p.id); }
      for (const p of theirs) { if (gained.has(p.id)) gained.delete(p.id); else lost.add(p.id); }
    }
    if (!gained.size && !lost.size) return actual;
    const slots = list.filter((r) => isStarter(r.slot)).map((r) => r.slot);
    const pool = list.filter((r) => !gained.has(r.player)).map((r) => ({ player: r.player, pos: r.pos, pts: r.pts }));
    for (const id of lost) {
      const r = anyWeek.get(`${id}:${g.week}`);
      if (r && !pool.some((p) => p.player === id)) pool.push({ player: id, pos: r.pos, pts: r.pts });
    }
    const real = optimalScore(slots, list.map((r) => ({ player: r.player, pos: r.pos, pts: r.pts })));
    return r1(actual + optimalScore(slots, pool) - real);
  };
  const out = new Map<string, { team: string; w: number; l: number; aw: number; al: number }>();
  const get = (t: string) => out.get(t) ?? (out.set(t, { team: t, w: 0, l: 0, aw: 0, al: 0 }), out.get(t)!);
  for (const g of games) {
    if (g.season !== season || g.playoff) continue;
    const h = altScore(g.homeId, g, g.homePts), a = altScore(g.awayId, g, g.awayPts);
    const H = get(g.homeId), A = get(g.awayId);
    if (g.homePts > g.awayPts) { H.aw++; A.al++; } else if (g.homePts < g.awayPts) { A.aw++; H.al++; }
    if (h > a) { H.w++; A.l++; } else if (h < a) { A.w++; H.l++; }
  }
  return [...out.values()].sort((x, y) => y.w - x.w);
}

// ---------- drafts ----------

/** Kickers and defenses are skipped in draft grading; QBs count at this share since they score more by default. */
export const DRAFT_SKIP = new Set(["K", "PK", "DST", "D/ST", "DEF", "D"]);
export const DRAFT_QB_WEIGHT = 0.7;

export function draftGrades(picks: LorePick[], rows: LoreRosterRow[], season: number) {
  const pts = new Map<string, number>();
  const pos = new Map<string, string>();
  for (const r of rows) {
    if (r.season !== season) continue;
    if (r.pos) pos.set(r.player, r.pos.toUpperCase());
    if (isStarter(r.slot)) pts.set(r.player, (pts.get(r.player) ?? 0) + r.pts);
  }
  const sp = picks.filter((p) => p.season === season);
  const posOf = (p: LorePick) => (p.pos || pos.get(p.player) || "").toUpperCase();
  const skip = (p: LorePick) => DRAFT_SKIP.has(posOf(p));
  const adj = (p: LorePick) => (pts.get(p.player) ?? 0) * (posOf(p) === "QB" ? DRAFT_QB_WEIGHT : 1);
  const live = sp.filter((p) => !skip(p));
  const slot = new Map([...live].sort((a, b) => a.overall - b.overall).map((p, i) => [p.player, i + 1]));
  const rank = new Map([...live].sort((a, b) => adj(b) - adj(a)).map((p, i) => [p.player, i + 1]));
  const graded = sp.map((p) => ({
    ...p, pts: r1(pts.get(p.player) ?? 0), skip: skip(p),
    value: skip(p) ? 0 : (slot.get(p.player) ?? 0) - (rank.get(p.player) ?? live.length),
  }));
  const rounds = Math.max(0, ...sp.map((p) => p.round));
  const gradable = graded.filter((p) => !p.skip);
  return {
    picks: graded.sort((a, b) => a.overall - b.overall),
    steals: gradable.filter((p) => p.round > Math.min(4, rounds / 3)).sort((a, b) => b.value - a.value).slice(0, 15),
    busts: gradable.filter((p) => p.round <= 3).sort((a, b) => a.value - b.value).slice(0, 15),
  };
}

// ---------- superlatives ----------

export interface Superlative { key: string; title: string; blurb: string; team: string; value: string }

export function superlatives(games: LoreGame[], rows: LoreRosterRow[], trades: LoreTrade[], picks: LorePick[], season: number | "all"): Superlative[] {
  const yrs = season === "all" ? seasonsOf(games) : [season];
  const gs = games.filter((g) => yrs.includes(g.season));
  const add = (m: Map<string, number>, k: string, v: number) => m.set(k, (m.get(k) ?? 0) + v);
  const top = (m: Map<string, number>, low = false) => [...m].sort((a, b) => (low ? a[1] - b[1] : b[1] - a[1]))[0];
  const out: Superlative[] = [];
  const push = (key: string, title: string, blurb: string, e: [string, number] | undefined, fmt: (n: number) => string) => {
    if (e && Number.isFinite(e[1])) out.push({ key, title, blurb, team: e[0], value: fmt(e[1]) });
  };
  const pf = new Map<string, number>(), pa = new Map<string, number>(), heart = new Map<string, number>(), lucky = new Map<string, number>();
  const s = sides(gs.filter((g) => !g.playoff));
  for (const x of s) {
    add(pf, x.team, x.pts); add(pa, x.team, x.oppPts);
    if (x.pts < x.oppPts && x.oppPts - x.pts < 5) add(heart, x.team, 1);
    if (x.pts > x.oppPts && x.pts - x.oppPts < 5) add(lucky, x.team, 1);
  }
  push("scorer", "Scoring Machine", "Most regular-season points", top(pf), (n) => `${r1(n)} pts`);
  push("unlucky", "Cursed Schedule", "Most points scored against them", top(pa), (n) => `${r1(n)} against`);
  push("heart", "Heartbreak Kid", "Most losses by under 5", top(heart), (n) => `${n} losses`);
  push("escape", "Escape Artist", "Most wins by under 5", top(lucky), (n) => `${n} wins`);
  const high = [...s].sort((a, b) => b.pts - a.pts)[0];
  if (high) out.push({ key: "boom", title: "Boom Week", blurb: `Biggest single week (${high.game.season} W${high.game.week})`, team: high.team, value: `${r1(high.pts)} pts` });
  // Box-score based
  const yrRows = rows.filter((r) => yrs.includes(r.season));
  if (yrRows.length) {
    const bench = new Map<string, number>(), eff = new Map<string, number>(), opt = new Map<string, number>();
    const tw = new Map<string, LoreRosterRow[]>();
    for (const r of yrRows) (tw.get(`${r.season}:${r.period ?? r.week}:${r.team}`) ?? (tw.set(`${r.season}:${r.period ?? r.week}:${r.team}`, []), tw.get(`${r.season}:${r.period ?? r.week}:${r.team}`)!)).push(r);
    for (const [k, list] of tw) {
      const team = k.split(":").slice(2).join(":");
      const started = list.filter((r) => isStarter(r.slot));
      const act = started.reduce((a, r) => a + r.pts, 0);
      add(bench, team, list.filter((r) => r.slot === "BE").reduce((a, r) => a + r.pts, 0));
      add(eff, team, act); add(opt, team, optimalScore(started.map((r) => r.slot), list));
    }
    const ratio = new Map([...eff].map(([t, v]) => [t, opt.get(t) ? v / opt.get(t)! : 0]));
    push("coach", "Lineup Genius", "Best start/sit accuracy", top(ratio), (n) => `${Math.round(n * 100)}% of best`);
    push("benched", "Bench Warmer", "Most points left on the bench", top(bench), (n) => `${r1(n)} pts`);
    push("sitter", "Wrong Guys", "Worst start/sit accuracy", top(ratio, true), (n) => `${Math.round(n * 100)}% of best`);
  }
  const yrTrades = trades.filter((t) => yrs.includes(t.season));
  if (yrTrades.length) {
    const net = new Map<string, number>(), count = new Map<string, number>();
    for (const t of yrTrades) {
      const v = tradeValue(t, rows);
      add(net, t.teamA, v.a - v.b); add(net, t.teamB, v.b - v.a);
      add(count, t.teamA, 1); add(count, t.teamB, 1);
    }
    push("trader", "Trade Shark", "Most net started points from trades", top(net), (n) => `${n > 0 ? "+" : ""}${r1(n)} pts`);
    push("fleeced", "Got Fleeced", "Worst net from trades", top(net, true), (n) => `${r1(n)} pts`);
    push("busy", "Wheeler Dealer", "Most trades made", top(count), (n) => `${n} trades`);
  }
  const drafted = yrs.flatMap((y) => draftGrades(picks, rows, y).picks);
  if (drafted.some((p) => p.pts > 0)) {
    const v = new Map<string, number>();
    for (const p of drafted) add(v, p.team, p.pts);
    push("drafter", "Draft Wizard", "Most started points from drafted players", top(v), (n) => `${r1(n)} pts`);
  }
  if (season === "all") {
    const c = careers(games);
    const tit = c.filter((x) => x.titles.length).sort((a, b) => b.titles.length - a.titles.length)[0];
    if (tit) out.unshift({ key: "dynasty", title: "Dynasty", blurb: "Most championships", team: tit.team, value: `${tit.titles.length}x (${tit.titles.join(", ")})` });
    const bridesmaid = c.filter((x) => x.playoffs && !x.titles.length).sort((a, b) => b.playoffs - a.playoffs)[0];
    if (bridesmaid) out.push({ key: "bridesmaid", title: "Always a Bridesmaid", blurb: "Most playoff trips without a title", team: bridesmaid.team, value: `${bridesmaid.playoffs} trips` });
    const sacko = c.filter((x) => x.lasts.length).sort((a, b) => b.lasts.length - a.lasts.length)[0];
    if (sacko) out.push({ key: "sacko", title: "Basement Dweller", blurb: "Most last-place finishes", team: sacko.team, value: `${sacko.lasts.length}x` });
  }
  return out;
}

// ---------- trade stats (Trades tab) ----------

export interface TradeAsset {
  player: string; name: string; pos: string; season: number; week: number; to: string; from: string; tradeId: string;
  /** Started points for the team that got him, from the trade week on (while he stayed). */
  pts: number; starts: number;
  /** Started points for the team that gave him up, earlier that season. */
  beforePts: number; beforeStarts: number;
  /** What he was worth to the team that got him in this deal: points while there, plus his share of what they flipped him for. */
  value: number;
  /** Set when that team traded him away again the same season. */
  flip?: { tradeId: string; week: number; held: number; share: number };
}
export interface TradeStats {
  summary: { trades: number; players: number; managers: number; busiestWeek: { season: number; week: number; count: number } | null };
  mostTraded: { player: string; name: string; pos: string; times: number; seasons: number[]; teams: string[]; moves: { tradeId: string; season: number; week: number; from: string; to: string }[] }[];
  bestAssets: TradeAsset[];
  /** Scored far more per start after the trade than before it. */
  steals: (TradeAsset & { ppgBefore: number; ppgAfter: number; jump: number })[];
  /** Scored far less per start after the trade than before it. */
  busts: (TradeAsset & { ppgBefore: number; ppgAfter: number; drop: number })[];
  teams: { team: string; trades: number; won: number; lost: number; even: number; got: number; gave: number; net: number; best: { tradeId: string; margin: number } | null; worst: { tradeId: string; margin: number } | null }[];
  partners: { a: string; b: string; count: number; tradeIds: string[] }[];
  biggestWins: { tradeId: string; season: number; week: number; winner: string; loser: string; margin: number; won: number; lost: number }[];
  bySeason: { season: number; count: number }[];
  byWeek: { week: number; count: number }[];
  byPos: { pos: string; count: number }[];
  /** Every player in every trade, with before/after numbers (for the trade detail view). */
  assets: TradeAsset[];
}

/**
 * Trade stats for the trades given (one season or all of them): who gets moved
 * the most, the best players anyone traded for, steals and busts (points per
 * start before vs after), each manager's record and net, partners, the most
 * lopsided deals, and when/what gets traded. Points come only from imported
 * weekly rosters (started slots), so seasons without box scores count trades
 * but not points.
 */
export function tradeStats(trades: LoreTrade[], rows: LoreRosterRow[]): TradeStats {
  const started = new Map<string, LoreRosterRow[]>();
  for (const r of rows) if (isStarter(r.slot)) { const k = `${r.season}:${r.team}:${r.player}`; (started.get(k) ?? (started.set(k, []), started.get(k)!)).push(r); }
  const sum = (season: number, team: string, player: string, keep: (w: number) => boolean) => {
    const list = (started.get(`${season}:${team}:${player}`) ?? []).filter((r) => keep(r.week));
    return { pts: r1(list.reduce((s, r) => s + r.pts, 0)), starts: list.length };
  };
  const times = new Map<string, TradeStats["mostTraded"][number]>();
  const assets: TradeAsset[] = [];
  const team = new Map<string, { trades: number; won: number; lost: number; even: number; got: number; gave: number; best: { tradeId: string; margin: number } | null; worst: { tradeId: string; margin: number } | null }>();
  const pair = new Map<string, string[]>();
  const wins: TradeStats["biggestWins"] = [];
  const seasons = new Map<number, number>(), weeks = new Map<number, number>(), pos = new Map<string, number>(), seasonWeek = new Map<string, number>();
  const bump = (id: string) => team.get(id) ?? (team.set(id, { trades: 0, won: 0, lost: 0, even: 0, got: 0, gave: 0, best: null, worst: null }), team.get(id)!);
  const chron = [...trades].sort((x, y) => x.season - y.season || x.week - y.week || (x.at ?? "").localeCompare(y.at ?? "") || x.id.localeCompare(y.id));
  // Chain credit, newest deal first: a player a team got and later flipped is
  // worth to them what he scored there plus his share of the flip's return.
  const credit = new Map<string, { value: number; flip?: TradeAsset["flip"] }>();
  const sideValue = new Map<string, number>();
  for (let i = chron.length - 1; i >= 0; i--) {
    const t = chron[i]!;
    for (const [gets, to] of [[t.aGets, t.teamA], [t.bGets, t.teamB]] as const) {
      let tot = 0;
      for (const p of gets) {
        const next = chron.slice(i + 1).find((n) => n.season === t.season && ((n.teamA === to && n.bGets.some((g) => g.id === p.id)) || (n.teamB === to && n.aGets.some((g) => g.id === p.id))));
        let c: { value: number; flip?: TradeAsset["flip"] };
        if (!next) c = { value: sum(t.season, to, p.id, (w) => w >= t.week).pts };
        else {
          const held = sum(t.season, to, p.id, (w) => w >= t.week && w < next.week).pts;
          const other = next.teamA === to ? next.teamB : next.teamA;
          const gave = next.teamA === to ? next.bGets : next.aGets;
          const weights = gave.map((g) => Math.max(0, credit.get(`${next.id}:${other}:${g.id}`)?.value ?? 0));
          const total = weights.reduce((x, y) => x + y, 0);
          const share = total > 0 ? weights[gave.findIndex((g) => g.id === p.id)]! / total : 1 / gave.length;
          c = { value: r1(held + share * (sideValue.get(`${next.id}:${to}`) ?? 0)), flip: { tradeId: next.id, week: next.week, held, share: r1(share * 100) / 100 } };
        }
        credit.set(`${t.id}:${to}:${p.id}`, c);
        tot += c.value;
      }
      sideValue.set(`${t.id}:${to}`, r1(tot));
    }
  }
  for (const t of chron) {
    seasons.set(t.season, (seasons.get(t.season) ?? 0) + 1);
    weeks.set(t.week, (weeks.get(t.week) ?? 0) + 1);
    seasonWeek.set(`${t.season}:${t.week}`, (seasonWeek.get(`${t.season}:${t.week}`) ?? 0) + 1);
    const pk = [t.teamA, t.teamB].sort().join("|");
    pair.set(pk, [...(pair.get(pk) ?? []), t.id]);
    let a = 0, b = 0;
    for (const [gets, to, from] of [[t.aGets, t.teamA, t.teamB], [t.bGets, t.teamB, t.teamA]] as const) {
      for (const p of gets) {
        const m = times.get(p.id) ?? (times.set(p.id, { player: p.id, name: p.name, pos: p.pos, times: 0, seasons: [], teams: [], moves: [] }), times.get(p.id)!);
        m.times++;
        if (!m.seasons.includes(t.season)) m.seasons.push(t.season);
        if (!m.teams.includes(to)) m.teams.push(to);
        m.moves.push({ tradeId: t.id, season: t.season, week: t.week, from, to });
        pos.set(p.pos || "?", (pos.get(p.pos || "?") ?? 0) + 1);
        const after = sum(t.season, to, p.id, (w) => w >= t.week);
        const before = sum(t.season, from, p.id, (w) => w < t.week);
        const c = credit.get(`${t.id}:${to}:${p.id}`) ?? { value: after.pts };
        assets.push({ player: p.id, name: p.name, pos: p.pos, season: t.season, week: t.week, to, from, tradeId: t.id, pts: after.pts, starts: after.starts, beforePts: before.pts, beforeStarts: before.starts, value: c.value, ...(c.flip ? { flip: c.flip } : {}) });
        // Totals count each point once (where it was scored); the deal's grade uses chain credit.
        if (to === t.teamA) a += after.pts; else b += after.pts;
      }
    }
    const A = bump(t.teamA), B = bump(t.teamB);
    A.trades++; B.trades++;
    A.got += a; A.gave += b; B.got += b; B.gave += a;
    const ca = sideValue.get(`${t.id}:${t.teamA}`) ?? a, cb = sideValue.get(`${t.id}:${t.teamB}`) ?? b;
    const margin = r1(ca - cb);
    if (margin > 0) { A.won++; B.lost++; } else if (margin < 0) { B.won++; A.lost++; } else { A.even++; B.even++; }
    for (const [T, m] of [[A, margin], [B, -margin]] as const) {
      if (!T.best || m > T.best.margin) T.best = { tradeId: t.id, margin: m };
      if (!T.worst || m < T.worst.margin) T.worst = { tradeId: t.id, margin: m };
    }
    if (margin !== 0) wins.push({ tradeId: t.id, season: t.season, week: t.week, winner: ca > cb ? t.teamA : t.teamB, loser: ca > cb ? t.teamB : t.teamA, margin: Math.abs(margin), won: r1(Math.max(ca, cb)), lost: r1(Math.min(ca, cb)) });
  }
  const per = (pts: number, n: number) => (n ? r1(pts / n) : 0);
  const rated = assets.filter((x) => x.starts >= 2 && x.beforeStarts >= 2).map((x) => ({ ...x, ppgBefore: per(x.beforePts, x.beforeStarts), ppgAfter: per(x.pts, x.starts) }));
  const busiest = [...seasonWeek.entries()].sort((x, y) => y[1] - x[1])[0];
  return {
    summary: { trades: trades.length, players: assets.length, managers: team.size, busiestWeek: busiest && busiest[1] > 1 ? { season: Number(busiest[0].split(":")[0]), week: Number(busiest[0].split(":")[1]), count: busiest[1] } : null },
    mostTraded: [...times.values()].sort((x, y) => y.times - x.times || x.name.localeCompare(y.name)).slice(0, 20).map((m) => ({ ...m, seasons: m.seasons.sort((p, q) => p - q) })),
    bestAssets: assets.filter((x) => x.pts > 0).sort((x, y) => y.pts - x.pts).slice(0, 20),
    steals: rated.map((x) => ({ ...x, jump: r1(x.ppgAfter - x.ppgBefore) })).filter((x) => x.jump > 0).sort((x, y) => y.jump - x.jump).slice(0, 10),
    busts: rated.map((x) => ({ ...x, drop: r1(x.ppgBefore - x.ppgAfter) })).filter((x) => x.drop > 0 && x.ppgBefore >= 6).sort((x, y) => y.drop - x.drop).slice(0, 10),
    teams: [...team.entries()].map(([id, v]) => ({ team: id, ...v, got: r1(v.got), gave: r1(v.gave), net: r1(v.got - v.gave) })).sort((x, y) => y.net - x.net || y.trades - x.trades),
    partners: [...pair.entries()].map(([k, ids]) => { const [a = "", b = ""] = k.split("|"); return { a, b, count: ids.length, tradeIds: ids }; }).sort((x, y) => y.count - x.count).slice(0, 10),
    biggestWins: wins.sort((x, y) => y.margin - x.margin).slice(0, 15),
    bySeason: [...seasons.entries()].map(([season, count]) => ({ season, count })).sort((x, y) => y.season - x.season),
    byWeek: [...weeks.entries()].map(([week, count]) => ({ week, count })).sort((x, y) => x.week - y.week),
    byPos: [...pos.entries()].map(([p, count]) => ({ pos: p, count })).sort((x, y) => y.count - x.count),
    assets,
  };
}
