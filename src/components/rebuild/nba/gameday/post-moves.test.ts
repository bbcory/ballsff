import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { want } from "@/components/rebuild/athlete/packs";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { ArcadeWalk } from "@/components/rebuild/athlete/arcade-walk";
import type { Ent } from "@/lib/rebuild/nba/play/sim";
import { hookOf, ownSide, postLoops } from "./post-moves";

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
  const [x, z] = ownSide(-2.3, 0, 3, 0.8, 0, 0, 1.2, 1, 2.1);
  expect(-2.3 + x).toBeCloseTo(-2.1);
  expect(z).toBeCloseTo(0.8);
  // A ball between them: as ever. Nearer than that already: no nearer, and not pushed off him.
  expect(ownSide(-2.3, 0, 0.6, 0, 0, 0, -0.6, 0, 2.1)).toEqual([0.6, 0]);
  expect(ownSide(-1.4, 0, 3, 0, 0, 0, 1.2, 0, 2.1)[0]).toBeCloseTo(0);
});
