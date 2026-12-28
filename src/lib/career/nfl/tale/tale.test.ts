/**
 * Career · Football, the new story. Ten thousand times the five games and a thousand whole careers, with random answers and random results.
 * High school runs on the real football world with made-up results (a simmed game is much slower and says nothing about the story). The years after
 * are a stand-in for the world with the real shapes: a league season takes seconds. `real career` below plays one with nothing made up.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { makeRng, type Rng } from "@/lib/games/rng";
import type { CareerPlayer, CareerSave, FootballPos, GameResult } from "../../contract";
import { CAREER_POSITIONS } from "../../contract";
import { newCareer } from "../../core";
import { loadScenes } from "../../story";
import type { Moment, TaleChoice } from "../../tale/types";
import { autoDown } from "../engine/auto";
import { CareerSession } from "../engine/session";
import { tables } from "../engine/tables";
import type { NflWorld } from "../world/state";
import { footballWorld as FW, setPack } from "../world/world";
import { friendIn, rivalIn } from "./friend";
import { FAR } from "../../tale/engine";
import { CALL_VOICES } from "./call";
import { game, PACK } from "./index";
import { namesFor } from "./names";
import { play, start, type Shown, type TaleSave } from "./runner";

/** The same school in the same year of the same world is built thousands of times here: kept instead, and handed out as a copy. */
const once = vi.hoisted(() => <A extends (string | number)[], R>(make: (...a: A) => R, copy: (r: R) => R) => {
  const kept = new Map<string, R>();
  return (...a: A) => { const k = a.join("~"); if (!kept.has(k)) kept.set(k, make(...a)); return copy(kept.get(k)!); };
});
vi.mock("../world/roster", async (real) => {
  const m = await real<typeof import("../world/roster")>();
  return { ...m, makeRoster: once(m.makeRoster, (r) => r.map((p) => ({ ...p, a: { ...p.a } }))) };
});
vi.mock("../world/league", async (real) => {
  const m = await real<typeof import("../world/league")>();
  return { ...m, collegeSchedule: once(m.collegeSchedule, (r) => r.map((w) => [...w])), schoolStrengths: once(m.schoolStrengths, (r) => ({ ...r })) };
});

vi.setConfig({ testTimeout: 240_000 });
const T = tables();
const POS = CAREER_POSITIONS.nfl;
const kit = { engine: { tables: T, badges: [], anims: [], growth: { groups: {} } }, world: FW, scenes: [] } as never;
const look = { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} } as never;
const make = (pos: FootballPos, seed: number, last = "Marlow"): CareerSave => {
  const t = T[pos]!;
  return newCareer(kit, "nfl", 0, { first: "Dev", last, num: "12", town: "Mill Creek", origin: ["bluechip", "smalltown", "latebloomer", "coachkid"][seed % 4]!, build: t.starters[seed % t.starters.length]!.build, look, gear: {} }, 2024, seed * 7919, 0);
};
const W = (s: CareerSave) => s.world as NflWorld;
const any = (rng: Rng) => (_: Moment, o: TaleChoice[]) => o[rng.int(o.length)]!;
/** One step of the career: the calendar moves, and what is on now plays. */
const step = (s: TaleSave): TaleSave => ({ ...s, story: { ...s.story, step: s.story.step + 1 } });
const DEF = new Set(["EDGE", "LB", "CB", "S"]);

