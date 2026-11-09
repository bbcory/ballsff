/**
 * Season implications — plain-language reads on top of the playoff simulator's
 * per-game conditional odds: what a matchup means for the two teams in it, who
 * else should care, and which way a manager should root in the other games.
 */
import type { ConditionalOdds, GameImplications, OddsResult, TeamOdds } from "./playoff-odds";

export interface SideMeaning {
  id: string;
  name: string;
  record: string;
  now: number;
  ifWin: number;
  ifLose: number;
  /** Playoff-odds swing between winning and losing. */
  swing: number;
  byeNow: number;
  byeIfWin: number;
  byeIfLose: number;
  champIfWin: number;
  champIfLose: number;
  seedIfWin: number;
  seedIfLose: number;
  /** One short line about what the result does, or null when nothing changes. */
  headline: string | null;
  status: TeamOdds["status"];
}

export interface Bystander {
  id: string;
  name: string;
  /** Which side of this game they want to win. */
  wants: string;
  wantsName: string;
  /** Their playoff-odds gain if the side they want wins vs the other side. */
  gain: number;
}

export interface GameMeaning {
  home: SideMeaning;
  away: SideMeaning;
  homeWinPct: number;
  stakes: number;
  /** 1 = biggest game of the week by stakes. */
  stakesRank: number;
  stakesLabel: "Huge" | "Big" | "Medium" | "Low";
  bystanders: Bystander[];
}

export interface RootingPick {
  a: string;
  b: string;
  aName: string;
  bName: string;
  /** Side my team wants to win; null when it doesn't matter. */
  rootFor: string | null;
  rootForName: string | null;
  /** My playoff-odds gain if they do (vs the other result). */
  gain: number;
  /** My playoff odds under each result. */
  ifA: number;
  ifB: number;
}

const r1 = (x: number) => Math.round(x * 10) / 10;

export function stakesLabel(stakes: number, teams: number): GameMeaning["stakesLabel"] {
  // Stakes are summed over every team, so scale by league size (12 teams ≈ baseline).
  const per = stakes / Math.max(4, teams);
  if (per >= 6) return "Huge";
  if (per >= 3) return "Big";
  if (per >= 1) return "Medium";
  return "Low";
}

/** One line in plain words about what winning or losing does to a team's season. */
export function headlineFor(s: { now: number; ifWin: number; ifLose: number; byeIfWin: number; byeIfLose: number; status: TeamOdds["status"]; weeksLeft: number }) {
  if (s.status === "clinched") {
    if (s.byeIfWin >= 99.95 && s.byeIfLose < 99.95) return "In the playoffs already. A win locks up a bye.";
    if (s.byeIfWin - s.byeIfLose >= 15) return `In the playoffs already. This one is about the bye (${Math.round(s.byeIfWin)}% with a win, ${Math.round(s.byeIfLose)}% with a loss).`;
    return "In the playoffs already. This game is about seeding.";
  }
  if (s.status === "eliminated") return "Out of the playoff race. Playing for pride and points.";
  if (s.ifWin >= 99.95 && s.ifLose < 99.95) return "Win and they're in.";
  if (s.ifLose <= 0.05 && s.ifWin > 0.05) return "Lose and the season is over.";
  if (s.ifLose <= 0.05 && s.ifWin <= 0.05) return "Needs help: even a win isn't enough on its own.";
  const swing = s.ifWin - s.ifLose;
  if (s.weeksLeft <= 1) return swing >= 30 ? "Everything rides on this one." : "Final week — the seed is still moving.";
  if (swing >= 40) return "Close to a must-win.";
  if (swing >= 20) return "A big swing game for the playoff race.";
  if (swing >= 8) return "Matters for the race, but not make-or-break yet.";
  return "Early days — the race barely moves on this one.";
}

function side(team: TeamOdds, win: ConditionalOdds | undefined, lose: ConditionalOdds | undefined, weeksLeft: number): SideMeaning {
  const ifWin = win?.playoffPct ?? team.playoffPct;
  const ifLose = lose?.playoffPct ?? team.playoffPct;
  const byeIfWin = win?.byePct ?? team.byePct;
  const byeIfLose = lose?.byePct ?? team.byePct;
  return {
    id: team.id,
    name: team.name,
    record: team.record,
    now: team.playoffPct,
    ifWin,
    ifLose,
    swing: r1(ifWin - ifLose),
    byeNow: team.byePct,
    byeIfWin,
    byeIfLose,
    champIfWin: win?.champPct ?? team.champPct,
    champIfLose: lose?.champPct ?? team.champPct,
    seedIfWin: win?.avgSeed ?? team.avgSeed,
    seedIfLose: lose?.avgSeed ?? team.avgSeed,
    headline: headlineFor({ now: team.playoffPct, ifWin, ifLose, byeIfWin, byeIfLose, status: team.status, weeksLeft }),
    status: team.status,
  };
}

