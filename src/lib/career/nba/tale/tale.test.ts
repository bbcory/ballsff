/** Basketball's story: ten thousand times the five games, a thousand whole careers, and a few of them played for real. */
import { beforeAll, describe, expect, it } from "vitest";
import { makeRng, type Rng } from "@/lib/games/rng";
import type { CareerSave, HoopsPos } from "../../contract";
import { act, askFor, simGame, type Kit } from "../../core";
import { CareerGame } from "../engine/game";
import { begin, run, testKit } from "../world/testkit";
import { SCENES } from "../world/scenes";
import { SCHOOLS } from "../world/schools";
import type { HoopsWorld } from "../world/state";
import type { Moment } from "../../tale/types";
import { withWatched, type TaleResult } from "./floor";
import { PACK } from "./index";
import { friends, rivals } from "./rival";
import { now, play, start, type Run } from "./runner";
import { drawn, follow, HIS, keep, schoolYear, taleOf, world, worldOf } from "./world";

let k: Kit;
let base: CareerSave[];
beforeAll(() => {
  k = testKit();
  base = (["PG", "SF", "C"] as HoopsPos[]).map((pos, i) => begin(k, { pos, seed: 40 + i, origin: ["smalltown", "coachkid", "bluechip"][i]! }));
}, 60_000);

