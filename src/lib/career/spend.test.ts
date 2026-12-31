import { describe, expect, it } from "vitest";
import { categories, spendOf, usedIn } from "./badge-points";
import { spendTraining, fillBadges } from "./spend";
import { begin, testKit } from "./nba/world/testkit";
import { tableOf } from "./core";

const k = testKit();
const s = begin(k, { pos: "SG" });
const t = tableOf(k, s.player)!;
const rich = { ...s.player, points: 31, badges: Object.fromEntries(k.engine.badges.map((d) => [d.id, { xp: 200, tier: 0 as const }])) };

describe("spend for me", () => {
  const out = spendTraining(t, rich);
  it("spends what it can, never past a ceiling, and spreads it", () => {
    expect(out.points).toBeLessThan(rich.points);
    for (const [a, v] of Object.entries(out.now)) expect(v).toBeLessThanOrEqual(Math.max(rich.now[a]!, rich.ceil[a]!));
    const up = Object.keys(out.now).filter((a) => out.now[a]! > rich.now[a]!);
    expect(up.length).toBeGreaterThan(3);
    expect(t.overall(out.now)).toBeGreaterThan(t.overall(rich.now));
  });
  it("is the same every time and touches nothing when nothing waits", () => {
    expect(spendTraining(t, rich)).toEqual(out);
    expect(spendTraining(t, s.player)).toEqual({ ...s.player, points: s.player.points ? spendTraining(t, s.player).points : 0 });
  });
});

describe("fill them for me", () => {
  it("stays inside each category and takes nothing off", () => {
    if (!rich.pie) return;
    const defs = k.engine.badges;
    const out = fillBadges(t, rich, defs, "pro", new Set());
    for (const c of categories(t, out, defs)) expect(usedIn(t, c.k, spendOf(out), defs)).toBeLessThanOrEqual(c.have);
    for (const [id, tier] of Object.entries(spendOf(rich))) expect(spendOf(out)[id]!).toBeGreaterThanOrEqual(tier);
    expect(Object.keys(spendOf(out)).length).toBeGreaterThan(0);
  });
});
