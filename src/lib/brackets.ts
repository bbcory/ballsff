/**
 * Bracket challenges (pure). One engine for every postseason: regions of seeded
 * slots in bracket order (null = bye), rounds inside each region, then rounds
 * across regions. NFL reseeds (the best seed left plays the worst). Picks are
 * keyed by game; scoring reads which teams won a game in each round, so a pick
 * is right or wrong no matter how the rest of the bracket went.
 * Teams are matched by their feed code (ESPN abbreviation), never by name.
 */

export interface BracketTeam { code: string; name: string; logo: string; seed: number | null }

export interface BracketStructure {
  regions: { name: string; slots: (BracketTeam | null)[]; seeds?: (number | null)[] }[];
  regionRounds: string[];
  finalRounds: string[];
  /** Region index pairs for the first round across regions (default 0v1, 2v3). */
  finalPairs?: [number, number][];
  /** Highest seed left plays the lowest seed left each round (NFL). */
  reseed?: boolean;
  /** Points for a right pick in each round (regionRounds then finalRounds). */
  points: number[];
  /** Wins needed to take a series, per round (1 = single game). */
  series?: number[];
}

export interface PickemGame { id: string; name: string; date: string; home: BracketTeam; away: BracketTeam }
export interface PickemStructure { games: PickemGame[] }

export interface BracketResults {
  /** Round index → codes that won a game/series in that round. */
  won: Record<string, string[]>;
  /** Code → round index they were knocked out in. */
  out: Record<string, number>;
  /** Pick'em: game id → winning code. */
  games?: Record<string, string>;
  /** Total points in the final, for the tiebreaker. */
  tiebreak?: number | null;
}

export interface GameNode {
  key: string;
  round: number;
  roundName: string;
  region: number | null;
  a: BracketTeam | null;
  b: BracketTeam | null;
  /** A bye: one side advances without a pick. */
  bye: boolean;
  pick: string | null;
}

export const totalRounds = (s: BracketStructure) => s.regionRounds.length + s.finalRounds.length;
export const roundName = (s: BracketStructure, r: number) => (r < s.regionRounds.length ? s.regionRounds[r] : s.finalRounds[r - s.regionRounds.length]) ?? `Round ${r + 1}`;

function winnerOf(n: GameNode): BracketTeam | null {
  if (n.bye) return n.a ?? n.b;
  if (!n.pick) return null;
  if (n.a?.code === n.pick) return n.a;
  if (n.b?.code === n.pick) return n.b;
  return null;
}

/** Every game in the bracket given a set of picks; later games show the teams those picks send through. */
export function bracketGames(s: BracketStructure, picks: Record<string, string>): GameNode[] {
  const out: GameNode[] = [];
  const champs: (BracketTeam | null)[] = [];
  const mk = (key: string, round: number, region: number | null, a: BracketTeam | null, b: BracketTeam | null, byeAllowed: boolean): GameNode => {
    const bye = byeAllowed && (a === null) !== (b === null);
    const n: GameNode = { key, round, roundName: roundName(s, round), region, a, b, bye, pick: null };
    const p = picks[key];
    if (!bye && p && (a?.code === p || b?.code === p)) n.pick = p;
    out.push(n);
    return n;
  };
  s.regions.forEach((reg, ri) => {
    let layer: (BracketTeam | null)[] = reg.slots;
    for (let r = 0; r < s.regionRounds.length; r++) {
      if (r > 0 && s.reseed) {
        // Reseed: survivors by seed, best vs worst. Unknown until every earlier game in the region is picked.
        const known = layer.filter((t): t is BracketTeam => t !== null);
        if (known.length === layer.length && known.length > 1) layer = reseedOrder(known);
      }
      const next: (BracketTeam | null)[] = [];
      for (let i = 0; i < layer.length; i += 2) {
        const n = mk(`r${r}-${ri}-${i / 2}`, r, ri, layer[i] ?? null, layer[i + 1] ?? null, r === 0);
        next.push(winnerOf(n));
      }
      layer = next;
      if (layer.length <= 1) break;
    }
    champs.push(layer[0] ?? null);
  });
  if (s.finalRounds.length) {
    const pairs = s.finalPairs ?? Array.from({ length: Math.floor(champs.length / 2) }, (_, i) => [i * 2, i * 2 + 1] as [number, number]);
    let layer: (BracketTeam | null)[] = pairs.flatMap(([x, y]) => [champs[x] ?? null, champs[y] ?? null]);
    if (champs.length === 1) layer = [champs[0] ?? null];
    for (let f = 0; f < s.finalRounds.length; f++) {
      const round = s.regionRounds.length + f;
      if (layer.length < 2) break;
      const next: (BracketTeam | null)[] = [];
      for (let i = 0; i < layer.length; i += 2) next.push(winnerOf(mk(`f${f}-${i / 2}`, round, null, layer[i] ?? null, layer[i + 1] ?? null, false)));
      layer = next;
    }
  }
  return out;
}