/** A career whose games are drawn instead of played: the story can't tell, and ten thousand of them take seconds. */
function light(s0: CareerSave, seed: number): Run {
  const w = worldOf(s0);
  const s = { ...s0, seed, story: { ...s0.story, step: 1 }, world: { ...w, seed, lg: { ...w.lg, players: [], seed } } };
  return start(s as CareerSave);
}
const edit = (r: Run, f: (w: HoopsWorld) => void) => {
  const w = { ...worldOf(r.save), tale: structuredClone(worldOf(r.save).tale!) };
  f(w);
  r.save = { ...r.save, world: w, story: { ...r.save.story, step: r.save.story.step + 1 } };
};
function result(rng: Rng, him: boolean): TaleResult {
  const m = (rng.next() < 0.5 ? 1 : -1) * (1 + rng.int(18));
  return { mode: "sim", won: m > 0, score: [60 + m, 60], stats: { pts: rng.int(31) }, grade: 60, plays: 40, growth: [], badgeXp: {}, fired: {}, wear: 0, moments: [], ...(him ? { watched: { pts: 5 + rng.int(20) } } : {}) };
}
function five(r: Run, rng: Rng) {
  for (let g = 0; g < 5; g++) {
    play(r, "before", rng);
    edit(r, (w) => { keep(w, "hs", result(rng, HIS.includes(g))); w.hs = { ...w.hs!, games: w.hs!.games.map((x, i) => (i === g ? { ...x, res: [60, 58] as [number, number] } : x)) }; });
    play(r, "game", rng);
    // The practice and the day off of every week.
    for (let i = 0; i < 2; i++) { edit(r, () => undefined); play(r, "step", rng); }
  }
}
/** The rest of a life, a step at a time, with the league drawn too. */
function life(r: Run, rng: Rng) {
  const turn = (f: (w: HoopsWorld) => void, when: "game" | "step" = "step") => { edit(r, f); play(r, when, rng); };
  turn((w) => { w.hs = { ...w.hs!, step: "sign" }; });
  const years = 1 + rng.int(4);
  for (let yr = 1; yr <= years; yr++) {
    turn((w) => {
      if (yr === 1) w.hist = [...w.hist, { season: w.season, stage: "hs" } as never];
      w.season++;
      w.stage = "college";
      const s = yr > 1 ? w.col!.s : rng.int(SCHOOLS.length);
      w.col = { s, yr, wk: 1, ph: "season", tr: { hc: 30 + rng.int(60), ac: 50 }, w: SCHOOLS.map(() => 0), l: SCHOOLS.map(() => 0), games: Array.from({ length: 30 }, (_, i) => ({ wk: 1 + (i >> 1), opp: (s + 1 + i) % SCHOOLS.length, home: true, k: i < 12 ? "non" : "conf" })), gp: 0, gs: 0 } as never;
      schoolYear(w);
    });
    const plays = rng.next() < 0.85, starts = rng.next() < 0.6;
    for (let wk = 1; wk <= 15; wk++) {
      const c = worldOf(r.save).col!;
      const him = c.games.findIndex((g) => g.wk === wk && !g.res && g.opp === worldOf(r.save).tale!.bell.s);
      const mark = (w: HoopsWorld, keepHim: boolean) => { w.col = { ...w.col!, games: w.col!.games.map((g, i) => (g.wk === wk && !g.res && (!keepHim || i !== him) ? { ...g, res: [1, 0] as [number, number] } : g)) }; };
      if (him >= 0 && plays && worldOf(r.save).tale!.bell.knee !== worldOf(r.save).season) {
        edit(r, (w) => mark(w, true));
        play(r, "before", rng);
        turn((w) => { keep(w, "college", result(rng, true)); mark(w, false); }, "game");
      }
      turn((w) => { mark(w, false); w.col = { ...w.col!, wk: wk + 1, w: w.col!.w.map((x) => x + rng.int(2)), l: w.col!.l.map((x) => x + rng.int(2)), gp: wk, gs: starts ? wk : 0 }; });
    }
  }
  turn((w) => { w.stage = "predraft"; });
  const pros = 1 + rng.int(18);
  let club = rng.int(30);
  const man = (id: string, n: string, t: number, dr?: [number, number, number]) => ({ id, n, t, p: "SG", ovr: 78, pot: 80, age: 22, exp: 0, bird: 0, c: { s: 2027, y: [5000] }, r: "nba", ...(dr ? { dr } : {}) }) as never;
  const pick = rng.next() < 0.8 ? 1 + rng.int(60) : 0;
  for (let y = 0; y < pros; y++) {
    turn((w) => {
      if (y) w.hist = [...w.hist, { season: w.season, stage: "pro", ovr: 80, awards: [] } as never];
      w.season++;
      w.stage = "pro";
      if (rng.next() < 0.15) club = rng.int(30);
      w.lg = { ...w.lg, season: w.season, cap: 160_000, players: [man(w.id, "You", club), ...w.lg.players.filter((x) => x.id !== w.id).map((x) => ({ ...x }))] };
      if (y === 1) { const at = rng.next() < 0.75 ? 1 + rng.int(60) : 0; w.lg.players.push(man("him", w.tale!.bell.name, rng.int(30), at ? [w.season - 1, at > 30 ? 2 : 1, at > 30 ? at - 30 : at] : undefined)); }
      const him = w.lg.players.find((x) => x.id === "him");
      if (him && rng.next() < 0.2) him.t = rng.next() < 0.1 ? -3 : rng.int(30);
      w.pro = { trust: 25 + rng.int(60), ph: "summer", starter: rng.next() < 0.6, ...(pick ? { drafted: { pick, round: pick > 30 ? 2 : 1, t: club } } : {}) } as never;
      follow(w);
    });
    edit(r, () => undefined);
    turn(() => undefined);
    r.save = { ...r.save, player: { ...r.save.player, age: 19 + years + y } };
    for (let q = 0; q < 6; q++) {
      const him = y > 0 && rng.next() < 0.3;
      turn((w) => { w.pro = { ...w.pro!, ph: "season" }; });
      turn((w) => { keep(w, "pro", result(rng, him && !!w.tale!.bell.lg)); }, "game");
    }
  }
  turn((w) => { w.hist = [...w.hist, { season: w.season, stage: "pro", ovr: 80, awards: [] } as never]; w.stage = "retired"; w.hof = { in: rng.next() < 0.3, pct: 50, pts: 50 }; });
}
const twice = (r: Run) => {
  const had = new Set<string>();
  return r.said.filter((x) => { const key = `${x.who}|${x.t}`; const was = had.has(key) && x.t.length > 24; had.add(key); return was; }).map((x) => `${x.id}: ${x.t}`);
};
const texting = (r: Run) => r.said.filter((x) => x.who === "bell" && x.silent && (x.kind === "phone" || x.kind === "headline")).map((x) => `${x.id}: ${x.t}`);
const ids = (prefix: Moment["stage"][number]) => PACK.moments.filter((m) => m.stage.includes(prefix)).map((m) => m.id);

