/**
 * Career · Basketball world — a game from ratings. Every level runs on the league's own engine: twelve-minute
 * quarters in the pros, a 40-minute college game, a 32-minute high school game, with the pace and shooting of each.
 * The whole box score comes out of the same seed every time, so his line, his teammates' and the score always agree,
 * and a game he played by hand is folded into that same box.
 */
import { bumpsOn, CAREER_NBA } from "@/lib/injuries-more";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { makeRng, mixSeed } from "@/lib/games/rng";
import { NGameSim, type GameResult as Box } from "@/lib/rebuild/nba/engine";
import { rollInjury } from "@/lib/rebuild/nba/league";
import { autoPlan, bestFive, buildSide, type RotationPlan } from "@/lib/rebuild/nba/rotation";
import type { PPlayer } from "@/lib/rebuild/nba/play/sim";
import { BX, clamp, type NPlayer } from "@/lib/rebuild/nba/types";
import type { GameAsk, GameResult, GrowthEvent, Level } from "../../contract";
import { asLeague, meId, mePlayer, overall } from "./ratings";
import { simBadgeXp } from "../engine/badges";
import { ageCurve } from "../engine/growth";
import { sitFirst, storyIn, watchedIn } from "../tale/floor";

/**
 * A game he sims should be the night an ordinary thumb would have had: by hand more of the offense goes through him than the box gave him. Added to
 * his share of it (`td.us`), for a player from the open builder. Measured: scripts/gameday/first-week.ts.
 */
export const BY_HAND: Record<Level, number> = { hs: 36, college: 27, pro: 18 };

/** Minutes, trip length against the pros, and the make-chance lift that puts each level's shooting where it really is. */
export const LEVELS: Record<Level, { mins: number; slow: number; off: number; us: number; fd: number; t3: number; ft: number }> = {
  hs: { mins: 32, slow: 1.12, off: 0.012, us: 20, fd: 26, t3: 2, ft: 8 },
  college: { mins: 40, slow: 1.21, off: 0.006, us: 18, fd: 27, t3: 7, ft: 9 },
  pro: { mins: 48, slow: 1, off: 0, us: 0, fd: 0, t3: 0, ft: 0 },
};
/**
 * The engine's numbers are centered on pros. School rosters sit lower on the same scale, which left them with too few
 * free throws and nobody making his own shot, so everyone on both teams is moved together by the level.
 */
export function atLevel(p: NPlayer, level: Level): NPlayer {
  const lv = LEVELS[level];
  if (level === "pro") return p;
  return { ...p, a: { ...p.a, ft: clamp(p.a.ft + lv.ft, 25, 95) }, td: { ...p.td, us: clamp(p.td.us + lv.us, 15, 95), fd: clamp(p.td.fd + lv.fd, 8, 99), t3: clamp(p.td.t3 + (p.td.t3 > 12 ? lv.t3 : 0), 0, 82) } };
}

export const STATS = ["min", "pts", "reb", "orb", "ast", "stl", "blk", "tov", "fgm", "fga", "tpm", "tpa", "ftm", "fta", "pf", "pm"] as const;
export type StatKey = (typeof STATS)[number];
export type Line = Record<StatKey, number>;
export const zeroLine = (): Line => Object.fromEntries(STATS.map((k) => [k, 0])) as Line;
export const addLine = (into: Record<string, number>, from: Record<string, number>) => {
  for (const k of STATS) into[k] = Math.round(((into[k] ?? 0) + (from[k] ?? 0)) * 10) / 10;
  return into;
};
export function lineOf(ln: number[] | undefined): Line {
  const v = (i: number) => ln?.[i] ?? 0;
  return { min: v(BX.min), pts: v(BX.pts), reb: v(BX.orb) + v(BX.drb), orb: v(BX.orb), ast: v(BX.ast), stl: v(BX.stl), blk: v(BX.blk), tov: v(BX.tov), fgm: v(BX.fgm), fga: v(BX.fga), tpm: v(BX.tpm), tpa: v(BX.tpa), ftm: v(BX.ftm), fta: v(BX.fta), pf: v(BX.pf), pm: v(BX.pm) };
}

