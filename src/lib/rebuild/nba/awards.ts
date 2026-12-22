/**
 * Rebuild NBA — awards and leaders. Voted from the season's numbers and team success the way
 * the real ones are, including the 65-game rule for the major awards.
 */
import { AWARD_GAMES } from "./cba";
import { standings, teamStrength } from "./league";
import { per, type AwardWin, type NbaSave, type SeasonAwards } from "./save";
import type { NPlayer, NStat } from "./types";

/** Games needed for the major awards, scaled when a team has played fewer than 82 (lockouts, the start of a save). */
export function awardBar(save: NbaSave, p: NPlayer): number {
  const r = standings(save)[p.t];
  const gp = r ? r.w + r.l : 82;
  return Math.ceil((AWARD_GAMES / 82) * Math.max(1, gp));
}

/** Per-game production on one scale. */
export function prod(s: NStat): number {
  if (!s.gp) return 0;
  const miss = s.fga - s.fgm + (s.fta - s.ftm) * 0.5;
  return (s.pts + (s.orb + s.drb) * 0.75 + s.ast * 1.1 + s.stl * 1.6 + s.blk * 1.5 - s.tov * 1.1 - miss * 0.45) / s.gp;
}

const line = (p: NPlayer) => `${per(p.s.pts, p.s.gp)} points, ${per(p.s.orb + p.s.drb, p.s.gp)} rebounds, ${per(p.s.ast, p.s.gp)} assists`;
const win = (p: NPlayer, x = line(p)): AwardWin => ({ id: p.id, n: p.n, t: p.t, x });

export interface Race {
  p: NPlayer;
  v: number;
}

export function mvpRace(save: NbaSave, n = 10): Race[] {
  const rows = standings(save);
  return save.players
    .filter((p) => p.t >= 0 && p.s.gp >= awardBar(save, p))
    .map((p) => {
      const r = rows[p.t]!;
      return { p, v: prod(p.s) * (0.72 + r.pct * 0.56) + Math.min(6, p.s.pm / Math.max(1, p.s.gp)) * 0.35 };
    })
    .sort((a, b) => b.v - a.v)
    .slice(0, n);
}

export function dpoyRace(save: NbaSave, n = 10): Race[] {
  const rows = standings(save);
  // Team defense: points allowed per game, best = 1.
  const allow = rows.map((r) => (r.w + r.l ? r.pa / (r.w + r.l) : 115));
  const sorted = [...allow].sort((a, b) => a - b);
  return save.players
    .filter((p) => p.t >= 0 && p.s.gp >= awardBar(save, p) && p.s.min / p.s.gp >= 24)
    .map((p) => {
      const rank = sorted.indexOf(allow[p.t]!) + 1;
      const s = p.s;
      return { p, v: (s.stl / s.gp) * 5.5 + (s.blk / s.gp) * 5 + (s.drb / s.gp) * 0.7 + (p.a.idf + p.a.pdf) * 0.11 + (save.teams.length - rank) * 0.2 };
    })
    .sort((a, b) => b.v - a.v)
    .slice(0, n);
}

export function rookieRace(save: NbaSave, n = 10): Race[] {
  return save.players
    .filter((p) => p.t >= 0 && p.exp === 0 && p.s.gp >= 20)
    .map((p) => ({ p, v: prod(p.s) * Math.min(1, p.s.gp / 55) }))
    .sort((a, b) => b.v - a.v)
    .slice(0, n);
}

export function sixthRace(save: NbaSave, n = 5): Race[] {
  return save.players
    .filter((p) => p.t >= 0 && p.s.gp >= 50 && p.s.gs < p.s.gp / 2)
    .map((p) => ({ p, v: prod(p.s) }))
    .sort((a, b) => b.v - a.v)
    .slice(0, n);
}

export function mipRace(save: NbaSave, n = 5): Race[] {
  return save.players
    .filter((p) => p.t >= 0 && p.exp >= 1 && p.age <= 28 && p.s.gp >= 55 && p.yrs?.[0] && p.yrs[0][2] >= 30)
    .map((p) => {
      const y = p.yrs![0]!;
      const lastPpg = y[4] / y[2];
      const lastOther = (y[5] * 0.75 + y[6] * 1.1) / y[2];
      const now = p.s.pts / p.s.gp + ((p.s.orb + p.s.drb) * 0.75 + p.s.ast * 1.1) / p.s.gp;
      return { p, v: now - (lastPpg + lastOther) - Math.max(0, lastPpg - 20) * 0.4 };
    })
    .sort((a, b) => b.v - a.v)
    .slice(0, n);
}

