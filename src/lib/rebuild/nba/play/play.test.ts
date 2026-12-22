import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { TUNE } from "../engine";
import type { NAttrs } from "../types";
import { shoot, thumbErr, waitBall, walkTo } from "./bot";
import { CORNER_Y, CT, isThree, rimDist, spotOf } from "./court";
import { judge, ratingChance, readShot, SHOT } from "./shot";
import { HoopSim, type PPlayer } from "./sim";

const attrs = (v: number, over: Partial<NAttrs> = {}): NAttrs => ({ ins: v, mid: v, tp: v, ft: v, hnd: v, pas: v, orb: v, drb: v, idf: v, pdf: v, stl: v, blk: v, ath: v, iq: v, ...over });
const guy = (v: number, over: Partial<NAttrs> = {}, ht = 78): PPlayer => ({ id: `t${v}`, n: `Test ${v}`, j: "1", p: "SG", ht, a: attrs(v, over), td: { us: 50, t3: 50, rim: 50, fd: 50 } });

/** Shoot `n` times from a spot with a given thumb and return the make rate. */
function rate(pl: PPlayer, x: number, y: number, n: number, err: (k: number) => number | "hold", seed = 7) {
  const sim = new HoopSim({ seed, off: [pl], feed: true, spots: [[x, y]] });
  for (let k = 0; k < n; k++) {
    waitBall(sim, 0);
    shoot(sim, 0, err(k));
  }
  waitBall(sim, 0);
  const st = sim.ents[0]!.st;
  return { pct: st.fgm / st.fga, fga: st.fga, pts: st.pts, sim };
}

describe("the floor", () => {
  it("knows a three from a two", () => {
    expect(isThree(25, 30)).toBe(true);
    expect(isThree(25, 27)).toBe(false);
    expect(isThree(2, 5)).toBe(true);
    expect(isThree(4, 5)).toBe(false);
    expect(CORNER_Y).toBeGreaterThan(14);
    expect(CORNER_Y).toBeLessThan(14.5);
    expect(spotOf(25, 7)).toBe(0);
    expect(spotOf(25, 19)).toBe(1);
    expect(rimDist(25, 19)).toBeCloseTo(13.75, 5);
  });
});

describe("what a shot is worth", () => {
  it("starts from the franchise engine's numbers", () => {
    const a = attrs(80, { tp: 77, ath: 70 });
    expect(ratingChance(a, 25, 30)).toBeCloseTo(TUNE.threeBase, 5);
    expect(ratingChance(a, 25, 6)).toBeCloseTo(TUNE.rimBase, 5);
    expect(ratingChance(a, 25, 17)).toBeCloseTo(TUNE.midBase, 5);
  });
  it("better ratings, open looks and set feet are worth more", () => {
    const at = (v: number, open: number, speed = 0) => readShot(attrs(v), 78, 25, 30, open, speed, 0).base;
    expect(at(90, 0)).toBeGreaterThan(at(70, 0));
    expect(at(80, 1)).toBeGreaterThan(at(80, 0));
    expect(at(80, 0)).toBeGreaterThan(at(80, -1));
    expect(at(80, 0)).toBeGreaterThan(at(80, 0, 12));
  });
  it("the timing window grows with the rating and shrinks under pressure", () => {
    const read = readShot(attrs(80), 78, 25, 30, 0, 0, 0);
    expect(judge(2, 90, read).grade).toBe("perfect");
    expect(judge(3, 60, read).grade).toBe("good");
    expect(judge(3, 95, read).grade).toBe("perfect");
    expect(judge(3, 95, read, 1).grade).toBe("good");
    expect(judge(-12, 80, read).grade).toBe("early");
    expect(judge(12, 80, read).grade).toBe("late");
    expect(judge(12, 80, read).delta).toBeLessThan(0);
    expect(judge(40, 80, read).delta).toBeGreaterThanOrEqual(-SHOT.offMax);
  });
});

