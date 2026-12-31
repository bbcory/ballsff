import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { NbaPack } from "@/lib/rebuild/nba/pack";
import { HoopSim, toPlayer, type Ent } from "@/lib/rebuild/nba/play/sim";
import { circles } from "@/lib/rebuild/nba/play/glass";
import { canGlass } from "@/lib/rebuild/nba/play/stunts";
import { defends, glassTime, LESSON, lessonFor, lessonOf, sayOf, STAYS, TEACH, goldSteal } from "./teach";
import { actFor, canMove, canScreen, coming, cutWay, finishing, glassSoon, manAt, moveFor, REACH, roleOf, SLIDE, slideOver, tooSoon, walled } from "./thumb";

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
      return a?.k === "move" ? `${a.kind} ${a.rim ? "rim" : (a.way ?? "stick")}` : a?.k;
    };
    for (const d of s.side(1)) [d.x, d.y] = [2, 45];
    expect([kind("left"), kind("right"), kind("up"), kind("down"), kind("spin")]).toEqual(["cross -1,0", "cross 1,0", "burst rim", "back 0,1", "spin stick"]);
    s.dribble(0, "cross", 1);
    me.since2 = 10;
    expect(kind("left")).toBe("between -1,0");
    expect(kind("up")).toBe("burst rim");
  });
  it("up is one thing, attack: round a man who is in the way, straight at the basket when nobody is; the MOVE button's flicks are the same", () => {
    const s = game();
    const me = s.ents[s.ctrl[0]]!;
    const d = s.ents[me.man]!;
    [me.x, me.y, me.vx, me.vy, me.since2] = [25, 28, 0, 0, 999];
    [d.x, d.y, d.stun] = [25, 25, 0];
    expect(walled(s, me)).toBe(true);
    expect(moveFor("up", s, me)).toMatchObject({ kind: "spin", rim: true });
    // Beside him, behind him, further off or on his heels already: there is room.
    for (const [x, y, stun] of [[25, 31, 0], [25, 20, 0], [28.5, 28, 0], [25, 25, 20]] as const) {
      [d.x, d.y, d.stun] = [x, y, stun];
      expect(moveFor("up", s, me)).toMatchObject({ kind: "burst", rim: true });
    }
    expect(moveFor("up", s, me)).toEqual(actFor("up", "ball", s, me, at, ...far));
  });
  it("a tap throws to the man under it, with room to miss by a thumb; a tap on nobody goes where the stick points", () => {
    const s = game();
    const me = s.ents[s.ctrl[0]]!;
    const mate = s.side(0).find((m) => m !== me)!;
    const [x, y] = at(mate);
    // (Everybody else out of the way.)
    for (const m of s.side(0)) if (m !== mate) [m.x, m.y] = [m.x + 90, m.y];
    expect(actFor("tap", "ball", s, me, at, x + 40, y - 40)).toEqual({ k: "pass", to: mate.i });
    expect(actFor("tap", "ball", s, me, at, x + REACH.pass - 4, y)).toEqual({ k: "pass", to: mate.i });
    expect(actFor("tap", "ball", s, me, at, x + REACH.pass + 2, y)).toEqual({ k: "pass", to: -1 });
    expect(manAt(s.side(0), () => null, x, y, 99)).toBeNull();
  });
  it("all alone on his way in any swipe is his finish, and a circle is the throw off the glass", () => {
    const s = new HoopSim({ seed: 7, off: five(1), def: five(2), mode: "half", human: [true, false], arcade: { stunts: true } });
    for (let i = 0; i < 900 && !(s.phase === "live" && s.ball.state === "held"); i++) s.step();
    const me = s.ents[s.ctrl[0]]!;
    for (const d of s.side(1)) [d.x, d.y] = [2, 45];
    [me.x, me.y, me.vx, me.vy, me.act] = [25, 17, 0, -16, "idle"];
    me.pl = { ...me.pl, a: { ...me.pl.a, ath: 90, hnd: 85 } };
    expect((["up", "left", "right", "down", "spin"] as const).map((w) => actFor(w, "ball", s, me, at, ...far)?.k ?? null)).toEqual(["finish", "finish", "finish", "finish", "move"]);
    // He gets there, goes up, and it is let go in time: the presses are SHOOT's own, so they replay.
    s.stick(0, 0, -1);
    let [since, down, did] = [s.n, false, ""];
    for (let i = 0; i < 160; i++) {
      const go = finishing(s, me, since, down);
      if (go === "up") s.shootDown(0), (down = true), (since = s.n), (did += "up ");
      if (go === "go") s.shootUp(0), (did += "go");
      if (go === "go" || !go) break;
      s.step();
    }
    expect(did.trim()).toMatch(/^up( go)?$/);
    for (let i = 0; i < 60; i++) s.step();
    const rel = s.events.find((e) => e.k === "release");
    expect(rel && "kind" in rel ? rel.kind : "").not.toBe("jumper");

  });
  it("a circle a little early on his way in is kept for the throw off the glass; and Park tells him so once, when they are on fire", () => {
    const s = new HoopSim({ seed: 7, off: five(1), def: five(2), mode: "half", human: [true, false], arcade: { stunts: true } });
    for (let i = 0; i < 900 && !(s.phase === "live" && s.ball.state === "held"); i++) s.step();
    const me = s.ents[s.ctrl[0]]!;
    for (const d of s.side(1)) [d.x, d.y] = [2, 45];
    [me.x, me.y, me.vx, me.vy, me.act] = [25, 30, 0, -16, "idle"];
    expect(glassSoon(s, me)).toBe(true);
    s.side(1)[0]!.x = 25;
    s.side(1)[0]!.y = 12;
    expect(glassSoon(s, me)).toBe(false);
    s.side(1)[0]!.y = 45;
    expect(glassTime(s, me, {})).toBe(false);
    Object.assign(s, { park: {} });
    expect(glassTime(s, me, {})).toBe(false);
    s.arc!.fire[me.team] = s.n + 600;
    expect(glassTime(s, me, {})).toBe(true);
    // A defender under the rim: no throw in the arcade game, but there is in Park, on fire. Only for the circle; a crossover stays one.
    [me.y, me.vy] = [21, -16];
    [s.side(1)[0]!.x, s.side(1)[0]!.y] = [25, 7];
    me.pl = { ...me.pl, a: { ...me.pl.a, ath: 88, hnd: 85 } };
    expect([canGlass(s, me), circles(s, me)]).toEqual([false, true]);
    expect(actFor("left", "ball", s, me, at, ...far)).toMatchObject({ k: "move", kind: "behind" });
    s.arc!.fire[me.team] = -1;
    expect(circles(s, me)).toBe(false);
    s.arc!.fire[me.team] = s.n + 600;
    expect([glassTime(s, me, { glass: 1 }), glassTime(s, me, { saw_glass: 3 })]).toEqual([false, false]);
  });
  it("no swipe does nothing: a loose ball is gone up for, and one before the catch waits for it", () => {
    const s = game();
    const me = s.ents[s.ctrl[0]]!;
    s.reb = true;
    for (const w of ["up", "left", "down", "spin"] as const) expect(actFor(w, "", s, me, at, ...far)).toEqual({ k: "board" });
    s.reb = false;
    expect(coming(s, me)).toBe(false);
    s.ball.state = "pass";
    s.ball.to = me.i;
    expect(coming(s, me)).toBe(true);
  });
  it("off the ball in a career game a tap calls for it and any swipe cuts; a screen is the button", () => {
    const s = game();
    const me = s.side(0).find((m) => m.i !== s.ctrl[0])!;
    expect(roleOf(s, me, true)).toBe("off");
    expect(roleOf(s, me, false)).toBe("");
    expect((["tap", "up", "left", "down"] as const).map((w) => actFor(w, "off", s, me, at, ...far)?.k)).toEqual(["call", "cut", "cut", "cut"]);
    expect(canScreen(s, me, "off")).toBe(true);
    expect(canScreen(s, me, "def")).toBe(false);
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
    expect(actFor("down", "def", s, me, at, ...far)).toEqual({ k: "slide", way: [0, 1] });
    expect(actFor("spin", "def", s, me, at, ...far)).toEqual({ k: "steal" });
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
  it("the SCREEN button is there with the ball only when somebody is near enough to set one, and not while he is", () => {
    const s = game();
    const me = s.ents[s.ctrl[0]]!;
    [me.x, me.y, me.act] = [25, 30, "idle"];
    expect(canScreen(s, me, "ball")).toBe(true);
    s.play = "pnr";
    expect(canScreen(s, me, "ball")).toBe(false);
    s.play = "motion";
    for (const m of s.side(0)) if (m !== me) [m.x, m.y] = [25, 70];
    expect(canScreen(s, me, "ball")).toBe(false);
  });
  it("teaches one thing at a time, when it is some use, until he has done it twice", () => {
    const s = game();
    const me = s.ents[s.ctrl[0]]!;
    const d = s.ents[me.man]!;
    [me.x, me.y, me.act, d.x, d.y] = [25, 28, "idle", 25, 24.5];
    // (His very first time with the ball in range, in a game of five: how SHOOT works, before anything else. Once he has shot, or made any move here, never.)
    // (Before even that, the stick; and on defense one line about defense, whatever attack lessons are left.)
    expect(lessonFor(s, me, "ball", {}, null)).toBe("walk");
    expect(sayOf("walk", false)).toBe("Slide here to move");
    expect(lessonFor(s, me, "def", { walk: 1 }, null)).toBe("wall");
    expect(lessonFor(s, me, "def", { walk: 1, wall: 1 }, null)).toBeNull();
    expect(lessonFor(s, me, "ball", { walk: 1 }, null)).toBe("shoot");
    expect(lessonFor(s, me, "ball", { shoot: 1 }, null)).toBe("attack");
    [me.x, me.y] = [25, 70];
    expect(lessonFor(s, me, "ball", {}, null)).not.toBe("shoot");
    [me.x, me.y] = [25, 28];
    expect(lessonFor(s, me, "ball", { attack: 1 }, null)).toBe("attack");
    // The pass comes second; nothing else until both are known, and the step back last.
    const mate = s.side(0).find((m) => m !== me)!;
    s.openness = () => 0.5;
    expect(lessonFor(s, me, "ball", { attack: TEACH.done }, mate)).toBe("pass");
    expect(lessonFor(s, me, "ball", { attack: 2 }, null)).toBeNull();
    expect(lessonFor(s, me, "ball", { attack: 2, pass: 2 }, null)).toBe("cross");
    expect(lessonFor(s, me, "ball", { attack: 2, pass: 2, cross: 2 }, null)).toBe("back");
    expect(lessonFor(s, me, "ball", { attack: 2, pass: 2, cross: 2, back: 2 }, null)).toBeNull();
    // Without the ball, and on defense, only after the first three.
    expect(lessonFor(s, mate, "off", { attack: 2, pass: 2 }, null)).toBeNull();
    expect(lessonFor(s, mate, "off", { attack: 2, pass: 2, cross: 2 }, null)).toBe("call");
    // Shown ten times and never done: he doesn't want it.
    expect(lessonFor(s, me, "ball", { saw_attack: TEACH.most }, mate)).toBe("pass");
    // Never with the ball in the air.
    s.ball.state = "pass";
    expect(lessonFor(s, me, "ball", {}, mate)).toBeNull();
    s.ball.state = "held";
    s.phase = "ft";
    expect(lessonFor(s, me, "ball", {}, null)).toBeNull();
    for (const [k, l] of Object.entries(LESSON)) expect(l.say.split(" ").length).toBeLessThanOrEqual(STAYS.includes(k as never) ? 8 : k === "guard" || k === "take" ? 6 : k === "wall" ? 11 : 4);
  });
  it("one on one: how he walks, how he shoots, then the rest, and nothing waits for a pass nobody can throw", () => {
    const s = game();
    const me = s.ents[s.ctrl[0]]!;
    const d = s.ents[me.man]!;
    [me.x, me.y, me.act, d.x, d.y] = [25, 28, "idle", 25, 24.5];
    Object.defineProperty(s, "ents", { value: Object.assign([...s.ents].slice(0, 2), { [me.i]: me, [d.i]: d }) });
    (s.ents as { length: number }).length = 2;
    if (!s.ents[me.man]) Object.assign(me, { man: s.ents.findIndex((e) => e && e !== me) });
    expect(lessonFor(s, me, "ball", {}, null)).toBe("walk");
    expect(lessonFor(s, me, "def", {}, null)).toBe("walk");
    expect(lessonFor(s, me, "ball", { walk: 1 }, null)).toBe("shoot");
    // On defense it isn't said how to shoot, and nothing else before he knows.
    expect(lessonFor(s, me, "def", { walk: 1 }, null)).toBeNull();
    expect(lessonFor(s, me, "ball", { walk: 1, shoot: 1 }, null)).toBe("attack");
    expect(lessonFor(s, me, "ball", { walk: 1, shoot: 1, attack: 2, cross: 2 }, null)).not.toBe("pass");
  });
  it("Park with teammates: walking and shooting come first there too; the full-court game only says how to shoot, once", () => {
    const s = game();
    const me = s.ents[s.ctrl[0]]!;
    [me.x, me.y, me.act] = [25, 28, "idle"];
    // (The full-court game says the stick and then how SHOOT works, once, to somebody who has never played here.)
    expect(lessonFor(s, me, "ball", { walk: 1 }, null)).toBe("shoot");
    expect(lessonFor(s, me, "ball", { shoot: 1 }, null)).toBe("attack");
    Object.assign(s, { park: { clear: true, check: null } });
    expect(lessonFor(s, me, "ball", {}, null)).toBe("walk");
    expect(lessonFor(s, me, "ball", { walk: 1 }, null)).toBe("shoot");
    expect(lessonFor(s, me, "ball", { walk: 1, shoot: 1 }, null)).toBe("attack");
  });
  it("his very first game: the stick, then SHOOT, and nothing else until he has done both", () => {
    const s = game();
    const me = s.ents[s.ctrl[0]]!;
    [me.x, me.y, me.act] = [25, 28, "idle"];
    expect(lessonFor(s, me, "ball", {}, null, true)).toBe("walk");
    expect(lessonFor(s, me, "def", { walk: 1 }, null, true)).toBeNull();
    expect(lessonFor(s, me, "ball", { walk: 1, attack: 1 }, null, true)).toBe("shoot");
    expect(lessonFor(s, me, "ball", { walk: 1, shoot: 1 }, null, true)).toBe("attack");
  });
  it("Park, the first time he defends: stay in front of the man with the ball, once; then when STEAL gets it", () => {
    const s = game([false, true]);
    const h = s.ents[s.ball.holder]!;
    const me = s.ents[h.man]!;
    [me.x, me.y, h.act] = [h.x, h.y - 3, "idle"];
    expect(lessonFor(s, me, "def", { walk: 1 }, null)).toBe("wall");
    expect(lessonFor(s, me, "def", { walk: 1, wall: 1 }, null)).toBeNull();
    Object.assign(s, { park: { clear: true, check: null } });
    const other = s.ents.find((e) => e.side === me.side && e !== me)!;
    expect(lessonFor(s, other, "def", { walk: 1 }, null)).toBeNull();
    expect(lessonFor(s, me, "def", { walk: 1 }, null)).toBe("guard");
    // (Who has long been defending is told nothing.)
    for (const l of [{ steal: 12 }, { steal: 7, block: 5 }, { stay: 2 }]) expect([defends(l), lessonFor(s, me, "def", { walk: 1, ...l }, null)]).toEqual([true, null]);
    expect([defends({}), defends({ guard: 1, steal: 3 }), defends({ take: 1 }), defends({ saw_take: 3 })]).toEqual([false, false, true, true]);
    // Then what to watch for, near him, until he has seen it or three times.
    expect(lessonFor(s, me, "def", { walk: 1, guard: 1 }, null)).toBe("take");
    for (const l of [{ take: 1 }, { saw_take: 3 }]) expect(lessonFor(s, me, "def", { walk: 1, guard: 1, ...l }, null)).toBeNull();
    me.y = h.y - 12;
    expect(lessonFor(s, me, "def", { walk: 1, guard: 1 }, null)).toBeNull();
    // One word for one thing, in Park only.
    expect([sayOf("stay", true), sayOf("stay", false), sayOf("guard", true)]).toEqual(["Swipe: cut him off", "Swipe: stay in front", "Drag: stay in front of him"]);
    // (He has picked it up, shut down: gold for a moment.)
    me.y = h.y - 3;
    expect(goldSteal(s, me)).toBe(false);
    Object.assign(h, { lock: 20 });
    s.arc!.safe.e = -1;
    s.arc!.tell = null;
    expect(goldSteal(s, me)).toBe(true);
    // (And the later "Tap: steal" isn't said in Park at all.)
    expect(lessonFor(s, me, "def", { walk: 1, shoot: 1, attack: 2, pass: 2, cross: 2, take: 1, stay: 2, block: 2 }, null)).toBeNull();
  });
  it("counts what he did as the lesson it was", () => {
    expect(lessonOf({ k: "move", kind: "spin", way: null, rim: true }, "ball")).toBe("attack");
    expect(lessonOf({ k: "move", kind: "behind", way: [1, 0] }, "ball")).toBe("cross");
    expect(lessonOf({ k: "move", kind: "spin", way: null }, "ball")).toBeNull();
    expect([lessonOf({ k: "slide", way: [1, 0] }, "def"), lessonOf({ k: "jump" }, "def"), lessonOf({ k: "steal" }, "def")]).toEqual(["stay", "block", "steal"]);
  });
});

