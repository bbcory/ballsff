import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { FX, SIGS, type BadgeId } from "@/lib/rebuild/nba/play/career";
import { HoopSim, type Ev, type PPlayer } from "@/lib/rebuild/nba/play/sim";
import { meets } from "../../math";
import { BADGES, badgesOf, badgeXp, simBadgeXp, XP } from "./badges";
import { askFor, playOut, squad } from "./game.test";
import { engine } from "./index";
import { toGame } from "./player";
import { mePlayer } from "./player.test";
import { TABLES } from "./tables";
import { Thumb } from "./thumb";

const withBadges = (b: Record<string, number>, sig?: string): PPlayer => {
  const p = toGame(mePlayer(1, 0, 26));
  return { ...p, cx: { ...p.cx!, b, ...(sig ? { sig } : {}) } };
};
/** One set shot off the feed from the same spot with the same thumb: the make chance the game gave it. */
function chanceOf(me: PPlayer, spot: [number, number]): number {
  const sim = new HoopSim({ seed: 4, off: [me], feed: true, spots: [spot], career: { team: 0, id: me.id, chem: 50, trust: 50 } });
  let got = -1;
  for (let shot = 0; shot < 2; shot++) {
    for (let k = 0; k < 400 && !(sim.ball.state === "held" && sim.ents[0]!.act === "idle"); k++) sim.step();
    sim.shootDown(0);
    const s = sim.ents[0]!.shot!;
    for (let k = 0; k < 200 && sim.ents[0]!.shot === s; k++) {
      if (s.rel < 0 && s.t >= s.ideal + 9) sim.shootUp(0);
      sim.step();
    }
    const ev = [...sim.events].reverse().find((e): e is Extract<Ev, { k: "release" }> => e.k === "release")!;
    got = ev.chance;
  }
  return got;
}

