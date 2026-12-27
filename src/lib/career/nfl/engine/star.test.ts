import { expect, it } from "vitest";
import type { Player } from "@/lib/rebuild/types";
import { star } from "@/lib/rebuild/play/rated";

it("the best receivers alone are held near the real records: nobody at 88 or under, no other position", () => {
  const p = (pos: string, ovr: number) => ({ p: pos, ovr, a: {} }) as unknown as Player;
  expect([75, 85, 88].map((o) => star(p("WR", o)))).toEqual([0, 0, 0]);
  expect(star(p("WR", 97))).toBe(1);
  expect(star(p("WR", 99))).toBe(1);
  expect(star(p("WR", 92))).toBeLessThan(star(p("WR", 94)));
  expect(["TE", "RB", "QB", "CB"].map((x) => star(p(x, 97)))).toEqual([0, 0, 0, 0]);
});
