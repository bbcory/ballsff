/** Chapter 3, "Somebody": every scene can come up, every answer is offered, in careers of a small made-up league; and none of it in a career that didn't begin with chapter 2. */
import { describe, expect, it } from "vitest";
import type { Rng } from "@/lib/games/rng";
import type { CareerSave } from "../../contract";
import { checkPack, fakeCareer } from "../../tale/check";
import { LED, seasonOf } from "../../tale/season";
import { startTale, taleStep, type TaleKit } from "../../tale/engine";
import type { Moment, TalePack } from "../../tale/types";
import { withMates } from "./roster";
import { SOMEBODY } from "./somebody";
import type { TaleWorld } from "./world";
/* eslint-disable @typescript-eslint/no-explicit-any */

/** What chapter 2 leaves behind: its answers and marks, given at once. */
const m = (id: string, picks: [string, string?][]): Moment => ({
  id: `nba.${id}`, thread: `nba.${id.split(".")[0]}`, kind: "moment", when: "event", stage: ["pro"], if: () => true, lines: [],
  choices: picks.map(([p, mk]) => ({ id: p, t: `${id} ${p}`, lines: [{ who: "narrator", t: `${id}.${p}.` }], ...(mk ? { do: [{ mark: mk }] } : {}) })),
}) as Moment;
const BEFORE = [
  m("tay.pharmacy", [["two"], ["step"], ["not"]]), m("coach.house", [["me"], ["ok"], ["quiet"]]), m("office.deadline", [["am"], ["trade"]]), m("town.wall", [["draft"], ["grey"]]),
  m("agent.can", [["no"], ["sign", "can"]]), m("chair.how", [["retire"], ["want", "one-more"], ["spoke", "spoke-up"], ["letter", "letter"]]), m("junie.left", [["show", "junie-1"], ["not"]]), m("town.board", [["back"], ["off", "off-board"]]),
];
const PACK: TalePack = { ...SOMEBODY, moments: [...BEFORE, ...SOMEBODY.moments] };

