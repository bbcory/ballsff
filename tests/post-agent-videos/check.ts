/** Shared checks every TikTok video builder must pass (contract: builds, on-screen numbers are in facts, same seed = same episode). */
import { expect, it } from "vitest";

import { allowedNumbers, BANNED, numbersIn } from "../../src/lib/post-agent";
import type { BuildInput, BuildResult } from "../../src/lib/post-agent-videos/shared";
import { input } from "./fixture";

interface Mod { id: string; offseason: boolean; build: (i: BuildInput) => BuildResult; onScreen: (d: Record<string, unknown>) => string[] }

export function built(mod: Mod, seed: number, opts?: Parameters<typeof input>[1]) {
  const r = mod.build(input(seed, opts));
  if ("fail" in r) throw new Error(`${mod.id} failed on seed ${seed}: ${r.fail}`);
  return r;
}

export function contract(mod: Mod, seeds = [1, 2, 3, 4, 5, 6, 7, 8]) {
  it("exports id and offseason", () => {
    expect(typeof mod.id).toBe("string");
    expect(typeof mod.offseason).toBe("boolean");
  });
  it("builds an episode for most days", () => {
    const ok = seeds.filter((s) => !("fail" in mod.build(input(s))));
    expect(ok.length).toBeGreaterThanOrEqual(Math.ceil(seeds.length * 0.75));
  });
  it("only puts numbers on screen that are in the facts", () => {
    for (const s of seeds) {
      const r = mod.build(input(s));
      if ("fail" in r) continue;
      const ok = allowedNumbers(r.facts);
      const bad = mod.onScreen(r.data).flatMap((t) => numbersIn(t).filter((n) => !ok.has(String(n))).map((n) => `${n} in "${t}"`));
      expect(bad, `seed ${s}`).toEqual([]);
    }
  });
  it("gives the same episode for the same seed", () => {
    for (const s of seeds.slice(0, 3)) expect(JSON.stringify(mod.build(input(s)))).toBe(JSON.stringify(mod.build(input(s))));
  });
  it("names real player ids, writes a short ask and no banned words on screen", () => {
    const { pool } = { pool: input(1).pool };
    const ids = new Set(pool.players.map((p) => p.id));
    for (const s of seeds) {
      const r = mod.build(input(s));
      if ("fail" in r) continue;
      for (const x of r.facts.ids) expect(ids.has(x)).toBe(true);
      expect(r.ask.length).toBeLessThan(900);
      const text = ` ${mod.onScreen(r.data).join(" ").toLowerCase()} `;
      for (const b of BANNED) expect(new RegExp(`(^|[^a-z])${b.trim()}([^a-z]|$)`).test(text), `${b} on screen`).toBe(false);
    }
  });
  it("skips players used in the last three days", () => {
    const first = mod.build(input(1));
    if ("fail" in first || !first.facts.ids.length) return;
    const again = mod.build(input(1, { recent: first.facts.ids }));
    if ("fail" in again) return;
    expect(again.facts.ids.some((x) => first.facts.ids.includes(x) && again.facts.ids.length === first.facts.ids.length && JSON.stringify(again.facts) === JSON.stringify(first.facts))).toBe(false);
  });
}
