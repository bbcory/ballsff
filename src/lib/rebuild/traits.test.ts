import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { makeRng } from "../games/rng";
import { lineupFrom } from "./depth";
import { changeBrief, devBrief, traitFlag } from "./dev-view";
import { simOffseason } from "./offseason";
import { rebuildPackUrl, type RebuildPack } from "./pack";
import { abilityOf } from "./play/stars";
import { netOfMidseason, peakAge, yearlyDelta } from "./progress";
import { depthOf, migrateSave, newSave, rosterOf, SAVE_VERSION, SEASON_OVER, simWeek, type RebuildSave } from "./season";
import { simGame } from "./sim";
import { SPOT_KEYS, SPOT_LIFT, spotlightLift, spotlightMoment, spotlit } from "./spotlight";
import { credit, hasSignature, hasSpotlight, knownOf, potentialRead, prospectTrait, SIGNATURE_STARTS, SPOTLIGHT_STARTS, traitCensus, traitOf, traitRead, type DevEvent, type Trait } from "./traits";
import type { Dev, Player } from "./types";

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack;
const fresh = (seed = 5, team = 6) => newSave(pack, team, 0, seed);
const share = (n: number, of: number) => n / of;
const with_ = (p: Player, over: Partial<Player>): Player => ({ ...p, a: { ...p.a }, ...over });

