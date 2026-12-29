import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { want } from "@/components/rebuild/athlete/packs";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { ArcadeWalk } from "@/components/rebuild/athlete/arcade-walk";
import type { Ent } from "@/lib/rebuild/nba/play/sim";
import { across, beyond, hookOf, ownSide, PostActs, postLoops } from "./post-moves";

const man = (o: object) => ({ shot: null, jump: 0, ...o }) as unknown as Ent;

it("draws nothing of it before the pack is here, or without a word from the rules", async () => {
  expect(postLoops(man({ stance: "back" }), true, false)).toBeNull();
  const store = { getItem: (k: string) => (k === "bb-arcade" ? "1" : null), setItem: () => undefined };
  vi.stubGlobal("localStorage", store);
  vi.stubGlobal("window", { location: { search: "?arcade=1", href: "http://x/" }, localStorage: store });
  vi.stubGlobal("location", { search: "?arcade=1", href: "http://x/" });
  vi.stubGlobal("fetch", async (u: string) => new Response(readFileSync(`public${String(u).replace(/^https?:\/\/[^/]+/, "")}`)));
  await loadAthletes("nba");
  expect(await want("nba-post")).toBe(true);
  expect(postLoops(man({}), true, false)).toBeNull();
  expect(postLoops(man({ stance: "back" }), true, false)).toEqual({ handle: "ps_set" });
  expect(postLoops(man({ stance: "backed" }), false, true)).toEqual({ guard: "ps_lean-", low: true, hoops: false });
  expect(postLoops(man({ stance: "back", shot: {} }), true, false)).toBeNull();
});
it("goes backwards in the post strides, and only then", () => {
  const seen = (o: object, vf: number) => {
    const ids = new Set<string>();
    const w = new ArcadeWalk(0.1, (_, id) => void ids.add(id));
    for (let i = 0; i < 60; i++) w.step({ dt: 1 / 60, vl: 0, vf, al: 0, af: 0, low: false, ball: false, snap: i === 0, hand: 1, safe: 1, stand: "idle", handle: "hset", clock: i / 60, seed: 0.1, turn: 0, ...o } as never);
    return ids;
  };
  expect(seen({ ball: true, handle: "ps_set" }, -0.34).has("ps_back")).toBe(true);
  expect(seen({ ball: true, handle: "hset" }, -0.34).has("ps_back")).toBe(false);
  const him = seen({ low: true, guard: "ps_lean-" }, -0.34);
  expect(him.has("ps_ride")).toBe(true);
  expect([...him].some((x) => x.endsWith("-"))).toBe(false);
  expect(seen({ low: true, guard: "guard" }, -0.34).has("ps_ride")).toBe(false);
});
it("has both hooks", () => expect(new Set([0.1, 0.9].map(hookOf)).size).toBe(2));
it("goes up at a hook on his own side of the man", () => {
  // The man at 0,0, he a stride to the left of him, the ball over the man's far shoulder and a little ahead.
  expect(beyond(-2.3, 0, 0, 0, 1.2, 1)).toBe(true);
  expect(beyond(-2.3, 0, 0, 0, -0.6, 0)).toBe(false);
  const [x, z] = ownSide(-2.3, 0, 3, 0.8, 0, 0, 2.1);
  expect(-2.3 + x).toBeCloseTo(-2.1);
  expect(z).toBeCloseTo(0.8);
  // Not in the way: as ever. Nearer than that already: no nearer, and not pushed off him.
  expect(ownSide(-2.9, 0, 0.6, 0, 0, 0, 2.1)).toEqual([0.6, 0]);
  expect(ownSide(-1.4, 0, 3, 0, 0, 0, 2.1)[0]).toBeCloseTo(0);
});
it("begins a screen and a roll once each, and goes round his man the way his shoulders do", () => {
  const p = new PostActs(), dt = 1 / 60;
  expect(p.step(man({ stance: "" }), dt)).toBeNull();
  expect(p.step(man({ stance: "screen" }), dt)).toBe("ps_plant");
  expect(p.step(man({ stance: "screen" }), dt)).toBeNull();
  expect(p.step(man({ stance: "roll" }), dt)).toBe("ps_roll");
  expect(p.fresh).toBe(false);
  p.step(man({ stance: "back" }), dt);
  expect(p.fresh).toBe(true);
  expect(p.round(man({ post: "dropstep" }), 1)).toBe("ps_drop");
  expect(p.wheel).toBe(1);
  expect(p.round(man({ post: "spin" }), 1)).toBe("ps_spin");
  expect(p.wheel).toBe(-1);
  expect(p.round(man({ post: "dropstep" }), -1)).toBe("ps_drop");
  for (let i = 0; i < 60; i++) p.step(man({ stance: "" }), dt);
  expect([p.wheel, p.fresh]).toEqual([0, false]);
});
it("steps for as far as the rules move him in the post, and not for being put somewhere", () => {
  const p = new PostActs(), dt = 1 / 60;
  for (let i = 0; i < 60; i++) p.drift(man({ stance: "back", x: 30, y: 20 - (i * 2.4) / 60 }), dt);
  expect(p.drift(man({ stance: "back", x: 30, y: 20 - 2.4 }), dt)![1]).toBeCloseTo(-2.4, 1);
  expect(Math.abs(p.drift(man({ stance: "back", x: 45, y: 20 }), dt)![0])).toBeLessThan(0.1);
  expect(p.drift(man({ stance: "", x: 30, y: 20 }), dt)).toBeNull();
});
it("gets up higher the further across the ball is", () => {
  expect(across(0.5, 8, 6.8)).toBeLessThan(0);
  expect(across(2.6, 8.2, 6.8)).toBeGreaterThan(across(1.5, 8.2, 6.8));
  expect(across(9, 8.2, 6.8)).toBeCloseTo(8.2 - 0.25 - 5.44);
});
