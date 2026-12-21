/**
 * Playoff mode (pure): a full bracket view with placeholders for rounds that
 * haven't happened ("Winner of #4/#5"), each team's situation going into the
 * week (alive, eliminated, champion, bye) and what's on the line.
 * Works on the shared playoff shape used by football and daily sports.
 */
import { gameWinner, type PlayoffGameIn, type SeedIn } from "./season-finale";

/** Standard bracket order for a power-of-two field: 1 meets the lowest seed, 1 and 2 only in the final. */
export function seedOrder(size: number): number[] {
  let arr = [1, 2];
  while (arr.length < size) {
    const n = arr.length * 2 + 1;
    arr = arr.flatMap((s) => [s, n - s]);
  }
  return arr.slice(0, Math.max(1, size));
}

/** round is 0-based: the last round (total - 1) is the Championship. */
export function defaultRoundLabel(round: number, total: number) {
  const left = total - 1 - round;
  if (left === 0) return "Championship";
  if (left === 1) return "Semifinal";
  if (left === 2) return "Quarterfinal";
  return `Round ${round + 1}`;
}

export interface Slot { teamId: string | null; seed: number | null; placeholder: string | null }
export interface BracketGameView {
  key: string;
  round: number;
  label: string;
  week: number | null;
  a: Slot;
  b: Slot;
  aPts: number | null;
  bPts: number | null;
  status: "done" | "live" | "upcoming" | "bye" | "waiting";
  winner: string | null;
}
export interface BracketView {
  rounds: { round: number; label: string; week: number | null; games: BracketGameView[] }[];
  champion: string | null;
  totalRounds: number;
}

const slotName = (s: Slot) => (s.seed ? `#${s.seed}` : s.placeholder ?? "TBD");

export function buildBracketView(opts: {
  seeds: SeedIn[];
  games: PlayoffGameIn[];
  weeks: number[];
  nowWeek: number;
  /** Live points for the current week, by team. */
  live?: Map<string, number> | undefined;
}): BracketView {
  const field = opts.seeds.filter((s) => s.bracket === "championship").sort((a, b) => a.seed - b.seed);
  if (field.length < 2) return { rounds: [], champion: null, totalRounds: 0 };
  const totalRounds = Math.ceil(Math.log2(field.length));
  const size = 2 ** totalRounds;
  const bySeed = new Map(field.map((s) => [s.seed, s.teamId]));
  const seedOf = new Map(field.map((s) => [s.teamId, s.seed]));
  let slots: Slot[] = seedOrder(size).map((sd) => {
    const id = bySeed.get(sd) ?? null;
    return { teamId: id, seed: id ? sd : null, placeholder: id ? null : "Bye" };
  });
  const findGame = (week: number | null, a: string | null, b: string | null) =>
    week === null || !a || !b ? null : opts.games.find((g) => g.week === week && ((g.home.id === a && g.away.id === b) || (g.home.id === b && g.away.id === a))) ?? null;

  const rounds: BracketView["rounds"] = [];
  let champion: string | null = null;
  for (let r = 0; r < totalRounds; r++) {
    const week = opts.weeks[r] ?? null;
    const games: BracketGameView[] = [];
    const next: Slot[] = [];
    let label = defaultRoundLabel(r, totalRounds);
    for (let i = 0; i < slots.length; i += 2) {
      const a = slots[i]!, b = slots[i + 1]!;
      const key = `${r}-${i / 2}`;
      const aBye = !a.teamId && a.placeholder === "Bye", bBye = !b.teamId && b.placeholder === "Bye";
      if (aBye || bBye) {
        const adv = aBye ? b : a;
        games.push({ key, round: r, label, week, a, b, aPts: null, bPts: null, status: "bye", winner: adv.teamId });
        next.push(adv.teamId ? adv : { teamId: null, seed: null, placeholder: adv.placeholder });
        continue;
      }
      const g = findGame(week, a.teamId, b.teamId);
      if (g) label = g.round || label;
      let aPts: number | null = null, bPts: number | null = null, status: BracketGameView["status"] = "upcoming", winner: string | null = null;
      if (g && a.teamId && b.teamId) {
        const ap = g.home.id === a.teamId ? g.home.points : g.away.points;
        const bp = g.home.id === b.teamId ? g.home.points : g.away.points;
        if (g.final) { aPts = ap; bPts = bp; winner = gameWinner(g); status = winner ? "done" : "upcoming"; }
        else if (week === opts.nowWeek) {
          aPts = opts.live?.get(a.teamId) ?? (ap || null);
          bPts = opts.live?.get(b.teamId) ?? (bp || null);
          status = "live";
        }
      } else if (!a.teamId || !b.teamId) status = "waiting";
      else if (week !== null && week === opts.nowWeek) {
        aPts = opts.live?.get(a.teamId) ?? null; bPts = opts.live?.get(b.teamId) ?? null; status = "live";
      }
      games.push({ key, round: r, label, week, a, b, aPts, bPts, status, winner });
      if (winner) next.push({ teamId: winner, seed: seedOf.get(winner) ?? null, placeholder: null });
      else next.push({ teamId: null, seed: null, placeholder: `Winner of ${slotName(a)}/${slotName(b)}` });
    }
    for (const g of games) g.label = label;
    rounds.push({ round: r, label, week, games });
    if (r === totalRounds - 1) champion = games[0]?.winner ?? null;
    slots = next;
  }
  return { rounds, champion, totalRounds };
}

