import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { autoDepth, lineupFrom } from "../depth";
import type { RebuildPack } from "../pack";
import { newSave, rosterOf } from "../season";
import { ALL_PLAYS, FIELD_W, MID } from "./design";
import { atBreak, atGuard, atLine, DUEL, GUARD, opensTo, stands, theBall, theCatch, type Lean } from "./duel";
import { PlaySim } from "./sim";

const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack, 6, 0, 3);
const L = [6, 20].map((t) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t)));
const me = L[0]!.WR[1]!;
const make = (n: number, on = true) => new PlaySim({ off: L[0]!, def: L[1]!, play: ALL_PLAYS.filter((p) => p.kind === "pass" && p.routes.WR2)[n % 9]!, look: (["man", "zone", "deep", "blitz"] as const)[n % 4]!, los: 30, rng: makeRng(n), arcade: { o: 0, d: 0 }, ...(on ? { oneOnOne: { me: me.id, seen: [] } } : {}) });

describe("receiver against corner: the rules", () => {
  it("at the line, away from where he stands wins, into him is held up, and in time is better than late", () => {
    expect(atLine({ side: 1, up: true }, "left", 0.2, 0)).toEqual({ says: "by", grade: 2 });
    expect(atLine({ side: 1, up: true }, "left", 0.7, 0)).toEqual({ says: "by", grade: 1 });
    expect(atLine({ side: 1, up: true }, "right", 0.2, 0).says).toBe("jammed");
    expect(atLine({ side: 0, up: true }, "left", 0.5, 0.52)).toEqual({ says: "by", grade: 2 });
    expect(atLine({ side: 0, up: true }, "left", 0.2, 0.52).says).toBe("jammed");
  });
  it("a break away from his hips wins, into them never does, and one nobody can have seen is worth the least", () => {
    expect(atBreak("left", 1, 0.3, true)).toMatchObject({ says: "open", grade: 2 });
    expect(atBreak("right", 1, 0.3, true).says).toBe("covered");
    expect(atBreak("left", 0, 1, true).says).toBe("step");
    expect(atBreak("left", 1, 0.05, true).grade).toBe(0);
    expect(atBreak("left", 1, 0.3, true).beat).toBeGreaterThan(atBreak("left", 1, 2, true).beat);
  });
  it("the same break twice and he is waiting for it", () => {
    for (const roll of [0.1, 0.5, 0.95]) expect(opensTo({ side: -1, up: true }, [1, 1], roll)).toBe(1);
  });
  it("read right and in time it is a catch whatever the dice say; doing nothing with him on your back is not", () => {
    for (const roll of [0.001, 0.999]) {
      expect(theCatch(me, 4, false, 0, 1, roll).got).toBe(true);
      expect(theCatch(me, 1.5, false, 0, 2, roll).got).toBe(true);
      expect(theCatch(me, 0.4, false, 1, 2, roll).got).toBe(true);
      expect(theCatch(me, 3, true, 3, 2, roll).got).toBe(true);
    }
    expect(theCatch(me, 0.4, false, 0, 0, 0.6).got).toBe(false);
    expect(theCatch(me, 3, true, 0, 2, 0.6).got).toBe(false);
  });
});

describe("receiver against corner: in a down", () => {
  it("he is out wide with one man on him, whatever they play", () => {
    for (let n = 0; n < 24; n++) {
      const s = make(n), oo = s.oo!;
      expect(oo.me).toBe(me.id);
      expect(Math.abs(s.byId.get(me.id)!.x - MID)).toBeGreaterThan(8);
      expect(s.byId.get(oo.foe)!.man).toBe(me.id);
      expect(s.ents.filter((e) => e.x < 0 || e.x > FIELD_W)).toEqual([]);
    }
  });
  it("only a flick changes anything, too soon he trips, and the corner loses the time the rules say", () => {
    const s = make(4);
    s.snap();
    while (!s.oo!.line && s.t < 1) (s.t > 0.25 && s.oo!.stance.side && s.flick(s.oo!.stance.side === 1 ? "left" : "right"), s.step());
    for (let i = 0; i < 200 && !(s.oo!.hips && s.t - s.oo!.since > 0.2 && s.t - s.oo!.line!.at > 0.3); i++) s.step();
    const foe = s.byId.get(s.oo!.foe)!;
    s.flick(s.oo!.hips === 1 ? "left" : "right");
    expect(s.oo!.last!.says).toBe("open");
    expect(foe.beat).toBeGreaterThan(DUEL.turned[0]);
    s.step();
    s.flick("left");
    expect(s.oo!.last!.says).toBe("trip");
  });
  it("without it there is none of it, and the same flicks give the same down again", () => {
    expect(make(3, false).oo).toBeNull();
    const run = () => {
      const s = make(7);
      s.snap();
      for (let i = 0; i < 500 && !s.result; i++) (i % 40 === 20 && s.flick(i % 80 === 20 ? "left" : "right"), i === 150 && s.throwTo(me.id, 0.2), s.step());
      return JSON.stringify([s.t, s.result, s.ents.map((e) => [e.x, e.y])]);
    };
    expect(run()).toBe(run());
  });
});

