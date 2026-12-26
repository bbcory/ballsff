import { describe, expect, it } from "vitest";
import { testPlayer } from "@/lib/career/nfl/world/testkit";
import { stand } from "./lot/game";
import { LOT_YOU, lotPlayer } from "./you";

describe("park football, his career player in the Lot", () => {
  it("is himself, with ratings near the stand-in's and his own shape kept", () => {
    const c = testPlayer("QB", 70, { seed: 5, ceil: 30 });
    const was = JSON.stringify(c);
    const p = lotPlayer(c);
    const base = stand();
    expect(p.id).toBe(c.id);
    expect(p.j).toBe(c.num);
    expect(p.ht).toBe(c.body.ht);
    expect(p.look).toBe(c.look);
    const [a, b] = [p.a as unknown as Record<string, number>, base.a as unknown as Record<string, number>];
    for (const k of Object.keys(b)) expect(Math.abs(a[k]! - b[k]!), k).toBeLessThanOrEqual(LOT_YOU.most);
    // A passer still throws better than he tackles, by more than the stand-in does.
    expect(a["ths"]! - a["tak"]!).toBeGreaterThan(b["ths"]! - b["tak"]!);
    // Reading only.
    expect(JSON.stringify(c)).toBe(was);
  });
});
