import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { TUNE } from "../engine";
import type { NAttrs } from "../types";
import { shoot, thumbErr, waitBall, walkTo } from "./bot";
import { CORNER_Y, CT, isThree, rimDist, spotOf } from "./court";
import { judge, ratingChance, readShot, SHOT } from "./shot";
import { rimDist as rd } from "./court";
import { HoopSim, type Cover, type PPlayer } from "./sim";
import { playTape, tapeOf } from "./tape";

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

// ── five on five ────────────────────────────────────────────────────────────

const POS = ["PG", "SG", "SF", "PF", "C"] as const;
const HT = [75, 77, 79, 81, 83];
const team = (v: number, over: Partial<NAttrs> = {}, tag = "a"): PPlayer[] =>
  POS.map((p, k) => ({ id: `${tag}${v}${p}`, n: `${p} ${v}`, j: String(k + 1), p, ht: HT[k]!, a: attrs(v, over), td: { us: 50, t3: 50, rim: 50, fd: 50 } }));

function trips(off: PPlayer[], def: PPlayer[], n: number, seed = 21, thumb: number | null = null) {
  const sim = new HoopSim({ seed, off, def, mode: "half", human: [false, false], thumb: [thumb, null] });
  for (let k = 0; k < n * 60 * 40 && sim.results.length < n; k++) sim.step();
  const st = sim.side(0).reduce((a, e) => ({ fga: a.fga + e.st.fga, fgm: a.fgm + e.st.fgm, tpa: a.tpa + e.st.tpa }), { fga: 0, fgm: 0, tpa: 0 });
  const tov = sim.results.filter((r) => r.k === "steal" || r.k === "clock").length;
  return { ppt: sim.pts[0] / sim.results.length, fg: st.fgm / st.fga, three: st.tpa / st.fga, tov: tov / sim.results.length, n: sim.results.length, sim };
}

describe("five on five, the computer playing both ends", () => {
  it("every trip ends, and the numbers look like basketball", () => {
    const r = trips(team(75), team(75, {}, "b"), 500);
    expect(r.n).toBe(500);
    expect(r.ppt).toBeGreaterThan(0.65);
    expect(r.ppt).toBeLessThan(1.25);
    expect(r.fg).toBeGreaterThan(0.33);
    expect(r.fg).toBeLessThan(0.58);
    expect(r.three).toBeGreaterThan(0.12);
    expect(r.three).toBeLessThan(0.65);
    expect(r.tov).toBeGreaterThan(0.02);
    expect(r.tov).toBeLessThan(0.22);
  }, 60_000);

  it("is the same game twice from the same seed", () => {
    const a = trips(team(78), team(72, {}, "b"), 25, 5);
    const b = trips(team(78), team(72, {}, "b"), 25, 5);
    expect(a.sim.print()).toBe(b.sim.print());
    expect(trips(team(78), team(72, {}, "b"), 25, 6).sim.print()).not.toBe(a.sim.print());
  });

  it("better offense scores more, and better defense gives up less", () => {
    // Two seeds each, so one hot night doesn't decide it.
    const avg = (off: PPlayer[], def: PPlayer[]) => (trips(off, def, 220, 21).ppt + trips(off, def, 220, 22).ppt) / 2;
    const base = avg(team(75), team(75, {}, "b"));
    const scorers = avg(team(88), team(75, {}, "b"));
    const stoppers = avg(team(75), team(75, { pdf: 92, idf: 92, stl: 90, blk: 90, iq: 90, ath: 85 }, "b"));
    const sieves = avg(team(75), team(75, { pdf: 55, idf: 55, stl: 55, blk: 55, iq: 55, ath: 62 }, "b"));
    expect(scorers).toBeGreaterThan(base + 0.08);
    expect(stoppers).toBeLessThan(base - 0.08);
    expect(sieves).toBeGreaterThan(base + 0.08);
  }, 120_000);

  it("a thumb with good timing beats the computer's untimed shot, and a wild one is worse", () => {
    // Judged on shooting alone (free throws and second chances are the same for every thumb).
    // (Dunks need no thumb, so it takes a longer run to tell two thumbs apart than it used to.)
    // (Eighteen games of each: over six, luck alone failed it about one time in 23. Over 138 the wild thumb is 5.8 points worse.)
    const fg = (thumb: number | null) => Array.from({ length: 18 }, (_, i) => trips(team(75), team(75, {}, "b"), 220, 21 + i, thumb).fg).reduce((a, b) => a + b, 0) / 18;
    const auto = fg(null);
    expect(fg(2)).toBeGreaterThan(auto + 0.03);
    expect(fg(16)).toBeLessThan(auto - 0.02);
  }, 300_000);
});

