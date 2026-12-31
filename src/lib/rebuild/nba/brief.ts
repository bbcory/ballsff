/**
 * Rebuild NBA — the facts and sentences the screens show: where a team stands, what a game
 * means, who to watch, what the numbers say. Screens draw these; they don't write basketball
 * copy of their own. Everything is read from the save, nothing is made up.
 */
import { arcadeOn } from "../arcade";
import { ASG_NAMED, CUP } from "./extras";
import { DAY, dateText } from "./cba";
import { confOrder, standings, teamStrength, type Row } from "./league";
import { isHurt, per, type NbaSave } from "./save";
import { CONF_NAME, type NGame, type NPlayer } from "./types";

export const ordinal = (n: number) => {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
};

export interface TeamRanks {
  /** Points scored and allowed per game with league rank (1 = best), and net. */
  ppg: number;
  opp: number;
  net: number;
  offRank: number;
  defRank: number;
  netRank: number;
}

const rankCache = new WeakMap<Row[], TeamRanks[]>();
export function teamRanks(save: NbaSave): TeamRanks[] {
  const rows = standings(save);
  const hit = rankCache.get(rows);
  if (hit) return hit;
  const base = rows.map((r) => {
    const gp = Math.max(1, r.w + r.l);
    return { ppg: r.pf / gp, opp: r.pa / gp, net: (r.pf - r.pa) / gp };
  });
  const rk = (vals: number[], desc: boolean) => {
    const sorted = [...vals].sort((a, b) => (desc ? b - a : a - b));
    return vals.map((v) => sorted.indexOf(v) + 1);
  };
  const off = rk(base.map((b) => b.ppg), true);
  const def = rk(base.map((b) => b.opp), false);
  const net = rk(base.map((b) => b.net), true);
  const out = base.map((b, i) => ({ ...b, offRank: off[i]!, defRank: def[i]!, netRank: net[i]! }));
  rankCache.set(rows, out);
  return out;
}

/** A team's power number: its talent and how it has actually played, in points per game. */
export function power(save: NbaSave, t: number): number {
  const rows = standings(save);
  const r = rows[t]!;
  const gp = r.w + r.l;
  const avg = save.teams.reduce((s, _, i) => s + teamStrength(save, i, true), 0) / save.teams.length;
  const talent = (teamStrength(save, t, true) - avg) * 2.1;
  if (gp < 8) return talent;
  const w = Math.min(0.6, gp / 90);
  return talent * (1 - w) + ((r.pf - r.pa) / gp) * w;
}

/** Chance the home team wins. */
export function winChance(save: NbaSave, home: number, away: number, neutral = false): number {
  const d = power(save, home) - power(save, away) + (neutral ? 0 : 2.5);
  return 1 / (1 + Math.exp(-d / 6.3));
}

export function seedLine(save: NbaSave, t: number): string {
  const r = standings(save)[t]!;
  const conf = CONF_NAME[save.teams[t]!.conf]!;
  if (r.w + r.l === 0) return `${conf}ern Conference`;
  return `${ordinal(r.seed)} in the ${conf}${r.gb > 0 ? ` · ${r.gb} back` : ""}`;
}

/** Where a seed leaves you if the season ended today. */
export function seedMeaning(seed: number, playIn: boolean): string {
  if (seed <= 6) return seed <= 4 ? "Home court in the first round" : "In the playoffs";
  if (playIn && seed <= 8) return "Play-in: two chances to get in";
  if (playIn && seed <= 10) return "Play-in: must win twice";
  if (!playIn && seed <= 8) return "In the playoffs";
  return "Out of the playoffs";
}

/** The race around a team: how far from the lines that matter. */
const games = (n: number) => `${n} game${n === 1 ? "" : "s"}`;
export function raceLine(save: NbaSave, t: number): string {
  const conf = save.teams[t]!.conf;
  const order = confOrder(save, conf);
  const me = order.find((r) => r.t === t)!;
  if (me.w + me.l < 10) return "Too early for the standings to mean much.";
  const gap = (a: Row, b: Row) => (a.w - b.w + (b.l - a.l)) / 2;
  const six = order[5]!;
  const ten = order[9]!;
  const seven = order[6]!;
  const eleven = order[10];
  if (me.seed <= 6) return me.seed === 1 ? `${games(gap(me, order[1]!))} clear at the top.` : `${games(gap(me, seven))} clear of the play-in.`;
  if (me.seed <= 10) return `${games(gap(six, me))} out of a guaranteed playoff spot${eleven ? (arcadeOn() && gap(me, eleven) === 0 ? ", level with 11th" : `, ${gap(me, eleven)} ahead of 11th`) : ""}.`;
  return `${games(gap(ten, me))} out of the play-in.`;
}

