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
  "downGrass",
  "downStone",
  "glass",
  "horn",
  "pads",
  "padsHard",
  "posterRoar",
  "rim",
  "squeak",
  "stoneHard",
  "swish",
  "whistle",
  "woodHard",
];
beforeEach(() => everySound(false));

describe("what ships: the few sounds everybody knows, the landing and one cheer", () => {
  // (Football's catch, tackles and steps are off since Dec 27 (volumes.test.ts). Their rules are still held to here, for the day better
  // recordings bring them back.)
  const OFF = ["catchTwo", "pads", "padsHard", "cleat"] as const;
  beforeEach(() => OFF.forEach((id) => (SWITCHES[id] = true)));
  it("sixteen are on, everything else off", () =>
    expect(
      Object.keys(SWITCHES)
        .filter((id) => SWITCHES[id as SoundId])
        .sort(),
    ).toEqual(ON));
  it("whatever is asked for, only one of the sixteen comes out, always at the same height and loudness", () => {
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
  it("one touch of the ball and one hit make one sound, and a hand on it is heard at once", () => {
    const ear = new FootEar("lot", dice(3));
    const said = (now: number, id: SoundId) => (
      (ear.now = now),
      ear.say(id, 0.5),
      ear.take().map((c) => c.id)
    );
    expect(said(1, "bobble")).toEqual([]);
    expect(said(1, "catchTwo")).toEqual(["catchTwo"]);
    expect(said(1.3, "snapIn")).toEqual([]);
    expect(said(2, "thump")).toEqual(["catchTwo"]);
    expect(said(5, "padsSoft")).toEqual(["pads"]);
    expect(said(5.6, "padsHard")).toEqual([]);
    expect(said(9, "padsHard")).toEqual(["padsHard"]);
    expect(said(9.5, "pads")).toEqual([]);
    expect(said(7, "pads")).toEqual(["pads"]);
    const man = () => ({ x: 20, y: 20, side: "o" as const });
    ear.now = 20;
    ear.air("hands:wr:bobble", man, { x: 20, y: 20 });
    expect(ear.take().map((c) => c.id)).toEqual(["catchTwo"]);
  });
  it("the dribble of his own man is heard at every touch, after a steal too, and a loose ball as it comes down", () => {
    const man = (i: number) => ({
      i,
      team: i,
      side: i,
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
    const ear = new HoopEar("cage", dice(2));
    const at = (now: number) => (
      (ear.now = now),
      ear.bounce(s, 0, 20),
      ear.take().map((c) => c.id)
    );
    for (let k = 0; k < 12; k++) expect(at(1 + k * 0.5)).toEqual(["stoneHard"]);
    ear.events(s, [{ n: 100, k: "steal", e: 1, by: 0, how: "strip" } as unknown as Ev]);
    ear.take();
    expect(at(8)).toEqual(["stoneHard"]);
    (s.ball as unknown as { state: string }).state = "loose";
    expect(at(9)).toEqual(["stoneHard"]);
  });
  it("football: the snap and the catch are the ball in hands, a tackle is pads, and the referee is heard only when the ball changes hands", () => {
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
      expect(at(word, kind, "stadium"), word).not.toContain("whistle");
      expect(at(word, kind, "lot"), word).not.toContain("whistle");
    }
  });
});
