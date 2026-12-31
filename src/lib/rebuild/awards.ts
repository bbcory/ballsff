/**
 * Rebuild — awards. Pure.
 *
 * Weekly: Offensive, Defensive and Rookie Player of the Week. Season: MVP,
 * Offensive and Defensive Player of the Year, the two Rookie awards, Comeback
 * Player, Coach of the Year, Executive of the Year and the All-Pro team.
 * Every season award has a race the screens can show while the season runs
 * (same scoring as the vote at the end).
 */
import { addNews, say } from "./news";
import { coachById } from "./staff";
import { expectedWins } from "./owner";
import { standings, type RebuildSave } from "./season";
import type { Player, Pos, StatLine } from "./types";

export type AwardKind = "opow" | "dpow" | "rpow" | "mvp" | "opoy" | "dpoy" | "oroy" | "droy" | "cpoy" | "coy" | "eoy" | "ap1";

export interface AwardRow {
  s: number;
  k: AwardKind;
  /** Player id (player awards) or coach id (Coach of the Year); empty for Executive. */
  id: string;
  /** Name at the time. */
  n: string;
  t: number;
  /** Week, for weekly awards. */
  w?: number;
  /** All-Pro position slot. */
  pos?: Pos;
  /** One-line reason ("4,812 yards, 38 TD"). */
  why?: string | undefined;
}

export const AWARD_LABEL: Record<AwardKind, string> = {
  opow: "Offensive Player of the Week",
  dpow: "Defensive Player of the Week",
  rpow: "Rookie of the Week",
  mvp: "Most Valuable Player",
  opoy: "Offensive Player of the Year",
  dpoy: "Defensive Player of the Year",
  oroy: "Offensive Rookie of the Year",
  droy: "Defensive Rookie of the Year",
  cpoy: "Comeback Player of the Year",
  coy: "Coach of the Year",
  eoy: "Executive of the Year",
  ap1: "First-team All-Pro",
};

export const SEASON_AWARDS: AwardKind[] = ["mvp", "opoy", "dpoy", "oroy", "droy", "cpoy", "coy", "eoy"];

const OFF: Pos[] = ["QB", "RB", "WR", "TE"];
const DEF: Pos[] = ["EDGE", "IDL", "LB", "CB", "S"];
const n = (x: number | undefined) => x ?? 0;

/** Offensive production score. */
export function offScore(l: StatLine): number {
  return n(l.py) / 25 + n(l.ptd) * 4 - n(l.int) * 2.5 + (n(l.ry) + n(l.wy)) / 10 + (n(l.rtd) + n(l.wtd)) * 6 + n(l.rc) * 0.5 - n(l.fum) * 2;
}

/** Defensive production score. */
export function defScore(l: StatLine): number {
  return n(l.tk) * 0.25 + n(l.sks) * 5 + n(l.tfl) * 1.2 + n(l.dint) * 6 + n(l.pd) * 1.6 + n(l.ff) * 3.5 + n(l.dtd) * 6;
}

/**
 * A career defender's own downs (`save.handD`: what he did by hand this season). The league's men have their numbers from the season engine, he has his from downs played by hand, and the two scales differ: he breaks up
 * twice as many passes as the league's best and has more tackles for loss. Read as they are a finished corner was All-Pro in 65 seasons of a hundred, an edge in 55, a safety in 40. In the vote those count this much; his
 * line, his card and the records keep what he did. (A linebacker lives off his tackles, and has 120
 * by hand, the shared ones in it, where the league's best have 165: his count for more.)
 */
export type OwnDowns = { pd: number; dint: number; tfl: number; sks: number; tk: number };
export const OWN: Partial<Record<Pos, OwnDowns>> = {
  LB: { pd: 1, dint: 1, tfl: 1, sks: 1, tk: 1.5 },
  S: { pd: 0.45, dint: 0.7, tfl: 1, sks: 1, tk: 1 },
  CB: { pd: 0.45, dint: 0.75, tfl: 1, sks: 1, tk: 1 },
  EDGE: { pd: 0.6, dint: 1, tfl: 0.5, sks: 0.8, tk: 1 },
};
export function votedLine(save: Pick<RebuildSave, "stats" | "handD">, p: Pick<Player, "id" | "p">): StatLine {
  const l = save.stats[p.id] ?? {}, own = save.handD?.[p.id], k = OWN[p.p];
  if (!own || !k) return l;
  const less = (key: keyof OwnDowns) => Math.max(0, n(l[key]) - own[key] * (1 - k[key]));
  return { ...l, pd: less("pd"), dint: less("dint"), tfl: less("tfl"), sks: less("sks"), tk: less("tk") };
}

