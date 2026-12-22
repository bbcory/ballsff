/**
 * History 2.0 (Dec 21, 2026, Cory: "rework/upgrade the history section entirely… be able to see every
 * season's playoff bracket"). Pure season views built from LoreGame lists, for imported ESPN seasons and
 * the app's own seasons alike. Nothing here reads data: the screens derive it from getLore's games.
 *
 * Brackets are traced the same way GOAT Ladder v2 finds champions: a team is out once it loses a bracket
 * game; games involving a team that's already out (3rd place, toilet bowl) aren't bracket games. Seeds
 * come from the app's own bracket when a game carries them, otherwise from the regular-season standings
 * (wins, then fewer losses, then points for) — ESPN's usual tiebreaker.
 */
import { standings, type LoreGame } from "./league-lore";

const r1 = (n: number) => Math.round(n * 10) / 10;

export interface BracketSide { team: string; seed: number | null; pts: number }
export interface BracketGame { id: string; week: number; a: BracketSide; b: BracketSide; winner: string | null; game: LoreGame }
export interface BracketRound { week: number; label: string; games: BracketGame[]; byes: { team: string; seed: number | null }[] }
export interface SeasonBracket {
  season: number;
  /** Teams in the championship bracket. */
  size: number;
  rounds: BracketRound[];
  champion: string | null;
  runnerUp: string | null;
  /** The app's consolation bracket (app seasons only; ESPN imports don't keep it). */
  consolation: BracketRound[];
  finished: boolean;
  /** Every team's seed for the season (bracket teams first, then the rest by standings). */
  seeds: Map<string, number>;
}

export type FinishKind = "champion" | "runner-up" | "semis" | "quarters" | "early" | "missed" | "alive";
export interface SeasonFinish { team: string; seed: number | null; kind: FinishKind; label: string; short: string; place: number }

/** Standings order (wins, fewer losses, points for), overlaid with the app's own bracket seeds where games carry them. */
function standingSeeds(games: LoreGame[], season: number): { seeds: Map<string, number>; native: boolean } {
  const seeds = new Map(standings(games, season).map((r, i) => [r.team, i + 1]));
  let native = false;
  for (const g of games) {
    if (g.season !== season || !g.playoff) continue;
    if (g.homeSeed) { seeds.set(g.homeId, g.homeSeed); native = true; }
    if (g.awaySeed) { seeds.set(g.awayId, g.awaySeed); native = true; }
  }
  return { seeds, native };
}

/**
 * Seeds as the bracket shows them. ESPN imports don't keep seeds and its tiebreakers aren't ours, so the
 * standings order can put a "9 seed" in an 8-team bracket. A standard bracket pairs best against worst
 * (1v8, 2v7, 3v6, 4v5; byes are the top seeds), so: byes are seeds 1..b by standings, each first-round
 * pair's better team takes the next seed in order and its opponent the matching seed from the bottom.
 * Teams outside the bracket follow in standings order.
 */
function bracketSeeds(base: Map<string, number>, first: { pairs: [string, string][]; byes: string[] }): Map<string, number> {
  const rank = (t: string) => base.get(t) ?? 99;
  const byes = [...first.byes].sort((a, b) => rank(a) - rank(b));
  const pairs = first.pairs.map(([x, y]) => (rank(x) <= rank(y) ? [x, y] : [y, x]) as [string, string]).sort((a, b) => rank(a[0]) - rank(b[0]));
  const size = byes.length + pairs.length * 2;
  const out = new Map<string, number>();
  byes.forEach((t, i) => out.set(t, i + 1));
  pairs.forEach(([top, bottom], i) => { out.set(top, byes.length + i + 1); out.set(bottom, size - i); });
  let next = size + 1;
  for (const [t] of [...base.entries()].sort((a, b) => a[1] - b[1])) if (!out.has(t)) out.set(t, next++);
  return out;
}