/** A coach's rotation with one man's minutes and place in it already decided. */
export function planWith(list: NPlayer[], id: string, share: number, starter: boolean): RotationPlan {
  const plan = autoPlan(list);
  const me = list.find((p) => p.id === id);
  if (!me) return plan;
  const mine = clamp(share, 0, 0.9) * 48;
  let five = plan.ids.slice(0, 5);
  if (starter && !five.includes(id)) {
    const same = list.filter((p) => five.includes(p.id)).sort((a, b) => Number(b.p === me.p) - Number(a.p === me.p) || Math.abs(a.ht - me.ht) - Math.abs(b.ht - me.ht))[0]!;
    five = [id, ...five.filter((x) => x !== same.id)];
  } else if (!starter && five.includes(id)) five = bestFive(list.filter((p) => p.id !== id)).map((p) => p.id);
  const ids = [...five, ...plan.ids.filter((x) => !five.includes(x))];
  const min = { ...plan.min };
  const rest = Object.entries(min).filter(([k]) => k !== id);
  const sum = rest.reduce((s, [, v]) => s + v, 0) || 1;
  for (const [k, v] of rest) min[k] = Math.min(39, (v * (240 - mine)) / sum);
  min[id] = mine;
  return { ids, min };
}

export interface FullBox {
  box: Box;
  /** Player ids by the number at the front of each box line. */
  ids: string[];
  /** 0 = he's the home side in the box. */
  at: 0 | 1;
  eng?: NGameSim;
}

/** Both teams ready for the engine (0 = home), the seed's two sides built the one way a sim and a played game share. */
export function sidesOf(ask: GameAsk) {
  const id = meId(ask.player);
  const lv = LEVELS[ask.level];
  const us = ask.us.roster as PPlayer[];
  const them = ask.them.roster as PPlayer[];
  // In school the ball finds the best player: the further he stands above his teammates, the more of the offense is his.
  const rest = us.filter((p) => p.id !== id).map((p) => asLeague(p).ovr).sort((x, y) => y - x).slice(0, 5);
  const gap = overall(ask.player) - rest.reduce((s, v) => s + v, 0) / Math.max(1, rest.length);
  const star = ask.level === "pro" ? 0 : clamp(gap * (ask.level === "hs" ? 3 : 1.6), -8, 40);
  const lift = (ask.trust - 50) * 0.1 + (ask.chem - 50) * 0.06 + star;
  const more = ask.player.open ? BY_HAND[ask.level] : 0;
  const mine = us.map((p) => {
    const x = atLevel(asLeague(p.id === id ? mePlayer(ask.player, lift) : p), ask.level);
    return more && p.id === id ? { ...x, td: { ...x.td, us: x.td.us + more } } : x;
  });
  const theirs = them.map((p) => atLevel(asLeague(p), ask.level));
  const all = [...mine, ...theirs];
  const idx = (p: NPlayer) => all.indexOf(p);
  // In school the better program is also deeper, older and better drilled than five names on a sheet can show.
  const edge = ask.level === "pro" ? 0 : clamp((ask.us.ovr - ask.them.ovr) * 0.0026, -0.045, 0.045);
  // A locker room that likes him plays a touch better around him.
  const off = lv.off + (ask.chem - 50) * 0.00006 + edge;
  const a = buildSide(0, mine, idx, planWith(mine, id, ask.role.share, ask.role.starter), { offB: off });
  sitFirst(ask, a, a.pl.findIndex((p) => p.id === id));
  const b = buildSide(1, theirs, idx, null, { offB: lv.off - edge });
  const at: 0 | 1 = ask.home ? 0 : 1;
  const [h, w] = ask.home ? [a, b] : [b, a];
  h.slow = lv.slow;
  return { h, w, all, at, mins: lv.mins };
}
/** A school game in the new look (`ask.five`): five fouls put a man out, and a high school overtime is four minutes. */
export const schoolRules = (ask: GameAsk): { foulOut?: number; ot?: number } => (ask.five ? { foulOut: 5, ...(ask.level === "hs" ? { ot: 240 } : {}) } : {});

export function boxOf(ask: GameAsk): FullBox {
  const { h, w, all, at, mins } = sidesOf(ask);
  const eng = new NGameSim(h, w, ask.seed, { mins, ...schoolRules(ask) });
  return { box: eng.runAll(), ids: all.map((p) => p.id), at, eng };
}

