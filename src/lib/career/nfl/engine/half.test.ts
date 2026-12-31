/** A game half played before the newer rules (me.ts WINDOWS, CATCHERS, BACKERS) finishes as it was begun. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { rebuildPackUrl, type RebuildPack } from "@/lib/rebuild/pack";
import type { GameAsk } from "../../contract";
import { footAsk } from "../../../../../scripts/film/ask";
import { autoStep } from "./auto";
import { onScale } from "./me";
import { keptNight, nightOf, writeNight } from "./night";
import { keepSession, openSession } from "./open";
import type { CareerSession } from "./session";

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack;
const box = new Map<string, string>();
beforeEach(() => {
  box.clear();
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v), removeItem: (k: string) => void box.delete(k) };
});
afterEach(() => void delete (globalThis as { localStorage?: unknown }).localStorage);
const O = { arcade: true, rotate: false };
/** A finished builder's man, so every one of the newer rules has something to change. */
function built(pos: "QB" | "LB" | "WR", level: "pro" | "college"): GameAsk {
  const a = footAsk(pack, pos, 3, "full");
  return { ...a, level, player: { ...a.player, open: true, base: 50, norm: 90, now: Object.fromEntries(Object.keys(a.player.now).map((k) => [k, 96])) } as GameAsk["player"] };
}
function downs(s: CareerSession, most: number) {
  const rng = makeRng(7);
  for (let b = s.next(), n = 0; b && n < most; b = ++n < most ? s.next() : null) {
    b.down.sim.snap();
    for (let i = 0; i < 2400 && !b.down.sim.result; i++) autoStep(b.down, 0.7, rng), b.down.step();
    s.done(b.down.report());
  }
}

describe("a game kept from before the newer rules", () => {
  for (const [pos, level] of [["QB", "college"], ["QB", "pro"], ["LB", "pro"], ["WR", "college"]] as const) {
    it(`${pos} in ${level}: a new game has them, one kept without the mark does not`, () => {
      const ask = built(pos, level), fresh = openSession(ask, O);
      expect(fresh.sharp).toBe(true);
      downs(fresh, 6);
      keepSession(ask, O, fresh);
      expect(openSession(ask, O).sharp).toBe(true);
      const { sharp: _, ...was } = keptNight(nightOf(ask))!;
      writeNight(was);
      const old = openSession(ask, O);
      expect([old.sharp, old.downs.length]).toEqual([false, fresh.downs.length]);
      const b = old.next()!, me = (old as unknown as { me: { a: unknown; solid?: boolean } }).me;
      expect(b.down.sim.o.strict).toBeUndefined();
      expect([me.a, !!me.solid]).toEqual([onScale(ask, true).me.a, false]);
      expect(old.ask.them).toEqual(onScale(ask, true).ask.them);
      // (And the mark is what makes the difference: a passer's is in the two teams, a linebacker's and a receiver's in the man.)
      expect(onScale(ask, true, true)).not.toEqual(onScale(ask, true));
      downs(old, 4);
      // (Written down again, it still has none.)
      keepSession(ask, O, old);
      expect(keptNight(nightOf(ask))!.sharp).toBeUndefined();
    });
  }
});