/**
 * Seeds read backwards from a finished bracket: the final is seeds 1 and 2; a team holding seed s in a
 * round of n teams came from a game in the round before that paired s with 2n + 1 − s (a full bracket of
 * twice the size, so byes keep their seed). In each game the side whose path holds the better-ranked
 * team takes the better seed. This always matches how a standard bracket (no reseeding) was drawn,
 * which the standings order alone can't promise when tiebreakers differ.
 */
function treeSeeds(base: Map<string, number>, rounds: BracketRound[]): Map<string, number> | null {
  const rank = (t: string) => base.get(t) ?? 99;
  const feeder = (team: string, i: number) => (i > 0 ? rounds[i - 1]!.games.find((g) => g.a.team === team || g.b.team === team) : undefined);
  const best = (team: string, i: number): number => {
    const f = feeder(team, i);
    if (!f) return rank(team);
    return Math.min(best(f.a.team, i - 1), best(f.b.team, i - 1));
  };
  const out = new Map<string, number>();
  const place = (team: string, i: number, seed: number) => {
    const f = feeder(team, i);
    if (!f) { out.set(team, seed); return; }
    const n = 2 * rounds[i]!.games.length;
    const [hi, lo] = best(f.a.team, i - 1) <= best(f.b.team, i - 1) ? [f.a.team, f.b.team] : [f.b.team, f.a.team];
    place(hi, i - 1, seed);
    place(lo, i - 1, 2 * n + 1 - seed);
  };
  const last = rounds.length - 1;
  const fin = rounds[last]!.games[0]!;
  const [top, other] = best(fin.a.team, last) <= best(fin.b.team, last) ? [fin.a.team, fin.b.team] : [fin.b.team, fin.a.team];
  place(top, last, 1);
  place(other, last, 2);
  // A sane bracket gives every team a different seed from 1 up; otherwise fall back.
  const vals = [...out.values()].sort((a, b) => a - b);
  if (vals.some((v, i) => v !== i + 1)) return null;
  let next = vals.length + 1;
  for (const [t] of [...base.entries()].sort((a, b) => a[1] - b[1])) if (!out.has(t)) out.set(t, next++);
  return out;
}

/** Seeds for a season: the app's own where it has them, else worked out from the bracket's first round. */
export function seasonSeeds(games: LoreGame[], season: number, inProgress = false): Map<string, number> {
  return seasonBracket(games, season, inProgress)?.seeds ?? standingSeeds(games, season).seeds;
}

const roundLabel = (fromEnd: number, total: number, bracketTeams: number) => {
  if (fromEnd === 0) return "Championship";
  if (fromEnd === 1) return "Semifinals";
  if (fromEnd === 2) return "Quarterfinals";
  void bracketTeams;
  return total - fromEnd === 1 ? "Wild Card" : `Round ${total - fromEnd}`;
};

function side(team: string, pts: number, seeds: Map<string, number>): BracketSide {
  return { team, seed: seeds.get(team) ?? null, pts };
}

function asGame(g: LoreGame, seeds: Map<string, number>): BracketGame {
  const home = side(g.homeId, g.homePts, seeds), away = side(g.awayId, g.awayPts, seeds);
  // Better seed on top.
  const [a, b] = (home.seed ?? 99) <= (away.seed ?? 99) ? [home, away] : [away, home];
  const winner = g.homePts === g.awayPts ? null : g.homePts > g.awayPts ? g.homeId : g.awayId;
  return { id: g.id, week: g.week, a, b, winner, game: g };
}

/**
 * Order each round so a game sits next to the games that fed it (a real bracket picture): start from
 * the last round and pull each team's previous game, in order; anything left over goes by seed.
 */