/** What a player of his position usually puts up in 36 minutes (game score), by level: the bar his grade is read against. */
const PAR: Record<Level, number> = { hs: 13, college: 12.6, pro: 13.2 };
/** Out of 100, on his own job: what he did with his minutes, how the team did while he was out there, and care with the ball. */
export function gradeOf(s: Line, level: Level, pos: string, won: boolean): number {
  if (s.min < 1) return 50;
  const gs = s.pts + 0.4 * s.fgm - 0.7 * s.fga - 0.4 * (s.fta - s.ftm) + 0.7 * s.orb + 0.3 * (s.reb - s.orb) + s.stl + 0.7 * s.ast + 0.7 * s.blk - 0.4 * s.pf - s.tov;
  const need = PAR[level] + (pos === "C" ? 1.2 : pos === "PF" ? 0.3 : pos === "SF" ? -0.6 : 0);
  const per = (gs / s.min) * 36;
  // Short stints swing wildly, so they're pulled toward the middle.
  const sure = s.min / (s.min + 9);
  return clamp(Math.round(62 + (per - need) * 1.75 * sure + clamp(s.pm, -18, 18) * 0.4 + (won ? 2 : -1)), 5, 99);
}

/** Good plays by group, from a stat line. One = one ordinary good play. */
export function growthOf(s: Line, rate = 1): GrowthEvent[] {
  const g: [string, number][] = [
    ["fin", s.fgm - s.tpm],
    ["sht", s.tpm + s.ftm * 0.3 + (s.fgm - s.tpm) * 0.25],
    ["ply", s.ast + Math.max(0, s.min / 12 - s.tov) * 0.4],
    ["def", s.stl * 1.2 + s.blk * 1.2 + Math.max(0, s.min / 9 - s.pf * 0.5)],
    ["reb", s.reb * 0.7 + s.orb * 0.3],
    ["phy", s.min / 10],
    ["feel", s.min / 8],
  ];
  return g.filter(([, v]) => v > 0).map(([group, v]) => ({ group, amount: Math.round(v * rate * 100) / 100 }));
}

/**
 * How much one game counts. A pro plays 82 of them and a high school senior five, so each is weighed to make a season
 * of any kind worth about a season's growth. (The core takes a simmed game down to 70 percent; nothing is taken off here.)
 */
export const GROWTH: Record<Level, number> = { hs: 1.3, college: 0.6, pro: 0.2 };

/** A simmed night teaches by how it went: a poor one about half, an ordinary one about two thirds, a great one all of it. */
const learned = (grade: number) => clamp(0.64 + (grade - 60) * 0.014, 0.45, 1.05);

/**
 * What was worth talking about, biggest first. Keys: triple, double, pts40, pts30, threes, boards, assists, blocks,
 * steals, dud, ot, close, and clutch (he won it or saved it late, which the shared code reads).
 */
export function momentsOf(s: Line, won: boolean, score: [number, number], ot = 0): GameResult["moments"] {
  const out: { k: string; text: string; w: number }[] = [];
  const tens = [s.pts, s.reb, s.ast, s.stl, s.blk].filter((v) => v >= 10).length;
  const say = (w: number, k: string, text: string) => out.push({ k, text, w });
  if (tens >= 3) say(9, "triple", `a triple-double: ${s.pts} points, ${s.reb} rebounds, ${s.ast} assists`);
  else if (tens === 2 && s.pts >= 20) say(4, "double", `a double-double with ${s.pts} points`);
  if (s.pts >= 40) say(10, "pts40", `${s.pts} points`);
  else if (s.pts >= 30) say(6, "pts30", `${s.pts} points`);
  if (s.tpm >= 6) say(5 + s.tpm - 6, "threes", `${s.tpm} threes`);
  if (s.reb >= 16) say(5, "boards", `${s.reb} rebounds`);
  if (s.ast >= 12) say(5, "assists", `${s.ast} assists`);
  if (s.blk >= 5) say(5, "blocks", `${s.blk} blocks`);
  if (s.stl >= 5) say(5, "steals", `${s.stl} steals`);
  if (s.fga >= 12 && s.fgm / s.fga <= 0.2) out.push({ k: "dud", text: `${s.fgm} of ${s.fga} shooting`, w: 3 });
  const by = Math.abs(score[0] - score[1]);
  if (ot) out.push({ k: "ot", text: `${won ? "won" : "lost"} in ${ot > 1 ? `${ot} OTs` : "OT"}`, w: 4 });
  else if (by <= 3) out.push({ k: "close", text: `${won ? "won" : "lost"} by ${by}`, w: 2.5 });
  return out.sort((a, b) => b.w - a.w).map(({ k, text }) => ({ k, text }));
}