function reseedOrder(teams: BracketTeam[]) {
  const sorted = [...teams].sort((a, b) => (a.seed ?? 99) - (b.seed ?? 99));
  const out: BracketTeam[] = [];
  for (let i = 0; i < sorted.length / 2; i++) out.push(sorted[i]!, sorted[sorted.length - 1 - i]!);
  return out;
}

/** Drop picks that no longer fit (an earlier pick changed), keeping the rest. */
export function cleanPicks(s: BracketStructure, picks: Record<string, string>) {
  const kept: Record<string, string> = {};
  for (const n of bracketGames(s, picks)) if (n.pick) kept[n.key] = n.pick;
  return kept;
}

/** The pick for the final game, if made. */
export function championPick(s: BracketStructure, picks: Record<string, string>) {
  const games = bracketGames(s, picks);
  const last = games.filter((g) => g.round === totalRounds(s) - 1).at(-1);
  return last?.pick ?? null;
}

export function pickableCount(s: BracketStructure) {
  return bracketGames(s, {}).filter((g) => !g.bye).length;
}

export interface EntryScore { score: number; correct: number; wrong: number; decided: number; maxPossible: number; accuracy: number | null; complete: boolean }

export function scoreBracket(s: BracketStructure, picks: Record<string, string>, results: BracketResults): EntryScore {
  const games = bracketGames(s, picks).filter((g) => !g.bye);
  let score = 0, correct = 0, wrong = 0, maxPossible = 0;
  for (const g of games) {
    const pts = s.points[g.round] ?? 0;
    if (!g.pick) continue;
    const won = (results.won[String(g.round)] ?? []).includes(g.pick);
    const outAt = results.out[g.pick];
    if (won) { score += pts; correct++; maxPossible += pts; }
    else if (outAt !== undefined && outAt <= g.round) wrong++;
    else maxPossible += pts;
  }
  const decided = correct + wrong;
  return { score, correct, wrong, decided, maxPossible, accuracy: decided ? correct / decided : null, complete: games.every((g) => g.pick) };
}

export function scorePickem(s: PickemStructure, picks: Record<string, string>, results: BracketResults): EntryScore {
  let correct = 0, wrong = 0, open = 0;
  for (const g of s.games) {
    const p = picks[g.id];
    const w = results.games?.[g.id];
    if (!p) { if (!w) open++; continue; }
    if (!w) { open++; continue; }
    if (w === p) correct++; else wrong++;
  }
  const decided = correct + wrong;
  return { score: correct, correct, wrong, decided, maxPossible: correct + open, accuracy: decided ? correct / decided : null, complete: s.games.every((g) => picks[g.id]) };
}

/** Rank by points, then accuracy, then the closest tiebreaker guess, then who entered first. */
export function rankEntries<T extends { score: number; correct: number; decided: number; tiebreak: number | null; submittedAt: string }>(rows: T[], tiebreakActual: number | null) {
  const acc = (r: T) => (r.decided ? r.correct / r.decided : 0);
  const sorted = [...rows].sort((a, b) =>
    b.score - a.score || acc(b) - acc(a)
    || (tiebreakActual !== null ? Math.abs((a.tiebreak ?? 1e9) - tiebreakActual) - Math.abs((b.tiebreak ?? 1e9) - tiebreakActual) : 0)
    || a.submittedAt.localeCompare(b.submittedAt));
  let rank = 0, prev: T | null = null;
  return sorted.map((r, i) => {
    if (!prev || prev.score !== r.score || acc(prev) !== acc(r)) rank = i + 1;
    prev = r;
    return { ...r, rank };
  });
}

/* ------------------------------------------------------------ templates */

const seedOrder = (size: number) => {
  let arr = [1, 2];
  while (arr.length < size) { const n = arr.length * 2 + 1; arr = arr.flatMap((x) => [x, n - x]); }
  return arr;
};
const slotsFor = (order: (number | null)[]) => ({ slots: order.map(() => null as BracketTeam | null), seeds: order });

export const BRACKET_SPORTS = ["nfl", "nba", "nhl", "mlb", "ncaaf", "ncaam", "ncaaw"] as const;
export type BracketSport = (typeof BRACKET_SPORTS)[number];

export const BRACKET_NAMES: Record<BracketSport, string> = {
  nfl: "NFL Playoff Bracket", nba: "NBA Playoff Bracket", nhl: "Stanley Cup Bracket", mlb: "MLB Postseason Bracket",
  ncaaf: "College Football Playoff Bracket", ncaam: "March Madness", ncaaw: "Women's March Madness",
};