/** Plain stat line for a reason. */
export function statLineText(p: Pick<Player, "p">, l: StatLine): string {
  const fmt = (x: number) => x.toLocaleString("en-US");
  if (p.p === "QB") return `${fmt(n(l.py))} pass yds, ${n(l.ptd)} TD, ${n(l.int)} INT${n(l.ry) >= 200 ? `, ${fmt(n(l.ry))} rush yds` : ""}`;
  if (p.p === "RB") return `${fmt(n(l.ry))} rush yds, ${n(l.rtd) + n(l.wtd)} TD${n(l.wy) >= 200 ? `, ${fmt(n(l.wy))} rec yds` : ""}`;
  if (p.p === "WR" || p.p === "TE") return `${n(l.rc)} catches, ${fmt(n(l.wy))} yds, ${n(l.wtd)} TD`;
  if (p.p === "K") return `${n(l.fgm)}/${n(l.fga)} FG`;
  if (p.p === "P") return `${n(l.pn)} punts, ${n(l.pn) ? (n(l.pny) / n(l.pn)).toFixed(1) : "0"} avg`;
  const parts: string[] = [];
  if (n(l.sks)) parts.push(`${n(l.sks)} sacks`);
  if (n(l.dint)) parts.push(`${n(l.dint)} INT`);
  if (n(l.tk)) parts.push(`${n(l.tk)} tackles`);
  if (n(l.ff)) parts.push(`${n(l.ff)} FF`);
  return parts.slice(0, 3).join(", ");
}

export interface RaceRow {
  id: string;
  n: string;
  t: number;
  pos: Pos;
  score: number;
  why: string;
}

/** Players who could win an award now, best first (live during the season, final after it). */
export function awardRace(save: RebuildSave, k: AwardKind, top = 8): RaceRow[] {
  const rows = standings(save);
  const winPct = (t: number) => {
    const r = rows[t];
    const g = r ? r.w + r.l + r.ties : 0;
    return g ? (r!.w + r!.ties / 2) / g : 0.5;
  };
  const games = Math.max(1, Math.max(...rows.map((r) => r.w + r.l + r.ties)));
  const out: RaceRow[] = [];
  for (const p of save.players) {
    if (p.t < 0) continue;
    const l = save.stats[p.id];
    if (!l || n(l.gp) < Math.min(4, games * 0.4)) continue;
    let score = 0;
    const off = OFF.includes(p.p);
    const def = DEF.includes(p.p);
    if (k === "mvp") {
      if (!off) continue;
      score = offScore(l) * (p.p === "QB" ? 1.15 : 0.8) * (0.55 + winPct(p.t) * 0.9);
    } else if (k === "opoy") {
      if (!off) continue;
      score = offScore(l) * (p.p === "QB" ? 0.85 : 1.05);
    } else if (k === "dpoy") {
      if (!def) continue;
      score = defScore(votedLine(save, p)) * (p.p === "LB" ? 0.85 : p.p === "CB" || p.p === "S" ? 1.08 : 1);
    } else if (k === "oroy") {
      if (!off || p.exp !== 0) continue;
      score = offScore(l);
    } else if (k === "droy") {
      if (!def || p.exp !== 0) continue;
      score = defScore(votedLine(save, p));
    } else if (k === "cpoy") {
      // Back from a lost season (fewer than 7 games last year) or a big fall-off.
      const prev = (save.career[p.id] ?? []).filter((c) => c.s === save.season - 1);
      const prevGp = prev.reduce((s, c) => s + n(c.l.gp), 0);
      const fell = (p.rh ?? []).length >= 2 && (p.rh![p.rh!.length - 2]?.[1] ?? 0) - (p.rh![p.rh!.length - 1]?.[1] ?? 0) >= 4;
      if (p.exp < 2 || (prevGp >= 7 && !fell) || prev.length === 0) continue;
      score = off ? offScore(l) : def ? defScore(votedLine(save, p)) * 1.3 : 0;
    } else continue;
    if (score <= 0) continue;
    out.push({ id: p.id, n: p.n, t: p.t, pos: p.p, score: Math.round(score * 10) / 10, why: statLineText(p, l) });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, top);
}

