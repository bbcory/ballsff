import { beforeEach, describe, expect, it, vi } from "vitest";
import { PASS_PLAYS } from "@/lib/rebuild/play/design";
import type { Ent, PlaySim } from "@/lib/rebuild/play/sim";
import { PACKS } from "../../athlete/packs/index";
import NOT_YET from "../../athlete/packs/not-yet";
import { footballShow, MOVES, TIMES } from "./football-show";
import { allowed, LONGEST, Opening, type Show } from "./opening";

const DT = 1 / 60;
/** A down as far as the scene looks at it. */
function down(los = 25): PlaySim {
  const ents = [...Array(22).keys()].map((i) => ({ id: `p${i}`, side: i < 11 ? "o" : "d", role: "X", x: 3 + (i % 11) * 3.4, y: i < 11 ? -1 - (i % 3) * 2 : 1 + (i % 4) * 3, vx: 0, vy: 0, dir: i < 11 ? 0 : Math.PI, pose: "set" }) as unknown as Ent);
  return { o: { los, play: PASS_PLAYS[0] }, ents, qb: ents[5], ball: { x: 20, y: 0, held: null, air: null }, phase: "pre", result: null } as unknown as PlaySim;
}
const run = (o: Opening, dt = DT, most = 2000) => {
  const seen: { t: number; cut: boolean; view: PlaySim }[] = [];
  for (let i = 0; i < most; i++) {
    const p = o.next(dt);
    if (!p) return seen;
    seen.push({ t: p.t, cut: p.cut, view: p.shot.view });
  }
  throw new Error("it never ends");
};

describe("when it plays", () => {
  const store = new Map<string, string>();
  const set = (o: { arcade?: boolean; still?: boolean; level?: number }) => {
    store.clear();
    if (o.arcade !== false) store.set("bb-arcade", "1");
    if (o.level) store.set("bb-field-look", JSON.stringify({ q: o.level, at: Date.now() }));
    const localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    vi.stubGlobal("localStorage", localStorage);
    vi.stubGlobal("window", { localStorage, location: { search: "" }, matchMedia: () => ({ matches: !!o.still }) });
  };
  beforeEach(() => vi.unstubAllGlobals());
  it("only for a game about to start, with the arcade look on", () => {
    set({});
    expect(allowed("7:g1")).toBe(true);
    expect(allowed(undefined)).toBe(false);
    set({ arcade: false });
    expect(allowed("7:g1")).toBe(false);
  });
  it("not with reduced motion, nor on a phone that had to turn its picture down", () => {
    set({ still: true });
    expect(allowed("7:g1")).toBe(false);
    set({ level: 1 });
    expect(allowed("7:g1")).toBe(true);
    set({ level: 2 });
    expect(allowed("7:g1")).toBe(false);
  });
  it("not again for the same game", () => {
    set({});
    store.set("bb-opening", "7:g1");
    expect(allowed("7:g1")).toBe(false);
    expect(allowed("7:g2")).toBe(true);
  });
});