describe("the five games", () => {
  it("ten thousand times: every scene, every ending, no line twice, nobody silent writes, no hole in a line", () => {
    const rng = makeRng(7);
    const seen: Record<string, number> = {}, ends: Record<string, number> = {}, picks = new Set<string>();
    for (let i = 0; i < 10_000; i++) {
      const r = light(base[i % 3]!, 1000 + i);
      five(r, rng);
      const t = taleOf(r.save)!;
      expect([...r.problems, ...twice(r), ...texting(r)]).toEqual([]);
      for (const [id, s] of Object.entries(t.seen)) { seen[id] = (seen[id] ?? 0) + 1; if (s.pick) picks.add(`${id}/${s.pick}`); }
      const end = ["bells-sunday-gym", "bell-respects-you", "bell-went-cold"].find((x) => t.marks[x])!;
      ends[end] = (ends[end] ?? 0) + 1;
      expect(Object.keys(t.seen).length).toBeGreaterThanOrEqual(9);
      expect(t.seen["nba.home.two"]).toBeTruthy();
      expect(worldOf(r.save).tale!.sits).toBeUndefined();
    }
    const want = ids("hs").filter((x) => !x.startsWith("nba.tay"));
    expect(want.filter((x) => !seen[x])).toEqual([]);
    const answers = PACK.moments.filter((m) => want.includes(m.id)).flatMap((m) => (m.choices ?? []).map((c) => `${m.id}/${c.id}`));
    expect(answers.filter((x) => !picks.has(x))).toEqual([]);
    for (const e of ["bells-sunday-gym", "bell-respects-you", "bell-went-cold"]) expect(ends[e]! / 10_000, `${e} ${JSON.stringify(ends)}`).toBeGreaterThan(0.12);
  }, 120_000);
});

describe("whole careers", () => {
  it("a thousand: every scene, every ending, every mark is read, and he is rarely your teammate", () => {
    const rng = makeRng(11);
    const seen: Record<string, number> = {}, ends: Record<string, number> = {}, made = new Set<string>(), read = new Set<string>();
    const later = { bell: 0, tay: 0 };
    let joined = 0, long = 0;
    const wrong: string[] = [];
    for (let i = 0; i < 1000; i++) {
      const r = light(base[i % 3]!, 50_000 + i);
      five(r, rng);
      life(r, rng);
      const t = taleOf(r.save)!;
      wrong.push(...r.problems, ...twice(r), ...texting(r));
      for (const id of Object.keys(t.seen)) seen[id] = (seen[id] ?? 0) + 1;
      for (const m of Object.keys(t.marks)) made.add(m);
      for (const m of r.read) read.add(m);
      for (const th of ["nba.bell", "nba.tay"]) ends[t.threads[th]!.end!] = (ends[t.threads[th]!.end!] ?? 0) + 1;
      if (worldOf(r.save).hist.length > 9) {
        long++;
        later.bell += Object.keys(t.seen).filter((x) => x.startsWith("nba.bell") && !ids("hs").includes(x)).length;
        later.tay += Object.keys(t.seen).filter((x) => x.startsWith("nba.tay")).length;
        if (worldOf(r.save).tale!.bell.joined) joined++;
      }
      const n = now(r);
      expect(Number(friends(n)) + Number(rivals(n))).toBeLessThanOrEqual(1);
    }
    expect([...new Set(wrong)]).toEqual([]);
    expect(PACK.moments.map((m) => m.id).filter((x) => !seen[x] && !ids("hs").includes(x))).toEqual([]);
    for (const e of ["seven-on-sunday", "nine-lines", "still-delivered", "on-the-bench", "once-a-year", "at-the-door"]) expect(ends[e] ?? 0, `${e} ${JSON.stringify(ends)}`).toBeGreaterThan(40);
    expect([...made].filter((m) => !read.has(m) && !PACK.later?.[m])).toEqual([]);
    expect(later.bell / long, JSON.stringify(later)).toBeGreaterThan(6);
    expect(later.tay / long).toBeGreaterThan(6);
    // Possible, and rare.
    if (process.env["SHOW"]) process.stderr.write([JSON.stringify(ends), (joined / long).toFixed(3), (later.bell / long).toFixed(1), (later.tay / long).toFixed(1), JSON.stringify(Object.fromEntries(Object.entries(seen).filter(([k]) => !ids("hs").includes(k) || k.includes("tay"))))].join("\n") + "\n");
    expect(joined).toBeGreaterThan(0);
    expect(joined / long).toBeLessThan(0.08);
  }, 120_000);
});