function findGame(result: OddsResult, homeId: string, awayId: string): { g: GameImplications; homeIsA: boolean } | null {
  for (const g of result.implications) {
    if (g.a === homeId && g.b === awayId) return { g, homeIsA: true };
    if (g.a === awayId && g.b === homeId) return { g, homeIsA: false };
  }
  return null;
}

/** What one current-week matchup means for both teams and for everyone else. */
export function gameMeaning(result: OddsResult, homeId: string, awayId: string): GameMeaning | null {
  const found = findGame(result, homeId, awayId);
  if (!found) return null;
  const { g, homeIsA } = found;
  const byId = new Map(result.teams.map((t) => [t.id, t]));
  const home = byId.get(homeId), away = byId.get(awayId);
  if (!home || !away) return null;
  const ifHome = homeIsA ? g.ifA : g.ifB;
  const ifAway = homeIsA ? g.ifB : g.ifA;
  const bystanders: Bystander[] = [];
  for (const t of result.teams) {
    if (t.id === homeId || t.id === awayId) continue;
    const h = ifHome[t.id]?.playoffPct ?? t.playoffPct;
    const a = ifAway[t.id]?.playoffPct ?? t.playoffPct;
    const gain = r1(Math.abs(h - a));
    if (gain < 0.5) continue;
    const wantsHome = h > a;
    bystanders.push({ id: t.id, name: t.name, wants: wantsHome ? homeId : awayId, wantsName: wantsHome ? home.name : away.name, gain });
  }
  bystanders.sort((x, y) => y.gain - x.gain);
  const rank = result.implications.findIndex((x) => x === g) + 1;
  return {
    home: side(home, ifHome[homeId], ifAway[homeId], result.weeksLeft),
    away: side(away, ifAway[awayId], ifHome[awayId], result.weeksLeft),
    homeWinPct: homeIsA ? g.aWinPct : r1(100 - g.aWinPct),
    stakes: g.stakes,
    stakesRank: rank,
    stakesLabel: stakesLabel(g.stakes, result.teams.length),
    bystanders,
  };
}

/** For my team: which way to root in every other current-week game, biggest swing first. */
export function rootingGuide(result: OddsResult, myTeamId: string): RootingPick[] {
  const byId = new Map(result.teams.map((t) => [t.id, t]));
  const me = byId.get(myTeamId);
  if (!me || me.status !== "alive") return [];
  const picks: RootingPick[] = [];
  for (const g of result.implications) {
    if (g.a === myTeamId || g.b === myTeamId) continue;
    const ifA = g.ifA[myTeamId]?.playoffPct ?? me.playoffPct;
    const ifB = g.ifB[myTeamId]?.playoffPct ?? me.playoffPct;
    const gain = r1(Math.abs(ifA - ifB));
    const aName = byId.get(g.a)?.name ?? "Team", bName = byId.get(g.b)?.name ?? "Team";
    const rootFor = gain < 0.5 ? null : ifA > ifB ? g.a : g.b;
    picks.push({ a: g.a, b: g.b, aName, bName, rootFor, rootForName: rootFor === null ? null : rootFor === g.a ? aName : bName, gain, ifA, ifB });
  }
  picks.sort((x, y) => y.gain - x.gain);
  return picks;
}

/** Short status for a chip: "Win and in", "Must win", "Clinched", etc. */
export function stakesChip(s: SideMeaning): string | null {
  if (s.status === "clinched") return s.byeIfWin - s.byeIfLose >= 15 ? "Bye on the line" : "Clinched";
  if (s.status === "eliminated") return "Eliminated";
  if (s.ifWin >= 99.95) return "Win and in";
  if (s.ifLose <= 0.05) return "Lose and out";
  if (s.swing >= 40) return "Must win";
  if (s.swing >= 20) return "Big swing";
  return null;
}
