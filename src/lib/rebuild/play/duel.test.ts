import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { autoDepth, lineupFrom } from "../depth";
import type { RebuildPack } from "../pack";
import { newSave, rosterOf } from "../season";
import { ALL_PLAYS, FIELD_W, MID } from "./design";
import { atBreak, atLine, DUEL, opensTo, theCatch } from "./duel";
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