describe("five on five with a person on offense", () => {
  const setup = (seed = 8) => new HoopSim({ seed, off: team(78), def: team(75, {}, "b"), mode: "half" });

  it("replays exactly from recorded thumbs: stick, pass, move, play call and shot", () => {
    const sim = setup();
    const rng = makeRng(2);
    for (let k = 0; k < 60 * 60; k++) {
      if (k % 40 === 0) sim.stick(0, rng.next() * 2 - 1, -rng.next());
      if (k % 170 === 30) sim.callPlay(0, rng.pick(["pnr", "iso", "post", "shooter", "motion"] as const));
      if (k % 150 === 60) sim.dribble(0);
      if (k % 210 === 100) sim.pass(0);
      if (k % 260 === 200) sim.shootDown(0);
      if (k % 260 === 236) sim.shootUp(0);
      sim.step();
    }
    expect(sim.results.length).toBeGreaterThan(5);
    const again = HoopSim.replay({ seed: 8, off: team(78), def: team(75, {}, "b"), mode: "half" }, sim.inputs, sim.n);
    expect(again.print()).toBe(sim.print());
    expect(again.results).toEqual(sim.results);
  });

  it("a pass goes to the man the stick points at and he becomes your player", () => {
    const sim = setup();
    for (let k = 0; k < 30; k++) sim.step();
    const right = sim.side(0).find((e) => e.pl.p === "SG")!;
    sim.stick(0, 1, -0.4);
    sim.pass(0);
    expect(sim.ball.state).toBe("pass");
    expect(sim.ball.to).toBe(right.i);
    for (let k = 0; k < 60 && sim.ball.state === "pass"; k++) sim.step();
    if (sim.phase === "live") {
      expect(sim.ball.holder).toBe(right.i);
      expect(sim.ctrl[0]).toBe(right.i);
    }
  });

  it("teammates cut to the rim on their own, and leave a step on their man", () => {
    const sim = setup(11);
    let cuts = 0;
    let free = 0;
    let was = new Set<number>();
    for (let k = 0; k < 60 * 90; k++) {
      sim.step();
      const now = new Set(sim.side(0).filter((e) => e.cut > 0).map((e) => e.i));
      for (const i of now) if (!was.has(i)) cuts++;
      if ([...now].some((i) => sim.beatHisMan(sim.ents[i]!))) free++;
      was = now;
    }
    expect(cuts).toBeGreaterThan(5);
    expect(free).toBeGreaterThan(30);
  });

  it("a pass to a man free at the rim is a lob, and he throws it down", () => {
    const sim = setup(12);
    for (let k = 0; k < 40; k++) sim.step();
    const h = sim.handler()!;
    const t = sim.side(0).find((e) => e !== h)!;
    t.pl = { ...t.pl, a: { ...t.pl.a, ath: 90 } };
    // Going to the rim with his man lost and the lane empty.
    [t.x, t.y, t.vx, t.vy] = [25, 14, 0, -13];
    for (const d of sim.side(1)) if (d.i !== h.man) [d.x, d.y] = [44, 30];
    expect(sim.canLob(h, t)).toBe(true);
    sim.pass(0, t.i);
    if (sim.ball.pick >= 0) sim.ball.pick = -1;
    for (let k = 0; k < 120 && !t.shot; k++) sim.step();
    expect(t.shot?.kind).toBe("dunk");
    expect(t.z).toBeGreaterThan(0.5);
  });

  it("three in a row sets a man on fire, and a miss puts it out", () => {
    const r = trips(team(88), team(60, {}, "b"), 200, 5).sim;
    const hot = r.events.filter((e) => e.k === "hot");
    expect(hot.some((e) => e.k === "hot" && e.on)).toBe(true);
    expect(hot.some((e) => e.k === "hot" && !e.on)).toBe(true);
  });

  it("standing still runs out the shot clock", () => {
    const sim = setup();
    // A foul on the floor stops the clock for a breath, so allow for a couple of whistles.
    for (let k = 0; k < 60 * 60 && sim.results.length === 0; k++) sim.step();
    expect(sim.results[0]?.k === "clock" || sim.results[0]?.k === "steal").toBe(true);
  });

  it("mashing MOVE loses the ball more than leaving it alone", () => {
    const lost = (mash: boolean) => {
      let n = 0;
      for (let seed = 1; seed <= 12; seed++) {
        const sim = setup(seed);
        for (let k = 0; k < 60 * 120; k++) {
          if (mash && k % 6 === 0) sim.dribble(0);
          sim.step();
        }
        n += sim.results.filter((r) => r.k === "steal").length / sim.results.length;
      }
      return n / 12;
    };
    expect(lost(true)).toBeGreaterThan(lost(false) + 0.1);
  }, 60_000);
});