/** The same game again with its plays kept: was the last go-ahead a basket of his, in the fourth or later? */
function hisWentAhead(ask: GameAsk, id: string): boolean {
  const { h, w, at, mins } = sidesOf(ask);
  const eng = new NGameSim(h, w, ask.seed, { mins, log: true, ...schoolRules(ask) });
  eng.runAll();
  let go: { k: string; s: number; p?: number; q: number } | undefined, was = 0;
  for (const e of eng.log ?? []) {
    if (e.k !== "make" && e.k !== "ft") continue;
    const lead = at === 0 ? e.hs - e.as : e.as - e.hs;
    if (lead > 0 && was <= 0) go = e as typeof go;
    was = lead;
  }
  return !!go && go.k === "make" && go.q >= 4 && go.p !== undefined && (go.s === 0 ? h : w).pl[go.p]?.id === id;
}
export function simGame(ask: GameAsk): GameResult {
  const { box, ids, at, eng } = boxOf(ask);
  const id = meId(ask.player);
  const mine = at === 0 ? box.hl : box.al;
  const s = lineOf(mine.find((ln) => ids[ln[BX.i]!] === id));
  const score: [number, number] = at === 0 ? [box.hs, box.as] : [box.as, box.hs];
  const won = score[0] > score[1];
  const rng = makeRng(mixSeed(ask.seed, "after"));
  const moments = momentsOf(s, won, score, box.ot);
  // Tight wins get decided by somebody. The more of the ball he has, the more often it's him.
  if (won && score[0] - score[1] <= 3 && s.fgm > 0 && s.min >= LEVELS[ask.level].mins * 0.5 && rng.next() < clamp((s.fga + s.ast) * 0.018, 0.05, 0.5)) {
    const text = rng.next() < 0.78 || !s.blk ? `the winning basket with ${rng.pick(["1.2", "2.8", "4.1", "6.5", "9.3"])} seconds left` : "the block that ended it";
    // (The winning basket is his only if the basket that put them ahead for good was his, late.)
    if (!text.startsWith("the winning basket") || hisWentAhead(ask, id)) moments.unshift({ k: "clutch", text });
  }
  const grade = gradeOf(s, ask.level, ask.player.pos, won);
  const out: GameResult = {
    mode: "sim",
    won,
    score,
    stats: s,
    grade,
    plays: Math.round((box.poss * s.min) / LEVELS[ask.level].mins),
    // Once the legs start to go, games don't give them back.
    growth: growthOf(s, GROWTH[ask.level] * learned(grade)).filter((e) => e.group !== "phy" || !ageCurve(ask.player.pos, ask.player.age).fade),
    badgeXp: simBadgeXp(ask.player.pos, s, ask.level, won),
    fired: {},
    wear: Math.round(clamp((((s.min * 48) / LEVELS[ask.level].mins / 36) * 4.2) + s.fta * 0.12 + s.reb * 0.05, 0, 10) * 10) / 10,
    moments,
    ...watchedIn(ask, box, ids),
    ...storyIn(ask, eng!, id),
  };
  if (s.min > 0 && rng.next() < (s.min / 36) * 0.014 * (1 + ask.player.wear / 70) * (ask.player.age >= 32 ? 1.4 : 1) * (bumpsOn(ask) ? CAREER_NBA : 1)) {
    const inj = rollInjury(rng);
    out.injury = { what: inj.t, weeks: Math.min(40, Math.max(1, Math.round(inj.d / 7))) };
  }
  if (ask.goals) out.goals = ask.goals.map((g) => (s[g.k as StatKey] ?? 0) >= g.v);
  return out;
}

/**
 * The box score of a game however it was played. A simmed one is the box itself; for one played by hand, his line and
 * the score are what happened on the floor, and everyone else's points are scaled so each team still adds up.
 */