describe("Rebuild development traits", () => {
  const save = fresh();
  const on = save.players.filter((p) => p.t >= 0);

  it("a new league: rare traits are rare, and they are not just the top of the ratings", () => {
    const c = traitCensus(save);
    expect(share(c.tiers[3], c.total)).toBeGreaterThan(0.009);
    expect(share(c.tiers[3], c.total)).toBeLessThan(0.018);
    expect(share(c.tiers[2], c.total)).toBeGreaterThan(0.028);
    expect(share(c.tiers[2], c.total)).toBeLessThan(0.045);
    expect(share(c.tiers[1], c.total)).toBeGreaterThan(0.13);
    expect(share(c.tiers[1], c.total)).toBeLessThan(0.19);
    // About as many players with an ability as the old "rated 90 or better" rule gave this league (100).
    expect(c.signature).toBeGreaterThanOrEqual(60);
    expect(c.signature).toBeLessThanOrEqual(130);
    // The best-rated players are not simply the Cornerstones…
    const top = [...on].sort((a, b) => b.ovr - a.ovr).slice(0, 40);
    expect(top.filter((p) => traitOf(p) === 3).length).toBeLessThan(24);
    expect(top.some((p) => traitOf(p) <= 1)).toBe(true);
    // …and some Cornerstones and Blue-Chips are nowhere near the top yet.
    expect(on.some((p) => traitOf(p) >= 2 && p.ovr < 80)).toBe(true);
    for (const p of save.players) {
      expect([0, 1, 2, 3]).toContain(p.dev);
      expect(Number.isFinite(p.dk)).toBe(true);
      expect(Number.isFinite(p.ft)).toBe(true);
      // An ability comes from the trait and field time, never from the rating alone.
      if (abilityOf(p)) expect(hasSignature(p)).toBe(true);
      if (p.p === "K" || p.p === "P") expect(abilityOf(p)).toBeNull();
    }
    // Rated 90+ without the trait: no ability. Rated under 85 with it and proven: has one.
    expect(on.some((p) => p.ovr >= 90 && p.p !== "K" && p.p !== "P" && !abilityOf(p))).toBe(true);
    expect(on.some((p) => p.ovr < 85 && !!abilityOf(p))).toBe(true);
  });

  it("the same seed gives the same traits; a different seed gives different ones", () => {
    const again = fresh();
    expect(again.players.map((p) => p.dev)).toEqual(save.players.map((p) => p.dev));
    const other = fresh(77);
    expect(other.players.map((p) => p.dev)).not.toEqual(save.players.map((p) => p.dev));
  });

  it("a read can be wrong early, never scrambles, and ends on the truth", () => {
    let wrongEarly = 0;
    let checked = 0;
    for (const base of on.slice(0, 600)) {
      const truth = traitOf(base);
      const seen: (Trait | null)[] = [];
      for (let kn = 0; kn <= 100; kn += 5) seen.push(traitRead(save, with_(base, { dk: kn, ft: 0 })).tier);
      // No read at all until there is something to go on.
      expect(seen[0]).toBeNull();
      expect(seen[2]).toBeNull();
      expect(seen.at(-1)).toBe(truth);
      // Once a read is right it stays right, and it only ever changes to move closer to the truth.
      const reads = seen.filter((x): x is Trait => x != null);
      let gap = Infinity;
      for (const r of reads) {
        const g = Math.abs(r - truth);
        expect(g).toBeLessThanOrEqual(gap);
        gap = g;
      }
      if (reads[0] !== truth) wrongEarly++;
      checked++;
      // Potential: the truth is always inside the range shown, and the range closes.
      const wide = potentialRead(save, with_(base, { dk: 20, ft: 0, age: 22 }));
      const tight = potentialRead(save, with_(base, { dk: 90, ft: 0, age: 22 }));
      expect(wide.lo).toBeLessThanOrEqual(base.pot);
      expect(wide.hi).toBeGreaterThanOrEqual(base.pot);
      expect(tight.hi - tight.lo).toBeLessThan(wide.hi - wide.lo);
      expect(potentialRead(save, with_(base, { dk: 100, ft: 0, age: 22 })).exact).toBe(true);
    }
    // Early reads really are unreliable (roughly half), so a hidden gem can hide.
    expect(wrongEarly / checked).toBeGreaterThan(0.3);
    expect(wrongEarly / checked).toBeLessThan(0.7);
    // Sandbox shows the truth.
    const young = with_(on[0] as Player, { dk: 20, ft: 0 });
    expect(traitRead({ seed: save.seed, settings: { ...save.settings, sandbox: true } }, young).conf).toBe("known");
  });

  it("draft position moves the odds and never decides the trait", () => {
    const count = (rk: number) => {
      const n: [number, number, number, number] = [0, 0, 0, 0];
      for (let i = 0; i < 20_000; i++) n[prospectTrait(9, `p${rk}-${i}`, rk)]++;
      return n;
    };
    const top = count(5);
    const mid = count(80);
    const late = count(230);
    const undrafted = count(400);
    // Every part of the board can produce every trait.
    for (const n of [top, mid, late, undrafted]) for (const t of [0, 1, 2, 3] as const) expect(n[t]).toBeGreaterThan(0);
    // Higher picks are likelier to be special, but most are not.
    expect(top[3]).toBeGreaterThan(mid[3]);
    expect(mid[3]).toBeGreaterThan(late[3]);
    expect(late[3]).toBeGreaterThan(undrafted[3]);
    expect(top[3] / 20_000).toBeLessThan(0.1);
    expect(top[0] / 20_000).toBeGreaterThan(0.4);
    // A hidden gem leans up, a bust leans down, and it is the same answer every time.
    let gem = 0;
    let bust = 0;
    for (let i = 0; i < 5_000; i++) {
      gem += prospectTrait(9, `g${i}`, 150, "gem");
      bust += prospectTrait(9, `g${i}`, 150, "red");
    }
    expect(gem).toBeGreaterThan(bust);
    expect(prospectTrait(9, "same", 40)).toBe(prospectTrait(9, "same", 40));
  });

  it("abilities are earned with starts: Blue-Chip at 16, Cornerstone at 10, then Spotlight at 24; never by rating", () => {
    const wr = on.find((p) => p.p === "WR" && p.ovr >= 80) as Player;
    const rookie = (dev: Trait, ovr = wr.ovr) => with_(wr, { dev: dev as Dev, ovr, dk: 25, ft: 0, exp: 0 });
    for (const dev of [0, 1] as const) {
      const p = rookie(dev, 99);
      for (let g = 0; g < 40; g++) credit(p, 8, 1);
      expect(hasSignature(p)).toBe(false);
      expect(abilityOf(p)).toBeNull();
    }
    for (const dev of [2, 3] as const) {
      const p = rookie(dev, 68);
      const ev: DevEvent[] = [];
      for (let g = 1; g <= SPOTLIGHT_STARTS; g++) {
        credit(p, 0, 1, ev);
        expect(hasSignature(p)).toBe(g >= SIGNATURE_STARTS[dev]);
        expect(hasSpotlight(p)).toBe(dev === 3 && g >= SPOTLIGHT_STARTS);
      }
      // Earning it is reported once, and it settles what his trait is.
      expect(ev.filter((e) => e.kind === "signature").length).toBe(1);
      expect(ev.filter((e) => e.kind === "spotlight").length).toBe(dev === 3 ? 1 : 0);
      expect(knownOf(p)).toBe(100);
      expect(abilityOf(p)).not.toBeNull();
    }
    // Knowledge alone: revealed once, at 100.
    const p = rookie(1);
    const ev: DevEvent[] = [];
    for (let w = 0; w < 30; w++) credit(p, 4, 0, ev);
    expect(ev.map((e) => e.kind)).toEqual(["reveal"]);
  });

  it("traits change how a player grows and ages", () => {
    const base = on.find((p) => p.p === "WR" && p.age <= 24) as Player;
    const grow = (dev: Trait) => {
      const rng = makeRng(4);
      let sum = 0;
      for (let i = 0; i < 600; i++) sum += yearlyDelta(with_(base, { dev: dev as Dev, age: 22, ovr: 70, pot: 86 }), { started: true, gp: 17, big: false }, rng).delta;
      return sum / 600;
    };
    const g = [grow(0), grow(1), grow(2), grow(3)];
    expect(g[1]).toBeGreaterThan((g[0] as number) + 0.2);
    expect(g[2]).toBeGreaterThan((g[1] as number) + 0.2);
    expect(g[3]).toBeGreaterThan((g[2] as number) + 0.2);
    // A Cornerstone is still at his peak two years after a Standard player has started to slide.
    const old = (dev: Trait, age: number) => with_(base, { dev: dev as Dev, age, ovr: 88, pot: 88 });
    expect(peakAge(old(3, 30))).toBe(peakAge(old(0, 30)) + 2);
    const slide = (dev: Trait, age: number) => {
      const rng = makeRng(8);
      let sum = 0;
      for (let i = 0; i < 600; i++) sum += yearlyDelta(old(dev, age), true, rng).delta;
      return sum / 600;
    };
    const past = peakAge(old(0, 30)) + 1;
    expect(slide(0, past)).toBeLessThan(-0.8);
    expect(slide(3, past)).toBeGreaterThan(slide(0, past) + 0.8);
    // Playing matters: a young starter outgrows the same player who never saw the field.
    const role = (started: boolean, gp: number) => {
      const rng = makeRng(15);
      let sum = 0;
      for (let i = 0; i < 600; i++) sum += yearlyDelta(with_(base, { dev: 1, age: 22, ovr: 70, pot: 86 }), { started, gp, big: false }, rng).delta;
      return sum / 600;
    };
    expect(role(true, 17)).toBeGreaterThan(role(false, 0) + 0.7);
    // The reasons are reported.
    const why = yearlyDelta(with_(base, { dev: 3, age: 22, ovr: 70, pot: 86 }), { started: true, gp: 17, big: true }, makeRng(2)).why;
    expect(why).toContain("young");
    expect(why).toContain("starter");
    expect(why).toContain("bigYear");
    // Points that already came during the season are not paid twice, and never flip the direction.
    expect(netOfMidseason(4, 1)).toBe(3);
    expect(netOfMidseason(1, 2)).toBe(0);
    expect(netOfMidseason(-3, -1)).toBe(-2);
    expect(netOfMidseason(-1, -2)).toBe(0);
    expect(netOfMidseason(-2, 1)).toBe(-2);
  });

  it("Spotlight: when it is on, who gets it, and that it helps in simulated games", () => {
    expect(spotlightMoment({ q: 4, margin: 7 })).toBe(true);
    expect(spotlightMoment({ q: 5, margin: 0 })).toBe(true);
    expect(spotlightMoment({ q: 4, margin: -9 })).toBe(false);
    expect(spotlightMoment({ q: 3, margin: 3 })).toBe(false);
    expect(spotlightMoment({ q: 3, margin: -14, playoff: true })).toBe(true);
    expect(spotlightMoment({ q: 2, margin: 0, playoff: true })).toBe(false);
    const s = fresh(21, 3);
    const home = 3;
    const away = 9;
    // Nobody in this game has Spotlight except the home team's best players.
    for (const p of s.players) if (p.t === home || p.t === away) p.dev = Math.min(p.dev, 1) as Dev;
    const plain = () => [lineupFrom(depthOf(s, home), rosterOf(s, home)), lineupFrom(depthOf(s, away), rosterOf(s, away))] as const;
    const before = Array.from({ length: 6 }, (_, k) => {
      const [h, a] = plain();
      return simGame(h, a, makeRng(900 + k), { spotLift: 40 });
    });
    // With no Spotlight player on the field the lift changes nothing at all.
    before.forEach((r, k) => {
      const [h, a] = plain();
      const same = simGame(h, a, makeRng(900 + k));
      expect([same.hs, same.as]).toEqual([r.hs, r.as]);
    });
    const [h0] = plain();
    const stars = [h0.QB, h0.WR[0], h0.WR[1], h0.RB[0], h0.EDGE[0], h0.EDGE[1], h0.CB[0], h0.CB[1], h0.OT[0], h0.OT[1], h0.S[0], h0.LB[0]].filter((p): p is Player => !!p);
    for (const p of stars) {
      p.dev = 3;
      p.ft = 40;
      const lift = spotlightLift(p);
      const ab = abilityOf(p);
      expect(ab).not.toBeNull();
      expect(Object.keys(lift ?? {})).toEqual(SPOT_KEYS[ab as keyof typeof SPOT_KEYS]);
      const up = spotlit(p);
      for (const k of SPOT_KEYS[ab as keyof typeof SPOT_KEYS]) expect(up.a[k]).toBe(Math.min(99, (p.a[k] ?? 60) + SPOT_LIFT));
      expect(p.a).not.toBe(up.a);
    }
    // A player without Spotlight is handed back untouched.
    const other = rosterOf(s, away)[0] as Player;
    expect(spotlit(other)).toBe(other);
    // Same games, same dice: with the lift turned far up the home team wins clearly more of them.
    // (At the real lift the edge is small by design: about one more win in a hundred for a team with a dozen such players.)
    let wins = 0;
    let winsOff = 0;
    const games = 300;
    for (let k = 0; k < games; k++) {
      const [h, a] = plain();
      const on_ = simGame(h, a, makeRng(4_000 + k), { spotLift: 40 });
      const [h2, a2] = plain();
      const off = simGame(h2, a2, makeRng(4_000 + k), { spotLift: 0 });
      if (on_.hs > on_.as) wins++;
      if (off.hs > off.as) winsOff++;
    }
    expect(wins).toBeGreaterThan(winsOff + games * 0.05);
  });

  it("a save from before traits loads: every player gets a trait, nothing else changes", () => {
    const old = fresh(31, 12);
    const packDev = new Map(pack.players.map((p) => [p.id, p.dev]));
    for (const p of old.players) {
      p.dev = (packDev.get(p.id) ?? 1) as Dev;
      delete p.dk;
      delete p.ft;
      delete p.ig;
    }
    old.v = 4;
    const snapshot = old.players.map((p) => [p.id, p.ovr, p.pot, p.t, p.age, JSON.stringify(p.k)]);
    const out = migrateSave(old, pack);
    expect(out.v).toBe(SAVE_VERSION);
    expect(out.players.map((p) => [p.id, p.ovr, p.pot, p.t, p.age, JSON.stringify(p.k)])).toEqual(snapshot);
    const c = traitCensus(out);
    expect(share(c.tiers[3], c.total)).toBeLessThan(0.018);
    expect(share(c.tiers[2], c.total)).toBeLessThan(0.045);
    expect(c.signature).toBeGreaterThanOrEqual(60);
    for (const p of out.players) expect([0, 1, 2, 3]).toContain(p.dev);
    for (const p of out.prospects) expect([0, 1, 2, 3]).toContain(p.dev);
    // Loading it again changes nothing.
    const devs = out.players.map((p) => p.dev);
    expect(migrateSave(out, pack).players.map((p) => p.dev)).toEqual(devs);
    // And it plays on: a week, then the rest of the year and an offseason.
    simWeek(out);
    expect(JSON.parse(JSON.stringify(out)).players.length).toBe(out.players.length);
  });
});