/** Empty bracket with seed labels for a sport; the admin (or the feed) fills the teams. */
export function bracketTemplate(sport: BracketSport): BracketStructure {
  switch (sport) {
    case "nfl": {
      const order = [1, null, 4, 5, 3, 6, 2, 7];
      return { regions: [{ name: "AFC", ...slotsFor(order) }, { name: "NFC", ...slotsFor(order) }], regionRounds: ["Wild Card", "Divisional", "Conference Championship"], finalRounds: ["Super Bowl"], reseed: true, points: [10, 20, 40, 80], series: [1, 1, 1, 1] };
    }
    case "nba":
    case "nhl": {
      const order = [1, 8, 4, 5, 3, 6, 2, 7];
      return { regions: [{ name: "East", ...slotsFor(order) }, { name: "West", ...slotsFor(order) }], regionRounds: sport === "nba" ? ["1st Round", "Conf. Semifinals", "Conf. Finals"] : ["1st Round", "2nd Round", "Conf. Finals"], finalRounds: [sport === "nba" ? "NBA Finals" : "Stanley Cup Final"], points: [10, 20, 40, 80], series: [4, 4, 4, 4] };
    }
    case "mlb": {
      const order = [1, null, 4, 5, 2, null, 3, 6];
      return { regions: [{ name: "American", ...slotsFor(order) }, { name: "National", ...slotsFor(order) }], regionRounds: ["Wild Card", "Division Series", "Championship Series"], finalRounds: ["World Series"], points: [10, 20, 40, 80], series: [2, 3, 4, 4] };
    }
    case "ncaaf": {
      const order = seedOrder(16).map((x) => (x <= 12 ? x : null));
      return { regions: [{ name: "CFP", ...slotsFor(order) }], regionRounds: ["First Round", "Quarterfinal", "Semifinal", "National Championship"], finalRounds: [], points: [10, 20, 40, 80], series: [1, 1, 1, 1] };
    }
    case "ncaam":
    case "ncaaw": {
      const order = seedOrder(16);
      return { regions: ["East", "West", "South", "Midwest"].map((name) => ({ name, ...slotsFor(order) })), regionRounds: ["1st Round", "2nd Round", "Sweet 16", "Elite 8"], finalRounds: ["Final Four", "National Championship"], finalPairs: [[0, 1], [2, 3]], points: [10, 20, 40, 80, 160, 320], series: [1, 1, 1, 1, 1, 1] };
    }
  }
}

/** Every real slot (not a bye) has a team. */
export function structureReady(s: BracketStructure) {
  return s.regions.every((r) => r.slots.every((t, i) => t !== null || (r.seeds?.[i] ?? 1) === null));
}

/* ------------------------------------------------------------ results from the postseason feed */

export interface FeedRound { name: string; matchups: { games: { status: "pre" | "in" | "post"; home: { code: string; winner: boolean }; away: { code: string; winner: boolean } }[] }[] }

const SKIP_ROUNDS = new Set(["Play-In", "First Four", "Bowls"]);

/** Who won each round, from the cached postseason feed (rounds in order, play-ins and bowls skipped). */
export function resultsFromFeed(s: BracketStructure, rounds: FeedRound[]): BracketResults {
  const real = rounds.filter((r) => !SKIP_ROUNDS.has(r.name));
  const won: Record<string, string[]> = {};
  const out: Record<string, number> = {};
  const inBracket = new Set(s.regions.flatMap((r) => r.slots.filter((t): t is BracketTeam => !!t).map((t) => t.code)));
  real.slice(0, totalRounds(s)).forEach((r, idx) => {
    const need = s.series?.[idx] ?? 1;
    for (const m of r.matchups) {
      const tally = new Map<string, number>();
      let codes: string[] = [];
      for (const g of m.games) {
        codes = [g.home.code, g.away.code];
        if (g.status !== "post") continue;
        const w = g.home.winner ? g.home.code : g.away.winner ? g.away.code : null;
        if (w) tally.set(w, (tally.get(w) ?? 0) + 1);
      }
      const winner = [...tally.entries()].find(([, n]) => n >= need)?.[0];
      if (!winner || !inBracket.has(winner)) continue;
      (won[String(idx)] ??= []).push(winner);
      const loser = codes.find((c) => c !== winner);
      if (loser) out[loser] = idx;
    }
  });
  return { won, out };
}

export function mergeResults(feed: BracketResults, manual: Partial<BracketResults> | null | undefined): BracketResults {
  if (!manual) return feed;
  const won: Record<string, string[]> = { ...feed.won };
  for (const [r, codes] of Object.entries(manual.won ?? {})) won[r] = [...new Set([...(won[r] ?? []), ...codes])];
  return { won, out: { ...feed.out, ...(manual.out ?? {}) }, games: { ...(feed.games ?? {}), ...(manual.games ?? {}) }, tiebreak: manual.tiebreak ?? feed.tiebreak ?? null };
}
