/** Nobody who speaks in either sport is left to a body drawn by chance (a boy with cereal came out a grown man). */
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { loadPacks } from "./packs";
import { whoIs } from "./who";

vi.mock("@/lib/rebuild/arcade", async (real) => ({ ...(await real<object>()), arcadeOn: () => true }));

describe("every speaker has a look of their own", () => {
  for (const sport of ["nba", "nfl"] as const)
    it(sport, async () => {
      vi.stubGlobal("fetch", async (u: string) => ({ ok: true, json: async () => JSON.parse(readFileSync("public" + String(u).split("?")[0], "utf8")) }));
      const save = { sport, seed: 7, player: { sport, age: 24, body: { ht: 76, wt: 200 }, look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "crew", color: "#15110f" }, beard: { style: "none", color: "#15110f" } } }, world: { stage: "pro", seed: 7 }, tale: { people: {} }, story: { cast: {} } } as never;
      const bare = new Set<string>(), child: number[] = [];
      for (const m of (await loadPacks(sport)).flatMap((p) => [...p.moments, ...(p.quiet ?? [])]) as { lines?: { who: string }[]; choices?: { lines?: { who: string }[] }[] }[]) {
        for (const { who } of [...(m.lines ?? []), ...(m.choices ?? []).flatMap((c) => c.lines ?? [])]) {
          // (The narrator, the player and words on a phone never stand in a scene.)
          if (/^(narrator|you|me|unknown number)$/i.test(who) || /\.(phone|text)$/.test(who)) continue;
          // (A coach goes by his title on the screen, not by the bare id.)
          const w = whoIs(save, who, /^(milo|renner)$/.test(who) ? `Coach ${who}` : who);
          if (!w) bare.add(who);
          else if (/\b(boy|girl|child)\b/i.test(who)) child.push(w.face.ht);
        }
      }
      expect([...bare]).toEqual([]);
      for (const ht of child) expect(ht).toBeLessThan(62);
    });
});
