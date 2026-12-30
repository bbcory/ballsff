import { describe, expect, it } from "vitest";
import { tables } from "@/lib/career/nfl/engine/tables";
import { DEF_IDS, DEF_LINES, DEF_RULES, type DefTake } from "./def";
import { takeOf } from ".";

const NAME: Record<DefTake, string> = { enforcer: "Enforcer", lockdown: "Lockdown", hawk: "Ball Hawk", wrecker: "Game Wrecker" };
describe("the shared defense takeovers", () => {
  it("every id is the takeover of that name at that position, and none is missed", () => {
    const found = new Set<string>();
    for (const pos of ["EDGE", "LB", "CB", "S"] as const) {
      const text = tables()[pos] as any; // eslint-disable-line @typescript-eslint/no-explicit-any
      for (const s of text.pies.skill) {
        const what = takeOf(pos, s.main.id), named = (Object.keys(NAME) as DefTake[]).find((k) => NAME[k] === s.main.name);
        expect([pos, s.main.id, what]).toEqual([pos, s.main.id, named]);
        if (what) found.add(s.main.id);
      }
      expect(takeOf("RB", "main.run")).toBeUndefined();
    }
    expect([...found].sort()).toEqual(Object.keys(DEF_IDS).sort());
  });
  it("they change no number: the rule is the ability's own", () => {
    for (const r of Object.values(DEF_RULES)) expect(Object.keys(r).filter((k) => k !== "moment")).toEqual([]);
    for (const l of Object.values(DEF_LINES)) expect(l.split(". ").length).toBe(2);
  });
});