describe("a shot on the floor", () => {
  it("replays exactly from its inputs", () => {
    const pl = guy(82);
    const sim = new HoopSim({ seed: 99, off: [pl], feed: true });
    const rng = makeRng(5);
    walkTo(sim, 0, 38, 24);
    for (let k = 0; k < 6; k++) {
      waitBall(sim, 0);
      sim.stick(0, rng.next() - 0.5, rng.next() - 0.5);
      for (let j = 0; j < 30; j++) sim.step();
      shoot(sim, 0, thumbErr(rng, 4));
    }
    const again = HoopSim.replay({ seed: 99, off: [pl], feed: true }, sim.inputs, sim.n);
    expect(again.print()).toBe(sim.print());
    expect(again.events.length).toBe(sim.events.length);
    const other = HoopSim.replay({ seed: 100, off: [pl], feed: true }, sim.inputs, sim.n);
    expect(other.print()).not.toBe(sim.print());
  });

  it("an untimed shot is worth the rating, and the ball comes back", () => {
    // A held release goes late; a computer shot (auto) is the neutral one. Here: perfect thumbs against the rating.
    const pl = guy(80, { tp: 77 });
    const open = TUNE.threeBase + SHOT.open;
    const perfect = rate(pl, 25, 30, 1500, () => 0);
    expect(perfect.fga).toBe(1500);
    expect(perfect.pct).toBeGreaterThan(open + SHOT.perfect[2]! - 0.04);
    expect(perfect.pct).toBeLessThan(open + SHOT.perfect[2]! + 0.04);
    expect(perfect.pts).toBe(perfect.sim.ents[0]!.st.fgm * 3);
  });

  it("ratings set the limits", () => {
    const good = rate(guy(92), 25, 30, 1200, () => 0).pct;
    const bad = rate(guy(62), 25, 30, 1200, () => 0).pct;
    expect(good).toBeGreaterThan(bad + 0.06);
    const rim = rate(guy(85), 25, 8.5, 800, () => 0).pct;
    expect(rim).toBeGreaterThan(good);
  });

  it("timing is a skill: perfect beats sloppy, sloppy beats awful, and holding the button is late", () => {
    const pl = guy(80);
    const rng = makeRng(3);
    const perfect = rate(pl, 25, 30, 1200, () => 0).pct;
    const sloppy = rate(pl, 25, 30, 1200, () => thumbErr(rng, 5)).pct;
    const awful = rate(pl, 25, 30, 1200, () => -20).pct;
    const held = rate(pl, 25, 30, 1200, () => "hold");
    expect(perfect).toBeGreaterThan(sloppy + 0.03);
    expect(sloppy).toBeGreaterThan(awful + 0.08);
    expect(held.pct).toBeLessThan(sloppy);
    const last = held.sim.events.filter((e) => e.k === "release").pop();
    expect(last && last.k === "release" && last.grade).toBe("late");
  });

  it("mashing the button never beats timing it", () => {
    const pl = guy(80);
    const sim = new HoopSim({ seed: 11, off: [pl], feed: true, spots: [[25, 30]] });
    // Hammer SHOOT every 3 steps for a long while.
    for (let k = 0; k < 60 * 240; k++) {
      if (k % 3 === 0) sim.shootDown(0);
      if (k % 3 === 1) sim.shootUp(0);
      sim.step();
    }
    const st = sim.ents[0]!.st;
    expect(st.fga).toBeGreaterThan(50);
    expect(st.fgm / st.fga).toBeLessThan(rate(pl, 25, 30, 1200, () => 0).pct - 0.15);
  });

  it("close to the rim going at it is a lay-up, and a big athlete dunks", () => {
    const drive = (pl: PPlayer) => {
      const sim = new HoopSim({ seed: 4, off: [pl], feed: true, spots: [[25, 16]] });
      sim.stick(0, 0, -1);
      for (let k = 0; k < 200 && rimDist(sim.ents[0]!.x, sim.ents[0]!.y) > 4.4; k++) sim.step();
      sim.shootDown(0);
      return sim.ents[0]!.shot?.kind;
    };
    expect(drive(guy(70, {}, 75))).toBe("layup");
    expect(drive(guy(90, {}, 82))).toBe("dunk");
    expect(CT.rimH).toBe(10);
  });
});