describe("career basketball badges", () => {
  it("has about forty skill badges in six groups and five signature abilities, each with five rarities that ask for more", () => {
    const skill = BADGES.filter((b) => b.kind === "skill");
    expect(skill.length).toBeGreaterThanOrEqual(40);
    expect(new Set(skill.map((b) => b.group))).toEqual(new Set(["fin", "sht", "ply", "def", "reb", "phy"]));
    expect(BADGES.filter((b) => b.kind === "signature").map((b) => b.id).sort()).toEqual([...SIGS].sort());
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length);
    expect(BADGES.map((b) => b.id).sort()).toEqual(Object.keys(FX).sort());
    expect(engine!.badges).toBe(BADGES);
    for (const b of BADGES) {
      expect(b.tiers.length).toBe(5);
      expect(b.note.length).toBeGreaterThan(8);
      expect(b.earn.length).toBeGreaterThan(4);
      expect(new Set(b.tiers.map((t) => t.text)).size).toBe(5);
      const fx = FX[b.id as BadgeId];
      for (let i = 1; i < 5; i++) {
        expect(fx[i]!).toBeGreaterThan(fx[i - 1]!);
        expect(b.tiers[i]!.xp).toBeGreaterThan(b.tiers[i - 1]!.xp);
        expect(b.cost[i]!).toBeGreaterThanOrEqual(b.cost[i - 1]!);
        for (const k of Object.keys(b.tiers[i]!.need)) expect(b.tiers[i]!.need[k]!).toBeGreaterThanOrEqual(b.tiers[i - 1]!.need[k]!);
      }
      expect(b.tiers[4]!.xp).toBe(XP[4]);
    }
  });

  it("lets every position's starter builds reach Gold in something, and marks the builder's sliders", () => {
    for (const pos of ["PG", "SG", "SF", "PF", "C"] as const) {
      for (const s of TABLES[pos].starters) {
        const gold = BADGES.filter((b) => b.kind === "skill" && meets({ body: s.build.body }, s.build.ceil, b.tiers[2]!));
        expect(gold.length).toBeGreaterThanOrEqual(4);
      }
    }
    const marks = TABLES.SG.unlocks("tp");
    expect(marks.some((m) => m.kind === "badge" && m.label.startsWith("Deadeye"))).toBe(true);
    expect(marks.some((m) => m.kind === "ability")).toBe(true);
    expect(marks.map((m) => m.at)).toEqual([...marks.map((m) => m.at)].sort((a, b) => a - b));
  });

  it("works out a real player's badges from his ratings, never Legend, never more than a loadout holds", () => {
    const shooter = { ins: 78, mid: 92, tp: 96, ft: 94, hnd: 88, pas: 76, orb: 40, drb: 55, idf: 50, pdf: 80, stl: 66, blk: 40, ath: 70, iq: 88 };
    const b = badgesOf("PG", shooter, { ht: 74, wt: 185 }, 92);
    expect(b["deadeye"]).toBeGreaterThanOrEqual(3);
    expect(["catch", "corner", "limitless", "pullup", "window", "ftace", "middy"].filter((id) => (b[id] ?? 0) >= 3).length).toBeGreaterThanOrEqual(3);
    expect(b["rimprot"]).toBeUndefined();
    expect(Math.max(...Object.values(b))).toBeLessThanOrEqual(4);
    const cost = Object.entries(b).reduce((n, [id, t]) => n + BADGES.find((x) => x.id === id)!.cost[t - 1]!, 0);
    expect(cost).toBeLessThanOrEqual(25);
    const big = badgesOf("C", { ins: 90, mid: 50, tp: 40, ft: 60, hnd: 40, pas: 50, orb: 92, drb: 94, idf: 93, pdf: 55, stl: 50, blk: 95, ath: 80, iq: 75 }, { ht: 85, wt: 260 }, 88);
    expect(big["rimprot"]).toBeGreaterThanOrEqual(3);
    expect(big["deadeye"]).toBeUndefined();
    expect(Object.keys(badgesOf("SF", { ins: 55, mid: 55, tp: 55, ft: 60, hnd: 55, pas: 55, orb: 50, drb: 55, idf: 55, pdf: 55, stl: 50, blk: 45, ath: 60, iq: 50 }, {}, 58)).length).toBeLessThanOrEqual(1);
  });

  it("changes exactly its one number in the game", () => {
    const top: [number, number] = [25, 24];
    const base = chanceOf(withBadges({}), top);
    // Catch and Shoot and Middy Magician both apply to a set mid-range shot off the feed.
    expect(chanceOf(withBadges({ catch: 3 }), top) - base).toBeCloseTo(FX.catch[2], 5);
    expect(chanceOf(withBadges({ catch: 5 }), top) - base).toBeCloseTo(FX.catch[4], 5);
    expect(chanceOf(withBadges({ middy: 2 }), top) - base).toBeCloseTo(FX.middy[1], 5);
    // A badge for something else does nothing here.
    expect(chanceOf(withBadges({ corner: 5, acrobat: 5, rimprot: 5 }), top)).toBeCloseTo(base, 9);
    const corner: [number, number] = [2.2, 6];
    expect(chanceOf(withBadges({ corner: 4 }), corner) - chanceOf(withBadges({}), corner)).toBeCloseTo(FX.corner[3], 5);
    const deep: [number, number] = [25, 35];
    expect(chanceOf(withBadges({ limitless: 5 }), deep)).toBeGreaterThan(chanceOf(withBadges({}), deep) + 0.03);
  });

  it("lights the signature ability from good plays, for 25 seconds, and tells the screen", () => {
    const me = withBadges({ "sig.zone": 3 }, "sig.zone");
    const mates = squad("u", 70, 5);
    const sim = new HoopSim({ seed: 8, off: [mates[0]!, me, mates[2]!, mates[3]!, mates[4]!], def: squad("t", 55, 5), mode: "half", human: [true, false], career: { team: 0, id: me.id, chem: 90, trust: 90 } });
    const thumb = new Thumb(sim, makeRng(3), 0.95);
    let lit = -1;
    let top = 0;
    for (let n = 0; n < 60 * 60 * 6 && lit < 0; n++) {
      thumb.press();
      sim.step();
      top = Math.max(top, sim.sigHeat);
      if (sim.n < sim.sigUntil) lit = sim.n;
    }
    expect(top).toBeGreaterThan(30);
    expect(lit).toBeGreaterThan(0);
    expect(sim.sigUntil - lit).toBe(25 * 60);
    expect(sim.events.some((e) => e.k === "badge" && e.id === "sig.zone")).toBe(true);
    expect(sim.sig(me, "sig.zone")).toBe(FX["sig.zone"][2]);
    expect(sim.sigHeat).toBe(0);
  });

  it("with the tap: it waits for him, lasts three trips each way, and comes back with him from the bench", () => {
    const me = withBadges({ "sig.zone": 3 }, "sig.zone");
    const start = (tap: { heat: number; left: number }, at: { q: number; left: number }) =>
      new HoopSim({ seed: 8, off: [], teams: [[me, ...squad("u", 70, 9)], squad("t", 70)], mode: "game", quarter: 4, human: [true, false], start: { ...at, score: [0, 0], fouls: [0, 0], off: 0, pf: [Array(10).fill(0), Array(10).fill(0)], energy: [Array(10).fill(1), Array(10).fill(1)] }, career: { team: 0, id: me.id, chem: 90, trust: 90, tap } } as never);
    // Full from an earlier stretch: still his, and nothing happens until he asks.
    const sim = start({ heat: 100, left: 0 }, { q: 1, left: 200 });
    const thumb = new Thumb(sim, makeRng(3), 0.7);
    const run = (until: () => boolean, most = 60 * 150) => {
      let n = 0;
      for (; n < most && !until(); n++) (thumb.press(), sim.step());
      return n;
    };
    run(() => false, 60 * 20);
    expect(sim.sigReady).toBe(true);
    expect(sim.sig(me, "sig.zone")).toBe(0);
    expect(sim.takeOver()).toBe(true);
    expect(sim.takeOver()).toBe(false);
    expect(sim.sig(me, "sig.zone")).toBe(FX["sig.zone"][2]);
    let [turns, was] = [0, sim.offTeam];
    run(() => (sim.offTeam !== was && ((was = sim.offTeam), turns++), sim.sigLeft === 0));
    expect(turns).toBe(6);
    expect(sim.sig(me, "sig.zone")).toBe(0);
    // Two takeovers take turns: when one goes out the other one fills, and then the first again.
    const both = withBadges({ "sig.zone": 3, "sig.lockin": 2 }, "sig.zone");
    both.cx!.kind = "sht";
    both.cx!.also = { sig: "sig.lockin", kind: "def" };
    const pair = new HoopSim({ seed: 8, off: [], teams: [[both, ...squad("u", 70, 9)], squad("t", 70)], mode: "game", quarter: 4, human: [true, false], start: { q: 1, left: 220, score: [0, 0], fouls: [0, 0], off: 0, pf: [Array(10).fill(0), Array(10).fill(0)], energy: [Array(10).fill(1), Array(10).fill(1)] }, career: { team: 0, id: both.id, chem: 90, trust: 90, tap: { heat: 100, left: 0 } } } as never);
    const hand = new Thumb(pair, makeRng(3), 0.7);
    const go = (until: () => boolean) => {
      for (let n = 0; n < 60 * 150 && !until(); n++) (hand.press(), pair.step());
    };
    go(() => pair.n > 60);
    expect(pair.takeOver()).toBe(true);
    expect([pair.sig(both, "sig.zone") > 0, pair.sig(both, "sig.lockin") > 0]).toEqual([true, false]);
    go(() => pair.sigLeft === 0);
    expect(both.cx!.sig).toBe("sig.lockin");
    pair.sigHeat = 100;
    expect(pair.takeOver()).toBe(true);
    expect([pair.sig(both, "sig.zone") > 0, pair.sig(both, "sig.lockin") > 0]).toEqual([false, true]);
    // Half used when he sat: the rest is there when he is back.
    expect(start({ heat: 0, left: 4 }, { q: 2, left: 200 }).sig(me, "sig.zone")).toBe(FX["sig.zone"][2]);
    // Never used: on by itself in the last two minutes.
    const late = start({ heat: 100, left: 0 }, { q: 4, left: 119 });
    for (let n = 0; n < 60 * 12; n++) late.step();
    expect(late.sigLeft).toBeGreaterThan(0);
  });

  it("fills faster from his own kind of play, and stops count", () => {
    const run = (kind: string) => {
      const me = withBadges({ "sig.lockin": 3 }, "sig.lockin");
      me.cx!.kind = kind;
      const mates = squad("u", 70, 5);
      const sim = new HoopSim({ seed: 8, off: [mates[0]!, me, mates[2]!, mates[3]!, mates[4]!], def: squad("t", 55, 5), mode: "half", human: [true, false], career: { team: 0, id: me.id, chem: 90, trust: 90 } });
      const raw = sim as unknown as { charge: (e: unknown, what: string) => void };
      return { sim, raw, me };
    };
    const one = (kind: string, what: string) => {
      const { sim, raw, me } = run(kind);
      raw.charge(sim.ents.find((e) => e.pl.id === me.id), what);
      return sim.sigHeat;
    };
    expect(one("def", "stop")).toBeCloseTo(9 * 1.4, 5);
    expect(one("sht", "stop")).toBeCloseTo(9 * 0.8, 5);
    expect(one("def", "stop")).toBeGreaterThan(one("sht", "stop"));
    // Over a stretch of real play a good part of the misses are somebody's stop (whoever was on the shooter), never all.
    const { me } = run("def");
    const us = squad("t", 55, 5);
    const sim = new HoopSim({ seed: 8, off: squad("u", 60, 5), def: [us[0]!, me, us[2]!, us[3]!, us[4]!], mode: "half", human: [false, false], career: { team: 1, id: me.id, chem: 90, trust: 90 } });
    const raw = sim as unknown as { charge: (e: unknown, what: string) => void };
    let stops = 0;
    raw.charge = (e, what) => void (what === "stop" && (e as { team: number }).team === 1 && stops++);
    for (let n = 0; n < 60 * 60 * 10; n++) sim.step();
    const misses = sim.events.filter((e) => e.k === "miss").length;
    expect(misses).toBeGreaterThan(8);
    expect(stops).toBeGreaterThan(misses * 0.15);
    expect(stops).toBeLessThan(misses);
  });

  it("earns progress from what he did, by hand or simmed", () => {
    const hand = badgeXp({ toughJ: 2, ast: 3, stop: 2, dunk: 1, poster: 1 }, { min: 34, pts: 22, fgm: 8, fga: 17, tpm: 3, tpa: 7, ftm: 3, fta: 4, reb: 6, orb: 1, ast: 5, stl: 1, blk: 1, tov: 2 }, true);
    expect(hand["deadeye"]).toBeGreaterThan(6);
    expect(hand["dimer"]).toBeGreaterThan(5);
    expect(hand["posterizer"]).toBeGreaterThan(8);
    expect(hand["lobfin"]).toBeUndefined();
    const sim = simBadgeXp("SG", { min: 34, pts: 22, fgm: 8, fga: 17, tpm: 3, tpa: 7, ftm: 3, fta: 4, reb: 6, orb: 1, ast: 5, stl: 1, blk: 1, tov: 2 });
    expect(sim["deadeye"]).toBeGreaterThan(0);
    expect(sim["deadeye"]).toBeLessThan(hand["deadeye"]! * 0.2);
    const r = playOut(askFor("full", 77)).result;
    expect(Object.keys(r.badgeXp).length).toBeGreaterThan(8);
    for (const id of Object.keys(r.badgeXp)) expect(BADGES.some((b) => b.id === id)).toBe(true);
  }, 60_000);
});
