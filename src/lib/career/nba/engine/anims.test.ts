import { describe, expect, it } from "vitest";
import { DUNK_STEPS, HANDLES, RELEASE } from "@/lib/rebuild/nba/play/career";
import { IDEAL } from "@/lib/rebuild/nba/play/shot";
import { HoopSim } from "@/lib/rebuild/nba/play/sim";
import { ANIMS, animOpen, animsOn } from "./anims";
import { engine } from "./index";
import { toGame } from "./player";
import { mePlayer } from "./player.test";
import { TABLES } from "./tables";

describe("career basketball animation sets", () => {
  it("has gated, chosen and free sets in eight slots, every id its own", () => {
    expect(engine!.anims).toBe(ANIMS);
    expect(new Set(ANIMS.map((a) => a.id)).size).toBe(ANIMS.length);
    expect(ANIMS.length).toBeGreaterThanOrEqual(30);
    expect(new Set(ANIMS.map((a) => a.slot))).toEqual(new Set(["jumper", "dunk", "layup", "handles", "post", "pass", "block", "celebrate"]));
    for (const a of ANIMS) {
      expect(a.id.startsWith(`${a.slot}.`)).toBe(true);
      expect(a.name.length).toBeGreaterThan(2);
      if (a.slot === "celebrate") expect(a.free).toBe(true);
      if (!a.free) expect(Object.keys(a.need).length + (a.body ? 1 : 0)).toBeGreaterThan(0);
    }
    // Dunks come in tiers that need the dunk rating and the legs.
    const dunks = ANIMS.filter((a) => a.slot === "dunk");
    expect(dunks.every((a) => a.need["dnk"]! >= 60)).toBe(true);
    expect(dunks.find((a) => a.id === "dunk.windmill")!.need["vrt"]).toBeGreaterThan(dunks.find((a) => a.id === "dunk.one")!.need["vrt"]!);
    expect(TABLES.SF.unlocks("dnk").some((m) => m.kind === "animation" && m.label.includes("Windmill"))).toBe(true);
    expect(TABLES.PG.unlocks("hnd").some((m) => m.kind === "animation" && m.label.includes("Elite Handles"))).toBe(true);
  });

  it("only puts on what he qualifies for, and falls back sensibly", () => {
    const young = mePlayer(1, 1, 17);
    const on = animsOn({ ...young, anims: { dunk: "dunk.windmill", jumper: "jumper.lightning", celebrate: "celebrate.shrug", layup: "nope" } });
    expect(on["jumper"]).toBe("standard");
    expect(on["celebrate"]).toBe("shrug");
    expect(on["layup"]).toBe("glass");
    expect(on["dunk"] === undefined || on["dunk"] === "one").toBe(true);
    const star = mePlayer(1, 1, 26);
    const windmill = ANIMS.find((a) => a.id === "dunk.windmill")!;
    expect(animOpen(windmill, star)).toBe(true);
    expect(animsOn({ ...star, anims: { dunk: "dunk.windmill" } })["dunk"]).toBe("windmill");
    // Nothing picked: the best dunk he can do.
    expect(animsOn({ ...star, anims: {} })["dunk"]).toBe("windmill");
    expect(toGame({ ...mePlayer(0, 0, 26), anims: { pass: "pass.nolook" } }).cx!.an!["pass"]).toBe("nolook");
  });

  it("ties release speed to the set he has earned", () => {
    const shot = (set: string) => {
      const me = toGame({ ...mePlayer(1, 0, 26), anims: { jumper: set } });
      const sim = new HoopSim({ seed: 2, off: [me], feed: true, spots: [[25, 24]], career: { team: 0, id: me.id, chem: 50, trust: 50 } });
      sim.shootDown(0);
      return sim.ents[0]!.shot!;
    };
    expect(shot("jumper.standard").ideal).toBe(IDEAL.jumper);
    expect(shot("jumper.quick").ideal).toBe(RELEASE["quick"]![0]);
    expect(shot("jumper.lightning").ideal).toBeLessThan(shot("jumper.quick").ideal);
    expect(shot("jumper.set").ideal).toBeGreaterThan(IDEAL.jumper);
    expect(shot("jumper.set").pw).toBeGreaterThan(shot("jumper.standard").pw);
    expect(DUNK_STEPS["windmill"]).toBeGreaterThan(DUNK_STEPS["one"]!);
    expect(HANDLES["elite"]![0]).toBeGreaterThan(HANDLES["shifty"]![0]);
  });
});
