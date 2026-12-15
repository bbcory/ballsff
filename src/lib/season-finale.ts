/**
 * Season finale (pure): who won, how every team's playoff run ended, the
 * end-of-season awards that only exist once the bracket is done, and the
 * running order for Awards Night.
 */
import type { Award } from "./superlatives";

export interface PlayoffSide { id: string; seed: number | null; points: number }
export interface PlayoffGameIn { week: number; round: string; home: PlayoffSide; away: PlayoffSide; final: boolean }
export interface SeedIn { teamId: string; seed: number; bracket: string }

export type PlayoffStatus = "champion" | "runner-up" | "eliminated" | "alive" | "missed";

export interface PlayoffOutcome {
  teamId: string;
  seed: number | null;
  status: PlayoffStatus;
  /** "Champion", "Runner-up", "Lost in the Semifinal", "Missed the playoffs". */
  label: string;
  wins: number;
  losses: number;
  eliminatedBy: string | null;
  eliminatedRound: string | null;
  games: { week: number; round: string; opp: string; pts: number; oppPts: number; won: boolean }[];
  /** Missed the playoffs and won (or finished second in) the consolation ladder. */
  consolation?: "champion" | "runner-up" | undefined;
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const f1 = (n: number) => r1(n).toFixed(1);

/** Winner of a finished playoff game. A tie goes to the home side, which is always the higher seed. */
export function gameWinner(g: PlayoffGameIn): string | null {
  if (!g.final) return null;
  if (g.home.points === 0 && g.away.points === 0) return null;
  return g.away.points > g.home.points ? g.away.id : g.home.id;
}

const ROUND_ORDER = (label: string) => (/champ|final/i.test(label) && !/semi|quarter/i.test(label) ? 3 : /semi/i.test(label) ? 2 : /quarter/i.test(label) ? 1 : 0);

export function playoffOutcomes(seeds: SeedIn[], games: PlayoffGameIn[], teamIds: string[]) {
  const champSeeds = seeds.filter((s) => s.bracket === "championship");
  const seedOf = new Map(champSeeds.map((s) => [s.teamId, s.seed]));
  const sorted = [...games].sort((a, b) => a.week - b.week);
  const lastWeek = sorted.at(-1)?.week ?? 0;
  const finals = sorted.filter((g) => g.week === lastWeek);
  const finalGame = finals.length === 1 && ROUND_ORDER(finals[0]!.round) >= 2 ? finals[0]! : finals.length === 1 ? finals[0]! : null;
  const champion = finalGame ? gameWinner(finalGame) : null;
  const runnerUp = finalGame && champion ? (champion === finalGame.home.id ? finalGame.away.id : finalGame.home.id) : null;

  const byTeam = new Map<string, PlayoffOutcome>();
  for (const id of teamIds) {
    const seed = seedOf.get(id) ?? null;
    byTeam.set(id, { teamId: id, seed, status: seed ? "alive" : "missed", label: seed ? `#${seed} seed` : "Missed the playoffs", wins: 0, losses: 0, eliminatedBy: null, eliminatedRound: null, games: [] });
  }
  for (const g of sorted) {
    const w = gameWinner(g);
    for (const [me, op] of [[g.home, g.away], [g.away, g.home]] as const) {
      const o = byTeam.get(me.id);
      if (!o || !g.final) continue;
      const won = w === me.id;
      o.games.push({ week: g.week, round: g.round, opp: op.id, pts: me.points, oppPts: op.points, won });
      if (won) o.wins++;
      else {
        o.losses++;
        o.status = "eliminated";
        o.eliminatedBy = op.id;
        o.eliminatedRound = g.round;
        o.label = `Lost in the ${g.round}`;
      }
    }
  }
  if (champion) {
    const c = byTeam.get(champion);
    if (c) Object.assign(c, { status: "champion", label: "Champion" });
  }
  if (runnerUp) {
    const r = byTeam.get(runnerUp);
    if (r) Object.assign(r, { status: "runner-up", label: "Runner-up" });
  }
  return { byTeam, champion, runnerUp, finalGame };
}

/* ------------------------------------------------------------ ceremony */

export type CeremonyTier = "champion" | "major" | "skill" | "fun" | "shame";

export interface CeremonyEntry {
  key: string;
  title: string;
  /** What it measures, one line. */
  blurb: string;
  /** The casual line read out when it's revealed. */
  why: string;
  tier: CeremonyTier;
  teamId: string;
  display: string;
  detail: string | null;
  runnersUp: { teamId: string; display: string }[];
  /** BB Points paid with it at the finale (0 = recognition only). */
  points: number;
}

export interface StandingIn { teamId: string; w: number; l: number; t: number; pf: number }

export interface FinaleInput {
  names: Map<string, string>;
  standings: StandingIn[];
  outcomes: Map<string, PlayoffOutcome>;
  champion: string | null;
  runnerUp: string | null;
  finalGame: PlayoffGameIn | null;
  /** Started points per player for a team in the playoff weeks (optional; football only). */
  playoffStars?: ((teamId: string) => { name: string; pts: number } | null) | undefined;
}

const rec = (s: StandingIn) => `${s.w}-${s.l}${s.t ? `-${s.t}` : ""}`;
const pctOf = (s: StandingIn) => (s.w + s.t / 2) / Math.max(1, s.w + s.l + s.t);

/** Awards that only make sense once the bracket is decided. */
export function finaleAwards(x: FinaleInput): CeremonyEntry[] {
  const out: CeremonyEntry[] = [];
  const nm = (id: string | null) => (id ? x.names.get(id) ?? "Team" : "Team");
  const ordered = [...x.standings].sort((a, b) => pctOf(b) - pctOf(a) || b.pf - a.pf);

  if (x.champion) {
    const o = x.outcomes.get(x.champion);
    const fg = x.finalGame;
    const score = fg ? (fg.home.id === x.champion ? `${f1(fg.home.points)}–${f1(fg.away.points)}` : `${f1(fg.away.points)}–${f1(fg.home.points)}`) : null;
    out.push({
      key: "champion", title: "League Champion", blurb: "Won the championship game.",
      why: o?.seed && o.seed >= 4 ? `From the #${o.seed} seed all the way to the title.` : "Best when it counted.",
      tier: "champion", teamId: x.champion, display: o?.seed ? `#${o.seed} seed` : "Champion",
      detail: score && x.runnerUp ? `Beat ${nm(x.runnerUp)} ${score} in the final` : null, runnersUp: x.runnerUp ? [{ teamId: x.runnerUp, display: "Runner-up" }] : [], points: 0,
    });
  }
  if (x.runnerUp) {
    const o = x.outcomes.get(x.runnerUp);
    out.push({
      key: "runner-up", title: "Runner-up", blurb: "Made it to the championship game.", why: "One win short.",
      tier: "major", teamId: x.runnerUp, display: `${o?.wins ?? 0}-${o?.losses ?? 0}`, detail: "in the playoffs", runnersUp: [], points: 0,
    });
  }
  const top = ordered[0];
  if (top && top.w + top.l + top.t > 0) {
    out.push({
      key: "reg-champ", title: "Regular Season Champ", blurb: "Best record in the regular season.", why: "Owned the regular season.",
      tier: "major", teamId: top.teamId, display: rec(top), detail: `${f1(top.pf)} points`,
      runnersUp: ordered.slice(1, 3).map((s) => ({ teamId: s.teamId, display: rec(s) })), points: 150,
    });
  }
  const last = ordered.at(-1);
  if (last && ordered.length > 2) {
    out.push({
      key: "basement", title: "The Basement", blurb: "Worst regular-season record.", why: "Somebody had to finish last.",
      tier: "shame", teamId: last.teamId, display: rec(last), detail: `${f1(last.pf)} points`, runnersUp: [], points: 0,
    });
  }
  // Cinderella: the lowest seed that won a playoff game (seeds 4 and below only).
  const dark = [...x.outcomes.values()].filter((o) => o.seed && o.seed >= 4 && o.wins > 0).sort((a, b) => (b.seed ?? 0) - (a.seed ?? 0) || b.wins - a.wins)[0];
  if (dark) {
    out.push({
      key: "cinderella", title: "Cinderella Run", blurb: "Lowest seed to win a playoff game.", why: "Nobody had them in the bracket.",
      tier: "major", teamId: dark.teamId, display: `#${dark.seed} seed`, detail: `${dark.wins} playoff win${dark.wins === 1 ? "" : "s"} · ${dark.label}`, runnersUp: [], points: 150,
    });
  }
  // Early exit: a top-two seed that lost its first playoff game.
  const flop = [...x.outcomes.values()].filter((o) => o.seed && o.seed <= 2 && o.games[0] && !o.games[0].won).sort((a, b) => (a.seed ?? 9) - (b.seed ?? 9))[0];
  if (flop && flop.games[0]) {
    const g = flop.games[0];
    out.push({
      key: "early-exit", title: "Early Exit", blurb: "Top-two seed knocked out in its first playoff game.", why: "All that regular season, one bad week.",
      tier: "shame", teamId: flop.teamId, display: `#${flop.seed} seed`, detail: `Lost ${f1(g.pts)}–${f1(g.oppPts)} to ${nm(g.opp)} in the ${g.round}`, runnersUp: [], points: 0,
    });
  }
  // Best single playoff score.
  const big = [...x.outcomes.values()].flatMap((o) => o.games.map((g) => ({ teamId: o.teamId, ...g }))).sort((a, b) => b.pts - a.pts);
  if (big[0] && big[0].pts > 0) {
    const b = big[0];
    out.push({
      key: "playoff-high", title: "Playoff Performance", blurb: "Highest single score in the playoffs.", why: "Picked the right week to go off.",
      tier: "skill", teamId: b.teamId, display: f1(b.pts), detail: `${b.round} vs ${nm(b.opp)}`,
      runnersUp: big.slice(1, 3).map((g) => ({ teamId: g.teamId, display: f1(g.pts) })), points: 0,
    });
  }
  if (x.champion && x.playoffStars) {
    const star = x.playoffStars(x.champion);
    if (star && star.pts > 0) {
      out.push({
        key: "playoff-mvp", title: "Playoff MVP", blurb: "Most started points on the champion's roster during the playoffs.", why: "Carried the title run.",
        tier: "major", teamId: x.champion, display: f1(star.pts), detail: star.name, runnersUp: [], points: 0,
      });
    }
  }
  return out;
}

/** Order Awards Night: laughs first, then the skill awards, then the big ones, then the title. */
const RUN_ORDER: { key: string; tier: CeremonyTier; points: number }[] = [
  { key: "low", tier: "shame", points: 0 },
  { key: "head-in-hands", tier: "shame", points: 0 },
  { key: "ghost", tier: "shame", points: 0 },
  { key: "worst-drop", tier: "shame", points: 0 },
  { key: "heartbreak", tier: "shame", points: 0 },
  { key: "basement", tier: "shame", points: 0 },
  { key: "tinkerer", tier: "fun", points: 0 },
  { key: "horseshoe", tier: "fun", points: 0 },
  { key: "steal", tier: "skill", points: 0 },
  { key: "draft-genius", tier: "skill", points: 0 },
  { key: "best-add", tier: "skill", points: 0 },
  { key: "fleece", tier: "skill", points: 0 },
  { key: "tactician", tier: "skill", points: 0 },
  { key: "clutch", tier: "skill", points: 0 },
  { key: "surge", tier: "fun", points: 0 },
  { key: "player-week", tier: "skill", points: 0 },
  { key: "high", tier: "skill", points: 0 },
  { key: "juggernaut", tier: "major", points: 0 },
  { key: "reg-champ", tier: "major", points: 150 },
  { key: "early-exit", tier: "shame", points: 0 },
  { key: "cinderella", tier: "major", points: 150 },
  { key: "playoff-high", tier: "skill", points: 0 },
  { key: "playoff-mvp", tier: "major", points: 0 },
  { key: "runner-up", tier: "major", points: 0 },
  { key: "champion", tier: "champion", points: 0 },
];

export function ceremonyOrder(season: Award[], finale: CeremonyEntry[]): CeremonyEntry[] {
  const fromSeason = new Map<string, CeremonyEntry>();
  for (const a of season) {
    const top = a.rows[0];
    if (!top) continue;
    fromSeason.set(a.key, {
      key: a.key, title: a.title, blurb: a.blurb, why: a.why ?? a.blurb, tier: a.negative ? "shame" : a.fun ? "fun" : "skill",
      teamId: top.teamId, display: top.display, detail: top.detail ?? null,
      runnersUp: a.rows.slice(1, 3).map((r) => ({ teamId: r.teamId, display: r.display })), points: 0,
    });
  }
  const fin = new Map(finale.map((f) => [f.key, f]));
  const out: CeremonyEntry[] = [];
  for (const step of RUN_ORDER) {
    const e = fin.get(step.key) ?? fromSeason.get(step.key);
    if (e) out.push({ ...e, tier: fin.has(step.key) ? e.tier : step.tier, points: step.points || e.points });
  }
  return out;
}

/** How many awards each team took home on the night (champion counts double for ties). */
export function awardTally(entries: CeremonyEntry[]) {
  const m = new Map<string, { wins: number; shame: number }>();
  for (const e of entries) {
    const t = m.get(e.teamId) ?? { wins: 0, shame: 0 };
    if (e.tier === "shame") t.shame++;
    else t.wins += e.tier === "champion" ? 2 : 1;
    m.set(e.teamId, t);
  }
  return m;
}