describe("no press is thrown away", () => {
  it("knows exactly when the game takes the next move, so that a swipe made too soon can be kept until then", () => {
    let kept = 0;
    for (const first of ["right", "up", "down"] as const)
      for (const w of ["left", "right", "up", "down"] as const)
        for (let wait = 1; wait < 60; wait += 3) {
          const s = game();
          const me = s.ents[s.ctrl[0]]!;
          for (const d of s.side(1)) [d.x, d.y] = [2, 45];
          const a = moveFor(first, s, me);
          if (a.k !== "move") continue;
          s.stick(0, 0.8, -0.3);
          s.dribble(0, a.kind, 1);
          for (let k = 0; k < wait; k++) s.step();
          if (s.ball.holder !== me.i || me.act !== "idle") continue;
          const b = moveFor(w, s, me);
          if (b.k !== "move") continue;
          const can = canMove(s, me, b.kind);
          if (!can) kept++;
          const n = s.events.length;
          s.dribble(0, b.kind, 1);
          expect([first, w, wait, s.events.slice(n).some((e) => e.k === "move" && e.e === me.i)]).toEqual([first, w, wait, can]);
        }
    expect(kept).toBeGreaterThan(30);
  });
  it("two people against each other: every move goes out as it is made (there it can turn the last one into another)", () => {
    const s = game([true, true]);
    const me = s.ents[s.ctrl[0]]!;
    me.mv = 9;
    me.cd = 40;
    expect(canMove(s, me, "cross")).toBe(true);
    expect(canMove(game(), Object.assign({}, me), "cross")).toBe(false);
  });
  it("SHOOT with the ball still on its way to him waits for it; not for a lob, and not between two phones", () => {
    const of = (human: [boolean, boolean], lob: boolean) => {
      const s = game(human);
      const me = s.ents[s.ctrl[0]]!;
      Object.assign(s.ball, { state: "pass", to: me.i, holder: -1, lob });
      return tooSoon(s, me);
    };
    expect([of([true, false], false), of([true, false], true), of([true, true], false)]).toEqual([true, false, false]);
  });
});