// ── defense you play ────────────────────────────────────────────────────────

describe("defense you play", () => {
  const O = team(75);
  const D = team(75, {}, "b");
  /** Play `n` trips on defense with a scripted thumb; returns points allowed a trip and steals a trip. */
  function guard(n: number, seed: number, thumb: (sim: HoopSim, k: number) => void, cover: Cover = "man", human = true) {
    const sim = new HoopSim({ seed, off: O, def: D, mode: "half", human: [false, human], cover });
    for (let k = 0; k < n * 60 * 40 && sim.results.length < n; k++) {
      thumb(sim, k);
      sim.step();
    }
    const rel = sim.events.filter((e) => e.k === "release");
    return {
      ppt: sim.pts[0] / sim.results.length,
      steals: sim.results.filter((r) => r.k === "steal").length / sim.results.length,
      threes: rel.filter((e) => e.k === "release" && e.three).length / rel.length,
      rim: rel.filter((e) => e.k === "release" && e.dist <= 5).length / rel.length,
      sim,
    };
  }
  const many = (f: (seed: number) => number) => [31, 32, 33].reduce((a, s) => a + f(s), 0) / 3;

  it("hands off, your defender is the computer's: the same game to the step", () => {
    const mine = guard(40, 9, () => {});
    const cpu = guard(40, 9, () => {}, "man", false);
    expect(mine.sim.print()).toBe(cpu.sim.print());
  });

  it("replays exactly from recorded defensive thumbs", () => {
    const rng = makeRng(4);
    const a = guard(20, 12, (sim, k) => {
      if (k % 35 === 0) sim.stick(1, rng.next() * 2 - 1, rng.next() * 2 - 1);
      if (k % 90 === 40) sim.contest(1);
      if (k % 130 === 70) sim.steal(1);
      if (k % 300 === 150) sim.swap(1);
      if (k % 500 === 250) sim.callCover(1, rng.pick(["zone", "press", "double", "switch", "man"] as const));
    });
    const again = HoopSim.replay({ seed: 12, off: O, def: D, mode: "half", human: [false, true], cover: "man" }, a.sim.inputs, a.sim.n);
    expect(again.print()).toBe(a.sim.print());
  });

  it("a timed reach takes the ball; mashing STEAL gets you beaten", () => {
    // The same reach, with the ball exposed (mid dribble move) and with it tucked away.
    const rate = (exposed: boolean) => {
      let ok = 0;
      for (let seed = 1; seed <= 400; seed++) {
        const sim = new HoopSim({ seed, off: O, def: D, mode: "half", human: [false, true] });
        for (let k = 0; k < 12; k++) sim.step();
        if (exposed) sim.handler()!.mv = 6;
        sim.steal(1);
        if (sim.results[0]?.k === "steal") ok++;
      }
      return ok / 400;
    };
    const timed = rate(true);
    const blind = rate(false);
    expect(timed).toBeGreaterThan(blind + 0.15);
    expect(blind).toBeLessThan(0.12);
    const mash = (sim: HoopSim, k: number) => {
      if (k % 4 === 0) sim.steal(1);
    };
    const off = many((s) => guard(140, s, () => {}).ppt);
    const bad = many((s) => guard(140, s, mash).ppt);
    expect(bad).toBeGreaterThan(off + 0.03);
  }, 120_000);

  it("mashing CONTEST buys nothing over leaving it to the computer", () => {
    // With no shot going up the button is "hands up": slower feet, a quicker jump. Holding it all trip is a wash.
    // (Ten games of each: over three, luck alone moves this by more than the limit. Over 50 it is +0.08 for the offense.)
    const ten = (f: (seed: number) => number) => Array.from({ length: 10 }, (_, i) => f(31 + i)).reduce((a, b) => a + b, 0) / 10;
    const off = ten((s) => guard(140, s, () => {}).ppt);
    const jumpy = ten((s) => guard(140, s, (sim, k) => void (k % 5 === 0 && sim.contest(1))).ppt);
    expect(jumpy).toBeGreaterThan(off - 0.03);
  }, 120_000);
  it("CONTEST with no shot up keeps his feet on the floor; with one going up he leaves it", () => {
    const sim = new HoopSim({ seed: 3, off: O, def: D, mode: "half", human: [false, true] });
    for (let k = 0; k < 20; k++) sim.step();
    const me = sim.ents[sim.ctrl[1]]!;
    sim.contest(1);
    expect(me.jump).toBe(0);
    expect(me.hands).toBeGreaterThan(0);
    const h = sim.handler()!;
    me.x = h.x;
    me.y = h.y - 3;
    sim.gather(h, true);
    sim.contest(1);
    expect(me.jump).toBeGreaterThan(0);
  });
  it("SWITCH takes the man on the ball first, then the next nearest", () => {
    const sim = new HoopSim({ seed: 3, off: O, def: D, mode: "half", human: [false, true] });
    for (let k = 0; k < 30; k++) sim.step();
    const on = sim.handler()!.man;
    const far = sim.side(1).find((d) => d.i !== on)!;
    sim.take(1, far.i);
    expect(sim.ctrl[1]).toBe(far.i);
    sim.swap(1);
    expect(sim.ctrl[1]).toBe(on);
    sim.swap(1);
    expect(sim.ctrl[1]).not.toBe(on);
  });
  it("a free throw is shot from the line, and one left alone goes up by itself", () => {
    const sim = new HoopSim({ seed: 8, off: O, def: D, mode: "half", human: [true, false] });
    for (let k = 0; k < 30; k++) sim.step();
    const h = sim.handler()!;
    sim.whistle(h, sim.ents[h.man]!, 2);
    expect(sim.phase).toBe("ft");
    const y0 = h.y;
    let far = 0;
    for (let k = 0; k < 30 * 60 && sim.phase === "ft"; k++) {
      sim.step();
      far = Math.max(far, Math.abs(h.y - y0), h.z);
    }
    expect(sim.phase).not.toBe("ft");
    expect(far).toBeLessThan(0.2);
    expect(h.st.fta).toBe(2);
  });

  it("coverages do what they say", () => {
    const man = guard(300, 41, () => {}, "man", false);
    const zone = guard(300, 41, () => {}, "zone", false);
    const press = guard(300, 41, () => {}, "press", false);
    expect(zone.threes).toBeGreaterThan(man.threes + 0.05);
    expect(press.threes).toBeLessThan(man.threes - 0.05);
    expect(press.rim).toBeGreaterThan(man.rim + 0.05);
    expect(rd(25, 5.25)).toBe(0);
  }, 120_000);
});

