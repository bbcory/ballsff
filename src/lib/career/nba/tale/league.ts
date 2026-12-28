/**
 * Career story · Basketball, the league years: what the league itself knows, asked once a look (`L`). Everything is read off the real schedule, the real rosters and the series, never
 * guessed: what isn't known is left out, and the scene that needs it waits. Pure.
 */
import type { Chair } from "./world";
import type { TaleNow, Test } from "../../tale/types";
import { seasonOf } from "../../tale/season";
import { W, proYears } from "./read";
import { bellIn, youIn } from "./world";

export interface League {
  /** Your team, and the next game on its schedule. */
  t: number;
  next?: { opp: number; home: boolean; po: boolean; day: number };
  w: number;
  l: number;
  /** Your place among your team's scorers, 0 = the most points a game. Only after ten games. */
  rank?: number;
  gp: number;
  /** Regular games left, and those of them at home. */
  left: number;
  homeLeft: number;
  /** A lost next one ends the season; a won one ends the series. */
  edge: boolean;
  ends: boolean;
  /** The last series of this season you are in or were: its round (4 = the title), your wins, theirs. */
  po?: { rd: number; opp: number; me: number; them: number };
  /** Bell's team; whether next is against it; whether both of you still need the wins late in the year. */
  bell?: number;
  meets: boolean;
  /** This season's series against his team, once it is over: your wins, his. */
  series?: [number, number];
  /** Years left on the deal, this one included. */
  deal: number;
  /** Days you are out for. */
  out: number;
}
const kept = new WeakMap<TaleNow, League | null>();
export function L(n: TaleNow): League | null {
  const had = kept.get(n);
  if (had !== undefined) return had;
  const w = W(n), lg = w.lg, me = n.stage === "pro" && lg?.players ? youIn(w) : undefined;
  let out: League | null = null;
  if (me && me.t >= 0) {
    const t = me.t, him = bellIn(w), bell = him && him.t >= 0 ? him.t : undefined, rec = new Map<number, [number, number]>();
    let next: (typeof lg.games)[number] | undefined, [left, homeLeft] = [0, 0];
    for (const g of lg.games ?? []) {
      const reg = (g.k ?? "reg") === "reg";
      if (g.hs !== undefined && g.as !== undefined) {
        if (reg) for (const [x, won] of [[g.h, g.hs > g.as], [g.a, g.as > g.hs]] as const) if (x === t || x === bell) { const r = rec.get(x) ?? [0, 0]; r[won ? 0 : 1]++; rec.set(x, r); }
        continue;
      }
      if (g.h !== t && g.a !== t) continue;
      if (reg) left++, (homeLeft += +(g.h === t));
      if (!next || g.d < next.d) next = g;
    }
    const avg = (p: typeof me) => (p.s.gp >= 5 ? p.s.pts / p.s.gp : 0), [a, b] = rec.get(t) ?? [0, 0], [c, d] = (bell !== undefined && rec.get(bell)) || [0, 0];
    const series = lg.po?.series.filter((x) => x.hi === t || x.lo === t) ?? [], mine = (x: (typeof series)[number]) => (x.hi === t ? [x.w[0], x.w[1]] : [x.w[1], x.w[0]]) as [number, number];
    const now = series.find((x) => Math.max(...x.w) < 4), done = series.find((x) => bell !== undefined && (x.hi === bell || x.lo === bell) && Math.max(...x.w) >= 4);
    const latest = [...series].sort((x, y) => y.rd - x.rd)[0];
    const opp = next ? (next.h === t ? next.a : next.h) : undefined, po = next?.k === "po", close = (x: number, y: number) => x + y >= 60 && Math.abs(x - y) <= 14;
    out = {
      t, w: a, l: b, gp: me.s.gp, left, homeLeft, deal: me.c ? Math.max(0, me.c.s + me.c.y.length - w.lg.season) : 0, out: me.inj?.d ?? 0,
      ...(next && opp !== undefined ? { next: { opp, home: next.h === t, po, day: next.d } } : {}),
      ...(me.s.gp >= 10 ? { rank: lg.players.filter((p) => p.t === t && p !== me && avg(p) > avg(me)).length } : {}),
      edge: !!now && po && mine(now)[1] === 3,
      ends: !!now && po && mine(now)[0] === 3,
      ...(latest ? { po: { rd: latest.rd, opp: latest.hi === t ? latest.lo : latest.hi, me: mine(latest)[0], them: mine(latest)[1] } } : {}),
      ...(bell !== undefined ? { bell } : {}),
      meets: bell !== undefined && opp === bell && bell !== t && (po || (close(a, b) && close(c, d))),
      ...(done ? { series: mine(done) } : {}),
    };
  }
  kept.set(n, out);
  return out;
}
export const club = (n: TaleNow, t: number | undefined) => (t === undefined ? "" : (W(n).lg.teams?.[t]?.n ?? ""));