describe("how it goes", () => {
  const make = () => footballShow(down(), "o");
  it("is over within six seconds, and says it got to the end", () => {
    expect(TIMES.tunnel + TIMES.ring + TIMES.line).toBeLessThanOrEqual(LONGEST);
    const o = new Opening(true);
    expect(o.begin(DT, true, make)).toBe(true);
    const seen = run(o);
    expect(seen.length * DT).toBeLessThanOrEqual(LONGEST);
    expect(seen.filter((x) => x.cut).length).toBe(3);
    expect([o.state, o.landed]).toEqual(["over", true]);
  });
  it("is cut off at six seconds whatever it is given, also on a slow phone", () => {
    const long = (): Show => make().map((s) => ({ ...s, T: 60 }));
    for (const dt of [DT, 0.1]) {
      const o = new Opening(true);
      o.begin(dt, true, long);
      expect(run(o, dt).length * dt).toBeLessThanOrEqual(LONGEST + dt + 1e-6);
      expect(o.landed).toBe(false);
    }
    // A phone that stutters still gets all three shots and the real line-up, in time.
    const slow = new Opening(true);
    slow.begin(0.1, true, make);
    let cuts = 0;
    for (let p = slow.next(0.1, 0.16); p; p = slow.next(0.1, 0.16)) if (p.cut) cuts++;
    expect([cuts, slow.landed]).toEqual([3, true]);
    // And one that all but stands still is still let go in time.
    const o = new Opening(true);
    o.begin(0.1, true, make);
    let n = 0;
    while (o.next(0.1, 0.5)) n++;
    expect(n * 0.5).toBeLessThanOrEqual(LONGEST + 0.5);
  });
  it("ends at once on a tap", () => {
    const o = new Opening(true);
    o.begin(DT, true, make);
    o.next(DT);
    expect(o.stop()).toBe(true);
    expect(o.next(DT)).toBeNull();
    expect(o.landed).toBe(false);
    expect(o.stop()).toBe(false);
  });
  it("is left out without a word: no pack, men too long on their way, or somebody already playing", () => {
    const bare = new Opening(true);
    expect(bare.begin(DT, true, () => null)).toBe(false);
    expect(bare.state).toBe("over");
    const slow = new Opening(true);
    for (let i = 0; i < 200; i++) slow.begin(DT, false, make);
    expect(slow.state).toBe("over");
    const busy = new Opening(true);
    expect(busy.stop()).toBe(false);
    expect(busy.begin(DT, true, make)).toBe(false);
    expect(new Opening(false).begin(DT, true, make)).toBe(false);
  });
  it("gives every man his move once", () => {
    const o = new Opening(true);
    o.begin(DT, true, make);
    const got: string[] = [];
    for (let p = o.next(DT); p; p = o.next(DT)) got.push(...p.cues.map((c) => `${c.move} ${c.id}`));
    expect(new Set(got).size).toBe(got.length);
    expect(got.length).toBe(make().reduce((n, s) => n + s.cues.length, 0));
  });
});

describe("football's", () => {
  it("only uses moves the game has and that pass the bar", () => {
    const pack = PACKS["nfl-pregame"].like;
    for (const m of MOVES) {
      expect(m in pack, m).toBe(true);
      expect(((NOT_YET as Record<string, readonly string[]>)["nfl-pregame"] ?? []).includes(m), m).toBe(false);
    }
    for (const side of ["o", "d"] as const) for (const s of footballShow(down(), side)) for (const c of s.cues) expect((MOVES as readonly string[]).includes(c.move)).toBe(true);
  });
  it("ends on the real line-up, and never touches the real down", () => {
    for (const side of ["o", "d"] as const)
      for (const los of [3, 25, 50, 97]) {
        const sim = down(los);
        const was = JSON.stringify(sim);
        const shots = footballShow(sim, side);
        for (const s of shots) for (let t = 0; t <= s.T; t += DT) s.step(t);
        expect(JSON.stringify(sim)).toBe(was);
        const last = shots[shots.length - 1]!.view.ents;
        last.forEach((e, i) => {
          expect(Math.hypot(e.x - sim.ents[i]!.x, e.y - sim.ents[i]!.y)).toBeLessThan(1e-9);
          expect([e.vx, e.vy, e.dir, e.pose]).toEqual([0, 0, sim.ents[i]!.dir, "set"]);
        });
      }
  });
  it("nobody jumps inside a shot, stands in another man, or runs faster than a man can", () => {
    for (const [side, home] of [["o", true], ["o", false], ["d", true], ["d", false]] as const)
      for (const [n, shot] of footballShow(down(), side, home).entries()) {
        const mine = shot.view.ents.filter((e) => e.side === side);
        let was: [number, number][] | null = null;
        for (let t = 0; t < shot.T; t += DT) {
          shot.step(t);
          const now = shot.view.ents.map((e) => [e.x, e.y] as [number, number]);
          if (was) now.forEach(([x, y], i) => expect(Math.hypot(x - was![i]![0], y - was![i]![1]) / DT).toBeLessThan(9.5));
          was = now;
          if (shot.cam(0)) for (const a of mine) for (const b of mine) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(n ? 1.3 : 2);
        }
        for (const e of shot.view.ents) expect(Number.isFinite(e.x + e.y + e.dir)).toBe(true);
      }
  });
});
