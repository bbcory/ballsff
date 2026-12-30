import { describe, expect, it } from "vitest";
import { AIM, PlayLooks, ROAR, TEETH, WHAT } from "./play-faces";
import { GRIN, JAW, WINCE } from "./scene-faces";
import type { Ev } from "@/lib/rebuild/nba/play/sim";

const man = (i: number, o: object = {}) => ({ i, side: 0, team: 0, shot: null, jump: 0, down: null, ...o }) as never;
const ev = (e: object) => e as Ev;

describe("faces while they play", () => {
  it("teeth on the way up, a roar after, his own face again two seconds later", () => {
    const p = new PlayLooks();
    expect(p.of(man(1, { shot: { kind: "dunk" } }), 90)).toBe(TEETH);
    p.hears(ev({ k: "make", n: 100, e: 1, pts: 2, kind: "dunk", under: 6 }));
    expect(p.of(man(1), 110)).toBe(ROAR);
    expect(p.of(man(6), 110)).toBe(WINCE);
    expect([p.roars(1, 110), p.roars(6, 110), p.roars(1, 230)]).toEqual([true, false, false]);
    expect(p.of(man(1), 230)).toBeNull();
    expect(p.of(man(3), 110)).toBeNull();
  });
  it("a block: he roars, the other can't believe it", () => {
    const p = new PlayLooks();
    p.hears(ev({ k: "block", n: 50, e: 2, by: 7 }));
    expect(p.of(man(7), 60)).toBe(ROAR);
    expect(p.of(man(2, { shot: { kind: "layup" } }), 60)).toBe(WHAT);
  });
  it("a foul with the basket is a roar, without it it hurts", () => {
    const p = new PlayLooks();
    p.hears(ev({ k: "foul", n: 50, on: 2, by: 7, shots: 2 }));
    expect(p.of(man(2), 60)).toBe(WINCE);
    p.hears(ev({ k: "foul", n: 500, on: 2, by: 7, shots: 1 }));
    expect(p.of(man(2), 510)).toBe(ROAR);
    expect(p.of(man(7), 510)).toBe(WHAT);
    expect(p.of(man(2, { shot: { kind: "ft" } }), 510)).toBe(AIM);
  });
  it("a small thing never takes a big one off his face, and a shot goes before a grin", () => {
    const p = new PlayLooks();
    p.hears(ev({ k: "block", n: 50, e: 2, by: 7 }));
    p.hears(ev({ k: "steal", n: 60, e: 2, by: 7, how: "strip" }));
    expect(p.of(man(7), 70)).toBe(ROAR);
    p.hears(ev({ k: "make", n: 300, e: 3, pts: 3, kind: "jumper" }));
    expect(p.of(man(3), 310)).toBe(GRIN);
    expect(p.of(man(3, { shot: { kind: "jumper" } }), 310)).toBe(AIM);
    expect(p.of(man(4, { jump: 3 }), 310)).toBe(JAW);
  });
});
