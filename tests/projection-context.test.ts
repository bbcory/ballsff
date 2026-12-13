import { describe, expect, it } from "vitest";
import { defenseStyleEdges, playerStyle, qbSwitchMultiplier, QB_SWITCH_CAP, vacatedHandoff, leadsGone, dormantBack, handoffScale, backfieldPlan, topBackShare, inheritWork, seasonRates, type UsageGame } from "@/lib/projection-context";

const weeks = [1, 2, 3, 4, 5, 6];

describe("vacated workload hand-off", () => {
  it("bell-cow backfield sends most of the lost carries to the lead back", () => {
    const unit = [
      { playerId: "lead", carries: 18, targets: 0, lost: 0, activeRecently: true },
      { playerId: "rb2", carries: 6, targets: 0, lost: 1, activeRecently: true },
      { playerId: "rb3", carries: 1, targets: 0, lost: 0, activeRecently: true },
    ];
    const h = vacatedHandoff(unit, [], weeks);
    const lead = h.get("lead")?.carries ?? 0;
    const third = h.get("rb3")?.carries ?? 0;
    expect(lead / 6).toBeGreaterThan(0.75);
    expect(third).toBeLessThan(0.3);
  });

  it("committee backfield splits the lost work", () => {
    const unit = [
      { playerId: "a", carries: 9, targets: 0, lost: 0, activeRecently: true },
      { playerId: "b", carries: 9, targets: 0, lost: 0, activeRecently: true },
      { playerId: "c", carries: 8, targets: 0, lost: 1, activeRecently: true },
    ];
    const h = vacatedHandoff(unit, [], weeks);
    const a = h.get("a")!.carries;
    const b = h.get("b")!.carries;
    expect(Math.abs(a - b)).toBeLessThan(0.2);
  });

  it("team history beats the prior: the back who really took over gets the work", () => {
    // "c" missed weeks 5-6 and "b" (not "a") absorbed his carries.
    const games: UsageGame[] = [];
    for (const w of weeks) {
      const cOut = w >= 5;
      games.push({ playerId: "a", week: w, carries: 12, targets: 0, passAttempts: 0 });
      games.push({ playerId: "b", week: w, carries: cOut ? 14 : 4, targets: 0, passAttempts: 0 });
      if (!cOut) games.push({ playerId: "c", week: w, carries: 10, targets: 0, passAttempts: 0 });
    }
    const unit = [
      { playerId: "a", carries: 12, targets: 0, lost: 0, activeRecently: true },
      { playerId: "b", carries: 4, targets: 0, lost: 0, activeRecently: true },
      { playerId: "c", carries: 10, targets: 0, lost: 1, activeRecently: true },
    ];
    const h = vacatedHandoff(unit, games, weeks);
    expect(h.get("b")!.carries).toBeGreaterThan(h.get("a")?.carries ?? 0);
  });

  it("questionable moves only the expected lost share", () => {
    const unit = [
      { playerId: "lead", carries: 15, targets: 0, lost: 0.15, activeRecently: true },
      { playerId: "rb2", carries: 8, targets: 0, lost: 0, activeRecently: true },
    ];
    const moved = vacatedHandoff(unit, [], weeks).get("rb2")!.carries;
    expect(moved).toBeLessThanOrEqual(15 * 0.15);
    expect(moved).toBeGreaterThan(1);
  });

  it("an absence already two games old is not handed off again", () => {
    const unit = [
      { playerId: "lead", carries: 18, targets: 0, lost: 0, activeRecently: true },
      { playerId: "rb2", carries: 6, targets: 0, lost: 1, activeRecently: false },
    ];
    expect(vacatedHandoff(unit, [], weeks).size).toBe(0);
  });
});

describe("styles and defense splits", () => {
  it("tags running QBs from usage, and returns null without data", () => {
    const line = { pass_att: 30, rush_att: 8, rush_yd: 45 };
    expect(playerStyle("QB", [line, line])).toBe("qb_mobile");
    expect(playerStyle("QB", [line])).toBeNull();
  });

  it("finds a defense that is worse vs running QBs than vs QBs overall", () => {
    const games = [
      ...Array.from({ length: 4 }, () => ({ defense: "IND", position: "QB", style: "qb_mobile" as const, actual: 30, baseline: 20 })),
      ...Array.from({ length: 4 }, () => ({ defense: "IND", position: "QB", style: "qb_pocket" as const, actual: 18, baseline: 18 })),
    ];
    const edges = defenseStyleEdges(games);
    expect(edges.get("IND|qb_mobile")!.edge).toBeGreaterThan(1.03);
    expect(edges.get("IND|qb_pocket")!.edge).toBeLessThan(1);
  });
});

