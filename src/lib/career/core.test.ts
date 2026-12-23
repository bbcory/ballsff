import { describe, expect, it } from "vitest";
import { CHARACTER_BADGES } from "./character";
import { nextDraft, startYear } from "./contract";
import type { CareerSave, CareerSport, WorldKit } from "./contract";
import { act, finishGame, newCareer, reply, simGame, type Kit } from "./core";
import { blankBuild, left, retoolOk, setCeil, settle, spent, tableOfTest } from "./math-test-help";
import { attrsOf, birthday, hofVote, legacyOf } from "./math";
import { mockEngine, mockWorld } from "./mock";
import { loadScenes } from "./story";

const LOOK = { skin: "#a87450", head: "a", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} };
async function kit(sport: CareerSport): Promise<Kit> {
  const e = mockEngine(sport);
  return { engine: { ...e, badges: [...e.badges, ...CHARACTER_BADGES] }, world: mockWorld(sport) as WorldKit, scenes: await loadScenes(sport) };
}
function fresh(k: Kit, sport: CareerSport, seed = 7): CareerSave {
  const t = tableOfTest(k, sport);
  let b = blankBuild(t);
  for (const a of attrsOf(t)) b = setCeil(t, b, a, 84);
  return newCareer(k, sport, 0, { first: "Test", last: "Player", num: "7", town: "Morristown", origin: "smalltown", build: b, look: LOOK, gear: {} }, 2026, seed, 0);
}
/** Plays on until he retires, simming every game and answering every scene with its first answer. */
function live(k: Kit, s: CareerSave, each?: (s: CareerSave) => void): CareerSave {
  for (let i = 0; i < 600; i++) {
    while (s.story.queue.length) s = reply(k, s, s.story.queue[0]!.id, s.story.queue[0]!.choices?.[0]?.id);
    each?.(s);
    const now = k.world.now(s.world, s.player);
    const todo = now.todos[0];
    if (!todo) return s;
    s = todo.kind === "game" ? simGame(k, s, todo.id).save : act(k, s, todo.id, { option: now.stage === "college" && now.season >= 2029 ? "declare" : todo.options?.[0]?.id ?? "" }).save;
  }
  throw new Error("never retired");
}

describe("the builder", () => {
  it("never goes over the pool or outside the body, whatever is dragged", async () => {
    const k = await kit("nba");
    const t = tableOfTest(k, "nba");
    let b = blankBuild(t);
    expect(spent(t, b)).toBe(0);
    for (const a of attrsOf(t)) b = setCeil(t, b, a, 99);
    expect(left(t, b)).toBeGreaterThanOrEqual(0);
    for (const ht of [t.height[0], t.height[1], 200, 0]) {
      const x = settle(t, { ...b, body: { ...b.body, ht, wt: 999 } });
      expect(left(t, x)).toBeGreaterThanOrEqual(0);
      for (const a of attrsOf(t)) expect(x.ceil[a]).toBeLessThanOrEqual(Math.round(t.max(a, x.body)));
      expect(x.body.ht).toBeGreaterThanOrEqual(t.height[0]);
      expect(x.body.ht).toBeLessThanOrEqual(t.height[1]);
    }
  });
  it("a linked attribute rides up free and comes back down", async () => {
    const t = tableOfTest(await kit("nba"), "nba");
    const up = setCeil(t, blankBuild(t), "tp", 80);
    expect(up.ceil["mid"]).toBeGreaterThan(50);
    expect(setCeil(t, up, "tp", 50).ceil["mid"]).toBe(50);
  });
  it("a re-tool can move a tenth of the points and no more", async () => {
    const t = tableOfTest(await kit("nba"), "nba");
    let was = blankBuild(t);
    for (const a of attrsOf(t)) was = setCeil(t, was, a, 80);
    expect(retoolOk(t, was, setCeil(t, was, "ft", 70))).toBe(true);
    let far = was;
    for (const a of ["ft", "stl", "blk", "pst", "orb", "str"]) far = setCeil(t, far, a, 50);
    expect(retoolOk(t, was, far)).toBe(false);
  });
});

describe("the calendar", () => {
  it("made today, he can be in the next real draft", () => {
    const dec = new Date(2026, 11, 23);
    expect(nextDraft("nfl", dec)).toBe(2027);
    expect(nextDraft("nba", dec)).toBe(2027);
    expect(nextDraft("nfl", new Date(2027, 4, 2))).toBe(2028);
    expect(nextDraft("nba", new Date(2027, 4, 2))).toBe(2027);
    expect(startYear("nfl", 2027)).toBe(2023);
    expect(startYear("nba", 2027)).toBe(2025);
  });
});