export type PlayoffPhase = "race" | "playoffs" | "complete" | "regular";
export type MyStatus = "alive" | "bye" | "eliminated" | "champion" | "missed" | "none";

export interface PlayoffSituation {
  phase: PlayoffPhase;
  /** Label of the round being played this week. */
  roundLabel: string | null;
  myStatus: MyStatus;
  mySeed: number | null;
  myGame: BracketGameView | null;
  opponent: Slot | null;
  /** "Win and you're in the Championship. Lose and your season's over." */
  stakes: string | null;
  /** Where the user went out, when eliminated. */
  eliminatedIn: string | null;
  eliminatedBy: string | null;
  weeksLeftInRegular: number | null;
}

export function playoffSituation(view: BracketView, opts: { myTeamId: string | null; nowWeek: number; regularWeeks: number; seeds: SeedIn[] }): PlayoffSituation {
  const firstWeek = view.rounds[0]?.week ?? opts.regularWeeks + 1;
  const lastWeek = view.rounds.at(-1)?.week ?? firstWeek;
  const base: PlayoffSituation = { phase: "regular", roundLabel: null, myStatus: "none", mySeed: null, myGame: null, opponent: null, stakes: null, eliminatedIn: null, eliminatedBy: null, weeksLeftInRegular: null };
  if (opts.nowWeek < firstWeek) {
    const left = firstWeek - opts.nowWeek;
    return { ...base, phase: left <= 3 ? "race" : "regular", weeksLeftInRegular: left };
  }
  const phase: PlayoffPhase = view.champion || opts.nowWeek > lastWeek ? "complete" : "playoffs";
  const current = view.rounds.find((r) => r.week === opts.nowWeek) ?? null;
  const me = opts.myTeamId;
  const mySeed = me ? opts.seeds.find((s) => s.teamId === me && s.bracket === "championship")?.seed ?? null : null;
  const out: PlayoffSituation = { ...base, phase, roundLabel: current?.label ?? null, mySeed };
  if (!me) return out;
  if (!mySeed) return { ...out, myStatus: "missed" };
  if (view.champion === me) return { ...out, myStatus: "champion" };
  // Knocked out in an earlier (finished) round?
  for (const r of view.rounds) {
    for (const g of r.games) {
      if (g.status !== "done" || !g.winner) continue;
      const mine = g.a.teamId === me || g.b.teamId === me;
      if (mine && g.winner !== me) return { ...out, myStatus: "eliminated", eliminatedIn: r.label, eliminatedBy: g.winner };
    }
  }
  if (phase === "complete") return { ...out, myStatus: "eliminated" };
  const g = current?.games.find((x) => x.a.teamId === me || x.b.teamId === me) ?? null;
  if (!g) return { ...out, myStatus: "alive", stakes: "Waiting on this round's results." };
  if (g.status === "bye") {
    const nextLabel = view.rounds[(current?.round ?? 0) + 1]?.label ?? "next round";
    return { ...out, myStatus: "bye", myGame: g, stakes: `First-round bye. You're already in the ${nextLabel}.` };
  }
  const opponent = g.a.teamId === me ? g.b : g.a;
  const isFinal = (current?.round ?? 0) === view.totalRounds - 1;
  const nextLabel = view.rounds[(current?.round ?? 0) + 1]?.label ?? null;
  const stakes = isFinal ? "Win and you're the champion." : `Win and you're in the ${nextLabel}. Lose and your season's over.`;
  return { ...out, myStatus: "alive", myGame: g, opponent, stakes };
}

/** Who the winner of a game would face next (the other game feeding the same slot). */
export function nextOpponentLabel(view: BracketView, game: BracketGameView) {
  const r = view.rounds[game.round];
  if (!r || game.round >= view.totalRounds - 1) return null;
  const idx = r.games.indexOf(game);
  const sib = r.games[idx % 2 === 0 ? idx + 1 : idx - 1];
  if (!sib) return null;
  if (sib.winner) return { teamId: sib.winner, label: null as string | null };
  if (sib.status === "bye") return { teamId: sib.a.teamId ?? sib.b.teamId, label: null };
  return { teamId: null, label: `${slotName(sib.a)} or ${slotName(sib.b)}` };
}