export function bestPlayer(save: NbaSave, t: number, healthy = true): NPlayer | undefined {
  let best: NPlayer | undefined;
  for (const p of save.players) if (p.t === t && p.r !== "gl" && (!healthy || !isHurt(p)) && (!best || p.ovr > best.ovr)) best = p;
  return best;
}

export function teamLeaders(save: NbaSave, t: number): { k: string; p: NPlayer; v: number }[] {
  const list = save.players.filter((p) => p.t === t && p.s.gp >= 3);
  const top = (k: string, f: (p: NPlayer) => number) => {
    const p = [...list].sort((a, b) => f(b) - f(a))[0];
    return p ? { k, p, v: Math.round(f(p) * 10) / 10 } : null;
  };
  return [top("Points", (p) => p.s.pts / p.s.gp), top("Rebounds", (p) => (p.s.orb + p.s.drb) / p.s.gp), top("Assists", (p) => p.s.ast / p.s.gp)].filter((x): x is NonNullable<typeof x> => !!x);
}

export interface GameBrief {
  g: NGame;
  home: boolean;
  opp: number;
  /** Chance the user's team wins, 0–1. */
  chance: number;
  /** Their best healthy player and anyone notable who's out on either side. */
  star?: NPlayer;
  outs: { p: NPlayer; mine: boolean }[];
  /** Back-to-backs. */
  tired: boolean;
  oppTired: boolean;
  /** Plain reads of the matchup, most useful first. */
  reads: string[];
  key: string | null;
}

/** Why tonight matters, or null on an ordinary night. */
export function keyNight(save: NbaSave, g: NGame): string | null {
  if (g.k === "po") return "Playoff game";
  if (g.k === "pi") return "Play-in game";
  if (g.k === "cupko") return "Cup knockout game";
  if (g.k === "cupf") return "Cup final";
  const rows = standings(save);
  const a = rows[g.h]!;
  const b = rows[g.a]!;
  const gp = Math.min(a.w + a.l, b.w + b.l);
  const sameConf = save.teams[g.h]!.conf === save.teams[g.a]!.conf;
  const last = save.hist[save.hist.length - 1];
  if (g.k === "cup") return "Cup group game";
  if (last && gp < 60) {
    const met = (last.champ === g.h && last.runner === g.a) || (last.champ === g.a && last.runner === g.h);
    if (met) return "Finals rematch";
  }
  if (gp >= 20 && a.seed <= 2 && b.seed <= 2) return sameConf ? `First against second in the ${CONF_NAME[save.teams[g.h]!.conf]}` : "The two conference leaders meet";
  if (gp >= 55 && sameConf) {
    const gap = Math.abs(a.w - b.w + (b.l - a.l)) / 2;
    const near = (s: number) => s >= 5 && s <= 11;
    if (gap <= 1.5 && near(a.seed) && near(b.seed)) return "Straight fight for playoff position";
  }
  const sa = bestPlayer(save, g.h);
  const sb = bestPlayer(save, g.a);
  if (sa && sb && sa.ovr >= 93 && sb.ovr >= 93) return `${sa.n} against ${sb.n}`;
  if (g.d >= DAY.close - 1 && gp >= 70 && (a.seed >= 5 && a.seed <= 11)) return "Last night of the regular season";
  return null;
}