/** Leaders in a per-game stat among players who've played enough. */
export function leaders(save: NbaSave, f: (s: NStat) => number, n = 10, playoffs = false): { p: NPlayer; v: number }[] {
  const rows = standings(save);
  return save.players
    .filter((p) => {
      const s = playoffs ? p.ps : p.s;
      if (!s || !s.gp || p.t < 0) return false;
      if (playoffs) return s.gp >= 3;
      const r = rows[p.t];
      return s.gp >= Math.max(1, Math.floor((r ? r.w + r.l : 82) * 0.7));
    })
    .map((p) => ({ p, v: f((playoffs ? p.ps : p.s)!) }))
    .sort((a, b) => b.v - a.v)
    .slice(0, n);
}

/** Hand out the season's awards (called once, when the regular season ends). */
export function seasonAwards(save: NbaSave): SeasonAwards {
  const aw: SeasonAwards = { all: [], def: [], rook: [] };
  const rows = standings(save);
  const honor = (p: NPlayer, what: string) => {
    (p.hon ??= []).push(`${save.season} ${what}`);
  };
  const mvp = mvpRace(save, 15);
  if (mvp[0]) {
    aw.mvp = win(mvp[0].p);
    honor(mvp[0].p, "MVP");
  }
  for (let i = 0; i < 3; i++) {
    const five = mvp.slice(i * 5, i * 5 + 5).map((r) => r.p);
    aw.all.push(five.map((p) => p.id));
    for (const p of five) honor(p, `All-League ${["First", "Second", "Third"][i]} Team`);
  }
  const d = dpoyRace(save, 10);
  if (d[0]) {
    const s = d[0].p.s;
    aw.dpoy = win(d[0].p, `${per(s.stl, s.gp)} steals, ${per(s.blk, s.gp)} blocks, ${per(s.drb, s.gp)} defensive rebounds`);
    honor(d[0].p, "Defensive Player of the Year");
  }
  for (let i = 0; i < 2; i++) {
    const five = d.slice(i * 5, i * 5 + 5).map((r) => r.p);
    aw.def.push(five.map((p) => p.id));
    for (const p of five) honor(p, `All-Defense ${["First", "Second"][i]} Team`);
  }
  const roy = rookieRace(save, 10);
  if (roy[0]) {
    aw.roy = win(roy[0].p);
    honor(roy[0].p, "Rookie of the Year");
  }
  for (let i = 0; i < 2; i++) aw.rook.push(roy.slice(i * 5, i * 5 + 5).map((r) => r.p.id));
  const six = sixthRace(save, 1)[0];
  if (six) {
    aw.six = win(six.p);
    honor(six.p, "Sixth Man of the Year");
  }
  const mip = mipRace(save, 1)[0];
  if (mip) {
    aw.mip = win(mip.p);
    honor(mip.p, "Most Improved Player");
  }
  // Coach and executive: wins over what the roster's talent says.
  const str = save.teams.map((_, t) => teamStrength(save, t));
  const avg = str.reduce((s, v) => s + v, 0) / str.length;
  let best = -99;
  let bt = 0;
  rows.forEach((r, t) => {
    const expect = 41 + (str[t]! - avg) * 5.2;
    const v = r.w - expect + r.w * 0.12;
    if (v > best) {
      best = v;
      bt = t;
    }
  });
  const c = save.fo[bt]!.coach;
  aw.coy = { id: `coach:${bt}`, n: c.n, t: bt, x: `${rows[bt]!.w}-${rows[bt]!.l} with the ${save.teams[bt]!.n}` };
  const topRow = [...rows].sort((a, b) => b.w - a.w)[0]!;
  aw.eoy = { id: `gm:${topRow.t}`, n: `${save.teams[topRow.t]!.city} front office`, t: topRow.t, x: `Built the league's best record (${topRow.w}-${topRow.l})` };
  return aw;
}

/** Points toward the Hall of Fame from honors and career totals. */
export function legacy(p: NPlayer, cs: NStat): number {
  let v = cs.pts / 1000 + (cs.orb + cs.drb) / 1600 + cs.ast / 1100;
  for (const h of p.hon ?? []) {
    if (h.includes("Finals MVP")) v += 9;
    else if (h.endsWith(" MVP")) v += 14;
    else if (h.includes("All-League First")) v += 6;
    else if (h.includes("All-League")) v += 3.5;
    else if (h.includes("Champion")) v += 3;
    else if (h.includes("Defensive Player")) v += 5;
    else if (h.includes("All-Star")) v += 2;
    else if (h.includes("All-Defense")) v += 1.2;
    else v += 1;
  }
  return v;
}
export const HOF_BAR = 46;