/** Consolation ladder for teams that missed the playoffs: they pair by seed each playoff week, winners keep playing for the best spot. */
function consolationLadder(opts: { seeds: SeedIn[]; weeks: number[]; nowWeek: number; score: (teamId: string, week: number) => number | null }) {
  const field = opts.seeds.filter((s) => s.bracket !== "championship").sort((a, b) => a.seed - b.seed);
  if (field.length < 2) return null;
  const games: PlayoffGameIn[] = [];
  const total = Math.ceil(Math.log2(field.length));
  const size = 2 ** total;
  const order = seedOrder(size);
  let alive: (string | null)[] = order.map((i) => field[i - 1]?.teamId ?? null);
  for (let r = 0; r < total; r++) {
    const week = opts.weeks[r];
    if (week === undefined) break;
    const next: (string | null)[] = [];
    for (let i = 0; i < alive.length; i += 2) {
      const a = alive[i] ?? null, b = alive[i + 1] ?? null;
      if (!a || !b) { next.push(a ?? b); continue; }
      const ap = opts.score(a, week), bp = opts.score(b, week);
      const final = week < opts.nowWeek && ap !== null && bp !== null;
      const sa = field.find((s) => s.teamId === a)!.seed, sb = field.find((s) => s.teamId === b)!.seed;
      const [h, aw, hp, ap2] = sa <= sb ? [a, b, ap, bp] : [b, a, bp, ap];
      games.push({ week, round: defaultRoundLabel(r, total), final, home: { id: h, seed: Math.min(sa, sb), points: hp ?? 0 }, away: { id: aw, seed: Math.max(sa, sb), points: ap2 ?? 0 } });
      const g = games.at(-1)!;
      next.push(final ? gameWinner(g) : null);
    }
    alive = next;
  }
  return { field, games };
}

/** Consolation games are saved as real matchups whose round name starts with this (Dec 15, 2026). */
export const isConsolationRound = (name: string | null | undefined) => /^consolation/i.test(String(name ?? ""));

/**
 * The consolation ladder's games as far as they can be known (round one from the seeds, later rounds from
 * winners of finished weeks), each with the round name saved on its matchup: "Consolation Semifinal" etc.
 */
export function consolationGames(opts: { seeds: SeedIn[]; weeks: number[]; nowWeek: number; score: (teamId: string, week: number) => number | null }) {
  return (consolationLadder(opts)?.games ?? []).map((g) => ({ ...g, round: `Consolation ${g.round}` }));
}

export function consolationView(opts: { seeds: SeedIn[]; weeks: number[]; nowWeek: number; score: (teamId: string, week: number) => number | null }) {
  const lad = consolationLadder(opts);
  if (!lad) return null;
  const { field, games } = lad;
  const relabeled = field.map((s, i) => ({ ...s, bracket: "championship", seed: i + 1 }));
  const seedMap = new Map(field.map((s, i) => [s.teamId, i + 1]));
  const view = buildBracketView({
    seeds: relabeled, weeks: opts.weeks, nowWeek: opts.nowWeek,
    games: games.map((g) => ({ ...g, home: { ...g.home, seed: seedMap.get(g.home.id) ?? null }, away: { ...g.away, seed: seedMap.get(g.away.id) ?? null } })),
  });
  const place = field[0]?.seed ?? 0;
  const ord = (n: number) => `${n}${n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th"}`;
  for (const r of view.rounds) {
    const label = r.round === view.totalRounds - 1 ? `For ${ord(place)} place` : "Consolation";
    r.label = label;
    for (const g of r.games) g.label = label;
  }
  return { view, place };
}

/**
 * Who won the consolation ladder (Dec 15, 2026: a title for the teams that missed, on in every league). Null
 * until its last game is final. `view` from consolationView.
 */
export function consolationFinish(view: BracketView | null | undefined): { championId: string; runnerUpId: string | null } | null {
  if (!view?.champion) return null;
  const last = view.rounds.at(-1);
  const g = last?.games.find((x) => x.winner === view.champion);
  const loser = g ? (g.a.teamId === view.champion ? g.b.teamId : g.a.teamId) : null;
  return { championId: view.champion, runnerUpId: loser ?? null };
}

export interface BracketPair {
  home: string;
  away: string;
  homeSeed: number;
  awaySeed: number;
}

/**
 * Pairings for a playoff week whose NFL games have started: the saved pairings stand.
 * A stat correction to the round before (applied days later) can no longer swap a team in or out mid-week.
 * Each freshly computed pair, in bracket order, is matched to the saved pair that shares a team with it,
 * so later rounds keep their bracket positions. A computed pair with no saved match is used as computed.
 */
export function lockStartedRound(computed: BracketPair[], saved: BracketPair[]): BracketPair[] {
  const used = new Set<number>();
  const shares = (a: BracketPair, b: BracketPair) => a.home === b.home || a.home === b.away || a.away === b.home || a.away === b.away;
  // Exact matches first, so a pair that didn't change never gives its saved row to a neighbour.
  const pick = computed.map((p) => {
    const i = saved.findIndex((s, idx) => !used.has(idx) && s.home === p.home && s.away === p.away);
    if (i >= 0) used.add(i);
    return i;
  });
  return computed.map((p, n) => {
    if (pick[n]! >= 0) return saved[pick[n]!]!;
    const i = saved.findIndex((s, idx) => !used.has(idx) && shares(s, p));
    if (i < 0) return p;
    used.add(i);
    return saved[i]!;
  });
}
