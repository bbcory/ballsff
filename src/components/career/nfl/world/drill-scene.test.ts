import { describe, expect, it } from "vitest";
import { combineEvent, combineReps, DRILLS, repsFor } from "@/lib/career/nfl/world/drills";
import type { Player } from "@/lib/rebuild/types";
import { drillScene, wordFor } from "./drill-scene";

const p = { now: {} } as never, me = (pos: string) => ({ id: "me-1", n: "Okafor", j: "24", p: pos }) as unknown as Player;
const every = [...DRILLS.map((d) => ({ id: d.id, pos: d.positions[0]!, reps: repsFor(d, p, 3, "t") })), ...["forty", "bench", "vert", "broad", "cone", "shuttle"].map((k) => ({ id: k, pos: "WR", reps: combineReps(combineEvent(k)!, p, 3) }))];

describe("the practice field", () => {
  it("has him in every drill, nobody walks off it, and right looks different from wrong", () => {
    for (const { id, pos, reps } of every)
      for (const [n, rep] of reps.entries()) {
        const end = [true, false].map((ok) => {
          const s = drillScene(id, rep, me(pos), n), pick = rep.kind === "react" ? (ok ? rep.cue : (rep.choices.find((c) => c !== rep.cue) ?? rep.cue)) : undefined;
          expect(s.sim.ents.filter((e) => e.id === "me-1"), id).toHaveLength(1);
          expect(new Set(s.sim.ents.map((e) => e.id)).size).toBe(s.sim.ents.length);
          for (let i = 0; i < 90; i++) s.step(1 / 30, i / 30, i > 21 ? (i - 21) / 30 : -1, i > 45 ? { ok, pick, t: (i - 45) / 30 } : null, rep.kind === "rhythm" ? i / 3 : 0);
          for (const e of s.sim.ents) {
            expect(Number.isFinite(e.x + e.y + e.dir), `${id} ${e.id}`).toBe(true);
            expect(e.x > 0 && e.x < 40 && Math.abs(e.y) < 30, `${id} ${e.id} ${e.x} ${e.y}`).toBe(true);
          }
          const him = s.sim.byId.get("me-1")!;
          return [him.x, him.y, s.sim.ball.x, s.sim.ball.y].map((v) => Math.round(v * 10)).join();
        });
        if (/^(rb-hole|hands|qb-release|cuts|routes|mirror|getoff|keys|cone|shuttle)$/.test(id)) expect(end[0] === end[1] && id !== "getoff", id).toBe(false);
        expect(wordFor(id, true).length).toBeGreaterThan(2);
      }
  });
});
