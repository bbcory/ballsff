import { describe, expect, it } from "vitest";
import { CAREER_POSITIONS, type CareerPlayer } from "../../contract";
import { ANIMS, animsOf, animUnlocks } from "./anims";
import { engine } from "./index";
import { tables } from "./tables";

describe("career football: animation sets", () => {
  it("every slot has a plain set anyone can use, gated sets need ratings on his own table, celebrations are free", () => {
    expect(engine?.anims).toBe(ANIMS);
    expect(new Set(ANIMS.map((a) => a.id)).size).toBe(ANIMS.length);
    expect(ANIMS.length).toBeGreaterThanOrEqual(30);
    const slots = [...new Set(ANIMS.map((a) => a.slot))];
    expect(slots.sort()).toEqual(["catch", "cover", "dive", "juke", "power", "rush", "spin", "tackle", "td", "throw"]);
    for (const slot of slots) {
      const sets = ANIMS.filter((a) => a.slot === slot);
      const plain = sets.find((a) => a.v === "");
      expect(plain, slot).toBeTruthy();
      expect(Object.keys(plain!.need), slot).toHaveLength(0);
      expect(new Set(sets.map((a) => a.slotName)).size).toBe(1);
      for (const a of sets) {
        expect(a.free === true, a.id).toBe(slot === "td");
        if (slot !== "td" && a.v) expect(Object.keys(a.need).length, a.id).toBeGreaterThan(0);
        for (const pos of a.positions) {
          const attrs = tables()[pos].groups.flatMap((g) => g.attrs);
          for (const k of Object.keys(a.need)) expect(attrs, `${a.id} for ${pos} needs ${k}`).toContain(k);
        }
      }
    }
    for (const pos of CAREER_POSITIONS.nfl) expect(ANIMS.filter((a) => a.positions.includes(pos) && !a.free).length, pos).toBeGreaterThanOrEqual(5);
  });

  it("he uses the set he picked only while he has the ratings and the body for it", () => {
    const b = tables().RB.starters[0]!.build;
    const p = { pos: "RB", body: b.body, now: { ...b.ceil, elu: 85, agi: 80 }, anims: { juke: "juke-dead", spin: "spin-jump", td: "td-flex", throw: "throw-cannon", power: "power-plain" } } as unknown as CareerPlayer;
    expect(animsOf(p)).toEqual({ juke: "dead", td: "flex" });
    expect(animsOf({ ...p, now: { ...p.now, agi: 92 } })).toEqual({ juke: "dead", spin: "jump", td: "flex" });
    expect(animsOf({ ...p, now: { ...p.now, elu: 70 } })).toEqual({ td: "flex" });
    expect(animUnlocks("RB", "elu").map((x) => x.at)).toEqual([72, 82, 90]);
    expect(tables().RB.unlocks("elu").some((x) => x.kind === "animation")).toBe(true);
  });
});
