import { describe, expect, it } from "vitest";
import { applyAction, careerIdOf, takes, unwear, type Op } from "./admin";
import type { CareerSave } from "./contract";

const save = () =>
  ({
    created: 5,
    player: { id: "me-a", now: { speed: 70, hands: 97 }, ceil: { speed: 80, hands: 97 }, points: 2, badges: {}, gear: { home: { gloves: "gold", shoe: "a" } } },
  }) as unknown as CareerSave;
const go = (ops: Op[], s = save(), id = "1") => applyAction(s, { id, ops })!;

describe("admin changes to a career", () => {
  it("ratings stay 25 to 99, raise what is open to him, and ratings he doesn't have are left alone", () => {
    const p = go([{ t: "ratings", by: { speed: 20, hands: 20, nope: 4 } }]).save.player;
    expect(p.now).toEqual({ speed: 90, hands: 99 });
    expect(p.ceil).toEqual({ speed: 90, hands: 99 });
    expect(go([{ t: "ratings", by: { speed: -90 } }]).save.player.now["speed"]).toBe(25);
  });
  it("goes in once, on the save that already has it", () => {
    const a = go([{ t: "points", by: 3 }]);
    expect(applyAction(a.save, { id: "1", ops: [{ t: "points", by: 3 }] })).toBeNull();
    expect(a.save.player.points).toBe(5);
  });
  it("undo puts back what it changed and keeps what he earned since", () => {
    const a = go([{ t: "ratings", by: { speed: 20 } }, { t: "points", by: 3 }, { t: "badge", id: "b", name: "B", to: 2 }, { t: "gear", id: "gloves:gold", name: "Gold", to: false }]);
    expect(a.save.player.gear["home"]).toEqual({ shoe: "a" });
    const later = { ...a.save, player: { ...a.save.player, now: { ...a.save.player.now, speed: 92 } } };
    const u = go(a.undo, later, "2").save.player;
    expect(u.now["speed"]).toBe(72);
    expect(u.ceil["speed"]).toBe(80);
    expect(u.points).toBe(2);
    expect(u.admin?.badges).toEqual({});
    expect(u.admin?.gear).toEqual({});
  });
  it("undoing a given badge takes it off a build without a pie, and puts a taken one back", () => {
    const gave = go([{ t: "badge", id: "b", name: "B", to: 3 }]);
    expect(go(gave.undo, gave.save, "2").save.player.badges["b"]).toBeUndefined();
    const had = { ...save(), player: { ...save().player, badges: { b: { xp: 40, tier: 2 as const } } } };
    const took = go([{ t: "badge", id: "b", name: "B", to: 0 }], had);
    expect(go(took.undo, took.save, "2").save.player.badges["b"]).toEqual({ xp: 40, tier: 2 });
    expect(takes(gave.undo)).toBe(true);
  });
  it("gear and moves taken off come off him", () => {
    const p = unwear({ ...save().player, anims: { td: "spin", run: "x" } }, ["gloves:gold"], ["spin"]);
    expect(p.gear["home"]).toEqual({ shoe: "a" });
    expect(p.anims).toEqual({ run: "x" });
  });
  it("an old career with nothing of the admin's on it loads and takes a change", () => {
    expect(go([{ t: "move", id: "m", name: "Spin", to: true }]).save.player.admin?.moves).toEqual({ m: true });
  });
  it("says gave or changed by what it does", () => {
    expect(takes([{ t: "points", by: 2 }])).toBe(false);
    expect(takes([{ t: "gear", id: "a:b", name: "B", to: false }])).toBe(true);
  });
  it("a new career in the same spot is not the same career", () => {
    expect(careerIdOf(save())).not.toBe(careerIdOf({ ...save(), created: 6 }));
  });
});