// ---- the story's own people
export const chair = (n: TaleNow): Chair => W(n).tale?.chair ?? {};
/** Sunny is on your team tonight. */
export const sunnyHere: Test = (n) => { const c = chair(n), l = L(n); return !!l && !!W(n).tale?.chair && (c.nt === undefined ? !c.cut : c.nt === l.t); };
export const sunnyTeam = (n: TaleNow) => { const c = chair(n); return c.nt !== undefined && c.nt >= 0 ? c.nt : undefined; };
/** What he has scored a night this season, in the games you were in. Nothing before ten of them. */
export const sunnyAvg = (n: TaleNow): number | undefined => { const y = chair(n).ny; return y && y.s === W(n).season && y.gp >= 10 ? y.pts / y.gp : undefined; };
/** Dell, or Junie, is on your team. */
export const crewIn = (n: TaleNow, k: "dl" | "jn") => { const x = chair(n)[k], l = L(n); return !!x && !!l && x.t === l.t; };
/** The club he started with: the one Coral Street is behind. */
export const homeClub = (n: TaleNow) => chair(n).rt ?? L(n)?.t;
export const atHome: Test = (n) => { const l = L(n); return !!l && homeClub(n) === l.t; };
/** Dez can speak to you in that building: on your bench, or beside your coach. */
export const dezNear: Test = (n) => { const c = chair(n), l = L(n); return !!l && c.dez !== "other" && (c.rt === undefined || c.rt === l.t); };
/** His team has let Renner go. */
export const rennerOut: Test = (n) => chair(n).fired !== undefined || chair(n).let !== undefined;
/** Renner is your coach. */
export const rennerHere: Test = (n) => { const c = chair(n), l = L(n); return !!l && !rennerOut(n) && (c.rt === undefined || c.rt === l.t); };

// ---- facts
const facts = (n: TaleNow, ...k: string[]) => n.save.facts.filter((f) => k.includes(f.k));
/** Filed this season. */
export const thisYear = (...k: string[]): Test => (n) => facts(n, ...k).some((f) => f.s === W(n).season);
/** Filed within the last few steps. */
export const just = (steps: number, ...k: string[]): Test => (n) => facts(n, ...k).some((f) => n.step - f.at <= steps);
/** Lost so many in a row, up to the last game. */
export const lostRow = (k: number): Test => (n) => { const f = n.save.facts.filter((x) => x.k === "game.win" || x.k === "game.loss").slice(-k); return f.length === k && f.every((x) => x.k === "game.loss"); };
/** The last nights, graded: so many in a row at least that good. */
export const hot = (k: number, at: number): Test => (n) => { const g = (W(n).pro?.grades ?? []).slice(-k); return g.length === k && g.every((x) => x >= at); };
/** So many league seasons behind him. */
export const years = (a: number, b = 99): Test => (n) => { const y = proYears(n); return y >= a && y <= b; };
export const phase = (...p: string[]): Test => (n) => p.includes(W(n).pro?.ph ?? "");

// ---- his own numbers
/** Points a game in every season that is over, oldest first (twenty games at least), and in this one. */
export const seasonsAvg = (n: TaleNow, k = "pts") => W(n).hist.filter((h) => h.stage === "pro" && h.gp >= 20).map((h) => (h.stats[k] ?? 0) / h.gp);
export const nowAvg = (n: TaleNow): number | undefined => { const m = youIn(W(n)); return m && (m.s?.gp ?? 0) >= 25 ? m.s.pts / m.s.gp : undefined; };
/** This season so far, next to his own best one. */
export const ofBest = (n: TaleNow): number | undefined => { const best = Math.max(0, ...seasonsAvg(n)), a = nowAvg(n); return a === undefined || best < 8 ? undefined : a / best; };
export const slump: Test = (n) => (ofBest(n) ?? 1) <= 0.82;
/** This year's pay, as a share of what a whole team may spend. */
export const pay = (n: TaleNow) => { const w = W(n), c = youIn(w)?.c, y = c && c.y[Math.max(0, w.lg.season - c.s)]; return y && w.lg.cap ? y / w.lg.cap : 0; };
/** How the last seasons ended, newest last. */
export const finishes = (n: TaleNow, k: number) => W(n).hist.filter((h) => h.stage === "pro").slice(-k).map((h) => h.finish ?? "");
export const chapterYears = (n: TaleNow) => { const d = seasonOf(n.tale); return d ? d.n - d.since + 1 : 0; };
export const chapterIs = (...ch: string[]): Test => (n) => ch.includes(seasonOf(n.tale)?.ch ?? "");