export function gameBrief(save: NbaSave, g: NGame): GameBrief {
  const home = g.h === save.team;
  const opp = home ? g.a : g.h;
  const me = save.team;
  const pHome = winChance(save, g.h, g.a, g.k === "cupf");
  const ranks = teamRanks(save);
  const mine = ranks[me]!;
  const theirs = ranks[opp]!;
  const rows = standings(save);
  const reads: string[] = [];
  const n = save.teams.length;
  const enough = rows[me]!.w + rows[me]!.l >= 10 && rows[opp]!.w + rows[opp]!.l >= 10;
  if (enough) {
    if (mine.offRank <= 8 && theirs.defRank >= n - 8) reads.push(`Your offense (${ordinal(mine.offRank)}) against the ${ordinal(theirs.defRank)}-ranked defense: you should score.`);
    else if (mine.offRank >= n - 8 && theirs.defRank <= 8) reads.push(`Points will be hard to come by: their defense is ${ordinal(theirs.defRank)}, your offense ${ordinal(mine.offRank)}.`);
    if (theirs.offRank <= 8 && mine.defRank >= n - 8) reads.push(`They score with anyone (${ordinal(theirs.offRank)}) and your defense is ${ordinal(mine.defRank)}.`);
    else if (theirs.offRank >= n - 8 && mine.defRank <= 8) reads.push(`Your defense (${ordinal(mine.defRank)}) should smother the ${ordinal(theirs.offRank)}-ranked offense.`);
    const oppRow = rows[opp]!;
    if (oppRow.strk >= 4) reads.push(`They've won ${oppRow.strk} in a row.`);
    else if (oppRow.strk <= -4) reads.push(`They've lost ${-oppRow.strk} in a row.`);
    const split = home ? `${oppRow.aw}-${oppRow.al} on the road` : `${oppRow.hw}-${oppRow.hl} at home`;
    reads.push(`They're ${split}.`);
  }
  const tired = save.fo[me]!.last === g.d - 1;
  const oppTired = save.fo[opp]!.last === g.d - 1;
  if (tired && !oppTired) reads.unshift("Second night of a back-to-back for you. They're rested.");
  else if (oppTired && !tired) reads.unshift("They played last night. You didn't.");
  else if (tired && oppTired) reads.unshift("Both teams played last night.");
  const outs: GameBrief["outs"] = [];
  for (const p of save.players) {
    if ((p.t === me || p.t === opp) && isHurt(p) && p.ovr >= 78 && p.r !== "gl") outs.push({ p, mine: p.t === me });
  }
  outs.sort((a, b) => b.p.ovr - a.p.ovr);
  const out: GameBrief = { g, home, opp, chance: home ? pHome : 1 - pHome, outs: outs.slice(0, 6), tired, oppTired, reads: reads.slice(0, 3), key: keyNight(save, g) };
  const star = bestPlayer(save, opp);
  if (star) out.star = star;
  return out;
}

export function chanceWord(c: number): string {
  return c >= 0.78 ? "Heavy favorite" : c >= 0.62 ? "Favored" : c >= 0.53 ? "Slight edge" : c > 0.47 ? "Toss-up" : c > 0.38 ? "Slight underdog" : c > 0.22 ? "Underdog" : "Long shot";
}

/** The next date on the league calendar and how many days away it is. */
export function nextDate(save: NbaSave): { label: string; days: number; note: string } | null {
  if (save.phase !== "reg") return null;
  const dates: [number, string, string][] = [
    ...(save.cup && !save.cup.done ? ([[CUP.from, "Cup group play", "One game against each team in your group"], [CUP.qf, "Cup knockout week", "Eight teams left"]] as [number, string, string][]) : []),
    [DAY.dec15, "Dec 15", "Most players signed last summer can be traded"],
    [DAY.tenDay, "10-day deals open", "Short deals to cover injuries"],
    [DAY.guarantee, "Guarantee day", "Contracts lock in for the season"],
    [ASG_NAMED, "All-Stars named", "Twelve from each conference"],
    [DAY.deadline, "Trade deadline", "Last day to make a trade"],
    [DAY.asgFrom, "All-Star break", "Six days off"],
    [DAY.buyout, "Playoff eligibility", "Waived players must be signed by today to play in the playoffs"],
    [DAY.close + 1, "Regular season ends", "Then the play-in"],
  ];
  dates.sort((a, b) => a[0] - b[0]);
  for (const [d, label, note] of dates) if (d > save.day) return { label, days: d - save.day, note };
  return null;
}

export const todayText = (save: NbaSave) => dateText(save.season, save.day, true);

/** A finished game in one line for a team: "W 118-109 vs LAL". */
export function resultLine(save: NbaSave, g: NGame, t: number): string {
  if (g.hs === undefined) return "";
  const home = g.h === t;
  const us = home ? g.hs : g.as!;
  const them = home ? g.as! : g.hs;
  const opp = save.teams[home ? g.a : g.h]!;
  return `${us > them ? "W" : "L"} ${us}-${them} ${home ? "vs" : "at"} ${opp.ab}${g.ot ? ` (${g.ot > 1 ? g.ot : ""}OT)` : ""}`;
}

export function lastGame(save: NbaSave, t: number): NGame | undefined {
  let best: NGame | undefined;
  for (const g of save.games) if (g.hs !== undefined && (g.h === t || g.a === t) && (!best || g.d > best.d || (g.d === best.d && g.id > best.id))) best = g;
  return best;
}
export function upcoming(save: NbaSave, t: number, n = 5): NGame[] {
  return save.games
    .filter((g) => g.hs === undefined && g.d > save.day && (g.h === t || g.a === t))
    .sort((a, b) => a.d - b.d)
    .slice(0, n);
}

export const perGame = (p: NPlayer) => `${per(p.s.pts, p.s.gp)} / ${per(p.s.orb + p.s.drb, p.s.gp)} / ${per(p.s.ast, p.s.gp)}`;