describe("the corner's side", () => {
  const cb = L[1]!.CB[0]!, lean = (real: boolean): Lean => ({ way: 1, real, at: 1, sinks: 1.2, goes: 1.5, answered: false });
  const guard = (n: number) => new PlaySim({ off: L[0]!, def: L[1]!, play: ALL_PLAYS.filter((p) => p.kind === "pass" && p.routes.WR1 && (!p.form || p.form === "spread"))[n % 9]!, look: "man", los: 40, rng: makeRng(n + 1), arcade: { o: 0, d: 0 }, oneOnOne: { me: cb.id, seen: [], guard: true } });
  it("with him on a real break is in his pocket, on a fake he has bitten, at nothing he is jumpy", () => {
    expect(atGuard(1, lean(true), 1.3)).toEqual({ says: "read", grade: 2 });
    expect(atGuard(1, lean(true), 1.5 + GUARD.after / 2)).toEqual({ says: "read", grade: 1 });
    expect(atGuard(-1, lean(true), 1.3).says).toBe("wrong");
    expect(atGuard(1, lean(false), 1.3).says).toBe("bit");
    expect(atGuard(1, null, 1.3).says).toBe("jumpy");
  });
  it("on him and in time, the ball is his whatever the dice say; beaten or not in time, it isn't", () => {
    for (const roll of [0.001, 0.999]) {
      expect(theBall(cb, 0.5, 0, 2, roll)).toBe("swat");
      expect(theBall(cb, 0.5, 1, 2, roll)).toBe("pick");
      expect(theBall(cb, 0.5, 2, 2, roll)).toBe("hit");
      expect(theBall(cb, 4, 0, 2, roll)).toBe("caught");
      expect(theBall(cb, 0.5, 0, 0, roll)).toBe("caught");
    }
  });
  it("he picks his side before the snap and keeps it; once the ball is snapped it is too late", () => {
    const s = guard(3);
    expect(s.oo?.guard).toBe(true);
    for (const [f, side, up] of [["left", -1, true], ["right", 1, true], ["up", 0, true], ["down", 0, false]] as const) {
      expect(s.shade(f)).toBe(true);
      expect(s.oo!.stance).toEqual({ side, up });
    }
    s.shade("left");
    s.snap();
    expect(s.shade("right")).toBe(false);
    expect(s.oo!.stance.side).toBe(-1);
  });
  it("his hands the way the man goes, as he goes, hold him up; the other way he is by", () => {
    for (const right of [true, false]) {
      const s = guard(5);
      s.shade("up");
      s.snap();
      while (s.t < s.oo!.off.at - GUARD.contact) s.step();
      s.answer((s.oo!.off.way < 0) === right ? "left" : "right");
      expect(s.oo!.said?.k).toBe(right ? "held" : "beaten");
    }
  });
});

describe("no two downs alike", () => {
  it("both sides as often, and never the same picture three times running", () => {
    const rng = makeRng(9), seen: string[] = [];
    let stood: ReturnType<typeof stands>[] = [];
    for (let i = 0; i < 4000; i++) {
      const s = stands(0.66, stood, rng.next());
      stood = [s, ...stood].slice(0, 3);
      seen.push(s.up ? String(s.side) : "off");
    }
    const n = (k: string) => seen.filter((x) => x === k).length;
    expect(Math.abs(n("-1") - n("1"))).toBeLessThan(200);
    for (const k of ["-1", "1", "0", "off"]) expect(n(k)).toBeGreaterThan(600);
    expect(seen.some((k, i) => i > 1 && k === seen[i - 1] && k === seen[i - 2])).toBe(false);
  });
});