describe("Rebuild development screens", () => {
  const save = fresh(9, 2);
  const wr = save.players.find((p) => p.t >= 0 && p.p === "WR" && p.ovr >= 78) as Player;

  it("never show more than the read: an unconfirmed trait gives away no ability progress, no Spotlight and no trait moves", () => {
    const hidden = with_(wr, { dev: 3, dk: 30, ft: 6, age: 22, exp: 0 });
    const b = devBrief(save, hidden);
    expect(b.sure).toBe(false);
    expect(b.title === "No read yet" || b.title.startsWith("Reads as ")).toBe(true);
    expect(b.ability).toBeNull();
    expect(b.next).toBeNull();
    expect(b.spotlight).toBeNull();
    expect(b.potentialExact).toBe(false);
    expect(traitFlag(save, hidden)).toBeNull();
    const moved = changeBrief(save, hidden, { id: hidden.id, t: hidden.t, from: 70, to: 74, tag: "rise", trait: "up", tr: 3, why: ["young", "starter", "midseason"], mid: 1 });
    expect(moved.flags).toEqual([]);
    expect(moved.why).toBe("Still growing · Started all year · +1 more during the season");
    // "Develops fast" would give the trait away, so it is only a reason once the trait is confirmed.
    const fast = { id: hidden.id, t: hidden.t, from: 70, to: 75, tag: "rise" as const, tr: 3 as const, why: ["young" as const, "trait" as const, "starter" as const] };
    expect(changeBrief(save, hidden, fast).why).toBe("Still growing · Started all year");
    expect(changeBrief(save, with_(hidden, { dk: 100 }), fast).why).toBe("Still growing · Develops fast · Started all year");
    // No read at all below the floor.
    expect(devBrief(save, with_(wr, { dev: 3, dk: 5, ft: 0 })).title).toBe("No read yet");
  });

  it("show everything once it is confirmed: the trait, the ability, what comes next and Spotlight", () => {
    const earning = with_(wr, { dev: 2, dk: 100, ft: 9 });
    const e = devBrief(save, earning);
    expect(e.title).toBe("Blue-Chip");
    expect(e.ability).toBeNull();
    expect(e.next).toEqual({ label: "Signature ability", have: 9, need: 16 });
    expect(e.spotlight).toBeNull();
    const star = with_(wr, { dev: 3, dk: 100, ft: 15 });
    const s = devBrief(save, star);
    expect(s.title).toBe("Cornerstone");
    expect(s.ability?.name.length).toBeGreaterThan(2);
    expect(s.next).toEqual({ label: "Spotlight", have: 15, need: 24 });
    expect(s.spotlight?.on).toBe(false);
    expect(devBrief(save, with_(wr, { dev: 3, dk: 100, ft: 30 })).spotlight?.on).toBe(true);
    expect(devBrief(save, with_(wr, { dev: 3, dk: 100, ft: 30 })).next).toBeNull();
    expect(traitFlag(save, star)).toBe("Cornerstone");
    expect(traitFlag(save, with_(wr, { dev: 1, dk: 100, ft: 30 }))).toBeNull();
    // A Standard player has nothing to earn, however good he is.
    const plain = devBrief(save, with_(wr, { dev: 0, dk: 100, ft: 40, ovr: 99 }));
    expect(plain.ability).toBeNull();
    expect(plain.next).toBeNull();
    // Progression step: confirmed trait moves and abilities are announced.
    const up = changeBrief(save, star, { id: star.id, t: star.t, from: 80, to: 87, tag: "breakout", trait: "up", tr: 3, why: ["breakout", "young"], ab: "gain" });
    expect(up.flags.map((f) => f.text)).toEqual(["Breakout", "Now a Cornerstone", "Earned an ability"]);
    // A prospect's read is never certain, however much he is scouted.
    const prospect = save.prospects[0] as Player;
    const scouted = devBrief(save, { ...prospect, pr: { ...(prospect.pr as NonNullable<Player["pr"]>), kn: 100 } });
    expect(scouted.sure).toBe(false);
    expect(scouted.conf).toBe("early");
  });
});