function orderRounds(rounds: BracketRound[]) {
  for (let i = rounds.length - 2; i >= 0; i--) {
    const next = rounds[i + 1]!, cur = rounds[i]!;
    const used = new Set<string>();
    const ordered: BracketGame[] = [];
    for (const g of next.games) for (const t of [g.a.team, g.b.team]) {
      const feeder = cur.games.find((x) => !used.has(x.id) && (x.a.team === t || x.b.team === t));
      if (feeder) { used.add(feeder.id); ordered.push(feeder); }
    }
    const rest = cur.games.filter((x) => !used.has(x.id)).sort((x, y) => (x.a.seed ?? 99) - (y.a.seed ?? 99));
    cur.games = [...ordered, ...rest];
  }
}

export function seasonBracket(games: LoreGame[], season: number, inProgress = false): SeasonBracket | null {
  const { seeds: base, native } = standingSeeds(games, season);
  const seeds = base;
  const po = games.filter((g) => g.season === season && g.playoff && !g.consolation).sort((a, b) => a.week - b.week);
  if (!po.length) return null;
  const weeks = [...new Set(po.map((g) => g.week))];
  const lastWeek = weeks.at(-1)!;
  const out = new Set<string>();
  const inBracket = new Set<string>();
  const rounds: BracketRound[] = [];
  let finalGame: LoreGame | null = null;
  for (const w of weeks) {
    let live = po.filter((g) => g.week === w && !out.has(g.homeId) && !out.has(g.awayId));
    if (w === lastWeek && live.length > 1) {
      const ranked = [...live].sort((a, b) => ((seeds.get(a.homeId) ?? 99) + (seeds.get(a.awayId) ?? 99)) - ((seeds.get(b.homeId) ?? 99) + (seeds.get(b.awayId) ?? 99)));
      // A finished season's last week: the best-seeded pair still alive is the title game. A season still
      // being played may have more than one live game left (its semifinals), so keep them all.
      live = inProgress ? live : [ranked[0]!];
    }
    if (w === lastWeek && live.length === 1) finalGame = live[0]!;
    if (!live.length) continue;
    for (const g of live) {
      inBracket.add(g.homeId); inBracket.add(g.awayId);
      if (g.homePts !== g.awayPts) out.add(g.homePts > g.awayPts ? g.awayId : g.homeId);
    }
    rounds.push({ week: w, label: "", games: live.map((g) => asGame(g, seeds)), byes: [] });
  }
  // Byes: teams that first play in round 2 or later.
  const played = new Set<string>();
  rounds.forEach((r, i) => {
    if (i > 0) {
      for (const g of r.games) for (const t of [g.a.team, g.b.team]) if (!played.has(t)) rounds[0]!.byes.push({ team: t, seed: seeds.get(t) ?? null });
    }
    for (const g of r.games) { played.add(g.a.team); played.add(g.b.team); }
  });
  // Seeds from the bracket's own shape (imports carry none); then put every side and bye in those terms.
  const finalSeeds = native
    ? base
    : (rounds.at(-1)!.games.length === 1 ? treeSeeds(base, rounds) : null) ??
      bracketSeeds(base, { pairs: rounds[0]!.games.map((g) => [g.a.team, g.b.team] as [string, string]), byes: rounds[0]!.byes.map((b) => b.team) });
  for (const r of rounds) {
    r.games = r.games.map((g) => asGame(g.game, finalSeeds));
    r.byes = r.byes.map((b) => ({ team: b.team, seed: finalSeeds.get(b.team) ?? null }));
  }
  rounds[0]!.byes.sort((a, b) => (a.seed ?? 99) - (b.seed ?? 99));
  // Name rounds from the end; the app's own round names win when the games carry them.
  rounds.forEach((r, i) => {
    const named = r.games.find((g) => g.game.round)?.game.round;
    r.label = named ?? roundLabel(rounds.length - 1 - i, rounds.length, inBracket.size);
  });
  if (!inProgress || finalGame) orderRounds(rounds);
  const fin = finalGame && finalGame.homePts !== finalGame.awayPts && (!inProgress || rounds.at(-1)!.games.length === 1) ? finalGame : null;
  const champion = fin ? (fin.homePts > fin.awayPts ? fin.homeId : fin.awayId) : null;
  const runnerUp = fin && champion ? (champion === fin.homeId ? fin.awayId : fin.homeId) : null;
  // Consolation bracket: only games the app marked as consolation.
  const cons = games.filter((g) => g.season === season && g.consolation).sort((a, b) => a.week - b.week);
  const consolation: BracketRound[] = [...new Set(cons.map((g) => g.week))].map((w, i, all) => {
    const list = cons.filter((g) => g.week === w);
    return { week: w, label: list[0]?.round ?? (i === all.length - 1 ? "Consolation Final" : "Consolation"), games: list.map((g) => asGame(g, finalSeeds)), byes: [] };
  });
  return { season, size: inBracket.size + rounds[0]!.byes.filter((b) => !inBracket.has(b.team)).length, rounds, champion, runnerUp, consolation, finished: Boolean(champion), seeds: finalSeeds };
}

