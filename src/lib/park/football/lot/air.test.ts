import { describe, expect, it } from "vitest";
import { FOOT_BUTTONS } from "@/lib/park/net/foot-kit";
import { AIR_BUILT, AIR_NOW, airOf, FOOT_RULES, newFoot, type FootRules } from "../rules";
import { AIR_PRESSES, ENGINE_PRESSES, LOT_PRESSES, LotDoor, type LotSave } from "./door";

// The step before step 1 of slice E (BB Players/CATCH.md): the number is there and travels, the two buttons have their names
// and their places, and at 0 none of it does anything.
const snapped = (door: LotDoor) => {
  door.call(0, "deep", false);
  // (He goes out for it, so the teammate who throws snaps it when the door's short wait is over.)
  for (let i = 0; i < 900 && door.stage !== "play"; i++) door.step();
  if (door.stage !== "play") throw new Error("the down never began");
  for (let i = 0; i < 20; i++) door.step();
  return door;
};
const look = (door: LotDoor) => JSON.stringify([door.stage, door.picture().men, door.game.g]);

describe("the Lot's number for the ball in the air", () => {
  it("is 0 for everybody, and nothing more is built", () => {
    expect(AIR_NOW).toBe(0);
    expect(AIR_BUILT).toBe(0);
    expect(FOOT_RULES.air).toBe(0);
    expect(new LotDoor("night", 3).air).toBe(0);
  });

  it("reads rules from before the number as 0, and never more than is built", () => {
    const old = { men: 5, count: 2, to: 26 } as unknown as FootRules;
    expect(airOf(old)).toBe(0);
    expect(airOf(null)).toBe(0);
    expect(airOf({ air: "x" })).toBe(0);
    expect(airOf({ air: -2 })).toBe(0);
    expect(airOf({ air: 7 })).toBe(AIR_BUILT);
    expect(newFoot(0, old).rules.air).toBe(0);
    expect(new LotDoor("night", 3, undefined, 0, { ...FOOT_RULES, air: 7 }).air).toBe(AIR_BUILT);
  });

  it("travels in the save: a game goes on at the number it began with, and an old save loads as 0", () => {
    const door = snapped(new LotDoor("night", 5));
    while (!door.top) door.step();
    const save: LotSave = JSON.parse(JSON.stringify(door.save()));
    expect(save.game.g.rules.air).toBe(0);
    expect(LotDoor.load(save).air).toBe(0);
    const before = JSON.parse(JSON.stringify(save));
    delete before.game.g.rules.air;
    const a = LotDoor.load(before), b = LotDoor.load(save);
    expect(a.air).toBe(0);
    // Loaded from the save without the number and from the one with it: the same game, to the last place, a down later.
    for (const d of [a, b]) {
      d.seat(0, false);
      for (let i = 0; i < 1500; i++) d.step();
    }
    expect(look(a)).toBe(look(b));
  });

  it("has the two buttons by their own names, at the end of the link's list", () => {
    expect([...AIR_PRESSES]).toEqual(["leapUp", "leapOut"]);
    for (const p of AIR_PRESSES) {
      expect(LOT_PRESSES.has(p)).toBe(true);
      expect(ENGINE_PRESSES.has(p)).toBe(true);
    }
    expect(FOOT_BUTTONS.slice(-2)).toEqual(["leapUp", "leapOut"]);
    // (The places before them are as they were: a place is what travels.)
    expect(FOOT_BUTTONS.indexOf("igniteD")).toBe(FOOT_BUTTONS.length - 3);
    expect(FOOT_BUTTONS.indexOf("throwTo")).toBe(0);
    expect(new Set(FOOT_BUTTONS).size).toBe(FOOT_BUTTONS.length);
    // Never the old two words: the big game's link still reads those as other presses.
    expect((FOOT_BUTTONS as readonly string[]).includes("jump")).toBe(false);
    expect((FOOT_BUTTONS as readonly string[]).includes("dive")).toBe(false);
  });

  it("at 0 a press of either is dropped and the down is the same as without it", () => {
    const a = snapped(new LotDoor("night", 9)), b = snapped(new LotDoor("night", 9));
    for (let i = 0; i < 200; i++) {
      if (i % 7 === 0) {
        expect(b.press(0, "leapUp")).toBe(false);
        expect(b.press(0, "leapOut", 3)).toBe(false);
        expect(b.press(1, "leapUp")).toBe(false);
      }
      a.step();
      b.step();
    }
    expect(look(b)).toBe(look(a));
    expect(b.game.now?.down.sim.inputs.some((i) => i[2] === "leapUp" || i[2] === "leapOut") ?? false).toBe(false);
  });
});