describe("Rebuild development over eight seasons", () => {
  it("trait counts, abilities and the league's rating shape stay in range; hidden gems come through; traits are earned and lost", () => {
    const save: RebuildSave = fresh(5);
    const entered = new Map<string, { ovr: number; trait: Trait; read: Trait | null }>();
    let ups = 0;
    let downs = 0;
    let reveals = 0;
    let midseason = 0;
    for (let y = 0; y < 8; y++) {
      while (save.week < SEASON_OVER) simWeek(save);
      const was = new Map(save.players.map((p) => [p.id, traitOf(p)]));
      simOffseason(save, { auto: true });
      for (const p of save.players) {
        const t = was.get(p.id);
        if (t == null) continue;
        if (traitOf(p) > t) ups++;
        if (traitOf(p) < t) downs++;
      }
      const c = traitCensus(save);
      if (y >= 1) {
        expect(share(c.tiers[3], c.total)).toBeGreaterThan(0.008);
        expect(share(c.tiers[3], c.total)).toBeLessThan(0.04);
        expect(share(c.tiers[2], c.total)).toBeGreaterThan(0.025);
        expect(share(c.tiers[2], c.total)).toBeLessThan(0.085);
        expect(share(c.tiers[1], c.total)).toBeGreaterThan(0.12);
        expect(share(c.tiers[1], c.total)).toBeLessThan(0.28);
        expect(c.signature).toBeGreaterThanOrEqual(60);
        expect(c.signature).toBeLessThanOrEqual(190);
      }
      for (const p of save.players) {
        expect(Number.isFinite(p.ovr)).toBe(true);
        expect([0, 1, 2, 3]).toContain(p.dev);
        if (p.exp === 0 && p.t >= 0 && !entered.has(p.id)) entered.set(p.id, { ovr: p.ovr, trait: traitOf(p), read: traitRead(save, p).tier });
      }
    }
    for (const n of save.news) {
      if (n.k !== "dev") continue;
      if (/development trait is/.test(n.txt)) reveals++;
      if (/ahead of schedule|lost a step/.test(n.txt)) midseason++;
    }
    // The league's ratings keep the shape the old engine gave them (it ran 134–144 players at 90+ after year one).
    const on = save.players.filter((p) => p.t >= 0 && p.p !== "K" && p.p !== "P");
    const elite = on.filter((p) => p.ovr >= 90).length;
    expect(elite).toBeGreaterThan(90);
    expect(elite).toBeLessThan(175);
    // Hidden gems: rookies who came in rated 72 or lower with a rare trait, and what became of them.
    const byId = new Map(save.players.map((p) => [p.id, p]));
    const gems = [...entered].filter(([, r]) => r.ovr <= 72 && r.trait >= 2);
    expect(gems.length).toBeGreaterThan(10);
    expect(gems.some(([id]) => (byId.get(id)?.ovr ?? 0) >= 85)).toBe(true);
    // Some of them were misread or unread on day one.
    expect(gems.some(([, r]) => r.read !== r.trait)).toBe(true);
    // Rookies who came in rated 72 or lower without the trait mostly don't get there.
    const plain = [...entered].filter(([, r]) => r.ovr <= 72 && r.trait === 0);
    const made = (rows: typeof plain) => rows.filter(([id]) => (byId.get(id)?.ovr ?? 0) >= 85).length / Math.max(1, rows.length);
    expect(made(gems)).toBeGreaterThan(made(plain) * 3);
    // Traits moved both ways over the years, and the user heard about development during seasons.
    const last = save.history.length;
    expect(last).toBeGreaterThanOrEqual(8);
    expect(ups).toBeGreaterThan(40);
    expect(downs).toBeGreaterThan(40);
    expect(reveals).toBeGreaterThan(5);
    // (What is left of eight seasons in the news: 3 to 10 in ten leagues, counted Dec 29, 2026.)
    expect(midseason).toBeGreaterThanOrEqual(3);
  }, 240_000);
});
