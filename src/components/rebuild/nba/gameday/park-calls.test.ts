import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { ParkGame } from "@/lib/park/game/game";
import { testSquad } from "@/lib/park/game/teams";
import { ParkThumb } from "@/lib/park/game/thumbs";
import type { Ev } from "@/lib/rebuild/nba/play/sim";
import { mateCall, parkCall, type Whose } from "./park-calls";

const who: Whose = { me: 0, ours: true, solo: false, team: 0, name: (i) => `MAN${i}` };
const says = (ev: object, w: Partial<Whose> = {}) => parkCall({ n: 1, ...ev } as Ev, { ...who, ...w })?.text ?? null;

describe("Park's big words: whose is it?", () => {
  it("what somebody else does is not said, so nobody takes it for his own", () => {
    const [a, b] = [2, 4];
    for (const ev of [
      { k: "dive", e: a, ok: false }, { k: "dive", e: a, ok: true }, { k: "steal", e: a, by: b, how: "strip" }, { k: "block", e: a, by: b }, { k: "release", e: a, perfect: true }, { k: "make", e: a, oop: true }, { k: "make", e: a, call: "over", under: b },
      { k: "down", e: a, by: b, how: "ankles" }, { k: "lob", e: a, by: b, how: "tipped" }, { k: "wall", e: a, by: b }, { k: "tip", e: a, by: b }, { k: "reb", e: a, off: true }, { k: "move", e: a, timed: true, beat: 30 }, { k: "ft", e: a, made: true },
    ]) expect([ev.k, says(ev)]).toEqual([ev.k, null]);
  });
  it("tells doing from being done to", () => {
    expect([says({ k: "steal", by: 0, e: 4, how: "pass" }), says({ k: "steal", by: 4, e: 0, how: "pass" })]).toEqual(["YOU STOLE THE PASS", "HE STOLE YOUR PASS"]);
    expect([says({ k: "block", by: 0, e: 4 }), says({ k: "block", by: 4, e: 0 })]).toEqual(["BLOCKED HIM", "HE BLOCKED YOU"]);
    expect([says({ k: "down", by: 0, e: 4, how: "ankles" }), says({ k: "down", by: 4, e: 0, how: "ankles" })]).toEqual(["BROKE MAN4'S ANKLES", "HE DROPPED YOU"]);
    expect([says({ k: "make", e: 0, call: "over", under: 4 }), says({ k: "make", e: 4, call: "over", under: 0 })]).toEqual(["POSTERIZED MAN4", "HE DUNKED ON YOU"]);
    expect([says({ k: "dive", e: 0, ok: true }), says({ k: "dive", e: 0, ok: false })]).toEqual(["YOU GOT IT", "YOU MISSED THE BALL"]);
  });
  it("a teammate's is said over him, nobody else's and never his own", () => {
    const over = (ev: object) => mateCall({ n: 1, ...ev } as Ev, who, (i) => (i < 3 ? 0 : 1));
    expect([over({ k: "steal", by: 2, e: 4, how: "strip" }), over({ k: "make", e: 1, kind: "dunk" }), over({ k: "block", by: 1, e: 5 })]).toEqual([{ who: 2, text: "Steal" }, { who: 1, text: "Dunk" }, { who: 1, text: "Block" }]);
    for (const ev of [{ k: "steal", by: 0, e: 4 }, { k: "steal", by: 4, e: 2 }, { k: "make", e: 4, kind: "dunk" }, { k: "make", e: 1, kind: "jumper" }, { k: "dive", e: 1, ok: false }]) expect(over(ev)).toBeNull();
  });
  it("after his first finger on the ball says that the next one makes it his, where that is the rule", () => {
    expect([says({ k: "tip", by: 0, e: 4, one: true }), says({ k: "tip", by: 0, e: 4 }), says({ k: "tip", by: 1, e: 4, one: true })]).toEqual(["TIP IT AGAIN, IT'S YOURS", "YOU TIPPED IT", null]);
  });
  it("out is one word, and at the check it says whose ball it is", () => {
    const ally = (i: number) => i < 3;
    expect([says({ k: "line", e: 4, to: 0 }), says({ k: "line", e: 0, to: 1 }), says({ k: "check", e: 1, by: 4, T: 60 }, { ally }), says({ k: "check", e: 4, by: 1, T: 60 }, { ally }), says({ k: "check", e: 1, by: 0, T: 60 }, { ally: (i) => i === 0, solo: true })]).toEqual(["OUT", "OUT", "YOUR BALL", "THEIR BALL", "HIS BALL"]);
  });
  it("writes Pops' ankles, not Pops's", () => {
    expect(says({ k: "down", by: 0, e: 4, how: "ankles" }, { name: () => "POPS" })).toBe("BROKE POPS' ANKLES");
  });
  it("what stops the game says whose it was, for both teams", () => {
    expect([says({ k: "clock" }), says({ k: "clock" }, { ours: false }), says({ k: "clock" }, { ours: false, solo: true })]).toEqual(["YOU RAN OUT OF TIME", "THEY RAN OUT OF TIME", "HE RAN OUT OF TIME"]);
    expect([says({ k: "foul", by: 0, on: 4, shots: 0 }), says({ k: "foul", by: 4, on: 0, shots: 2 }), says({ k: "foul", by: 4, on: 1, shots: 0 })]).toEqual(["YOUR FOUL", "HE FOULED YOU · 2 SHOTS", "THEIR FOUL"]);
    expect([says({ k: "foul", by: 1, on: 4, shots: 0 }, { ours: false }), says({ k: "charge", e: 1, by: 4 }), says({ k: "charge", e: 0, by: 4 }), says({ k: "charge", e: 4, by: 0 }, { ours: false })]).toEqual(["YOUR TEAM'S FOUL", "YOUR TEAM'S FOUL", "YOUR FOUL", "HE FOULED YOU"]);
    expect([says({ k: "fire", team: 1, e: 4 }), says({ k: "fire", team: 1, e: 1 }, { solo: true })]).toEqual(["THEY'RE ON FIRE", "HE'S ON FIRE"]);
  });
  it("in whole games every word has a you in it, or is about something he did", () => {
    const seen = new Map<string, number>();
    for (let g = 0; g < 6; g++) {
      const game = new ParkGame({ seed: 40 + g, squad: testSquad(), seats: [0], foe: "sunday" }), th = new ParkThumb(game, makeRng(g), "good"), s = game.sim;
      let at = 0;
      for (let i = 0; i < 60 * 240 && !game.over; i++) {
        th.press();
        game.step();
        for (; at < s.events.length; at++) {
          const ev = s.events[at]!, me = game.manOf(0)!.i, c = parkCall(ev, { ...who, me, ours: s.offTeam === 0, name: (n) => s.ents[n]!.pl.n.toUpperCase() });
          if (!c) continue;
          seen.set(c.text, (seen.get(c.text) ?? 0) + 1);
          const has = Object.entries(ev).some(([k, v]) => ["e", "by", "on", "under"].includes(k) && v === me);
          expect(has || /YOU|YOUR|THEY|THEIR|^OUT$/.test(c.text), c.text).toBe(true);
        }
      }
    }
    expect(seen.size).toBeGreaterThan(6);
    if (process.env["SAY"]) throw new Error(`SAID ${[...seen].sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join(", ")}`);
  }, 30_000);
});