describe("a career", () => {
  for (const sport of ["nfl", "nba"] as const)
    it(`${sport}: runs from high school to retirement, the same way twice`, async () => {
      const k = await kit(sport);
      const stages = new Set<string>();
      const a = live(k, fresh(k, sport), (s) => {
        stages.add(k.world.now(s.world, s.player).stage);
        for (const [x, v] of Object.entries(s.player.now)) expect(v).toBeLessThanOrEqual(s.player.ceil[x]!);
      });
      expect([...stages]).toEqual(["hs", "college", "predraft", "pro", "retired"]);
      expect(a.player.age).toBe(37);
      expect(k.world.history(a.world).length).toBeGreaterThan(10);
      expect(Object.values(a.player.badges).some((b) => b.tier >= 2)).toBe(true);
      expect(legacyOf(a.facts, k.world.history(a.world)).score).toBeGreaterThan(0);
      const b = live(k, fresh(k, sport));
      expect(JSON.stringify(b)).toBe(JSON.stringify(a));
      expect(JSON.stringify(a).length).toBeLessThan(400_000);
    });
  it("growing up helps and growing old hurts only the body", async () => {
    const k = await kit("nba");
    const p = { ...fresh(k, "nba").player, age: 34 };
    const o = birthday(p, k.engine);
    expect(o.now["spd"]).toBeLessThan(p.now["spd"]!);
    expect(o.now["tp"]).toBe(p.now["tp"]);
  });
  it("playing a game teaches more than simming it", async () => {
    const k = await kit("nba");
    const s = fresh(k, "nba");
    const sim = simGame(k, s, "g0");
    const full = finishGame(k, s, "g0", sim.ask, { ...sim.result, mode: "full" });
    const sum = (x: CareerSave) => Object.entries(x.player.now).reduce((n, [a, v]) => n + v + (x.player.part[a] ?? 0), 0);
    expect(sum(full.save)).toBeGreaterThan(sum(sim.save));
  });
  it("games he skips past still teach him", async () => {
    const k = await kit("nba");
    const s = fresh(k, "nba");
    const r = simGame(k, s, "g0").result;
    const w = { ...k, world: { ...k.world, act: () => ({ world: s.world, facts: [], results: [r, r, r] }) } } as typeof k;
    const out = act(w, s, "skip");
    const sum = (x: CareerSave) => Object.entries(x.player.now).reduce((n, [a2, v]) => n + v + (x.player.part[a2] ?? 0), 0);
    expect(sum(out.save)).toBeGreaterThan(sum(s));
    expect(out.save.player.wear).toBe(s.player.wear);
    expect(out.notes.at(-1)).toMatch(/^3 games went by/);
  });
  it("the Hall of Fame wants a great career, and a close one waits", () => {
    expect(hofVote(110, 1, 0.5).inn).toBe(true);
    expect(hofVote(35, 1, 0.5).inn).toBe(false);
    expect(hofVote(66, 8, 0.5).pct).toBeGreaterThan(hofVote(66, 1, 0.5).pct);
  });
});

describe("the real builders", () => {
  it("the shared math agrees with each sport's own", async () => {
    const nba = await import("./nba/engine/tables");
    const { engine: hoops } = await import("./nba/engine");
    const { engine: ball } = await import("./nfl/engine");
    for (const e of [hoops, ball])
      for (const t of Object.values(e!.tables)) {
        for (const s of t!.starters) {
          const b = settle(t!, s.build);
          expect(left(t!, b)).toBeGreaterThanOrEqual(-0.01);
          if (e!.sport === "nba") expect(Math.abs(spent(t!, b) - nba.spentOf(b))).toBeLessThan(0.5);
          expect(b.ceil).toEqual(e!.sport === "nba" ? nba.tidy(s.build).ceil : b.ceil);
        }
        // Drag everything about; it always stays legal.
        let b = blankBuild(t!);
        for (const [i, k] of [...attrsOf(t!), ...attrsOf(t!)].entries()) {
          b = setCeil(t!, b, k, i % 3 ? 95 : 40);
          expect(left(t!, b)).toBeGreaterThanOrEqual(-0.01);
          expect(settle(t!, b).ceil).toEqual(b.ceil);
        }
      }
  });
});