/** Where every team finished: champion, runner-up, the round they went out in, or missed the playoffs. */
export function seasonFinishes(games: LoreGame[], season: number, inProgress = false): SeasonFinish[] {
  const st = standings(games, season);
  const br = seasonBracket(games, season, inProgress);
  const seeds = br?.seeds ?? standingSeeds(games, season).seeds;
  const outIn = new Map<string, number>(); // team → index of the round they lost in
  const inBracket = new Set<string>();
  br?.rounds.forEach((r, i) => {
    for (const g of r.games) {
      inBracket.add(g.a.team); inBracket.add(g.b.team);
      if (g.winner) outIn.set(g.winner === g.a.team ? g.b.team : g.a.team, i);
    }
    for (const b of r.byes) inBracket.add(b.team);
  });
  const n = br?.rounds.length ?? 0;
  const list = st.map((row): SeasonFinish => {
    const seed = seeds.get(row.team) ?? null;
    if (br?.champion === row.team) return { team: row.team, seed, kind: "champion", label: "Champion", short: "Champ", place: 1 };
    if (br?.runnerUp === row.team) return { team: row.team, seed, kind: "runner-up", label: "Runner-up", short: "2nd", place: 2 };
    if (!inBracket.has(row.team)) return { team: row.team, seed, kind: "missed", label: "Missed playoffs", short: "Missed", place: 100 + (seed ?? 99) };
    const lost = outIn.get(row.team);
    if (lost === undefined) return { team: row.team, seed, kind: "alive", label: "Still alive", short: "Alive", place: 3 };
    const fromEnd = n - 1 - lost;
    const label = br!.rounds[lost]!.label;
    if (fromEnd === 1) return { team: row.team, seed, kind: "semis", label: `Lost in ${label.toLowerCase()}`, short: "Semis", place: 3 };
    if (fromEnd === 2) return { team: row.team, seed, kind: "quarters", label: `Lost in ${label.toLowerCase()}`, short: "Quarters", place: 5 };
    return { team: row.team, seed, kind: "early", label: `Lost in ${label.toLowerCase()}`, short: "Out R1", place: 9 };
  });
  return list.sort((a, b) => a.place - b.place || (a.seed ?? 99) - (b.seed ?? 99));
}

export interface AllPlayRow { team: string; w: number; l: number; t: number; pct: number; expected: number; actual: number; luck: number; highs: number }

/**
 * All-play: every regular-season week, each team "plays" every other score that week. Luck is the
 * actual wins minus the wins that all-play record says they should have had. Weekly high scores too.
 */
