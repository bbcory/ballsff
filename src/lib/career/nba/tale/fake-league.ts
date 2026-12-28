/** For the tests of the league chapters: careers of a small made-up league in which everything a scene can ask for does happen, and the answers of the chapters before, given at once. */
import type { Rng } from "@/lib/games/rng";
import type { CareerSave } from "../../contract";
import { fakeCareer } from "../../tale/check";
import { KEY, seasonOf, type Chapter } from "../../tale/season";
import type { Moment, TalePack } from "../../tale/types";
import type { TaleWorld } from "./world";
/* eslint-disable @typescript-eslint/no-explicit-any */

/** A scene of an earlier chapter, as a list of its answers and the marks they leave. */
export const told = (id: string, picks: [string, string?][]): Moment => ({
  id: `nba.${id}`, thread: `nba.${id.split(".")[0]}`, kind: "moment", when: "event", stage: ["pro"], if: () => true, lines: [],
  choices: picks.map(([p, mk]) => ({ id: p, t: `${id} ${p}`, lines: [{ who: "narrator", t: `${id}.${p}.` }], ...(mk ? { do: [{ mark: mk }] } : {}) })),
}) as Moment;
/** The chapter a career begins in: said by its first silent scene. */
export const from = (ch: Chapter, pack: TalePack, before: Moment[], at = 3): TalePack => {
  const open: Moment = { id: "nba.start.here", thread: "nba.start", kind: "moment", when: "event", stage: ["pro"], must: true, if: () => true, lines: [], do: [{ world: "test-start" }], end: "begun" } as Moment;
  return { ...pack, moments: [open, ...pack.moments], world: (s, d, v) => {
    if (d !== "test-start") return pack.world?.(s, d, v) ?? s;
    const x = seasonOf(s.tale);
    // (What was said before: one answer of each, drawn from the career, and long ago.)
    const seen: Record<string, { at: number; pick?: string }> = {}, marks: Record<string, { at: number }> = {};
    before.forEach((m, i) => {
      const c = m.choices![(s.seed * 7 + Math.floor(s.seed / 3) * (i + 1) + i * 5) % m.choices!.length]!;
      seen[m.id] = { at: -30, pick: c.id };
      for (const e of c.do ?? []) if ("mark" in e) marks[e.mark] = { at: -30 };
    });
    return x ? { ...s, player: { ...s.player, age: 21 + at }, tale: { ...s.tale!, seen: { ...seen, ...s.tale!.seen }, marks: { ...marks, ...s.tale!.marks }, notes: { ...s.tale!.notes, [KEY]: JSON.stringify({ ...x, y: -1, n: at, ch, since: at, slots: [], g: 0 }) } } } : s;
  } };
};
/** What the chapters before leave behind, for the check. */
export const given = (before: Moment[]) => before.flatMap((m) => m.choices!.flatMap((c) => (c.do ?? []).flatMap((e) => ("mark" in e ? [e.mark] : []))));
/** What is wrong with the pack itself, not with what was put before it. */
export const own = (out: string[], also: Moment[] = []) => out.filter((x) => !x.startsWith("nba.start") && !also.some((m) => x.startsWith(`${m.id}:`) || x.startsWith(`${m.thread}:`)));