describe("in the real world", () => {
  it("his number is the number from the floor, simmed or played by hand; his team is the same both times", () => {
    const rng = makeRng(3);
    for (let i = 0; i < 6; i++) {
      const r = start(begin(k, { seed: 300 + i, pos: (["PG", "SG", "SF", "PF", "C"] as HoopsPos[])[i % 5]! }));
      const games = worldOf(r.save).hs!.games;
      expect(games[4]!.opp).toBe(games[0]!.opp);
      expect(new Set(games.map((g) => g.opp)).size).toBe(4);
      const five: string[][] = [];
      for (let g = 0; g < 5; ) {
        const todo = k.world.now(r.save.world, r.save.player).todos[0]!;
        if (todo.kind !== "game") { r.save = act(k, r.save, todo.id, { option: todo.options?.[0]?.id, score: 60 } as never).save; play(r, "step", rng); continue; }
        play(r, "before", rng, (m) => (m.id.endsWith("last-one-out") ? "too" : undefined));
        const sits = worldOf(r.save).tale!.sits === g;
        const ask = askFor(k, r.save, todo.id, "full");
        const him = (ask.them.roster as { id: string; n: string }[]).find((p) => p.id === "bell");
        expect(!!him).toBe(HIS.includes(g));
        if (him) { expect(him.n).toBe(worldOf(r.save).tale!.bell.name); five.push((ask.them.roster as { n: string }[]).map((p) => p.n).sort()); }
        expect(ask.role.starter).toBe(!sits);
        const said = r.said.length;
        const o = simGame(k, r.save, todo.id);
        r.save = o.save;
        play(r, "game", rng);
        const w = worldOf(r.save).tale!;
        expect(w.nights[g]!.pts).toBe(o.result.stats["pts"]);
        if (him) {
          const real = (o.result as TaleResult).watched!["pts"]!;
          expect(w.nights[g]!.his!["pts"]).toBe(real);
          if (g === 0) expect(r.said.slice(said).some((x) => x.t.startsWith(`${real}`) || x.t.startsWith(`I had ${real},`))).toBe(true);
        } else if (g === 1) expect(r.said.slice(said).some((x) => x.t.includes(`had ${drawn(r.save.seed, 2)} and you had ${o.result.stats["pts"]}`))).toBe(true);
        g++;
      }
      expect(five[0]).toEqual(five[1]);
      expect(r.problems).toEqual([]);
    }
  }, 120_000);

  it("by hand: the score adds up with him in it, and on the bench he isn't seen before the second quarter", () => {
    for (let i = 0; i < 6; i++) {
      let s = start(begin(k, { seed: 700 + i })).save;
      const first = askFor(k, s, "game:0", "full");
      const g = new CareerGame(first, {});
      while (g.carry()) g.simRest();
      const r = withWatched(first, g.eng, g.result()) as TaleResult;
      const them = g.eng.sides[1 - g.side]!;
      expect(r.watched!["pts"]).toBe(them.st[them.inp.pl.findIndex((p) => p.id === "bell")]![2]);
      s = world(s, "sit-next");
      const c = new CareerGame(askFor(k, s, "game:0", "full"), { arcade: true, sharp: true, shifts: true });
      c.carry();
      expect(c.eng.per).toBe(1);
      expect(c.lineSoFar().min).toBe(0);
    }
  }, 120_000);

  it("a career without the story has the same games, teams and people as before", () => {
    const s = begin(k, { seed: 77 });
    const w = worldOf(s);
    expect(w.tale).toBeUndefined();
    expect(new Set(w.hs!.games.map((g) => g.opp)).size).toBe(5);
    expect(w.hs!.games[3]!.note).toContain("Rivalry night");
    expect(PACK.world!(s, "sit-next")).toBe(s);
    expect(PACK.game!(s)).toBeUndefined();
    const o = simGame(k, s, "game:0");
    expect("watched" in o.result).toBe(false);
    expect(worldOf(o.save).tale).toBeUndefined();
  });

  it("a real career to the end: he has a college, a draft night and a club, and both threads end", () => {
    const rng = makeRng(5);
    for (const seed of [21]) {
      const r = start(begin(k, { seed, up: 6 }));
      r.save = run(k, r.save, (s) => worldOf(s).stage === "retired", { stay: 2, skip: true }, (s) => {
        // (The kit's own steps know nothing of the story, so it is read in after each of them.)
        r.save = s;
        play(r, "before", rng);
        play(r, "game", rng);
        play(r, "step", rng);
        Object.assign(s, r.save);
      });
      r.save = { ...r.save };
      play(r, "step", rng);
      const t = taleOf(r.save)!, w = worldOf(r.save).tale!;
      expect(r.problems).toEqual([]);
      expect(w.bell.s).toBeDefined();
      expect(w.bell.lg).toBeDefined();
      expect(Object.keys(t.seen).some((x) => x.startsWith("nba.bell.his-night"))).toBe(true);
      expect(t.threads["nba.bell"]!.end).toBeTruthy();
      expect(t.threads["nba.tay"]!.end).toBeTruthy();
      expect(k.world.now(r.save.world, r.save.player).stage).toBe("retired");
    }
  }, 240_000);
});

it("the scenes that stay quiet are real ones", async () => {
  const { loadScenes } = await import("../../story");
  const all = new Set([...(await loadScenes("nba", SCENES)), ...SCENES].map((s) => s.id));
  expect(PACK.quiet.filter((q) => !all.has(q))).toEqual([]);
  expect(new Set(PACK.moments.map((m) => m.id)).size).toBe(PACK.moments.length);
});