export function allPlay(games: LoreGame[], season: number): AllPlayRow[] {
  const reg = games.filter((g) => g.season === season && !g.playoff && !g.consolation);
  const byWeek = new Map<number, { team: string; pts: number; won: number }[]>();
  for (const g of reg) {
    const list = byWeek.get(g.week) ?? (byWeek.set(g.week, []), byWeek.get(g.week)!);
    list.push({ team: g.homeId, pts: g.homePts, won: g.homePts > g.awayPts ? 1 : g.homePts === g.awayPts ? 0.5 : 0 });
    list.push({ team: g.awayId, pts: g.awayPts, won: g.awayPts > g.homePts ? 1 : g.homePts === g.awayPts ? 0.5 : 0 });
  }
  const m = new Map<string, AllPlayRow>();
  const get = (t: string) => m.get(t) ?? (m.set(t, { team: t, w: 0, l: 0, t: 0, pct: 0, expected: 0, actual: 0, luck: 0, highs: 0 }), m.get(t)!);
  for (const list of byWeek.values()) {
    if (list.length < 2) continue;
    const top = Math.max(...list.map((x) => x.pts));
    for (const x of list) {
      const r = get(x.team);
      let w = 0, l = 0, t = 0;
      for (const y of list) if (y !== x) { if (x.pts > y.pts) w++; else if (x.pts < y.pts) l++; else t++; }
      r.w += w; r.l += l; r.t += t;
      r.expected += (w + t / 2) / (list.length - 1);
      r.actual += x.won;
      if (x.pts === top && top > 0) r.highs++;
    }
  }
  return [...m.values()]
    .map((r) => ({ ...r, pct: r.w + r.l + r.t ? (r.w + r.t / 2) / (r.w + r.l + r.t) : 0, expected: r1(r.expected), actual: r1(r.actual), luck: r1(r.actual - r.expected) }))
    .sort((a, b) => b.pct - a.pct);
}

export interface WeekBoard { week: number; playoff: boolean; games: LoreGame[] }

/** Every week's games, newest week last; each week's games highest combined score first. */
export function weeklyBoard(games: LoreGame[], season: number): WeekBoard[] {
  const list = games.filter((g) => g.season === season);
  return [...new Set(list.map((g) => g.week))].sort((a, b) => a - b).map((w) => {
    const gs = list.filter((g) => g.week === w).sort((a, b) => Number(Boolean(a.consolation)) - Number(Boolean(b.consolation)) || b.homePts + b.awayPts - (a.homePts + a.awayPts));
    return { week: w, playoff: gs.some((g) => g.playoff), games: gs };
  });
}

export interface RecapLine { key: string; title: string; text: string; team?: string; game?: LoreGame }