import { backupQbFactor, judgeFactor, PRIOR_EVIDENCE, roleChanged } from "@/lib/projection-context";

describe("backup QB and factor checks", () => {
  const starter = Array.from({ length: 5 }, () => ({ pass_att: 34, pass_yd: 260, pass_td: 2, pass_int: 0.5 }));
  it("a backup who has barely thrown is treated like a typical backup", () => {
    const f = backupQbFactor(starter, [])!;
    expect(f).toBeCloseTo(0.85, 2);
  });
  it("a backup who has played well keeps receivers closer to normal", () => {
    const good = Array.from({ length: 6 }, () => ({ pass_att: 33, pass_yd: 250, pass_td: 2, pass_int: 0.5 }));
    expect(backupQbFactor(starter, good)!).toBeGreaterThan(0.92);
  });
  it("no starter passing data means no adjustment", () => {
    expect(backupQbFactor([{ pass_att: 10, pass_yd: 80 }], [])).toBeNull();
  });
  it("a factor that makes misses worse is switched off once the sample is big enough", () => {
    const bad = Array.from({ length: 40 }, () => ({ actual: 10, withFactor: 13, withoutFactor: 11 }));
    expect(judgeFactor(bad).keep).toBe(false);
    expect(judgeFactor(bad.slice(0, 10)).keep).toBe(true);
    const good = Array.from({ length: 40 }, () => ({ actual: 10, withFactor: 10.5, withoutFactor: 12 }));
    expect(judgeFactor(good).keep).toBe(true);
  });
});

describe("judgeFactor prior evidence", () => {
  it("a small recent sample can't switch off a factor proven over a full season", () => {
    const recent = Array.from({ length: 139 }, () => ({ actual: 10, withFactor: 14.6, withoutFactor: 14.48 }));
    expect(judgeFactor(recent).keep).toBe(false);
    expect(judgeFactor(recent, PRIOR_EVIDENCE.routes).keep).toBe(true);
  });
});

describe("qbSwitchMultiplier (new starter arrives)", () => {
  // Jefferson: 22 games with Cousins, 8 with Wentz (who has been throwing).
  const cousins = { games: 22, rec: 7.6, recYd: 108.6, recTd: 0.6 };
  const wentz = { games: 8, rec: 6.2, recYd: 85.3, recTd: 0.45 };

  it("lifts receivers toward their history with the new QB, half on top of the market, capped", () => {
    const r = qbSwitchMultiplier({ together: cousins, recent: wentz, outlookRatio: null, anchored: true })!;
    expect(r.mult).toBeGreaterThan(1.08);
    expect(r.mult).toBeLessThanOrEqual(1 + QB_SWITCH_CAP);
    const raw = qbSwitchMultiplier({ together: cousins, recent: wentz, outlookRatio: null, anchored: false })!;
    expect(raw.mult).toBeGreaterThan(r.mult);
    expect(raw.mult).toBeLessThanOrEqual(1 + QB_SWITCH_CAP);
  });

  it("works as a downgrade too", () => {
    const r = qbSwitchMultiplier({ together: wentz, recent: cousins, outlookRatio: null, anchored: false })!;
    expect(r.mult).toBeLessThan(1);
    expect(r.mult).toBeGreaterThanOrEqual(1 - QB_SWITCH_CAP);
  });

  it("a game or two together barely counts; the outlook covers the rest", () => {
    const short = { games: 1, rec: 12, recYd: 200, recTd: 2 };
    const r = qbSwitchMultiplier({ together: short, recent: wentz, outlookRatio: 1.04, anchored: false })!;
    expect(r.weight).toBe(0.2);
    expect(r.mult).toBeLessThanOrEqual(1 + QB_SWITCH_CAP);
    expect(qbSwitchMultiplier({ together: null, recent: wentz, outlookRatio: 1.06, anchored: false })!.mult).toBeCloseTo(1.06);
  });

  it("does nothing without evidence or for tiny moves", () => {
    expect(qbSwitchMultiplier({ together: null, recent: wentz, outlookRatio: null, anchored: false })).toBeNull();
    expect(qbSwitchMultiplier({ together: wentz, recent: wentz, outlookRatio: null, anchored: false })).toBeNull();
    expect(qbSwitchMultiplier({ together: cousins, recent: { ...wentz, games: 1 }, outlookRatio: null, anchored: false })).toBeNull();
  });
});