/** Coach of the Year race: wins against what the roster was expected to do. */
export function coachRace(save: RebuildSave, top = 5): { t: number; id: string; n: string; score: number; why: string }[] {
  const rows = standings(save);
  return save.teams
    .map((_, t) => {
      const r = rows[t];
      const g = r ? r.w + r.l + r.ties : 0;
      const exp = (expectedWins(save.preRank?.[t] ?? 16) * g) / 17;
      const hc = coachById(save, save.staff?.[t]?.hc);
      return { t, id: hc?.id ?? "", n: hc?.n ?? "", score: Math.round(((r?.w ?? 0) - exp) * 10) / 10, why: `${r?.w ?? 0}-${r?.l ?? 0}, picked ${save.preRank?.[t] ?? "?"}${ordinal(save.preRank?.[t] ?? 0)} preseason` };
    })
    .filter((x) => x.id)
    .sort((a, b) => b.score - a.score)
    .slice(0, top);
}

/** Executive of the Year: improvement on last season plus the playoff run. */
export function execRace(save: RebuildSave, top = 5): { t: number; score: number; why: string }[] {
  const rows = standings(save);
  const prev = save.history[save.history.length - (save.week >= 23 && save.history[save.history.length - 1]?.s === save.season ? 2 : 1)];
  return save.teams
    .map((_, t) => {
      const r = rows[t];
      // Compare at the same point of the season: last season's wins scaled to games played so far.
      const g = r ? r.w + r.l + r.ties : 0;
      const before = ((prev?.rows.find((x) => x.t === t)?.w ?? 8.5) * Math.max(1, g)) / 17;
      const gain = Math.round(((r?.w ?? 0) - before) * 10) / 10;
      return { t, score: gain + (r?.w ?? 0) * 0.3, why: `${r?.w ?? 0} wins, ${gain >= 0 ? "+" : ""}${gain} on last season's pace` };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, top);
}

const ordinal = (x: number) => (x % 100 >= 11 && x % 100 <= 13 ? "th" : x % 10 === 1 ? "st" : x % 10 === 2 ? "nd" : x % 10 === 3 ? "rd" : "th");

/** All-Pro slots. */
export const ALL_PRO: [Pos, number][] = [
  ["QB", 1],
  ["RB", 1],
  ["WR", 3],
  ["TE", 1],
  ["OT", 2],
  ["IOL", 3],
  ["EDGE", 2],
  ["IDL", 2],
  ["LB", 2],
  ["CB", 2],
  ["S", 2],
  ["K", 1],
  ["P", 1],
];

/** First-team All-Pro: production where it's counted, rating where it isn't (linemen), games played required. */
export function allPro(save: RebuildSave): { pos: Pos; p: Player; why: string }[] {
  const out: { pos: Pos; p: Player; why: string }[] = [];
  for (const [pos, k] of ALL_PRO) {
    const pool = save.players
      .filter((p) => p.p === pos && p.t >= 0 && n(save.stats[p.id]?.gp) >= 10)
      .map((p) => {
        const l = save.stats[p.id] ?? {};
        let s = p.ovr;
        if (OFF.includes(pos)) s = p.ovr * 0.4 + offScore(l) * (pos === "QB" ? 0.12 : 0.3);
        else if (DEF.includes(pos)) s = p.ovr * 0.5 + defScore(votedLine(save, p)) * 0.35;
        else if (pos === "K") s = p.ovr * 0.5 + n(l.fgm) - (n(l.fga) - n(l.fgm)) * 2;
        else if (pos === "P") s = p.ovr * 0.5 + (n(l.pn) ? n(l.pny) / n(l.pn) : 40) + n(l.pi20) * 0.3;
        return { p, s };
      })
      .sort((a, b) => b.s - a.s)
      .slice(0, k);
    for (const x of pool) out.push({ pos, p: x.p, why: statLineText(x.p, save.stats[x.p.id] ?? {}) || `${x.p.ovr} overall` });
  }
  return out;
}

// ---------------------------------------------------------------- handing them out

/** After a regular-season week: Players of the Week (from that week's box scores). */
export function weeklyAwards(save: RebuildSave, week: number) {
  if (week < 1 || week > 18) return;
  const lines = new Map<string, StatLine>();
  for (const g of save.schedule) {
    if (g.week !== week) continue;
    const b = save.box[g.id];
    if (!b) continue;
    for (const [id, l] of Object.entries(b.players)) lines.set(id, l);
  }
  const byId = new Map(save.players.map((p) => [p.id, p]));
  const best = (f: (p: Player, l: StatLine) => number) => {
    let top: { p: Player; l: StatLine; s: number } | null = null;
    for (const [id, l] of lines) {
      const p = byId.get(id);
      if (!p || p.t < 0) continue;
      const s = f(p, l);
      if (s > (top?.s ?? 0)) top = { p, l, s };
    }
    return top;
  };
  const picks: [AwardKind, ReturnType<typeof best>][] = [
    ["opow", best((p, l) => (OFF.includes(p.p) ? offScore(l) * (p.p === "QB" ? 0.9 : 1) : 0))],
    ["dpow", best((p, l) => (DEF.includes(p.p) ? defScore(l) : 0))],
    ["rpow", best((p, l) => (p.exp === 0 ? (OFF.includes(p.p) ? offScore(l) : DEF.includes(p.p) ? defScore(l) * 1.6 : 0) : 0))],
  ];
  for (const [k, x] of picks) {
    if (!x) continue;
    const why = statLineText(x.p, x.l);
    save.awards.push({ s: save.season, k, id: x.p.id, n: x.p.n, t: x.p.t, w: week, why });
    if (k === "opow") addNews(save, { k: "award", w: week, t: [x.p.t], p: [x.p.id], txt: say(save, `pow:${week}`, ["{n} is the Offensive Player of the Week ({why}).", "Week {w}'s top offensive player: {n}, {why}.", "{n} ({team}) takes Offensive Player of the Week honors: {why}."], { n: x.p.n, why, w: week, team: save.teams[x.p.t]?.nick ?? "" }) });
  }
}

/** At the end of the season: the vote. Writes awards and headlines. */
export function seasonAwards(save: RebuildSave) {
  const s = save.season;
  if (save.awards.some((a) => a.s === s && a.k === "mvp")) return;
  const push = (k: AwardKind, row: { id: string; n: string; t: number; why?: string } | undefined) => {
    if (!row) return;
    save.awards.push({ s, k, id: row.id, n: row.n, t: row.t, why: row.why });
  };
  for (const k of ["mvp", "opoy", "dpoy", "oroy", "droy", "cpoy"] as AwardKind[]) push(k, awardRace(save, k, 1)[0]);
  const coach = coachRace(save, 1)[0];
  if (coach) push("coy", { id: coach.id, n: coach.n, t: coach.t, why: coach.why });
  const ex = execRace(save, 1)[0];
  if (ex) push("eoy", { id: "", n: ex.t === save.team ? "You" : `${save.teams[ex.t]?.nick} GM`, t: ex.t, why: ex.why });
  for (const a of allPro(save)) save.awards.push({ s, k: "ap1", id: a.p.id, n: a.p.n, t: a.p.t, pos: a.pos, why: a.why });
  const mvp = save.awards.find((a) => a.s === s && a.k === "mvp");
  if (mvp) addNews(save, { k: "award", big: 1, t: [mvp.t], p: [mvp.id], txt: say(save, "mvp", ["{n} is the {s} MVP.", "MVP: {n} of the {team} ({why}).", "{n} wins the {s} MVP award after {why}."], { n: mvp.n, s, team: save.teams[mvp.t]?.nick ?? "", why: mvp.why ?? "" }) });
  for (const k of ["opoy", "dpoy", "oroy", "droy", "coy"] as AwardKind[]) {
    const a = save.awards.find((x) => x.s === s && x.k === k);
    if (a) addNews(save, { k: "award", t: [a.t], p: a.id ? [a.id] : undefined, txt: `${AWARD_LABEL[k]}: ${a.n} (${save.teams[a.t]?.nick}).` });
  }
}

/** A player's awards, newest first. */
export const awardsOf = (save: RebuildSave, id: string) => (save.awards ?? []).filter((a) => a.id === id).sort((a, b) => b.s - a.s || (b.w ?? 0) - (a.w ?? 0));
