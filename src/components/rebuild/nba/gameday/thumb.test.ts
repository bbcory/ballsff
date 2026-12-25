import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { NbaPack } from "@/lib/rebuild/nba/pack";
import { HoopSim, toPlayer, type Ent } from "@/lib/rebuild/nba/play/sim";
import { SWIPE, SwipeReader } from "../../gameday/swipe";
import { actFor, cutWay, HINT, HOLD, HOLD_HINT, holds, manAt, REACH, roleOf, SLIDE, slideOver } from "./thumb";

const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")) as NbaPack;
const five = (t: number) => pack.players.filter((p) => p.t === t && p.r !== "tw" && !p.out).sort((a, b) => b.mpg - a.mpg).slice(0, 5).map(toPlayer);
const game = (human: [boolean, boolean] = [true, false], seed = 7) => {
  const s = new HoopSim({ seed, off: five(1), def: five(2), mode: "half", human, arcade: {} });
  for (let i = 0; i < 900 && !(s.phase === "live" && s.ball.state === "held"); i++) s.step();
  return s;
};
/** A flat screen: a foot is ten pixels, the basket at the top. */
const at = (e: Ent): [number, number] => [e.x * 10, e.y * 10];
const far: [number, number] = [2000, 2000];

describe("basketball's right thumb", () => {
  it("each swipe is its own dribble move, and the same one again is the next in a string", () => {
    const s = game();
    const me = s.ents[s.ctrl[0]]!;
    expect(roleOf(s, me, false)).toBe("ball");
    [me.vx, me.vy, me.since2] = [0, 0, 999];
    const kind = (w: "left" | "right" | "up" | "down" | "spin") => {
      const a = actFor(w, "ball", s, me, at, ...far);
      return a?.k === "move" ? `${a.kind} ${a.way ?? "stick"}` : a?.k;
    };
    expect([kind("left"), kind("right"), kind("up"), kind("down"), kind("spin")]).toEqual(["cross -1,0", "cross 1,0", "burst 0,-1", "back 0,1", "spin stick"]);
    s.dribble(0, "cross", 1);
    me.since2 = 10;
    expect(kind("left")).toBe("between -1,0");
    expect(kind("up")).toBe("burst 0,-1");
  });
  it("a tap throws to the man under it, with room to miss by a thumb; a tap on nobody goes where the stick points", () => {
    const s = game();
    const me = s.ents[s.ctrl[0]]!;
    const mate = s.side(0).find((m) => m !== me)!;
    const [x, y] = at(mate);
    // (Everybody else out of the way.)
    for (const m of s.side(0)) if (m !== mate) [m.x, m.y] = [m.x + 90, m.y];
    expect(actFor("tap", "ball", s, me, at, x + 40, y - 40)).toEqual({ k: "pass", to: mate.i });
    expect(actFor("tap", "ball", s, me, at, x + REACH.pass + 2, y)).toEqual({ k: "pass", to: -1 });
    expect(manAt(s.side(0), () => null, x, y, 99)).toBeNull();
  });
  it("all alone on his way in only a circle does anything: it is the throw off the glass", () => {
    const s = new HoopSim({ seed: 7, off: five(1), def: five(2), mode: "half", human: [true, false], arcade: { stunts: true } });
    for (let i = 0; i < 900 && !(s.phase === "live" && s.ball.state === "held"); i++) s.step();
    const me = s.ents[s.ctrl[0]]!;
    for (const d of s.side(1)) [d.x, d.y] = [2, 45];
    [me.x, me.y, me.vx, me.vy, me.act] = [25, 17, 0, -16, "idle"];
    me.pl = { ...me.pl, a: { ...me.pl.a, ath: 90, hnd: 85 } };
    expect((["up", "left", "right", "down", "spin"] as const).map((w) => actFor(w, "ball", s, me, at, ...far)?.k ?? null)).toEqual([null, null, null, null, "move"]);
  });
  it("off the ball in a career game the same places call, cut and screen", () => {
    const s = game();
    const me = s.side(0).find((m) => m.i !== s.ctrl[0])!;
    expect(roleOf(s, me, true)).toBe("off");
    expect(roleOf(s, me, false)).toBe("");
    expect((["tap", "up", "left", "down"] as const).map((w) => actFor(w, "off", s, me, at, ...far)?.k)).toEqual(["call", "cut", "cut", "screen"]);
  });
  it("a cut runs to the rim by itself until he is there, the ball finds him, or the other thumb takes over", () => {
    const s = game();
    const me = s.side(0).find((m) => m.i !== s.ball.holder)!;
    [me.x, me.y, me.cut] = [10, 25, 1];
    const w = cutWay(s, me, s.n - 30, false)!;
    expect(w[0]).toBeGreaterThan(0);
    expect(w[1]).toBeLessThan(0);
    expect(Math.hypot(...w)).toBeCloseTo(1);
    expect(cutWay(s, me, s.n - 30, true)).toBeNull();
    expect(cutWay(s, { ...me, cut: 0 }, s.n, false)).not.toBeNull();
    expect(cutWay(s, { ...me, cut: 0 }, s.n - 30, false)).toBeNull();
    expect(cutWay(s, s.ents[s.ball.holder]!, s.n, false)).toBeNull();
    expect(cutWay(s, { ...me, x: 25, y: 6 }, s.n - 30, false)).toBeNull();
  });
  it("on defense: sideways slides him, a tap reaches, up jumps, and a man is only taken over by a tap right on him away from the ball", () => {
    const s = game([false, true]);
    const me = s.ents[s.ctrl[1]]!;
    const h = s.handler()!;
    const other = s.side(1).find((m) => m !== me)!;
    [other.x, other.y] = [h.x + 30, h.y + 30];
    const [x, y] = at(other);
    expect(actFor("left", "def", s, me, at, ...far)).toEqual({ k: "slide", way: [-1, 0] });
    expect(actFor("up", "def", s, me, at, ...far)).toEqual({ k: "jump" });
    expect(actFor("down", "def", s, me, at, ...far)).toBeNull();
    expect(actFor("spin", "def", s, me, at, ...far)).toBeNull();
    expect(actFor("tap", "def", s, me, at, ...far)).toEqual({ k: "steal" });
    expect(actFor("tap", "def", s, me, at, x + 5, y)).toEqual({ k: "take", i: other.i });
    expect(actFor("tap", "def", s, me, at, x + 5, y, true)).toEqual({ k: "steal" });
    // With him on the move, a swipe goes just the way the thumb did, up as well: a jump would be no answer to that.
    [me.x, me.y, me.man, h.man] = [h.x, h.y - 3, h.i, me.i];
    s.arc!.tell = { k: "move", e: h.i, to: -1, dx: 0.7, dy: -0.7, move: "burst", t: 20, T: 36, fake: false, n: s.n } as never;
    expect(actFor("up", "def", s, me, at, ...far, false, [30, -40])).toEqual({ k: "slide", way: [0.6, -0.8] });
    expect(actFor("tap", "def", s, me, at, ...far, false, [0, 0])).toEqual({ k: "steal" });
    s.arc!.tell = null;
    expect(actFor("up", "def", s, me, at, ...far, false, [30, -40])).toEqual({ k: "jump" });
    [other.x, other.y] = [h.x + 2, h.y];
    expect(actFor("tap", "def", s, me, at, ...at(other))).toEqual({ k: "steal" });
  });
  it("a sideways swipe on defense holds until the move it answers is over, and never longer than the most", () => {
    const s = game([false, true]);
    const n = s.n;
    const later = (steps: number, moving: boolean) => {
      const tell = moving ? { k: "move" as const } : null;
      return slideOver({ n: n + steps, arc: { tell } } as unknown as HoopSim, n);
    };
    expect([later(5, false), later(SLIDE.least, false), later(SLIDE.least, true), later(SLIDE.most - 1, true), later(SLIDE.most, true)]).toEqual([false, true, false, false, true]);
  });
  it("held still it is a screen for him, in career, on offense, and it can't be a tap as well", () => {
    expect([holds("ball", true), holds("off", true), holds("def", true), holds("ball", false)]).toEqual([true, true, false, false]);
    expect(HOLD.ms).toBeGreaterThan(SWIPE.tapMs);
    const r = new SwipeReader(0, 100, 100);
    expect(r.up(HOLD.ms, 101, 100)).toBeNull();
    expect(HOLD_HINT.length).toBeLessThan(40);
  });
  it("the hints are short", () => {
    for (const l of Object.values(HINT).flat()) expect(l.length).toBeLessThan(42);
  });
});
