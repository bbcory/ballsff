import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { DEF_LOOKS, PASS_PLAYS, RUN_PLAYS, type Play } from "@/lib/rebuild/play/design";
import { PlaySim, runBot, type PlayOptions } from "@/lib/rebuild/play/sim";
import type { RebuildPack } from "@/lib/rebuild/pack";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import type { Player } from "@/lib/rebuild/types";
import { CAREER_POSITIONS, type CareerPlayer, type Ratings } from "../../contract";
import { BADGES, badgeOfPerk, badgesOf, badgeUnlocks, HEAT_DOWNS, PERKS, perksOf, perksOfReal, signatureOf, simBadgeXp, xpFrom } from "./badges";
import { engine } from "./index";
import { tables } from "./tables";

const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack;
const save = newSave(pack, 6, 0, 3);
const L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));

describe("career football: badges", () => {
  it("about forty skill badges and the signature abilities, five rarities each, every one harder than the last", () => {
    const skill = BADGES.filter((b) => b.kind === "skill");
    expect(skill.length).toBeGreaterThanOrEqual(34);
    expect(BADGES.filter((b) => b.kind === "signature")).toHaveLength(13);
    expect(BADGES.some((b) => b.kind === "character")).toBe(false);
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length);
    expect(engine?.badges).toBe(BADGES);
    for (const b of BADGES) {
      expect(b.tiers, b.id).toHaveLength(5);
      expect(b.note.length).toBeGreaterThan(8);
      expect(b.note).not.toMatch(/\d/);
      expect(b.earn.length).toBeGreaterThan(8);
      for (let i = 1; i < 5; i++) {
        expect(b.tiers[i]!.xp, b.id).toBeGreaterThan(b.tiers[i - 1]!.xp);
        expect(b.cost[i], b.id).toBeGreaterThanOrEqual(b.cost[i - 1]!);
        for (const k of Object.keys(b.tiers[i]!.need)) expect(b.tiers[i]!.need[k], `${b.id} ${k}`).toBeGreaterThan(b.tiers[i - 1]!.need[k]!);
        expect(b.tiers[i]!.text, b.id).not.toBe(b.tiers[i - 1]!.text);
      }
      for (const p of b.positions ?? []) expect(CAREER_POSITIONS.nfl).toContain(p);
    }
    for (const pos of CAREER_POSITIONS.nfl) {
      expect(skill.filter((b) => b.positions?.includes(pos)).length, pos).toBeGreaterThanOrEqual(6);
      expect(BADGES.filter((b) => b.kind === "signature" && b.positions?.includes(pos)).length, pos).toBeGreaterThanOrEqual(1);
      // Every badge's gating rating is on that position's builder table, so the builder can show where it opens.
      const attrs = tables()[pos].groups.flatMap((g) => g.attrs);
      for (const b of BADGES.filter((x) => x.positions?.includes(pos))) for (const k of Object.keys(b.tiers[0]!.need)) expect(attrs, `${pos} ${b.id} needs ${k}`).toContain(k);
      expect(badgeUnlocks(pos, attrs.find((k) => badgeUnlocks(pos, k).length > 0)!).length).toBeGreaterThan(0);
    }
  });

  it("real players have badges from their ratings; nobody carries more than five onto the field", () => {
    const wr = [...rosterOf(save, 6)].filter((p) => p.p === "WR").sort((a, b) => b.ovr - a.ovr)[0] as Player;
    const has = badgesOf("WR", wr.a as Ratings, { ht: wr.ht, wt: wr.wt });
    expect(Object.keys(has).length).toBeGreaterThan(2);
    expect(Math.max(...Object.values(has))).toBeLessThanOrEqual(4);
    expect(Object.keys(perksOfReal(wr)).length).toBeLessThanOrEqual(5);
    expect(Object.keys(perksOfReal(wr)).length).toBeGreaterThan(0);
    // A poor player has few or none.
    expect(Object.keys(badgesOf("WR", Object.fromEntries(Object.keys(wr.a).map((k) => [k, 60]))))).toHaveLength(0);
  });

  it("only equipped, earned badges count for the career player, and his signature needs to be earned too", () => {
    const b = tables().RB.starters[0]!.build;
    const p = { pos: "RB", body: b.body, now: b.ceil, badges: { juke: { xp: 60, tier: 2 }, truck: { xp: 20, tier: 1 }, "sig-ankle": { xp: 200, tier: 3 } }, loadouts: [["juke"], ["truck"]], loadout: 0, sig: "sig-ankle" } as unknown as CareerPlayer;
    expect(perksOf(p)).toEqual({ juke: 0.035 });
    expect(perksOf({ ...p, loadout: 1 })).toEqual({ truck: 0.02 });
    expect(signatureOf(p)).toMatchObject({ ab: "ankle", name: "Ankle breaker", downs: HEAT_DOWNS[2], id: "sig-ankle" });
    // Its own edge is the same at every rarity; what comes on top starts at nothing and grows.
    const extra = (tier: number) => signatureOf({ ...p, badges: { "sig-ankle": { xp: 1, tier } } } as unknown as CareerPlayer)!.hot;
    expect(extra(1)).toBeUndefined();
    expect(extra(5)!["juke"]!).toBeGreaterThan(extra(3)!["juke"]!);
    expect(signatureOf({ ...p, sig: "sig-cannon" })).toBeNull();
    expect(signatureOf({ ...p, badges: {} })).toBeNull();
  });

  it("progress comes from doing the badge's own job, and a simulated line earns less", () => {
    const xp = xpFrom("WR", { "rec.catch": 6, "rec.tough": 2, "rec.yac": 1, good: 4, great: 1 });
    expect(xp["hands"]).toBe(6);
    expect(xp["contested"]).toBe(6);
    expect(xp["tackler"]).toBeUndefined();
    expect(xp["sig-route"]).toBeGreaterThan(0);
    const sim = simBadgeXp("WR", { rec: 6, tgt: 9, recyd: 80, snaps: 55 });
    expect(sim["hands"]).toBeGreaterThan(0);
    expect(sim["hands"]).toBeLessThan(6);
    expect(engine?.simBadgeXp("QB", { cmp: 20, att: 30, pyd: 240, snaps: 60 })["dart"]).toBeGreaterThan(0);
  });

  it("every perk has a badge and a meaning", () => {
    for (const k of Object.keys(PERKS)) expect(CAREER_POSITIONS.nfl.some((p) => badgeOfPerk(k, p)), k).toBe(true);
  });

  // The engine: each of these turns one perk far up for one man and checks the number it is supposed to move.
  const many = (n: number, f: (k: number) => PlayOptions, perks: (o: PlayOptions) => PlayOptions["perks"]) => {
    const tally = { base: [] as ReturnType<typeof runBot>[], up: [] as ReturnType<typeof runBot>[] };
    for (let k = 0; k < n; k++) {
      tally.base.push(runBot(f(k)));
      const o = f(k);
      tally.up.push(runBot({ ...o, perks: perks(o) }));
    }
    return tally;
  };
  const opt = (play: Play, k: number): PlayOptions => ({ off: L(k % 32), def: L((k * 3 + 7) % 32), play, look: DEF_LOOKS[k % 4]!, los: 30, rng: makeRng(300 + k) });
  const rate = (rs: ReturnType<typeof runBot>[], f: (r: ReturnType<typeof runBot>) => boolean) => rs.filter(f).length / rs.length;
  const avg = (rs: ReturnType<typeof runBot>[]) => rs.reduce((t, r) => t + (r.kind === "run" || r.kind === "pass" ? r.yards : 0), 0) / rs.length;

  it("a down with no badges is exactly the down it always was", () => {
    for (let k = 0; k < 20; k++) {
      const play = [...PASS_PLAYS, ...RUN_PLAYS][k * 3 % 40]!;
      expect(runBot({ ...opt(play, k), perks: {} })).toEqual(runBot(opt(play, k)));
    }
  });

  it("receiving badges: more catches for the receivers who have them", () => {
    const t = many(240, (k) => opt(PASS_PLAYS[k % PASS_PLAYS.length]!, k), (o) => Object.fromEntries([...o.off.WR, ...o.off.TE, ...o.off.RB].map((p) => [p.id, { hands: 0.05, contest: 0.3, possession: 0.2, route: 1.2, release: 1 }])));
    expect(rate(t.up, (r) => r.kind === "pass")).toBeGreaterThan(rate(t.base, (r) => r.kind === "pass") + 0.03);
  }, 60_000);

  it("coverage badges: fewer catches, more picks", () => {
    const t = many(300, (k) => opt(PASS_PLAYS[k % PASS_PLAYS.length]!, k), (o) => Object.fromEntries([...o.def.CB, ...o.def.S, ...o.def.LB].map((p) => [p.id, { cover: 1.2, react: 0.5, breakup: 0.25, picks: 3, press: 1, recover: 0.8 }])));
    expect(rate(t.up, (r) => r.kind === "pass")).toBeLessThan(rate(t.base, (r) => r.kind === "pass") - 0.04);
    expect(rate(t.up, (r) => r.kind === "int")).toBeGreaterThan(rate(t.base, (r) => r.kind === "int"));
  }, 60_000);

  it("runner badges: more yards a carry; tackling badges: fewer", () => {
    const runs = (perks: Record<string, number>, side: "o" | "d") => many(260, (k) => opt(RUN_PLAYS[k % 6]!, k), (o) => Object.fromEntries((side === "o" ? o.off.RB : [...o.def.LB, ...o.def.S, ...o.def.CB, ...o.def.EDGE, ...o.def.IDL]).map((p) => [p.id, perks])));
    const o = runs({ juke: 0.3, spin: 0.3, truck: 0.3, stiff: 0.15, breakaway: 0.08, fallFwd: 1.5 }, "o");
    expect(avg(o.up)).toBeGreaterThan(avg(o.base) + 0.5);
    const d = runs({ tackle: 0.14, shed: 0.8 }, "d");
    expect(avg(d.up)).toBeLessThan(avg(d.base) - 0.2);
  }, 60_000);

  it("pass rush badges: the quarterback goes down more", () => {
    const t = many(300, (k) => opt(PASS_PLAYS[(k * 7) % PASS_PLAYS.length]!, k), (o) => Object.fromEntries([...o.def.EDGE, ...o.def.IDL].map((p) => [p.id, { rushWin: 1.2 }])));
    // (The scripted passer gets rid of it fast, so sacks are rare either way: what moves is how often he is hurried into a bad result.)
    const bad = (r: ReturnType<typeof runBot>) => r.kind === "sack" || r.kind === "away" || r.kind === "int";
    expect(rate(t.up, bad)).toBeGreaterThan(rate(t.base, bad) * 1.25);
  }, 60_000);

  it("passing badges: a quarterback under pressure and throwing deep is more accurate", () => {
    const o = opt(PASS_PLAYS[2]!, 5);
    const spread = (perks: PlayOptions["perks"], pressure: number, depth: number) => {
      const sim = new PlaySim({ ...o, perks });
      sim.snap();
      (sim as unknown as { pressure: number }).pressure = pressure;
      return (sim as unknown as { spread(d: number, k: string, s: number): number }).spread(depth, "touch", 1);
    };
    const qb = o.off.QB.id;
    expect(spread({ [qb]: { pressAcc: 0.45 } }, 0.9, 12)).toBeLessThan(spread({}, 0.9, 12) * 0.9);
    expect(spread({ [qb]: { pressAcc: 0.45 } }, 0, 12)).toBe(spread({}, 0, 12));
    expect(spread({ [qb]: { deepAcc: 0.25 } }, 0, 30)).toBeCloseTo(spread({}, 0, 30) * 0.75, 5);
    expect(spread({ [qb]: { shortAcc: 0.25 } }, 0, 5)).toBeCloseTo(spread({}, 0, 5) * 0.75, 5);
  });

  it("a badge that mattered says so, once a down", () => {
    let seen = 0;
    for (let k = 0; k < 40 && !seen; k++) {
      const o = opt(RUN_PLAYS[k % 6]!, k);
      const sim = new PlaySim({ ...o, perks: { [o.off.RB[0]!.id]: { juke: 0.3, stiff: 0.2 } } });
      const all: string[] = [];
      sim.snap();
      for (let i = 0; i < 60 * 12 && !sim.result; i++) {
        if (sim.phase === "run" && i % 30 === 0) sim.juke(1);
        sim.step();
        all.push(...sim.events.splice(0));
      }
      const mine = all.filter((e) => e.startsWith("perk:"));
      expect(new Set(mine).size).toBe(mine.length);
      seen += mine.length;
    }
    expect(seen).toBeGreaterThan(0);
  });
});