/** A result nobody played: random, with a box in which the friend (if he's in the line-up) has a line. */
function madeUp(s: TaleSave, rng: Rng): GameResult {
  const p = s.player, w = W(s), f = friendIn(w)!, k = rng.next() * 1.6;
  const v = (x: number) => Math.round(x * k * (0.7 + rng.next() * 0.6));
  const mine: Record<string, number> = p.pos === "QB" ? { att: v(24), cmp: v(14), pyd: v(190), ptd: v(1.6) } : p.pos === "RB" ? { car: v(16), ryd: v(95), rtd: v(1) } : DEF.has(p.pos) ? { tkl: v(6), sack: v(0.7), dint: v(0.4), pd: v(0.8) } : { tgt: v(8), rec: v(5), recyd: v(75), rectd: v(0.8) };
  const his: Record<string, number> = f.pos === "WR" ? { tgt: v(7), rec: v(5), recyd: v(80), rectd: v(0.7) } : f.pos === "QB" ? { att: 24, cmp: 14, pyd: v(200) + 20, ptd: v(1.5) } : { tkl: v(6) + 1, sack: v(0.4) };
  const g = w.hs?.run.games.find((x) => !x.res);
  const sits = w.tale?.sit?.g === g?.id && w.tale?.sit?.series === 0;
  const us = [{ id: p.id, name: "me", pos: p.pos, me: true, stats: mine }, ...(sits ? [] : [{ id: f.src, name: f.name, pos: f.pos, stats: his }])];
  const a = rng.int(45), b = (a + 1 + rng.int(20)) % 50;
  return { mode: "sim", won: a > b, score: [a, b], stats: mine, grade: 30 + rng.int(65), plays: 50, growth: [], badgeXp: {}, fired: {}, wear: 1, moments: [], box: { us, them: [] } };
}

/** The five games and signing day. */
function highSchool(pos: FootballPos, seed: number, out: Shown[], base = make(pos, seed), answer = any(makeRng(seed + 5))): TaleSave {
  const rng = makeRng(seed + 1);
  let s = start(PACK, base);
  for (let g = 0; g < 5; g++) {
    s = play(PACK, s, "before-game", answer, out);
    const todo = W(s).hs!.run.games[g]!.id;
    s = step({ ...s, world: FW.played(W(s), s.player, todo, madeUp(s, rng)).world });
    s = play(PACK, s, "after-game", answer, out);
    s = play(PACK, step(s), "between", answer, out);
  }
  for (let i = 0; i < 9 && !W(s).hs!.signed; i++) {
    const t = FW.now(W(s), s.player).todos[0]!;
    // (The ones he went to see stand first: by no means everybody signs with one of those.)
    s = step({ ...s, world: FW.act(W(s), s.player, t.id, { option: t.options![(seed + i) % t.options!.length]!.id }).world });
  }
  return play(PACK, s, "event", answer, out);
}