const TEAMS = 12, GAMES = 80, STEPS = 24;
interface World { stage: string; season: number; seed: number; wk: number; id: string; hist: { stage: string; season: number }[]; pro: any; lg: any; tale: TaleWorld }
/** A new year of it: everybody plays everybody, two of yours against his team near the end, and what the rosters are. */
function schedule(w: World, rng: Rng) {
  const me = w.lg.players[0], him = w.lg.players[1];
  w.lg.games = [];
  for (let g = 0; g < GAMES; g++) {
    const opp = g % 9 === 8 || g >= GAMES - 3 ? him.t : (me.t + 1 + rng.int(TEAMS - 1)) % TEAMS, home = g % 2 === 1;
    if (opp !== me.t) w.lg.games.push({ id: g, d: g * 2, h: home ? me.t : opp, a: home ? opp : me.t });
    if (him.t !== me.t) w.lg.games.push({ id: 200 + g, d: g * 2, h: him.t, a: (him.t + 1 + rng.int(4)) % TEAMS });
  }
  delete w.lg.po;
}
const make = (i: number): CareerSave => {
  const s = fakeCareer(i, "nfl"), p = (id: string, t: number, pos: string, ovr: number) => ({ id, n: `Man ${id}`, t, p: pos, ovr, s: { gp: 0, gs: 0, pts: 0 }, cs: { gp: 60, pts: 500 }, c: { s: 2029, y: [1, 1] }, dr: [2029, 1, 5] });
  const lg = { season: 2030, day: 0, teams: Array.from({ length: TEAMS }, (_, t) => ({ n: `Club${t}`, city: "City" })), players: [p("me", 0, "SG", 78), p("him", 1, "SG", 80), p("a", 0, "SG", 74), p("b", 0, "PF", 80), p("c", 0, "C", 79), ...Array.from({ length: TEAMS }, (_, t) => p(`x${t}`, t, "SG", 72))], games: [] };
  const w = { stage: "pro", season: 2030, seed: i * 77 + 5, wk: -9, id: "me", hist: Array.from({ length: 1 + (i % 7 === 6 ? 1 : 0) }, (_, y) => ({ stage: "pro", season: 2029 - y })), pro: { ph: "review", starter: i % 3 > 0, grades: [] }, lg, tale: { bell: { name: "Him", pos: "SG", lg: "him", moves: [] }, nights: [], met: [], vs: [1, 1], chair: i % 4 === 0 ? { cut: true } : {}, mine: 0, top: i % 2 === 0 } } as unknown as World;
  return { ...s, world: w } as unknown as CareerSave;
};
function turn(s: CareerSave, rng: Rng) {
  const w = structuredClone(s.world) as World, facts = [...s.facts], file = (k: string, v?: string | number) => void facts.push({ k, ...(v === undefined ? {} : { v }), s: w.season, at: s.story.step + 1 } as never);
  const me = w.lg.players[0], him = w.lg.players[1], t = w.tale as any, kind = (s.seed + w.season) % 5, good = kind === 0 ? 0.25 : kind === 1 ? 0.75 : kind === 2 ? 0.12 : 0.5;
  let age = s.player.age, game: any;
  w.wk++;
  if (w.wk === -8) file("season.over");
  if (w.pro.ph === "camp") {
    if (w.wk > 4) {
      w.wk = 0, w.pro.ph = "season", w.pro.grades = [];
      for (const p of w.lg.players) (p.cs = { gp: p.cs.gp + p.s.gp, pts: p.cs.pts + p.s.pts }), (p.s = { gp: 0, gs: 0, pts: 0 });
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
      if (next.k === "po") { const r = po.series[0]; r.w[(r.hi === me.t) === won ? 0 : 1]++; if (Math.max(...r.w) < 4) w.lg.games.push({ id: 900 + r.w[0] + r.w[1], d: next.d + 2, h: h ? opp : me.t, a: h ? me.t : opp, k: "po" }); }
      const level = kind === 1 ? 9 : 21, pts = rng.int(level * 2), stats: Record<string, number> = { pts, ast: rng.int(12), fga: rng.int(28), tov: rng.int(8), min: 30, lastMine: 0 };
      if (rng.next() < 0.5) (stats["lastMine"] = 1), (stats["lastIn"] = rng.int(2));
      if (here) Object.assign(stats, { nkMin: 14, nkPts: rng.next() < 0.2 ? 10 : rng.next() < 0.15 ? 14 : rng.int(kind === 3 ? 18 : 9), nkFed: rng.int(5), nkMissed: rng.int(3), nkLast: stats["lastMine"] ? 0 : 1 }, stats["lastMine"] || rng.next() < 0.2 ? {} : { lastIn: rng.int(2) });
      if (c.dez === "other" && c.dt === opp) Object.assign(stats, { dzOMin: rng.int(2) * 6, dzOPts: 0 }), (stats["dzOPts"] = stats["dzOMin"] ? 4 : 0);
      if (here) t.chair = { ...c, ny: c.ny?.s === w.season ? { s: w.season, gp: c.ny.gp + 2, pts: c.ny.pts + 2 * stats["nkPts"]! } : { s: w.season, gp: 2, pts: 2 * stats["nkPts"]! } };
      const his = opp === him.t ? { other: { pts: rng.int(42) } } : {};
      if ("other" in his) t.vs = [t.vs[0] + +(pts > his.other.pts), t.vs[1] + +(pts < his.other.pts)];
      (me.s.gp += by), (me.s.pts += pts * by);
      for (const p of w.lg.players.slice(1)) (p.s.gp += by), (p.s.pts += by * (p.id === "him" ? (s.seed % 2 ? 21 : 3) : p.t === me.t ? (kind === 1 ? 19 : 12) : 10));
      w.pro.grades.push(rng.next() < 0.6 ? 88 : 60);
      file(won ? "game.win" : "game.loss");
      game = { won, margin: (won ? 1 : -1) * (close ? 3 : 18), stats, started: !!w.pro.starter, ...his };
      if (rng.next() < 0.04) (w.pro.starter = !w.pro.starter), file(w.pro.starter ? "starter" : "benched");
      if (rng.next() < 0.02) file("allstar");
      if (rng.next() < 0.03) (me.inj = { t: "Knee", d: 60 }), file("injury", "Knee");
      if (rng.next() < 0.015) file("coach.fired", "Somebody");
      if (rng.next() < 0.03 && next.k !== "po") {
        const was = me.t; me.t = (me.t + 1 + rng.int(TEAMS - 1)) % TEAMS;
        for (const x of ["a", "b", "c"]) w.lg.players.find((p: any) => p.id === x).t = me.t;
        t.went = { from: was, to: me.t, s: w.season }, t.mine = me.t, file("trade", "NEW");
        for (const g of w.lg.games) if (g.hs === undefined && !g.k) { if (g.h === was) g.h = me.t; else if (g.a === was) g.a = me.t; if (g.h === g.a) g[g.h === me.t ? "a" : "h"] = was; if (rng.next() < 0.3 && g.h === me.t && g.a !== him.t) g.a = was; }
      }
    } else if (!mine().length) {
      if (!po && rng.next() < 0.6 && him.t !== me.t) (w.lg.po = { series: [{ rd: 1, hi: me.t, lo: him.t, w: [0, 0] }] }), w.lg.games.push({ id: 900, d: 170, h: me.t, a: him.t, k: "po" });
      else (w.pro.ph = "review"), (w.wk = 0), w.hist.push({ stage: "pro", season: w.season }), file("season.over");
    }
  } else if (w.wk > 3) {
    if (w.pro.ph === "review" && w.wk < 99 && rng.next() < 0.6) (w.pro.ph = "deal"), (w.wk = 0);
    else {
      if (w.pro.ph === "deal") (me.c.y = Array(1 + rng.int(5)).fill(1)), file("contract", me.c.y.length);
      (w.pro.ph = "camp"), (w.wk = 0), w.season++, age++;
    }
  } else if (w.pro.ph === "deal" && rng.next() < 0.3) (me.c.y = [1, 1, 1, 1]), file("contract", 4), (w.pro.ph = "review");
  return { save: { ...s, world: w, facts, player: { ...s.player, age } } as unknown as CareerSave, ...(game ? { game } : {}) };
}