describe("lead back newly out", () => {
  const m = (id: string, carries: number, lost = 0, activeRecently = true) => ({ playerId: id, carries, targets: 0, lost, activeRecently, position: "RB" });
  it("spots a lead back who is out and ignores a committee back or an old absence", () => {
    expect([...leadsGone([m("lead", 15, 1), m("b", 4), m("c", 2)])]).toEqual(["lead"]);
    expect([...leadsGone([m("a", 9, 1), m("b", 8), m("c", 7)])]).toEqual(["a"]); // the busiest back is the lead, even in a committee
    expect(leadsGone([m("a", 8, 1), m("b", 9), m("c", 7)]).size).toBe(0); // out, but not the busiest back
    // Miami, Dec 13, 2026: Gordon 11 of 25 carries (44%) fell a hair under the old 45% line.
    expect([...leadsGone([m("gordon", 11, 1), m("wright", 6), m("allen", 5), m("washington", 3)])]).toEqual(["gordon"]);
    expect(leadsGone([m("lead", 15, 1, false), m("b", 4)]).size).toBe(0); // already missed the last two
    expect(leadsGone([m("lead", 15, 0.15), m("b", 4)]).size).toBe(0); // questionable only
    expect(leadsGone([m("small", 5, 1), m("b", 2)]).size).toBe(0); // not enough carries to be a lead
  });
  it("still sees the lead when an earlier starter is sitting on IR with his old workload", () => {
    // Miami, Dec 2026: the September starter (out since Week 3) is still in the list at 16 carries.
    const unit = [m("september", 16, 1, false), m("lead", 13, 1), m("b", 3), m("c", 2)];
    expect([...leadsGone(unit)]).toEqual(["lead"]);
    const h = vacatedHandoff(unit, [], [11, 12, 13]);
    const b = h.get("b")!.carries;
    expect(b).toBeGreaterThan(5); // most of 13 carries, not a nudge
    expect(handoffScale({ line: 3, recent: 3, extra: b, damp: 0.75, leadGone: true, kind: "carries" }) * 3).toBeGreaterThan(8);
  });
  it("keeps the +60% cap for an ordinary bump", () => {
    expect(handoffScale({ line: 4, recent: 4, extra: 8, damp: 1, leadGone: false, kind: "carries" })).toBe(1.6);
    expect(handoffScale({ line: 10, recent: 10, extra: 2, damp: 1, leadGone: false, kind: "carries" })).toBeCloseTo(1.2);
  });
  it("gives the next man up the real workload when the lead is gone", () => {
    // 4 carries a game, handed 8: 12 carries, not 6.4.
    expect(handoffScale({ line: 4, recent: 4, extra: 8, damp: 1, leadGone: true, kind: "carries" })).toBeCloseTo(3);
    // Same with an outside number in the line: the recent + extra limit is the guard, not a trim.
    expect(handoffScale({ line: 4, recent: 4, extra: 8, damp: 0.75, leadGone: true, kind: "carries" })).toBeCloseTo(3);
  });
  it("is never less than the ordinary bump, whatever the outside number has done", () => {
    for (const line of [2, 4, 6, 8, 10, 12, 15])
      for (const recent of [1, 3, 6])
        for (const extra of [1, 4, 8])
          for (const damp of [0.75, 1]) {
            const args = { line, recent, extra, damp, kind: "carries" as const };
            expect(handoffScale({ ...args, leadGone: true })).toBeGreaterThanOrEqual(handoffScale({ ...args, leadGone: false }));
          }
  });
  it("once the outside number has already moved him, adds only the ordinary bump on top", () => {
    // Line 8 after the outside number moved (recent 4, handed 8): the ordinary bump, capped at +60%.
    expect(handoffScale({ line: 8, recent: 4, extra: 8, damp: 0.75, leadGone: true, kind: "carries" })).toBeCloseTo(1.6);
    // Line already at 12: the ordinary bump (capped at +60%), not the whole workload again.
    expect(handoffScale({ line: 12, recent: 4, extra: 8, damp: 0.75, leadGone: true, kind: "carries" })).toBeCloseTo(1.5);
    expect(handoffScale({ line: 15, recent: 4, extra: 8, damp: 0.75, leadGone: true, kind: "carries" })).toBeCloseTo(1.4);
  });
  it("stops at a sane workload and a sane multiple", () => {
    expect(handoffScale({ line: 10, recent: 10, extra: 18, damp: 1, leadGone: true, kind: "carries" })).toBeCloseTo(2); // 20 carries
    expect(handoffScale({ line: 0.6, recent: 0.6, extra: 12, damp: 1, leadGone: true, kind: "carries" })).toBe(8);
    expect(handoffScale({ line: 1, recent: 1, extra: 9, damp: 1, leadGone: true, kind: "targets" })).toBeCloseTo(6);
    expect(handoffScale({ line: 0, recent: 0, extra: 5, damp: 1, leadGone: true, kind: "carries" })).toBe(1);
  });
  it("splits a lead back's carries between the two backs behind him by their own work", () => {
    const unit = [m("lead", 15, 1), m("b", 4), m("c", 2.5)];
    const h = vacatedHandoff(unit, [], [11, 12, 13]);
    const b = h.get("b")!.carries, c = h.get("c")!.carries;
    expect(b).toBeGreaterThan(c);
    expect(b + c).toBeCloseTo(15 * 0.85, 1);
  });
});