// ── rebounds, fouls, free throws ────────────────────────────────────────────

describe("misses, whistles and the line", () => {
  const tally = (off: PPlayer[], def: PPlayer[], n = 250, seed = 51) => {
    const sim = new HoopSim({ seed, off, def, mode: "half", human: [false, false] });
    for (let k = 0; k < n * 60 * 60 && sim.results.length < n; k++) sim.step();
    const sum = (f: (e: (typeof sim.ents)[number]) => number) => sim.ents.reduce((a, e) => a + f(e), 0);
    const orb = sum((e) => e.st.orb);
    const drb = sum((e) => e.st.drb);
    return { n: sim.results.length, orb: orb / (orb + drb), fta: sum((e) => e.st.fta) / n, ft: sum((e) => e.st.ftm) / sum((e) => e.st.fta), pts: sim.pts[0], scored: sum((e) => e.st.pts), sim };
  };

  it("misses are rebounded, mostly by the defense, and every point is somebody's", () => {
    const r = tally(team(75), team(75, {}, "b"));
    expect(r.n).toBe(250);
    expect(r.orb).toBeGreaterThan(0.06);
    expect(r.orb).toBeLessThan(0.42);
    expect(r.fta).toBeGreaterThan(0.08);
    expect(r.fta).toBeLessThan(0.45);
    expect(r.scored).toBe(r.pts);
  }, 60_000);

  it("rebounding ratings decide the glass", () => {
    const crashers = tally(team(75, { orb: 95 }), team(75, { drb: 55 }, "b")).orb;
    const soft = tally(team(75, { orb: 55 }), team(75, { drb: 95 }, "b")).orb;
    expect(crashers).toBeGreaterThan(soft + 0.12);
  }, 60_000);

  it("free throws follow the free-throw rating", () => {
    const good = tally(team(75, { ft: 92 }), team(75, {}, "b"), 400).ft;
    const bad = tally(team(75, { ft: 50 }), team(75, {}, "b"), 1400).ft;
    expect(good).toBeGreaterThan(0.82);
    expect(bad).toBeLessThan(0.68);
  }, 60_000);

  it("a person shoots his own free throws with the same timed release", () => {
    // Play until the person's side is at the line, then shoot both with a perfect thumb.
    for (let seed = 1; seed <= 40; seed++) {
      const sim = new HoopSim({ seed, off: team(80), def: team(75, {}, "b"), mode: "half" });
      // Drive at the rim and shoot every trip until a foul is called.
      for (let k = 0; k < 60 * 240 && sim.phase !== "ft"; k++) {
        const h = sim.ents[sim.ctrl[0]]!;
        sim.stick(0, (25 - h.x) / 20, -1);
        if (rd(h.x, h.y) < 4.5 && !h.shot) sim.shootDown(0);
        if (h.shot && h.shot.rel < 0 && h.shot.t >= h.shot.ideal) sim.shootUp(0);
        sim.step();
      }
      if (sim.phase !== "ft") continue;
      const sh = sim.ents[sim.ft!.e]!;
      const before = sh.st.fta;
      for (let k = 0; k < 600 && sim.phase === "ft"; k++) {
        if (!sh.shot && sim.ft && sim.ft.wait === 0 && sim.ball.state === "held") sim.shootDown(0);
        if (sh.shot && sh.shot.rel < 0 && sh.shot.t >= sh.shot.ideal) sim.shootUp(0);
        sim.step();
      }
      expect(sh.st.fta).toBeGreaterThan(before);
      const rel = sim.events.filter((e) => e.k === "release" && e.kind === "ft").pop();
      expect(rel && rel.k === "release" && rel.grade).toBe("perfect");
      return;
    }
    throw new Error("never got to the line");
  }, 60_000);
});

