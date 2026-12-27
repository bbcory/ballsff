import { beforeEach, describe, expect, it } from "vitest";
import type { Ev, HoopSim } from "@/lib/rebuild/nba/play/sim";
import type { PlaySim } from "@/lib/rebuild/play/sim";
import { dice, type SoundId } from "./bodies";
import { Ear } from "./ear";
import { FootEar } from "./foot";
import { HoopEar } from "./hoops";
import { everySound, STEPS, SWITCHES } from "./switches";

const ON = [
  "catchTwo",
  "chainNet",
  "cleat",
  "glass",
  "horn",
  "pads",
  "rim",
  "squeak",
  "stoneHard",
  "swish",
  "whistle",
  "woodHard",
];
beforeEach(() => everySound(false));

describe("what ships: the few sounds everybody knows", () => {
  it("twelve are on, everything else off", () =>
    expect(
      Object.keys(SWITCHES)
        .filter((id) => SWITCHES[id as SoundId])
        .sort(),
    ).toEqual(ON));
  it("whatever is asked for, only one of the twelve comes out, always at the same height and loudness", () => {
    const ear = new Ear("cage", dice(3));
    const heard = new Map<string, number>();
    let t = 0;
    for (const id of Object.keys(SWITCHES) as SoundId[]) {
      ear.now = t += 10;
      ear.say(id, 0.4);
      for (const c of ear.take()) {
        expect(ON, id).toContain(c.id);
        expect(c.rate, id).toBe(1);
        expect(STEPS[c.id]!, id).toContain(c.vol);
        heard.set(c.id, (heard.get(c.id) ?? 0) + 1);
      }
    }
    expect(heard.size).toBe(ON.length);
  });
  it("loud in steps by the cause: a soft dribble and a hard one, and nothing between", () => {
    const vols = new Set<number>();
    for (let v = 0.05; v <= 0.6; v += 0.01) {
      const ear = new Ear("arena", dice(3));
      ear.say("woodHard", v);
      for (const c of ear.take()) vols.add(c.vol);
    }
    expect([...vols]).toEqual([...STEPS.woodHard!]);
  });
  it("no crowd, no voices, no notes: not from the street's people either", () => {
    for (const venue of ["cage", "lot", "arena", "stadium", "gym"] as const) {
      const ear = new Ear(venue, dice(2));
      ear.crowd("roar");
      ear.now = 9;
      ear.crowd("moss");
      expect(ear.take(), venue).toEqual([]);
    }
  });
  it("basketball: each cause its own sound, a dunk the rim and the net", () => {
    const man = (i: number) => ({
      i,
      team: 0,
      side: 0,
      x: 25,
      y: 20,
      z: 0,
      vx: 0,
      vy: 0,
      mv: 0,
      mk: 0,
    });
    const s = {
      n: 100,
      q: 1,
      game: true,
      mode: "half",
      park: {},
      score: [0, 0],
      ball: { state: "held", holder: 0, x: 25, y: 20 },
      ents: [man(0), man(1)],
    } as unknown as HoopSim;
    const hear = (ev: object, venue: "cage" | "arena" = "cage") => {
      const ear = new HoopEar(venue, dice(2));
      ear.events(s, [{ n: 100, e: 0, by: 1, ...ev } as unknown as Ev]);
      return ear.take().map((c) => c.id);
    };
    const make = { k: "make", pts: 2, swish: true, kind: "jumper", grade: "good" };
    expect(hear(make)).toEqual(["chainNet"]);
    expect(hear(make, "arena")).toEqual(["swish"]);
    expect(hear({ ...make, kind: "dunk", swish: false })).toEqual(["rim", "chainNet"]);
    expect(hear({ ...make, swish: false })).toEqual(["rim", "chainNet"]);
    expect(hear({ k: "miss", air: false, kind: "jumper" })).toEqual(["rim"]);
    for (const ev of [
      { k: "block" },
      { k: "steal", how: "strip" },
      { k: "release", gold: true, err: 0 },
      { k: "wall" },
      { k: "line", to: 1 },
      { k: "down", how: "ankles", T: 60, dx: 0, dy: 1 },
    ])
      expect(hear(ev), ev.k).toEqual([]);
  });
  it("football: the snap and the catch are the ball in hands, a tackle is pads, and the referee ends every down", () => {
    const at = (word: string, kind: string, venue: "stadium" | "lot") => {
      const ear = new FootEar(venue, dice(3));
      const s = {
        result: { kind, yards: 8, note: "" },
        byId: new Map(),
        ball: { x: 26, y: 20, held: null },
        qb: { x: 26, y: 10 },
        ents: [],
      } as unknown as PlaySim;
      ear.event(word, s, false, null);
      return ear.take().map((c) => c.id);
    };
    expect(at("catch", "pass", "lot")).toEqual(["catchTwo"]);
    for (const [word, kind] of [
      ["run", "run"],
      ["pass", "pass"],
      ["sack", "sack"],
      ["inc", "inc"],
      ["td", "pass"],
    ] as const) {
      expect(at(word, kind, "stadium"), word).toContain("whistle");
      expect(at(word, kind, "lot"), word).not.toContain("whistle");
    }
  });
});