describe("chapter 3", () => {
  it("has nothing wrong with it", () => {
    const own = checkPack(PACK, { careers: Number(process.env["CAREERS"] ?? 900), make, turn, given: [] }).filter((x) => !BEFORE.some((b) => x.startsWith(b.id) || x.startsWith(`${b.thread}:`)));
    expect(own).toEqual([]);
  }, 400_000);

  it("never plays in a career that didn't begin with chapter 2, nor in one from before the season's lead", () => {
    const k = { world: { now: () => ({ stage: "pro", when: "", season: 2030, team: null, todos: [] }) }, tale: [SOMEBODY] } as unknown as TaleKit, s = make(1);
    const plain = { ...startTale([SOMEBODY], s), world: { ...(s.world as any), tale: { ...(s.world as any).tale, chair: undefined } } } as CareerSave;
    expect(taleStep([SOMEBODY], k, plain, {}).came).toBe(0);
    const old = startTale([SOMEBODY], s), notes = Object.fromEntries(Object.entries(old.tale!.notes).filter(([x]) => x !== LED));
    expect(taleStep([SOMEBODY], k, { ...old, tale: { ...old.tale!, notes } }, {}).came).toBe(0);
    expect(seasonOf(old.tale)).toBeNull();
  });

  it("puts Sunny and Dez on the floor of whichever team they are with, and leaves both teams as strong", () => {
    const man = (id: string, p: string) => ({ id, n: id, p, ovr: 70 }), roster = (x: string) => Array.from({ length: 13 }, (_, i) => man(`${x}${i}`, ["PG", "SG", "SF", "PF", "C"][i % 5]!)), ask = { us: { roster: roster("u") }, them: { roster: roster("t") } } as any;
    const ids = (r: any) => r.roster.map((p: any) => p.id).filter((x: string) => x.startsWith("ch-")).sort(), at = { us: 3, them: 7 };
    const both = withMates(ask, { rt: 3, dez: "other", dt: 7, nt: 7 }, 10, "u0", "PG", at);
    expect([ids(both.us), ids(both.them)]).toEqual([[], ["ch-dez", "ch-nickel"]]);
    expect(both.them.roster.length).toBe(13);
    expect(both.them.roster.map((p: any) => p.ovr)).toEqual(ask.them.roster.map((p: any) => p.ovr));
    const here = withMates(ask, { rt: 3, dez: "coach", nt: 3 }, 10, "u0", "PG", at);
    expect([ids(here.us), ids(here.them)]).toEqual([["ch-nickel"], []]);
    expect(ids(withMates(ask, { rt: 3, dez: "coach", nt: -1 }, 10, "u0", "PG", at).us)).toEqual([]);
    // The first season is as it was.
    expect(ids(withMates(ask, {}, 10, "u0", "PG", at).us)).toEqual(["ch-dez", "ch-nickel"]);
  });
});
