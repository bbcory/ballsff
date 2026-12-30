import { describe, expect, it } from "vitest";
import { SKILL } from "@/lib/career/nfl/engine/slices";
import { DEF_IDS, DEF_LINES, DEF_RULES, type DefTake, EDGE } from "./def";
import type { Ctx } from "./rule";
import { takeOf } from ".";

/** What each is called on the builder's list, at every position that has it. */
const NAME: Record<DefTake, string> = {
  enforcer: "Enforcer", lockdown: "Lockdown", hawk: "Ball Hawk", wrecker: "Game Wrecker",
  corner: "Around the Corner", untouchable: "Untouchable", bull: "Freight Train", collapse: "Collapse the Pocket", unblockable: "Unblockable", stuffer: "Run Stuffer", noyards: "No Yards",
  neverquits: "Never Quits", second: "Second Effort", fresh: "Fresh Legs", droprob: "Drop and Rob", ninth: "Ninth Man",
};
const ctx = (sim: object = {}, me: object = {}) => ({ sim: { t: 1, phase: "live", takeMemo: {}, qb: { sx: 20 }, scramble: false, carrier: () => undefined, ...sim }, me: { id: "me", x: 26, y: 0, top: 8, pose: "rush", ...me } }) as unknown as Ctx;
const swipe = (move: number, right: boolean, run = false) => ({ move, right, run, gain: right ? 0.6 : -0.15, wait: right ? 0.42 : 0.7 });

describe("the defense's takeovers", () => {
  it("every id is the takeover of that name at that position, and none is missed", () => {
    const found = new Set<string>();
    for (const pos of ["EDGE", "LB", "CB", "S"] as const) {
      for (const row of SKILL[pos]) {
        const id = row.k;
        for (const [kind, name] of [["main", row.main.name], ["hot", row.alt!.main.name], ["pure", row.alt!.pure.name]] as const) {
          const what = takeOf(pos, `${kind}.${id}`);
          if (what) expect([pos, id, kind, NAME[what as DefTake]]).toEqual([pos, id, kind, name]), found.add(`${kind}.${id}`);
          if (pos === "EDGE") expect([id, kind, !!what]).toEqual([id, kind, true]);
        }
      }
    }
    expect([...found].sort()).toEqual(Object.keys(DEF_IDS).sort());
    expect(takeOf("RB", "main.run")).toBeUndefined();
  });
  it("the shared ones change no number, and every line says how it goes wrong", () => {
    for (const k of ["enforcer", "lockdown", "hawk", "wrecker"] as const) expect(Object.keys(DEF_RULES[k]).filter((x) => x !== "moment")).toEqual([]);
    for (const l of Object.values(DEF_LINES)) expect(l.split(". ").length).toBe(2);
  });
  it("the swipes: only the right one is worth more, and only the one it is for", () => {
    const c = DEF_RULES.corner.swipe!, r = DEF_RULES.stuffer.swipe!;
    expect([c(swipe(2, true), ctx()).gain > 0.6, c(swipe(2, false), ctx()).gain, c(swipe(1, true), ctx()).gain]).toEqual([true, -0.15, 0.6]);
    expect([r(swipe(1, true, true), ctx()).gain > 0.6, r(swipe(1, true), ctx()).gain < 0.6, r(swipe(2, true, true), ctx()).gain]).toEqual([true, true, 0.6]);
    expect(DEF_RULES.neverquits.swipe!(swipe(0, false), ctx())).toEqual({ ...swipe(0, false), wait: EDGE.neverquits });
  });
  it("Untouchable needs the first one won, Collapse the Pocket too, and that one wears off", () => {
    const a = ctx(), u = DEF_RULES.untouchable;
    u.swipe!(swipe(1, false), a);
    expect(u.picked!(1.5, a)).toBe(1.5);
    u.swipe!(swipe(1, true), a);
    expect(u.picked!(1.5, a)).toBe(0);
    const b = ctx(), w = DEF_RULES.collapse;
    expect(w.walls!(b)).toBe(false);
    w.swipe!(swipe(0, true), b);
    expect(w.walls!(b)).toBe(true);
    (b.sim as { t: number }).t = 1 + EDGE.collapse + 0.1;
    expect(w.walls!(b)).toBe(false);
  });
  it("No Yards: outside only; Fresh Legs: as fast as he is, never much faster; Drop and Rob: not while he rushes", () => {
    const n = DEF_RULES.noyards.reach!, run = ctx({ phase: "run" });
    expect([n({ x: 28, vx: 5 } as never, run), n({ x: 24, vx: 5 } as never, run), n({ x: 28, vx: -5 } as never, run)]).toEqual([EDGE.noyards, 0, 0]);
    const f = DEF_RULES.fresh.chase!, c = (top: number, x = 40) => ctx({ carrier: () => ({ side: "o", x, y: 5, top }) });
    expect([f(1, c(8.8)), f(1, c(12)), f(1, c(7)), f(1, ctx())]).toEqual([8.8 / 8, EDGE.fresh, 1, 1]);
    const d = DEF_RULES.droprob.unseen!;
    expect([d(ctx()), d(ctx({}, { pose: "cover" })), d(ctx({ phase: "air" }, { pose: "cover" }))]).toEqual([false, true, false]);
  });
});
