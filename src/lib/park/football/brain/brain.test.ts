import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { lineupOf, MEN, ParkDown } from "../down";
import { crew } from "../people";
import { PARK_PLAYS } from "../plays";
import { FOOT_RULES, newFoot } from "../rules";
import { FOOTBALL_TEAMS } from "../teams";
import { playBrain } from "./game";
import { BEHIND, footballCrew, STEP } from "./men";
import { callLook, FootBrain, mayBlitz, mindOf, styleOf } from "./mind";

describe("park football: the computer's men", () => {
  it("gives every team as many men as the rules ask for, each with every rating, the thrower first and the runner where the pitch goes", () => {
    for (const men of [5, 6, 7] as const) for (const t of FOOTBALL_TEAMS) {
      const crew = footballCrew(t, men);
      expect(crew.length).toBe(MEN[men].d.length);
      expect(new Set(crew.map((p) => p.id)).size).toBe(men);
      expect(crew[0]!.id).toBe(t.men.find((m) => m.kind === "thrower")!.id);
      expect(crew[1]!.id).toBe(t.men.find((m) => m.kind === "snapper")!.id);
      expect(crew[4]!.id).toBe(t.men.find((m) => m.kind === "runner")!.id);
      for (const p of crew) for (const k of Object.values(BEHIND).flat()) expect((p.a as Record<string, number>)[k]).toBeGreaterThan(39);
    }
  });
  it("moves the ratings behind a word by one step for each step of a lean, and nothing else", () => {
    const night = FOOTBALL_TEAMS[0]!;
    const plain = footballCrew({ ...night, men: night.men.map((m) => ({ ...m, lean: {} })) });
    const leant = footballCrew(night);
    const [a, b] = [plain[0]!.a as Record<string, number>, leant[0]!.a as Record<string, number>];
    // Homework: aim 2, head 1, speed -2, arm -1.
    expect(b["ths"]! - a["ths"]!).toBe(2 * STEP);
    expect(b["awr"]! - a["awr"]!).toBe(STEP);
    expect(b["spd"]! - a["spd"]!).toBe(-2 * STEP);
    expect(b["thp"]! - a["thp"]!).toBe(-STEP);
    expect(b["cth"]).toBe(a["cth"]);
  });
});

describe("park football: how a team thinks", () => {
  it("sees sooner and reads better the further up it is, and is never quicker than a person", () => {
    for (let l = 2; l <= 8; l++) {
      expect(mindOf(l).react).toBeLessThan(mindOf(l - 1).react);
      expect(mindOf(l).read).toBeGreaterThan(mindOf(l - 1).read);
    }
    expect(mindOf(8).react).toBeGreaterThanOrEqual(0.22);
    expect(mindOf(8).read).toBeLessThan(1);
  });
  it("blitzes once in four downs at most, and never on a try", () => {
    const fuse = FOOTBALL_TEAMS.find((t) => t.id === "fuse")!;
    const g = newFoot(0);
    const r = makeRng(3);
    expect(callLook(g, r, styleOf(fuse.id))).toBe("blitz");
    g.blitzed = true;
    expect(mayBlitz(g)).toBe(false);
    for (let i = 0; i < 30; i++) expect(callLook(g, r, styleOf(fuse.id))).not.toBe("blitz");
    Object.assign(g, { blitzed: false, tryFor: 1 });
    for (let i = 0; i < 30; i++) expect(callLook(g, r, styleOf(fuse.id))).not.toBe("blitz");
  });
  it("goes for one after a touchdown unless one is no use", () => {
    const b = new FootBrain(FOOTBALL_TEAMS[7]!, makeRng(1));
    const g = newFoot(1);
    expect(b.tryFor(g, 6)).toBe(1);
    expect(b.tryFor(g, -2)).toBe(2);
    g.score[1] = FOOT_RULES.to - 1;
    expect(b.tryFor(g, -2)).toBe(1);
  });
});

describe("park football: a game against a computer team", () => {
  it("ends with a winner, and is the same game when it is played again", () => {
    for (const id of ["night", "keys"]) {
      const a = playBrain(id, "average", 2);
      const b = playBrain(id, "average", 2);
      expect(a.g.won).not.toBeNull();
      expect(a.g.score).toEqual(b.g.score);
      expect(a.g.snaps).toBe(b.g.snaps);
    }
  });
  it("plays with six and seven a side too", () => {
    for (const men of [6, 7] as const) expect(playBrain("cross", "average", 0, { ...FOOT_RULES, men }).g.snaps).toBeGreaterThan(10);
  });
});

describe("park football: the door a computer side comes in by", () => {
  const run = (think?: (d: ParkDown) => void) => {
    const teams = [lineupOf(crew("A")), lineupOf(crew("B"))] as const;
    const down = new ParkDown({ off: teams[0], def: teams[1], play: PARK_PLAYS[0]!, look: "man", men: 5, count: 2, los: 60, rng: makeRng(41), heat: { o: 0, d: 0 }, ...(think ? { think } : {}) });
    down.sim.snap();
    const trail: number[] = [];
    for (let i = 0; i < 240 && !down.sim.result; i++) (down.step(), trail.push(...down.sim.ents.flatMap((e) => [e.x, e.y])));
    return trail;
  };
  it("left out, the same seed gives exactly the same down; and it is called once a step, first", () => {
    const plain = run();
    expect(run()).toEqual(plain);
    let calls = 0;
    expect(run(() => void calls++)).toEqual(plain);
    expect(calls).toBe(plain.length / 20);
  });
});
