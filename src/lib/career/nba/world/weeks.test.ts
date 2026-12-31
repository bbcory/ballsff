import { afterEach, describe, expect, it } from "vitest";
import { forceArcade } from "@/lib/rebuild/arcade";
import { drillById, drillsFor, WEEK_GAMES as FOOTBALL } from "../../nfl/world/drills";
import { drillIdOf } from "./drills";
import { drillOf, drillTodo, weekDrill, WEEK_GAMES } from "./week";
import type { HoopsWorld } from "./state";
import type { CareerPlayer } from "../../contract";

afterEach(() => forceArcade(false));
const w = (season: number) => ({ seed: 7, season }) as unknown as HoopsWorld;
const p = (pos: string) => ({ pos }) as unknown as CareerPlayer;

describe("drills that feel alike made one", () => {
  it("never the same game two weeks running, and every name plays", () => {
    forceArcade(true);
    for (const pos of Object.keys(WEEK_GAMES)) {
      const year = Array.from({ length: 24 }, (_, wk) => weekDrill(w(2030), p(pos), wk).id);
      year.slice(1).forEach((id, i) => expect(id, pos).not.toBe(year[i]));
      expect(new Set(year).size).toBe(6);
      expect(year).not.toContain("ft");
      expect(year).not.toContain("finish");
    }
    for (const [pos, ids] of Object.entries(FOOTBALL)) {
      const list = drillsFor(pos);
      expect(list.map((d) => d.id)).toEqual(ids);
      list.forEach((d, i) => expect(d.mech, pos).not.toBe(list[(i + 1) % list.length]!.mech));
    }
    const tired = Array.from({ length: 40 }, (_, wk) => drillTodo(w(2030), p("PG"), wk)).find((t) => t.id === "drill:spot:tired")!;
    expect(drillIdOf(tired.id)).toBe("spot");
  });
  it("an old name still opens", () => {
    forceArcade(true);
    for (const id of ["ft", "finish"]) expect([drillIdOf(`drill:${id}`), drillOf(id)?.id]).toEqual([id, id]);
    expect(drillById("cuts")?.name).toBe("Cone cuts");
  });
});
