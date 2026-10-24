import { describe, expect, it } from "vitest";
import { defenseStyleEdges, playerStyle, vacatedHandoff, type UsageGame } from "@/lib/projection-context";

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

import { backupQbFactor, judgeFactor, PRIOR_EVIDENCE } from "@/lib/projection-context";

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
