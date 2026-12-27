import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/** The step lay-ups, all eight: whichever is picked, he lets it go with the hand he goes in on. Read off the drawings, not off what is said about them. */
const EIGHT = ["l_euro2", "l_euro3", "l_hide2", "l_hop2", "l_hop3", "l_hide3", "l_spin", "l_spin2"];
let hand: (id: string) => "left" | "right";
let pickFinish: typeof import("./finishes").pickFinish;
beforeAll(async () => {
  const store = { getItem: (k: string) => (k === "bb-arcade" ? "1" : null), setItem: () => undefined };
  vi.stubGlobal("localStorage", store);
  vi.stubGlobal("window", { location: { search: "?arcade=1", href: "http://x/" }, localStorage: store });
  vi.stubGlobal("location", { search: "?arcade=1", href: "http://x/" });
  vi.stubGlobal("fetch", async (u: string) => new Response(readFileSync(`public${String(u).replace(/^https?:\/\/[^/]+/, "")}`)));
  const { Athlete, infoOf, loadAthletes } = await import("@/components/rebuild/athlete/athlete");
  const { want } = await import("@/components/rebuild/athlete/packs");
  await loadAthletes("nba");
  expect(await want("nba-layups")).toBe(true);
  const a = new Athlete(6.5, undefined, "arcade", true);
  hand = (id) => {
    const c = infoOf(id as never) as unknown as { n: number; marks: readonly number[] };
    a.play(id as never, 1, { hold: true });
    // (Two frames before he lets it go.)
    a.seek((c.marks[2]! - 2) / (c.n - 1));
    const [left, right] = a.holding()!;
    return left > right ? "left" : "right";
  };
  ({ pickFinish } = await import("./finishes"));
}, 60_000);
afterAll(() => vi.unstubAllGlobals());

const man = (hnd: number) => ({ id: "me", ht: 75, wt: 200, n: "x", a: { ins: 70, mid: 70, tp: 70, ft: 70, hnd, pas: 70, orb: 60, drb: 60, idf: 60, pdf: 60, stl: 60, blk: 60, ath: 74, iq: 70 }, td: {} }) as never;
describe("the ball's hand in the step lay-ups", () => {
  it("is the hand he goes in on, for every one of the eight, from either side, right-handed or left", () => {
    const seen = new Set<string>();
    for (const foot of ["euro", "hop", "spin"] as const)
      for (const tall of [true, false])
        for (const right of [true, false])
          for (const righty of [true, false])
            for (const hnd of [50, 75]) {
              const last: string[] = [];
              for (let n = 0; n < 24; n++) {
                const f = pickFinish(man(hnd), { kind: "layup", n: n * 97, wide: 30, right, oop: false, put: false, quick: false, fast: false, move: null, foot, tall, alone: true } as never, righty, "", last.slice(0, 4), true);
                last.unshift(f.id);
                seen.add(f.id);
                // (One who can't use his other hand goes in with his own, whichever side he is on.)
                const his = (hnd < 60 ? righty : right) ? "right" : "left", drawn = hand(f.id);
                expect(f.mirror ? (drawn === "left" ? "right" : "left") : drawn, `${f.id} from the ${right ? "right" : "left"}`).toBe(his);
              }
            }
    expect([...seen].sort()).toEqual([...EIGHT].sort());
  });
});