describe("a factor is only switched off on real evidence", () => {
  it("keeps a factor whose extra miss is within chance", () => {
    // 60 players, each bumped half a point; results swing 7 points either way around the projection.
    const noisy = Array.from({ length: 60 }, (_, i) => {
      const swing = ((i * 37) % 15) - 7 + (i % 2 ? 0.4 : -0.3);
      return { actual: 10 + swing, withFactor: 10.5, withoutFactor: 10 };
    });
    const r = judgeFactor(noisy);
    expect(r.sample).toBe(60);
    expect(r.keep).toBe(true);
  });
  it("still switches off a factor that is clearly worse", () => {
    const bad = Array.from({ length: 60 }, (_, i) => ({ actual: 10 + (i % 3) - 1, withFactor: 14, withoutFactor: 10 }));
    expect(judgeFactor(bad).keep).toBe(false);
  });
});

describe("role change (the season-level pull sits out)", () => {
  it("fires when the weekly number is far from his season level, either way", () => {
    expect(roleChanged(9, 2)).toBe(true); // backup now starting
    expect(roleChanged(3, 14)).toBe(true); // starter benched
    expect(roleChanged(13, 11)).toBe(false);
    expect(roleChanged(2.5, 1)).toBe(false); // both tiny: ratio means nothing
    expect(roleChanged(null, 10)).toBe(false);
    expect(roleChanged(10, 0)).toBe(false);
  });
});