const i5 = (s: CareerSave) => s.seed % 3 > 0;
const TEAMS = 12, GAMES = 80, STEPS = 24;
interface World { stage: string; season: number; seed: number; wk: number; id: string; hist: { stage: string; season: number; gp?: number; stats?: Record<string, number>; finish?: string }[]; pro: any; lg: any; tale: TaleWorld }
/** A new year of it: everybody plays everybody, two of yours against his team near the end, and what the rosters are. */
function schedule(w: World, rng: Rng) {
  const me = w.lg.players[0], him = { t: w.lg.players[1].t >= 0 ? w.lg.players[1].t : ((w.tale as any).chair?.bt ?? 3) };
  w.lg.games = [];
  for (let g = 0; g < GAMES; g++) {
    const opp = g % 9 === 8 || g >= GAMES - 3 ? him.t : (me.t + 1 + rng.int(TEAMS - 1)) % TEAMS, home = g % 2 === 1;
    if (opp !== me.t) w.lg.games.push({ id: g, d: g * 2, h: home ? me.t : opp, a: home ? opp : me.t });
    if (him.t !== me.t) w.lg.games.push({ id: 200 + g, d: g * 2, h: him.t, a: (him.t + 1 + rng.int(4)) % TEAMS });
  }
  delete w.lg.po;
}
export const make = (i: number): CareerSave => {
  const s = fakeCareer(i, "nfl"), p = (id: string, t: number, pos: string, ovr: number) => ({ id, n: `Man ${id}`, t, p: pos, ovr, s: { gp: 0, gs: 0, pts: 0 }, cs: { gp: 60, pts: 500 }, c: { s: 2029, y: [i % 2 ? 30 : 5, i % 2 ? 30 : 5] }, dr: [2029, 1, 5] });
  const lg = { season: 2030, day: 0, cap: 100, hist: [], teams: Array.from({ length: TEAMS }, (_, t) => ({ n: `Club${t}`, city: "City" })), players: [p("me", 0, "SG", 78), p("him", 1, "SG", 80), p("a", 0, "SG", 74), p("b", 0, "PF", 80), p("c", 0, "C", 79), ...Array.from({ length: TEAMS }, (_, t) => p(`x${t}`, t, "SG", 72))], games: [] };
  const w = { stage: "pro", season: 2030, seed: i * 77 + 5, wk: -9, id: "me", hist: Array.from({ length: 1 + (i % 7 === 6 ? 1 : 0) }, (_, y) => ({ stage: "pro", season: 2029 - y, gp: 70, stats: { pts: 700, ast: 210 }, finish: "Missed the playoffs" })), pro: { ph: "review", starter: i % 3 > 0, grades: [] }, lg, tale: { bell: { name: "Him", pos: "SG", lg: "him", moves: [] }, nights: [], met: [], vs: [1, 1], chair: i % 4 === 0 ? { cut: true } : {}, mine: 0, top: i % 2 === 0 } } as unknown as World;
  return { ...s, world: w } as unknown as CareerSave;
};
export function turn(s: CareerSave, rng: Rng) {
  const w = structuredClone(s.world) as World, facts = [...s.facts], file = (k: string, v?: string | number) => void facts.push({ k, ...(v === undefined ? {} : { v }), s: w.season, at: s.story.step + 1 } as never);
  const me = w.lg.players[0], him = w.lg.players[1], t = w.tale as any, kind = (s.seed + w.season) % 5, good = kind === 0 ? 0.25 : kind === 1 ? 0.75 : kind === 2 ? 0.12 : 0.5;
  let age = s.player.age, game: any;
  w.wk++;
  // (Now and then he stops on the very night of the farewell.)
  if (s.tale?.seen["nba.lastone.speech"] && !s.tale.seen["nba.lastone.lid"] && rng.next() < 0.3) (w.stage = "retired"), ((w as any).hof = { in: false, pct: 10, pts: 0 });
  if (w.wk === -8) file("season.over");
  if (w.pro.ph === "camp") {
    if (w.wk > 4) {
      w.wk = 0, w.pro.ph = "season", w.pro.grades = [];
      for (const p of w.lg.players) (p.cs = { gp: p.cs.gp + p.s.gp, pts: p.cs.pts + p.s.pts }), (p.s = { gp: 0, gs: 0, pts: 0 });
      // (He stops before you do, now and then.)
      if (age >= 29 && rng.next() < 0.15) him.t = -3;
      schedule(w, rng);
    }
  } else if (w.pro.ph === "season") {
    const po = w.lg.po, mine = () => w.lg.games.filter((g: any) => g.hs === undefined && (g.h === me.t || g.a === me.t)).sort((a: any, b: any) => a.d - b.d);
    // Somebody is always further than one game a look: the year is played in so many of them.
    const by = Math.ceil(GAMES / STEPS), list = mine(), skip = Math.max(0, Math.min(by - 1, list.length - 6));
    for (const g of list.slice(0, skip)) { const won = rng.next() < good, h = g.h === me.t; (g.hs = won === h ? 110 : 100), (g.as = won === h ? 100 : 110); }
    for (const g of w.lg.games) if (g.hs === undefined && g.h !== me.t && g.a !== me.t && g.d <= (list[skip]?.d ?? 999)) (g.hs = rng.next() < 0.5 ? 110 : 100), (g.as = g.hs === 110 ? 100 : 110);
    const next = mine()[0];
    if (me.inj) { me.inj.d -= 12; if (me.inj.d <= 0) delete me.inj; }
    if (next && !me.inj && rng.next() < 0.85) {
      const won = rng.next() < good, h = next.h === me.t, opp = h ? next.a : next.h, close = rng.next() < 0.7, c = t.chair, here = c.nt === undefined ? !c.cut : c.nt === me.t;
      (next.hs = won === h ? 110 : 100), (next.as = won === h ? 100 : 110);
      if (next.k === "po") { const r = po.series[0]; r.w[(r.hi === me.t) === won ? 0 : 1]++; if (Math.max(...r.w) < 4) w.lg.games.push({ id: 900 + r.w[0] + r.w[1], d: next.d + 2, h: h ? opp : me.t, a: h ? me.t : opp, k: "po" }); else if (won && r.rd === 4) (po.champ = me.t); }
      const second = kind === 1 && s.seed % 2 === 0, level = second ? 9 : 21, pts = rng.int(level * 2), stats: Record<string, number> = { pts, ast: rng.int(12), fga: rng.int(28), tov: rng.int(8), min: 30, lastMine: 0 };
      if (rng.next() < 0.5) (stats["lastMine"] = 1), (stats["lastIn"] = rng.int(2));
      if (here) Object.assign(stats, { nkMin: 14, nkPts: rng.next() < 0.2 ? 10 : rng.next() < 0.15 ? 14 : rng.int(kind === 3 ? 18 : 9), nkFed: rng.int(5), nkMissed: rng.int(3), nkLast: stats["lastMine"] ? 0 : 1 }, stats["lastMine"] || rng.next() < 0.2 ? {} : { lastIn: rng.int(2) });
      if (c.dez === "other" && c.dt === opp) Object.assign(stats, { dzOMin: rng.int(2) * 6, dzOPts: 0 }), (stats["dzOPts"] = stats["dzOMin"] ? 4 : 0);
      if (here) t.chair = { ...c, ny: c.ny?.s === w.season ? { s: w.season, gp: c.ny.gp + 2, pts: c.ny.pts + 2 * stats["nkPts"]! } : { s: w.season, gp: 2, pts: 2 * stats["nkPts"]! } };
      for (const k of ["dl", "jn"]) if (c[k]?.t === me.t && !(c[k].out > next.d)) {
        const min = rng.int(4) * 7, last = !stats["lastMine"] && !stats["nkLast"] && rng.next() < 0.4 ? 1 : 0;
        Object.assign(stats, { [`${k}Min`]: min, [`${k}Pts`]: min ? rng.int(k === "jn" ? (kind < 2 ? 9 : 30) : 12) : 0, [`${k}Fed`]: min ? rng.int(3) : 0, [`${k}Missed`]: min ? rng.int(3) : 0, [`${k}Last`]: last }, last ? { lastIn: rng.int(2) } : {});
        const y = t.chair[k].y?.s === w.season ? t.chair[k].y : { s: w.season, gp: 0, pts: 0 };
        t.chair = { ...t.chair, [k]: { ...t.chair[k], y: { s: w.season, gp: y.gp + by, pts: y.pts + by * stats[`${k}Pts`]! } } };
      }
      const his = opp === him.t ? { other: { pts: rng.int(42) } } : {};
      if ("other" in his) t.vs = [t.vs[0] + +(pts > his.other.pts), t.vs[1] + +(pts < his.other.pts)];
      (me.s.gp += by), (me.s.pts += pts * by), (me.s.ast = (me.s.ast ?? 0) + stats["ast"]! * by);
      for (const p of w.lg.players.slice(1)) (p.s.gp += by), (p.s.pts += by * (p.id === "him" ? (s.seed % 2 ? 21 : 3) : p.t === me.t ? (second ? 19 : 12) : 10));
      w.pro.grades.push(rng.next() < 0.6 ? 88 : 60);
      t.top = !w.lg.players.some((p: any) => p.t === me.t && p !== me && p.s.pts / p.s.gp >= me.s.pts / me.s.gp);
      file(won ? "game.win" : "game.loss");
      if (rng.next() < 0.03) file("milestone", "10,000 points");
      game = { won, margin: (won ? 1 : -1) * (close ? 3 : 18), stats, started: !!w.pro.starter, ...his };
      if (rng.next() < 0.04) (w.pro.starter = !w.pro.starter), file(w.pro.starter ? "starter" : "benched");
      if (rng.next() < 0.02) file("allstar");
      if (rng.next() < 0.03) (me.inj = { t: "Knee", d: 60 }), file("injury", "Knee");
      if (rng.next() < 0.015) { file("coach.fired", "Somebody"); if ((t.chair.rt ?? me.t) === me.t) t.chair = { ...t.chair, let: t.chair.let ?? w.season }; }
      if (rng.next() < 0.03 && next.k !== "po") {
        const was = me.t; me.t = (me.t + 1 + rng.int(TEAMS - 1)) % TEAMS;
        for (const x of ["a", "b", "c"]) w.lg.players.find((p: any) => p.id === x).t = me.t;
        t.went = { from: was, to: me.t, s: w.season }, t.mine = me.t, file("trade", "NEW");
        for (const g of w.lg.games) if (g.hs === undefined && !g.k) { if (g.h === was) g.h = me.t; else if (g.a === was) g.a = me.t; if (g.h === g.a) g[g.h === me.t ? "a" : "h"] = was; if (rng.next() < 0.3 && g.h === me.t && g.a !== him.t) g.a = was; }
      }
    } else if (!mine().length) {
      if (!po && rng.next() < 0.6 && him.t !== me.t && him.t >= 0) (w.lg.po = { series: [{ rd: rng.next() < 0.5 ? 4 : 1, hi: me.t, lo: him.t, w: [0, 0] }] }), w.lg.games.push({ id: 900, d: 170, h: me.t, a: him.t, k: "po" });
      else (w.pro.ph = "review"), (w.wk = 0), w.hist.push({ stage: "pro", season: w.season, gp: me.s.gp, stats: { pts: me.s.pts, ast: me.s.ast ?? 0 }, finish: po ? "Lost in the first round" : "Missed the playoffs" } as never), w.lg.hist.push({ rec: Array.from({ length: TEAMS }, () => (rng.next() < 0.6 ? [30, 52, 0] : [50, 32, 3])) }), po?.champ === me.t && file("title", "pro"), file("season.over");
    }
  } else if (w.wk > 3) {
    if (w.pro.ph === "review" && w.wk < 99 && rng.next() < 0.6) (w.pro.ph = rng.next() < 0.5 ? "deal" : "free"), (w.wk = 0), (w.pro.offers = [me.t, (me.t + 1) % TEAMS, 0].map((t, j) => ({ t, first: 30 - j * 6 - (i5(s) ? 0 : 12) })));
    else {
      if (w.pro.ph === "deal" || w.pro.ph === "free") {
        const o = w.pro.offers[rng.int(3)], was = me.t;
        me.c = { s: w.season + 1, y: Array(1 + rng.int(5)).fill(o.first) };
        if (o.t !== me.t) (me.t = o.t), (t.went = { from: was, to: me.t, s: w.season }), (t.mine = me.t);
        delete w.pro.offers, file("contract", me.c.y.length);
      }
      (w.pro.ph = "camp"), (w.wk = 0), (w.lg.season = ++w.season), age++;
      if (age >= 37 && rng.next() < 0.5) (w.stage = "retired"), ((w as any).hof = { in: rng.next() < 0.4, pct: rng.int(100), pts: 0 });
    }
  } else if (w.pro.ph === "deal" && rng.next() < 0.3) (me.c = { s: w.season + 1, y: [30, 30, 30, 30] }), file("contract", 4), (w.pro.ph = "review");
  return { save: { ...s, world: w, facts, player: { ...s.player, age } } as unknown as CareerSave, ...(game ? { game } : {}) };
}