export function bookBox(ask: GameAsk, r: GameResult): FullBox {
  const full = boxOf(ask);
  // (A simmed night is played again here to get the box. Where that comes out another way than the one he was shown, the shown one is booked: fitted as a hand-played one is.)
  const shown = full.at === 0 ? [full.box.hs, full.box.as] : [full.box.as, full.box.hs];
  if (r.mode === "sim" && (!arcadeOn() || (shown[0] === r.score[0] && shown[1] === r.score[1]))) return full;
  const { box, ids, at } = full;
  const id = meId(ask.player);
  const fit = (lines: number[][], target: number, me: boolean) => {
    if (me) {
      let ln = lines.find((x) => ids[x[BX.i]!] === id);
      if (!ln) lines.push((ln = Object.assign(new Array<number>(18).fill(0), { [BX.i]: ids.indexOf(id) })));
      const s = r.stats;
      const put: [number, number | undefined][] = [[BX.min, s["min"]], [BX.pts, s["pts"]], [BX.fgm, s["fgm"]], [BX.fga, s["fga"]], [BX.tpm, s["tpm"]], [BX.tpa, s["tpa"]], [BX.ftm, s["ftm"]], [BX.fta, s["fta"]], [BX.orb, s["orb"]], [BX.drb, (s["reb"] ?? 0) - (s["orb"] ?? 0)], [BX.ast, s["ast"]], [BX.stl, s["stl"]], [BX.blk, s["blk"]], [BX.tov, s["tov"]], [BX.pf, s["pf"]], [BX.pm, s["pm"]]];
      for (const [i, v] of put) ln[i] = v ?? 0;
      if (ask.role.starter) ln[BX.gs] = 1;
    }
    const others = lines.filter((x) => !me || ids[x[BX.i]!] !== id);
    let gap = target - lines.reduce((s, x) => s + x[BX.pts]!, 0);
    // One basket (or free throw) at a time, to or from whoever has the most room for it.
    let guard = 0;
    while (gap !== 0 && guard++ < 400) {
      if (gap > 0) {
        const x = others.sort((a, b) => b[BX.fga]! - b[BX.fgm]! - (a[BX.fga]! - a[BX.fgm]!))[0];
        if (!x) break;
        if (gap >= 2) { x[BX.fgm]!++; x[BX.fga] = Math.max(x[BX.fga]!, x[BX.fgm]!); x[BX.pts]! += 2; gap -= 2; }
        else { x[BX.ftm]!++; x[BX.fta] = Math.max(x[BX.fta]!, x[BX.ftm]!); x[BX.pts]!++; gap--; }
      } else {
        const two = others.filter((x) => x[BX.fgm]! - x[BX.tpm]! > 0).sort((a, b) => b[BX.pts]! - a[BX.pts]!)[0];
        const one = others.filter((x) => x[BX.ftm]! > 0).sort((a, b) => b[BX.pts]! - a[BX.pts]!)[0];
        const three = others.filter((x) => x[BX.tpm]! > 0).sort((a, b) => b[BX.pts]! - a[BX.pts]!)[0];
        if (gap <= -2 && two) { two[BX.fgm]!--; two[BX.pts]! -= 2; gap += 2; }
        else if (one) { one[BX.ftm]!--; one[BX.pts]!--; gap++; }
        else if (gap <= -3 && three) { three[BX.fgm]!--; three[BX.tpm]!--; three[BX.pts]! -= 3; gap += 3; }
        else break;
      }
    }
  };
  fit(at === 0 ? box.hl : box.al, r.score[0], true);
  fit(at === 0 ? box.al : box.hl, r.score[1], false);
  [box.hs, box.as] = at === 0 ? r.score : [r.score[1], r.score[0]];
  return full;
}

/** A game he isn't in, from two teams' standings (0 to 100): the same margins the full sim gives, without playing it. */
export function quickGame(rng: { next(): number; normal(): number }, home: number, away: number, o: { neutral?: boolean } = {}): [number, number] {
  let m = Math.round((home - away) * 0.31 + (o.neutral ? 0 : 2.8) + rng.normal() * 11.3);
  if (m === 0) m = rng.next() < 0.5 ? 1 : -1;
  const total = 147 + rng.normal() * 13;
  const h = Math.max(38, Math.round((total + m) / 2));
  return [h, Math.max(35, h - m)];
}