/** The season in a few plain lines: the title run and the stories around it. */
export function seasonRecap(games: LoreGame[], season: number, name: (id: string) => string, inProgress = false): RecapLine[] {
  const out: RecapLine[] = [];
  const st = standings(games, season);
  const br = seasonBracket(games, season, inProgress);
  const seeds = br?.seeds ?? standingSeeds(games, season).seeds;
  if (br?.champion) {
    const path = br.rounds.flatMap((r) => r.games.filter((g) => g.winner === br.champion).map((g) => (g.a.team === br.champion ? g.b.team : g.a.team)));
    const bye = br.rounds[0]?.byes.some((b) => b.team === br.champion);
    const seed = seeds.get(br.champion);
    const beat = path.map(name);
    const list = beat.length > 1 ? `${beat.slice(0, -1).join(", ")} and ${beat.at(-1)}` : beat[0] ?? "";
    out.push({
      key: "title", team: br.champion,
      title: "The title run",
      text: `${name(br.champion)}${seed ? ` won it as the ${seed} seed` : " won it"}${bye ? " after a first-round bye" : ""}${list ? `, beating ${list}` : ""}.`,
    });
  }
  const top = st[0];
  if (top) out.push({ key: "reg", team: top.team, title: "Regular-season #1", text: `${name(top.team)} went ${top.w}–${top.l}${top.t ? `–${top.t}` : ""} with ${top.pf.toFixed(1)} points.` });
  const pf = [...st].sort((a, b) => b.pf - a.pf)[0];
  if (pf && pf.team !== top?.team) out.push({ key: "pf", team: pf.team, title: "Scoring champ", text: `${name(pf.team)} scored the most: ${pf.pf.toFixed(1)}.` });
  const ap = allPlay(games, season);
  const unlucky = [...ap].sort((a, b) => a.luck - b.luck)[0];
  if (unlucky && unlucky.luck <= -1) out.push({ key: "unlucky", team: unlucky.team, title: "Snakebitten", text: `${name(unlucky.team)} won ${Math.abs(unlucky.luck).toFixed(1)} fewer games than their scores deserved (all-play ${unlucky.w}–${unlucky.l}).` });
  const lucky = [...ap].sort((a, b) => b.luck - a.luck)[0];
  if (lucky && lucky.luck >= 1) out.push({ key: "lucky", team: lucky.team, title: "Horseshoe", text: `${name(lucky.team)} won ${lucky.luck.toFixed(1)} more games than their scores deserved.` });
  const highs = [...ap].sort((a, b) => b.highs - a.highs)[0];
  if (highs && highs.highs >= 2) out.push({ key: "highs", team: highs.team, title: "Top score of the week", text: `${name(highs.team)} had the week's top score ${highs.highs} times.` });
  const list = games.filter((g) => g.season === season && (g.homePts > 0 || g.awayPts > 0));
  const blow = [...list].sort((a, b) => Math.abs(b.homePts - b.awayPts) - Math.abs(a.homePts - a.awayPts))[0];
  if (blow) {
    const [w, l, wp, lp] = blow.homePts >= blow.awayPts ? [blow.homeId, blow.awayId, blow.homePts, blow.awayPts] : [blow.awayId, blow.homeId, blow.awayPts, blow.homePts];
    out.push({ key: "blowout", game: blow, title: "Biggest blowout", text: `Week ${blow.week}: ${name(w)} ${wp.toFixed(1)}, ${name(l)} ${lp.toFixed(1)} (by ${(wp - lp).toFixed(1)}).` });
  }
  const close = [...list].filter((g) => g.homePts !== g.awayPts).sort((a, b) => Math.abs(a.homePts - a.awayPts) - Math.abs(b.homePts - b.awayPts))[0];
  if (close) {
    const [w, l] = close.homePts > close.awayPts ? [close.homeId, close.awayId] : [close.awayId, close.homeId];
    out.push({ key: "close", game: close, title: "Closest game", text: `Week ${close.week}: ${name(w)} over ${name(l)} by ${Math.abs(close.homePts - close.awayPts).toFixed(2)}.` });
  }
  return out;
}

export interface CareerSeason { season: number; w: number; l: number; t: number; pf: number; pfRank: number; teams: number; finish: SeasonFinish | null }

/** One manager's every season: record, points rank and how it ended. */
export function careerSeasons(games: LoreGame[], team: string, inProgressSeason: number | null): CareerSeason[] {
  const seasons = [...new Set(games.map((g) => g.season))].sort((a, b) => b - a);
  const out: CareerSeason[] = [];
  for (const yr of seasons) {
    const st = standings(games, yr);
    const row = st.find((r) => r.team === team);
    if (!row) continue;
    const pfRank = [...st].sort((a, b) => b.pf - a.pf).findIndex((r) => r.team === team) + 1;
    const finish = seasonFinishes(games, yr, yr === inProgressSeason).find((f) => f.team === team) ?? null;
    out.push({ season: yr, w: row.w, l: row.l, t: row.t, pf: row.pf, pfRank, teams: st.length, finish });
  }
  return out;
}

/** Seasons since this manager last won a title (null when they never have). */
export function titleDrought(games: LoreGame[], team: string, titles: number[]): number | null {
  if (!titles.length) return null;
  const newest = Math.max(...games.map((g) => g.season));
  return newest - Math.max(...titles);
}