// ── a whole game ────────────────────────────────────────────────────────────

describe("a whole game", () => {
  const bench = (v: number, tag: string): PPlayer[] => [...team(v, {}, tag), ...team(v - 6, {}, `${tag}x`)];
  const play = (seed: number, quarter = 3, human: [boolean, boolean] = [false, false], thumb?: (sim: HoopSim, k: number) => void) => {
    const sim = new HoopSim({ seed, off: [], teams: [bench(78, "h"), bench(76, "a")], mode: "game", quarter, human });
    for (let k = 0; k < 60 * 60 * 60 && sim.phase !== "final"; k++) {
      thumb?.(sim, k);
      sim.step();
    }
    return sim;
  };

  it("ends, with a winner, and the box score adds up", () => {
    const sim = play(3);
    expect(sim.phase).toBe("final");
    const f = sim.final();
    expect(f.hs).not.toBe(f.as);
    expect(f.hs + f.as).toBeGreaterThan(15);
    for (const [lines, total, byQ] of [[f.hl, f.hs, f.q[0]!], [f.al, f.as, f.q[1]!]] as const) {
      expect(lines.reduce((a, l) => a + l.pts, 0)).toBe(total);
      expect(byQ.reduce((a, v) => a + v, 0)).toBe(total);
      // Five on the floor for every second of live play.
      const mins = lines.reduce((a, l) => a + l.min, 0);
      const five = (lines[0]!.min + lines.slice(1).reduce((a, l) => a + l.min, 0)) / 5;
      expect(five).toBeCloseTo(mins / 5, 5);
      expect(mins).toBeGreaterThan(3 * 4 * 5 - 1);
      for (const l of lines) {
        expect(l.pts).toBe(l.fgm * 2 + l.tpm + l.ftm);
        expect(l.fgm).toBeLessThanOrEqual(l.fga);
        expect(l.pf).toBeLessThanOrEqual(6);
      }
      expect(lines.filter((l) => l.started).length).toBe(5);
    }
    expect(f.hl.reduce((a, l) => a + l.pm, 0)).toBe((f.hs - f.as) * 5);
    // The bench plays.
    expect(f.hl.slice(5).some((l) => l.min > 0)).toBe(true);
    expect(sim.events.some((e) => e.k === "flip" && e.live)).toBe(true);
  }, 60_000);

  it("is the same game twice", () => {
    const a = play(7);
    expect(play(7).print()).toBe(a.print());
    expect(play(8).print()).not.toBe(a.print());
  }, 60_000);

  it("replays a person's game from the recorded thumbs, through every change of possession", () => {
    const rng = makeRng(6);
    const thumb = (sim: HoopSim, k: number) => {
      if (k % 30 === 0) sim.stick(0, rng.next() * 2 - 1, rng.next() * 2 - 1.3);
      if (k % 200 === 90) sim.shootDown(0);
      if (k % 200 === 124) sim.shootUp(0);
      if (k % 170 === 50) sim.pass(0);
      if (k % 230 === 10) sim.contest(0);
      if (k % 310 === 77) sim.steal(0);
      if (k % 900 === 400) sim.callCover(0, "zone");
    };
    const a = play(11, 2, [true, false], thumb);
    expect(a.phase).toBe("final");
    const again = HoopSim.replay({ seed: 11, off: [], teams: [bench(78, "h"), bench(76, "a")], mode: "game", quarter: 2, human: [true, false] }, a.inputs, a.n);
    expect(again.print()).toBe(a.print());
    expect(again.final()).toEqual(a.final());
  }, 60_000);

  it("a tie after four goes to overtime", () => {
    let seen = false;
    for (let seed = 1; seed <= 60 && !seen; seed++) {
      const sim = play(seed, 1);
      const f = sim.final();
      if (f.ot > 0) {
        seen = true;
        expect(f.q[0]!.length).toBe(4 + f.ot);
        expect(f.hs).not.toBe(f.as);
      }
    }
    expect(seen).toBe(true);
  }, 120_000);
});