/** Things that must be true of every run, whoever answered what. */
function sound(out: Shown[]) {
  const said = new Set<string>();
  for (const m of out) {
    expect(m.lines.length, m.id).toBeGreaterThan(0);
    for (const l of m.lines) {
      const at = `${m.id} ${m.pick ?? ""}: ${l.who}: ${l.t}`;
      expect(l.t.trim(), at).not.toBe("");
      expect(l.t, at).not.toMatch(/undefined|NaN|\[object|null|\$\{|^, |  |—/);
      expect(l.t.length, at).toBeLessThan(331);
      // Nobody says the same thing twice in one career.
      if (l.who !== "narrator") {
        expect(said.has(`${l.who}:${l.t}`), at).toBe(false);
        said.add(`${l.who}:${l.t}`);
      }
      if (m.kind === "phone") expect(m.silent.includes(l.who), `${at} (he isn't answering)`).toBe(false);
    }
  }
}
const numbers = (t: string) => [...t.matchAll(/\d+/g)].map((x) => Number(x[0]));

// ---------------------------------------------------------------- after high school: a stand-in for the world

type Line = Record<string, number>;
const player = (id: string, n: string, p: string, t: number) => ({ id, n, p, t, st: "act", ovr: 70, exp: 1, a: {}, age: 23 });
function later(s0: TaleSave, seed: number, out: Shown[], answer = any(makeRng(seed + 6))): TaleSave {
  const rng = makeRng(seed + 2), chance = (x: number) => rng.next() < x;
  let s = structuredClone(s0) as TaleSave;
  const p = s.player as CareerPlayer, me = p.id;
  const fact = (k: string, v?: string | number, season = W(s).year) => void s.facts.push({ k, s: season, at: s.story.step, ...(v === undefined ? {} : { v }) });
  const go = (...when: Moment["when"][]) => { s = step(s); for (const x of when) s = play(PACK, s, x, answer, out, x === "between" ? 1 : 9); };
  const night = (vs: string, other?: Line) => { W(s).tale!.last = { won: chance(0.5), margin: rng.int(30) - 15, stats: chance(0.2) ? {} : { rec: 1 + rng.int(9), recyd: 10 + rng.int(140), tkl: rng.int(9) }, started: true, vs, ...(other ? { other } : {}) }; };
  const w = W(s);
  const mine = w.hs!.signed!;
  // College: the friend and the rival get where the world would have put them.
  const f0 = friendIn(w)!;
  const names = w.tale!.names;
  w.stage = "college";
  w.year = w.start + 1;
  if (!f0.done) Object.assign(f0, { ovr: 48 + rng.int(12), src: f0.id, at: { stage: "college", team: f0.bound, ab: f0.bound, with: f0.bound === mine } });
  const rivalId = `${mine}-rival`;
  w.guys!.push({ ...f0, id: "guy-tull", src: rivalId, name: names.rival.name, pos: p.pos, kind: "rival", done: false, log: [], at: { stage: "college", team: mine, ab: mine, with: true } } as never);
  const starters = 3;
  w.col = { ab: mine, years: 0, phase: "season", depth: [], roster: [player(rivalId, names.rival.name, p.pos, 0)], coach: { name: "Coach", trust: 50, yrs: 1 }, pos: { name: "Coach", trust: 50, yrs: 1 }, redshirt: false, run: { year: w.year, games: [], hurt: 0, gs: 0 } } as never;
  const seat = (i: boolean, he: boolean) => { const c = W(s).col!; const top = [...(i ? [me] : []), ...(he ? [rivalId] : [])]; c.depth = [...top, "a", "b", "c", "d", "e", ...(i ? [] : [me]), ...(he ? [] : [rivalId])].slice(0, starters + 6); if (!c.depth.includes(me)) c.depth.push(me); };
  let up = chance(0.5);
  let hePlays = chance(0.5);
  const years = 3 + rng.int(2);
  for (let y = 0; y < years; y++) {
    const c = W(s).col!;
    c.years = y;
    c.phase = "season";
    c.run = { year: W(s).year, games: Array.from({ length: 12 }, (_, i) => ({ vs: { ab: "X", name: `School ${i}` } })), hurt: 0, gs: up ? 9 : 1 } as never;
    const f = friendIn(W(s))!;
    if (y === 1 && !f.done && !f.at.with) (c.run.games[4] as { vs: unknown }).vs = { ab: f.at.ab, name: f.at.team };
    seat(up, hePlays);
    if (y === 0) go("event");
    for (let g = 0; g < 12; g++) {
      go("before-game");
      const vs = c.run.games[g]!.vs;
      const run = W(s).col!.run;
      run.games[g]!.res = { line: "Played" } as never;
      night(vs.name, vs.ab === friendIn(W(s))!.at.ab && chance(0.9) ? { pyd: 100 + rng.int(200), att: 20, cmp: 11, ptd: rng.int(3) } : undefined);
      if (chance(0.06)) { up = !up; fact(up ? "starter" : "benched"); if (!up) hePlays = chance(0.7); seat(up, hePlays); }
      if (chance(0.05)) fact("injury", "Sprained ankle");
      if (y === 0 && g === 6 && chance(0.4)) fact("promise.broken");
      go("after-game", "between");
    }
    W(s).col!.phase = "offseason";
    if (chance(0.25)) fact("allconf", 1);
    go("event", "between");
    go("between");
    W(s).hist.push({ season: W(s).year, stage: "college", ab: mine, gp: 12, gs: 9 } as never);
    const fr = friendIn(W(s))!;
    if (!fr.done) fr.ovr = (fr.ovr ?? 50) + 1 + rng.int(4);
    W(s).year++;
  }
  // The draft.
  W(s).stage = "predraft";
  go("event", "between");
  go("between");
  const teams = Array.from({ length: 6 }, (_, i) => ({ ab: `T${i}`, n: `Team ${i}`, nick: `Nick ${i}` }));
  const drafted = chance(0.8);
  const f = friendIn(W(s))!, r = rivalIn(W(s))!;
  const league = { season: W(s).year, teams, depth: {}, players: [player(me, "me", p.pos, 0)] };
  const picks: unknown[] = drafted ? [{ me: true, name: "me", pick: 1 + rng.int(200) }] : [];
  for (const g of [f, r]) {
    if (g.done) continue;
    if (chance(g === f ? 0.5 : 0.7)) {
      const pick = 1 + rng.int(200), t = 1 + rng.int(5);
      picks.push({ name: g.name, pick });
      g.draft = { year: W(s).year, round: Math.ceil(pick / 32), pick, team: `Team ${t}` };
      g.at = { stage: "pro", team: `Team ${t}`, ab: `T${t}`, with: false };
      league.players.push(player(g.id, g.name, g.pos, t));
    } else { g.draft = { year: W(s).year, round: null, pick: null, team: "" }; g.done = true; }
  }
  Object.assign(W(s), { stage: "pro", night: picks, pro: { league, t: 0 } });
  if (drafted) { const k = (picks[0] as { pick: number }).pick; fact("draft.round", Math.ceil(k / 32)); fact("draft.pick", k); } else fact("draft.undrafted");
  go("event", "between");
  const seasons = 1 + rng.int(13);
  for (let y = 0; y < seasons; y++) {
    for (let g = 0; g < 6; g++) {
      go("before-game");
      night(`Team ${1 + rng.int(5)}`);
      W(s).tale!.club = teams[W(s).pro!.t]!.ab;
      if (chance(0.05)) fact("injury", "Sprained ankle");
      if (chance(0.05)) fact("benched");
      if (chance(0.04)) { const t = rng.int(6); if (t !== W(s).pro!.t) { W(s).pro!.t = t; W(s).pro!.league.players[0]!.t = t; fact("trade", teams[t]!.ab); } }
      go("after-game", "between");
    }
    if (chance(0.2)) fact("allstar");
    const fr = friendIn(W(s))!;
    if (fr.at.stage === "pro" && !fr.done && chance(0.35)) { fr.line = "Out of the league"; if (chance(0.7)) fr.done = true; }
    W(s).hist.push({ season: W(s).year++, stage: "pro", ab: "T0", gp: 12, gs: 9 } as never);
    go("event", "between");
  }
  W(s).stage = "retired";
  go("event", "between");
  return s;
}

// ---------------------------------------------------------------- the tests

describe("ten thousand times five games", () => {
  it("every scene of the five is seen, every answer given, and every run is sound", () => {
    const seen = new Set<string>(), picked = new Set<string>(), roads = new Map<string, number>();
    const bases = POS.flatMap((pos) => Array.from({ length: 8 }, (_, i) => ({ pos, s: make(pos, i + 1) })));
    for (let i = 0; i < 10_000; i++) {
      const out: Shown[] = [], b = bases[i % bases.length]!;
      const s = highSchool(b.pos, i + 1, out, b.s);
      sound(out);
      for (const m of out) { seen.add(m.id); if (m.pick) picked.add(`${m.id}/${m.pick}`); }
      const w = W(s), f = friendIn(w)!, tale = s.tale;
      roads.set(w.tale!.road!, (roads.get(w.tale!.road!) ?? 0) + 1);
      // The teammate the world follows and the friend of the story are one man: closeness is his bond, and three rules make his stars.
      expect(f.bond).toBe(tale.people["friend"]!.close * 10);
      expect(f.stars).toBe(2 + w.tale!.nights * 0.5 + (tale.marks["friend.named"] ? 0.5 : 0) + (tale.marks["friend.stayed"] ? 0.5 : 0));
      expect(w.tale!.nights).toBeLessThanOrEqual(2);
      const what = s.tale.seen["nfl.friend.the-table"]!.pick!;
      if (["came", "away", "stopped"].includes(w.tale!.road!)) expect(f.stars!, what).toBeGreaterThanOrEqual(3);
      else expect(f.stars!, what).toBeLessThan(3);
      expect(!!tale.people["friend"]!.silent).toBe(["stopped", "left"].includes(w.tale!.road!));
      if (tale.marks["friend.stayed"]) expect(w.hs!.offers.includes(w.tale!.sat!) || w.hs!.signed === w.tale!.sat).toBe(false);
      else expect(w.hs!.visits).toContain(w.tale!.sat);
    }
    const five = PACK.moments.filter((m) => m.thread === "friend.five" && m.stage.includes("hs"));
    expect(five.filter((m) => !seen.has(m.id)).map((m) => m.id)).toEqual([]);
    expect(five.flatMap((m) => (m.choices ?? []).map((c) => `${m.id}/${c.id}`)).filter((x) => !picked.has(x))).toEqual([]);
    expect([...roads.keys()].sort()).toEqual(["away", "bags", "came", "left", "stopped"]);
    for (const [k, v] of roads) expect(v, k).toBeGreaterThan(150);
  });

  it("a number somebody says is the number from the game", () => {
    for (let i = 0; i < 400; i++) {
      const rng = makeRng(i), base = make(POS[i % 8]!, i + 1);
      let s = play(PACK, start(PACK, base), "before-game", any(rng), []);
      const r = madeUp(s, rng), out: Shown[] = [];
      s = step({ ...s, world: FW.played(W(s), s.player, W(s).hs!.run.games[0]!.id, r).world });
      play(PACK, s, "after-game", any(rng), out);
      const line = out[0]!.lines[0]!.t, values = Object.values(r.stats);
      const td = ["ptd", "rtd", "rectd", "dtd"].reduce((n, k) => n + (r.stats[k] ?? 0), 0);
      for (const n of numbers(line)) expect([...values, td], line).toContain(n);
      expect(game(s)!.margin).toBe(r.score[0] - r.score[1]);
    }
  });
});

describe("a thousand whole careers", () => {
  it("every scene is seen, every ending reached, every answer given, and every run is sound", () => {
    const seen = new Map<string, number>(), picked = new Set<string>(), ends = new Set<string>(), said = new Set<string>();
    const bases = Array.from({ length: 24 }, (_, i) => ({ pos: POS[i % 8]!, s: make(POS[i % 8]!, i + 1) }));
    const counts: number[] = [];
    for (let i = 0; i < 1000; i++) {
      const out: Shown[] = [], b = bases[i % bases.length]!;
      const s = later(highSchool(b.pos, i + 1, out, b.s), i + 1, out);
      sound(out);
      counts.push(out.length);
      for (const m of out) {
        seen.set(m.id, (seen.get(m.id) ?? 0) + 1);
        if (m.pick) picked.add(`${m.id}/${m.pick}`);
        for (const l of m.lines) said.add(l.t);
      }
      for (const [t, x] of Object.entries(s.tale.threads)) if (x.end) ends.add(`${t}/${x.end}`);
      // Both people end somewhere, once.
      expect(s.tale.threads["friend.end"]?.end, `career ${i}`).toBeTruthy();
      expect(s.tale.threads["tull.end"]?.end, `career ${i}`).toBeTruthy();
      // He takes one thing at most.
      expect(["tull.took-the-spot", "tull.took-the-honor", "tull.took-the-team"].filter((m) => s.tale.marks[m]).length).toBeLessThanOrEqual(1);
    }
    // (Chapter 1 and the rookie season are only in arcade careers: call.test.ts and rookie.test.ts play them.)
    const OLD = PACK.moments.filter((m) => !m.id.startsWith("nfl.tape.") && !m.id.startsWith("nfl.call."));
    expect(OLD.filter((m) => !seen.has(m.id)).map((m) => m.id)).toEqual([]);
    expect(OLD.flatMap((m) => (m.choices ?? []).map((c) => `${m.id}/${c.id}`)).filter((x) => !picked.has(x))).toEqual([]);
    expect(OLD.flatMap((m) => (m.end ? [`${m.thread}/${m.end}`] : [])).filter((x) => !ends.has(x))).toEqual([]);
    // Every plain line in the pack has been said by somebody.
    const plain = OLD.flatMap((m) => [...m.lines, ...(m.choices ?? []).flatMap((c) => c.lines ?? [])].map((l) => l.t)).filter((t): t is string => typeof t === "string");
    expect(plain.filter((t) => !said.has(t))).toEqual([]);
    expect(Math.min(...counts)).toBeGreaterThan(12);
  });
});

describe("two players who choose differently", () => {
  it("get different endings with both men", () => {
    // One always takes the answer that brings people nearer, the other always the one that costs him most with them.
    const worth = (c: TaleChoice) => (c.do ?? []).reduce((n, e) => n + ("by" in e && typeof e.by === "number" && ("close" in e || "respect" in e) ? e.by : 0), 0);
    const by = (way: 1 | -1) => (_: Moment, o: TaleChoice[]) => [...o].sort((x, y) => way * (worth(y) - worth(x)))[0]!;
    const ends = (way: 1 | -1) => {
      const friend: Record<string, number> = {}, rival: Record<string, number> = {};
      for (let i = 0; i < 40; i++) {
        const out: Shown[] = [], s = later(highSchool(POS[i % 8]!, i + 1, out, undefined, by(way)), i + 1, out, by(way));
        sound(out);
        const f = s.tale.threads["friend.end"]!.end!, r = s.tale.threads["tull.end"]!.end!;
        friend[f] = (friend[f] ?? 0) + 1;
        rival[r] = (rival[r] ?? 0) + 1;
      }
      return { friend, rival };
    };
    const warm = ends(1), cold = ends(-1);
    expect(warm.friend["beside"] ?? 0, JSON.stringify([warm, cold])).toBeGreaterThan(30);
    expect(cold.friend["beside"] ?? 0, JSON.stringify([warm, cold])).toBeLessThan(10);
    expect(warm.rival["friend"] ?? 0, JSON.stringify([warm, cold])).toBeGreaterThan(30);
    expect(cold.rival["stranger"] ?? 0, JSON.stringify([warm, cold])).toBeGreaterThan(20);
  });
});

describe("the pack", () => {
  it("has one id per scene, answers short enough to press, and only people it hands over", () => {
    expect(new Set(PACK.moments.map((m) => m.id)).size).toBe(PACK.moments.length);
    const known = new Set([...PACK.people(make("WR", 1)).map((p) => p.id), "you", "narrator", "parent", "Dad", "Your coach", "The reporter", ...CALL_VOICES]);
    for (const m of PACK.moments) {
      for (const c of m.choices ?? []) expect(c.t.length, `${m.id} ${c.t}`).toBeLessThan(90);
      for (const l of [...m.lines, ...(m.choices ?? []).flatMap((c) => c.lines ?? [])]) expect(known.has(l.who.replace(FAR, "")), `${m.id}: ${l.who}`).toBe(true);
    }
  });
  it("reads every mark it sets somewhere else, or says who will", () => {
    const src = ["five", "call", "rookie", "friend-later", "rival", "read"].map((f) => readFileSync(`src/lib/career/nfl/tale/${f}.ts`, "utf8")).join("\n");
    const set = new Set(PACK.moments.flatMap((m) => [...(m.do ?? []), ...(m.choices ?? []).flatMap((c) => c.do ?? [])]).flatMap((e) => ("mark" in e ? [e.mark] : [])));
    const read = [...set].filter((m) => new RegExp(`(has|echo)\\([^)]*"${m.replace(".", "\\.")}"`).test(src));
    expect([...set].filter((m) => !read.includes(m) && !PACK.later?.[m])).toEqual([]);
  });
  it("keeps every one of the old scenes quiet in which the old friend or rival is in it", async () => {
    const old = (await loadScenes("nfl", FW.scenes)).filter((s) => !s.sport || s.sport === "nfl");
    const about = old.filter((s) => {
      const beats = [...s.beats, ...(s.choices ?? []).flatMap((c) => c.then ?? [])];
      const words = [s.title ?? "", ...beats.map((b) => b.t), ...(s.choices ?? []).map((c) => c.t)].join("\n");
      return ["friend", "rival"].some((r) => s.from === r || beats.some((b) => b.who === r) || new RegExp(`\\{${r}[.}]`).test(words));
    });
    expect(about.filter((s) => !PACK.quiet.includes(s.id)).map((s) => s.id)).toEqual([]);
    expect(PACK.quiet.filter((id) => !old.some((s) => s.id === id))).toEqual([]);
  });
  it("gives the friend another name in another career, and never the player's own", () => {
    const all = Array.from({ length: 300 }, (_, i) => namesFor(i * 31 + 1, "Reyes"));
    expect(new Set(all.map((n) => n.name)).size).toBeGreaterThan(25);
    expect(all.some((n) => n.last === "Reyes")).toBe(false);
    for (const n of all) expect(n.last.toUpperCase()).toContain(n.key);
    expect(namesFor(77, "Marlow")).toEqual(namesFor(77, "Marlow"));
  });
});

describe("the friend in the football world", () => {
  it("a career without the story is untouched: no friend, no rival, no door opens", () => {
    let s = make("RB", 9);
    for (let g = 0; g < 5; g++) {
      const t = FW.now(W(s), s.player).todos.find((x) => x.kind === "game")!;
      s = { ...s, world: FW.played(W(s), s.player, t.id, FW.sim(FW.ask(W(s), s.player, t.id, "sim"))).world };
    }
    expect(W(s).tale).toBeUndefined();
    expect(friendIn(W(s))).toBeUndefined();
    expect(PACK.world!(s, "friend.star")).toBe(s);
    // Past the first game it can't begin any more.
    expect(W(PACK.world!(s, "begin")).tale).toBeUndefined();
    expect(game(s)).toBeUndefined();
  });
  it("sits the fourth game when he's benched, or plays the first series of it, simmed and by hand", () => {
    for (const pos of ["WR", "QB", "LB"] as const) {
      let s = PACK.world!(make(pos, 3), "begin");
      for (let g = 0; g < 3; g++) { const t = W(s).hs!.run.games[g]!.id; s = { ...s, world: FW.played(W(s), s.player, t, FW.sim(FW.ask(W(s), s.player, t, "sim"))).world }; }
      const src = W(s).tale!.src, tre = W(s).tale!.tre, id = W(s).hs!.run.games[3]!.id;
      const lines = (x: CareerSave) => { const box = FW.sim(FW.ask(W(x), x.player, id, "sim")).box!.us; const v = (i: string, ks: string[]) => ks.reduce((n, k) => n + (box.find((l) => l.id === i)?.stats[k] ?? 0), 0); return { him: v(src, ["att", "tgt", "tkl"]), tre: v(tre, ["att", "tgt", "tkl"]) }; };
      const full = lines(s), out = lines(PACK.world!(s, "friend.sit", 0)), first = lines(PACK.world!(s, "friend.sit", 1));
      expect(full.him, pos).toBeGreaterThan(0);
      expect(out.him, pos).toBe(0);
      expect(out.tre, pos).toBeGreaterThan(0);
      expect(first.him, pos).toBeLessThan(full.him);
      if (pos === "WR") expect(first.tre).toBeGreaterThan(first.him);
      // Played by hand, the line-up changes at the same place.
      const hand = PACK.world!(s, "friend.sit", 1);
      expect((FW.ask(W(hand), hand.player, id, "full") as { faces?: Record<string, string> }).faces).toEqual({ [W(hand).tale!.src]: "manny" });
      const game4 = new CareerSession(FW.ask(W(hand), hand.player, id, "full")), thumb = makeRng(4);
      for (let b = game4.next(), n = 0; b && n < 300; b = game4.next(), n++) game4.done(autoDown(b.down, 0.6, thumb));
      const box = game4.result().box!.us;
      const did = (i: string) => ["att", "tgt", "tkl"].reduce((n, k) => n + (box.find((l) => l.id === i)?.stats[k] ?? 0), 0);
      if (pos === "WR") expect(did(tre)).toBeGreaterThan(did(src));
    }
  });
  it("is on the college team when he comes, and across the field one day when he goes his own way", () => {
    for (const [road, seed] of [["came", 5], ["bags", 6], ["away", 7]] as const) {
      let s = PACK.world!(make("WR", seed), "begin");
      const rng = makeRng(seed);
      for (let g = 0; g < 5; g++) s = { ...s, world: FW.played(W(s), s.player, W(s).hs!.run.games[g]!.id, madeUp(start(PACK, s), rng)).world };
      for (let i = 0; i < 9 && !W(s).hs!.signed; i++) { const t = FW.now(W(s), s.player).todos[0]!; s = { ...s, world: FW.act(W(s), s.player, t.id, { option: t.options![0]!.id }).world }; }
      s = PACK.world!(s, "friend.road", road);
      for (let i = 0; i < 6 && W(s).stage === "hs"; i++) { const t = FW.now(W(s), s.player).todos[0]!; s = { ...s, world: FW.act(W(s), s.player, t.id, { option: "done" }).world }; }
      const w = W(s), f = friendIn(w)!, r = rivalIn(w)!;
      expect(f.at.with).toBe(road !== "away");
      expect(w.col!.roster.some((x) => x.id === f.id && x.n === f.name)).toBe(road !== "away");
      // The man at the player's spot is the rival, and only the depth chart decides between them.
      expect(w.col!.roster.find((x) => x.id === w.col!.rival)!.n).toBe("Emory Tull");
      expect(r.src).toBe(w.col!.rival);
      if (road === "away") {
        const g = w.col!.run.games[0]!;
        g.vs = { ...g.vs, ab: f.at.ab, name: f.at.team };
        expect((FW.ask(w, s.player, g.id, "sim").them.roster as { id: string }[]).some((x) => x.id === f.id)).toBe(true);
        // (And the arcade game is told whose face he has.)
        expect((FW.ask(w, s.player, g.id, "sim") as { faces?: Record<string, string> }).faces).toEqual({ [f.id]: "manny" });
      }
      const gone = W(PACK.world!(s, "tull.leaves"));
      expect(rivalIn(gone)!.at.with).toBe(false);
      expect(gone.col!.roster.find((x) => x.id === gone.col!.rival)!.n).not.toBe("Emory Tull");
    }
  });
});

describe("a real career, nothing made up", () => {
  it("runs from the first game into the pros on the real world, and every scene it shows is sound", () => {
    setPack(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")));
    const rng = makeRng(8), out: Shown[] = [];
    let s = start(PACK, make("WR", 8));
    for (let i = 0; i < 900 && !(W(s).stage === "pro" && W(s).hist.filter((h) => h.stage === "pro").length >= 1); i++) {
      const now = FW.now(W(s), s.player), t = now.todos.find((x) => x.kind === "game") ?? now.todos[0]!;
      if (t.kind === "game") s = play(PACK, s, "before-game", any(rng), out);
      const o = (t.options ?? []).filter((x) => !x.locked).map((x) => x.id);
      const r = t.kind === "game" ? FW.played(W(s), s.player, t.id, FW.sim(FW.ask(W(s), s.player, t.id, "sim"))) : FW.act(W(s), s.player, t.id, { option: o.includes("declare") ? "declare" : o.includes("done") ? "done" : (o.find((x) => x !== "yes") ?? ""), score: 60 });
      s = step({ ...s, world: r.world, facts: [...s.facts, ...r.facts.map((f) => ({ ...f, s: now.season, at: s.story.step + 1 }))] });
      if (r.player?.age) s = { ...s, player: { ...s.player, age: r.player.age, now: Object.fromEntries(Object.entries(s.player.now).map(([k, v]) => [k, Math.min(s.player.ceil[k] ?? 99, v + 5)])) } };
      if (t.kind === "game") s = play(PACK, s, "after-game", any(rng), out);
      s = play(PACK, play(PACK, s, "event", any(rng), out), "between", any(rng), out, 1);
    }
    expect(W(s).stage).toBe("pro");
    sound(out);
    expect(out.filter((m) => m.id.startsWith("nfl.friend")).length).toBeGreaterThan(10);
    expect(out.some((m) => m.id === "nfl.tull.two-coffees")).toBe(true);
    expect(JSON.parse(JSON.stringify([s.tale, W(s).tale, friendIn(W(s))]))).toEqual([s.tale, W(s).tale, friendIn(W(s))]);
  });
});

describe("the rookie season's door", () => {
  it("marks a career made with the arcade look, and only when asked", () => {
    const s = PACK.world!(make("WR", 4), "begin");
    expect(W(s).tale!.arcade).toBeUndefined();
    expect(W(PACK.world!(s, "arcade")).tale!.arcade).toBe(true);
  });
});