describe("backfield blueprint when the lead back is out", () => {
  const m = (id: string, carries: number, lost = 0, activeRecently = true) => ({ playerId: id, carries, targets: 0, lost, activeRecently, position: "RB" });
  const weeks = [8, 9, 10, 11, 12, 13];
  // A one-back team: the lead takes about 80% every week.
  const oneBack: UsageGame[] = weeks.flatMap((week) => [
    { playerId: "lead", week, carries: 16, targets: 0, passAttempts: 0 },
    { playerId: "b", week, carries: 3, targets: 0, passAttempts: 0 },
    { playerId: "c", week, carries: 1, targets: 0, passAttempts: 0 },
  ]);
  // A committee: the top back takes about 45%.
  const committee: UsageGame[] = weeks.flatMap((week) => [
    { playerId: "lead", week, carries: 9, targets: 0, passAttempts: 0 },
    { playerId: "b", week, carries: 7, targets: 0, passAttempts: 0 },
    { playerId: "c", week, carries: 4, targets: 0, passAttempts: 0 },
  ]);
  it("reads how concentrated a team's backfield is, pulled toward typical on few games", () => {
    const ids = new Set(["lead", "b", "c"]);
    expect(topBackShare(oneBack, weeks, ids).share).toBeGreaterThan(0.72);
    expect(topBackShare(committee, weeks, ids).share).toBeLessThan(0.55);
    expect(topBackShare(oneBack.filter((g) => g.week === 13), [13], ids).share).toBeCloseTo((0.8 + 0.62 * 3) / 4, 2);
    expect(topBackShare([], weeks, ids).share).toBeCloseTo(0.62);
  });
  it("a one-back team hands the next man most of the job, not a slice", () => {
    const unit = [m("lead", 16, 1), m("b", 3), m("c", 1)];
    const plan = backfieldPlan(unit, oneBack, weeks)!;
    expect(plan.successorId).toBe("b");
    expect(plan.carries.get("b")!).toBeGreaterThan(12);
    expect(plan.carries.get("c")!).toBeLessThan(6);
    // Two backups with similar work behind the lead (Miami, Dec 2026): the plain split treats them
    // as near equals; the blueprint gives the next man the lead job.
    const close = [m("lead", 13, 1), m("b", 3), m("c", 2.4)];
    const plain = 3 + vacatedHandoff(close, [], weeks).get("b")!.carries;
    const blue = backfieldPlan(close, oneBack, weeks)!.carries.get("b")!;
    expect(plain).toBeLessThan(10);
    expect(blue).toBeGreaterThan(11);
    // Nothing is invented: the room's carries (less a small leak) are all that is handed out.
    expect([...plan.carries.values()].reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(20);
  });
  it("a committee team stays a committee", () => {
    const one = backfieldPlan([m("lead", 16, 1), m("b", 3), m("c", 1)], oneBack, weeks)!.carries.get("b")!;
    const com = backfieldPlan([m("lead", 16, 1), m("b", 3), m("c", 1)], committee, weeks)!.carries.get("b")!;
    expect(com).toBeLessThan(one - 2);
  });
  it("uses the team's depth chart for who is next, unless the field clearly disagrees", () => {
    const unit = [m("lead", 16, 1), m("b", 3), m("c", 2.5)];
    expect(backfieldPlan(unit, oneBack, weeks, ["lead", "c", "b"])!.successorId).toBe("c");
    expect(backfieldPlan(unit, oneBack, weeks, ["lead", "c", "b"])!.by).toBe("depth");
    // Listed second but barely playing: the busiest backup is next.
    const stale = [m("lead", 16, 1), m("b", 5), m("c", 0.5)];
    expect(backfieldPlan(stale, oneBack, weeks, ["lead", "c", "b"])!.successorId).toBe("b");
    expect(backfieldPlan(stale, oneBack, weeks, [])!.by).toBe("usage");
  });
  it("does nothing without exactly one lead back newly out", () => {
    expect(backfieldPlan([m("lead", 16), m("b", 3)], oneBack, weeks)).toBeNull();
    expect(backfieldPlan([m("lead", 16, 1)], oneBack, weeks)).toBeNull();
    expect(backfieldPlan([m("a", 8, 1), m("b", 9), m("c", 7)], committee, weeks)).toBeNull(); // out, but not the busiest
    // A committee's busiest back out: there is a plan, and the next man gets a committee-sized share, not a one-back share.
    const plan = backfieldPlan([m("a", 9, 1), m("b", 8), m("c", 7)], committee, weeks)!;
    expect(plan.successorId).toBe("b");
    expect(plan.carries.get("b")!).toBeLessThan(14);
    expect(plan.carries.get("b")!).toBeGreaterThanOrEqual(8);
  });
});

describe("inherited work is valued at the job's rate, not a mop-up rate", () => {
  // Wright, Dec 12 2026: six carries at 3 yards with almost no touchdown chance.
  const line = { rush_att: 6, rush_yd: 18, rush_td: 0.06, rush_fd: 0.9, rec_tgt: 1.5, rec: 1.1, rec_yd: 6, rec_td: 0.02 };
  const lead = { rush_yd: 4.6, rush_td: 0.05, rush_fd: 0.26 };
  it("the extra carries are worth more than his own, and his own are untouched", () => {
    const out = inheritWork(line, "rush_att", 12, lead);
    expect(out.rush_att).toBe(12);
    // Own 18 yards + 6 extra at 0.35*3 + 0.35*4.6 + 0.3*4.2 = 3.92 a carry.
    expect(out.rush_yd).toBeCloseTo(18 + 6 * 3.92, 1);
    expect(out.rush_td!).toBeGreaterThan(0.06 * 2 + 0.1); // more than doubling his own rate would give
    expect(out.rec_tgt).toBe(1.5); // receiving untouched by a rushing change
    // Plain scaling (the old way) gave 36 yards.
    expect(out.rush_yd!).toBeGreaterThan(36 + 4);
  });
  it("falls back to a typical back when the lead's sample is small, and never lowers a line", () => {
    expect(inheritWork(line, "rush_att", 12, null).rush_yd).toBeCloseTo(18 + 6 * (0.35 * 3 + 0.65 * 4.2), 1);
    expect(inheritWork(line, "rush_att", 5, lead)).toBe(line);
    expect(inheritWork({ rec_tgt: 2 }, "rush_att", 10, lead)).toEqual({ rec_tgt: 2 });
  });
  it("a backup who is better than typical keeps his own rate on the extra work", () => {
    const good = { rush_att: 6, rush_yd: 36, rush_td: 0.3 };
    expect(inheritWork(good, "rush_att", 12, { rush_yd: 3.5, rush_td: 0.02, rush_fd: 0.2 }).rush_yd).toBe(72);
  });
  it("targets work the same way", () => {
    const out = inheritWork(line, "rec_tgt", 3.4, { rec: 0.8, rec_yd: 7, rec_td: 0.04, rec_fd: 0.3 });
    expect(out.rec_tgt).toBe(3.4);
    expect(out.rec!).toBeGreaterThan(2.4);
    expect(out.rush_att).toBe(6);
  });
  it("reads a lead back's season rates only from a real sample", () => {
    const games = Array.from({ length: 10 }, () => ({ rush_att: 15, rush_yd: 69, rush_td: 0.6, rush_fd: 4, rec_tgt: 3, rec: 2.4, rec_yd: 20 }));
    expect(seasonRates(games, "rush_att")!.rush_yd).toBeCloseTo(4.6);
    expect(seasonRates(games, "rec_tgt")!.rec).toBeCloseTo(0.8);
    expect(seasonRates(games.slice(0, 2), "rush_att")).toBeNull();
  });
});

describe("dormantBack (a healthy tag on a back who isn't really back)", () => {
  const u = (id: string, carries: number, lost: number, activeRecently: boolean) => ({ playerId: id, carries, targets: 0, lost, activeRecently, position: "RB" });
  it("is a back tagged healthy with no recent game and nothing in the weekly projection", () => {
    expect(dormantBack({ lost: 0, activeRecently: false, anchorPoints: null, teamGames: 12 })).toBe(true);
    expect(dormantBack({ lost: 0.15, activeRecently: false, anchorPoints: 0.4, teamGames: 12 })).toBe(true);
  });
  it("is not a back who played lately, is ruled out, or is expected back by the weekly projection", () => {
    expect(dormantBack({ lost: 0, activeRecently: true, anchorPoints: null, teamGames: 12 })).toBe(false);
    expect(dormantBack({ lost: 1, activeRecently: false, anchorPoints: null, teamGames: 12 })).toBe(false);
    expect(dormantBack({ lost: 0, activeRecently: false, anchorPoints: 11.5, teamGames: 12 })).toBe(false);
  });
  it("never applies in the first weeks, when nobody has a recent game yet", () => {
    expect(dormantBack({ lost: 0, activeRecently: false, anchorPoints: null, teamGames: 2 })).toBe(false);
  });
  it("is how the lead rule breaks: his old carries hide the lead, and zeroing them brings it back", () => {
    const withOld = [u("gordon", 17, 1, true), u("wright", 6, 0, true), u("allen", 3, 0, true), u("achane", 16, 0, false)];
    expect(leadsGone([...withOld.slice(0, 3), u("achane", 18, 0, false)]).has("gordon")).toBe(false);
    const fixed = withOld.map((m) => (m.playerId === "achane" ? { ...m, carries: 0 } : m));
    expect(leadsGone(fixed).has("gordon")).toBe(true);
  });
});