describe("a saved game", () => {
  const bench = (v: number, k: string): PPlayer[] => Array.from({ length: 10 }, (_, i) => ({ ...guy(v, {}, 75 + (i % 5) * 2), id: `${k}${i}` }));
  it("comes back from the file step for step, and says so when it can't", () => {
    const sim = new HoopSim({ seed: 31, off: [], teams: [bench(78, "h"), bench(76, "a")], mode: "game", quarter: 1, human: [true, false] });
    for (let k = 0; k < 60 * 50; k++) {
      if (k % 45 === 0) sim.stick(0, Math.sin(k), -0.6);
      if (k % 300 === 200) sim.shootDown(0);
      if (k % 300 === 236) sim.shootUp(0);
      if (k % 300 === 90) sim.pass(0, -1);
      sim.step();
    }
    const tape = tapeOf(sim);
    const again = playTape(JSON.stringify(tape));
    expect(again.n).toBe(sim.n);
    expect(again.score).toEqual(sim.score);
    expect(again.ents.map((e) => [e.x, e.y])).toEqual(sim.ents.map((e) => [e.x, e.y]));
    expect(() => playTape(JSON.stringify({ ...tape, score: [99, 0] }))).toThrow(/: the game's rules have changed since$/);
    // (Saved where the sums come out differently, or before that was written down: that may be why, and it says so.)
    expect(() => playTape(JSON.stringify({ ...tape, score: [99, 0], sums: "other" }))).toThrow(/: it was played in another kind of browser/);
    expect(() => playTape(JSON.stringify({ ...tape, score: [99, 0], sums: undefined }))).toThrow(/rules have changed since, or it was played in another kind of browser/);
    expect(() => playTape("{}")).toThrow(/Not a saved/);
  });
});
