import { describe, expect, it } from "vitest";
import type { CareerPlayer, GameResult } from "../../contract";
import { mePlayer } from "../engine/made-up";
import { EARN, earnedOf, minutesAfter, roleTonight } from "./minutes";
import { Log, type HoopsWorld } from "./state";

const me = mePlayer(1, 0, 20) as CareerPlayer;
/** (A man who is usually graded 62, by hand.) */
const world = (s = 3) => ({ stage: "college", col: { s }, mins: { k: "", v: 0, on: true, hand: 62, n: 20 } }) as unknown as HoopsWorld;
const depth = [{ name: "A. Starter", ovr: 74 }, { name: "Me", ovr: 68, me: true }, { name: "B. Third", ovr: 60 }];
const base = { starter: false, share: 0.4 };
const night = (w: HoopsWorld, grade: number, min = 18, mode: GameResult["mode"] = "full") => {
  const log = new Log();
  const role = roleTonight(w, me, "college", base, depth);
  minutesAfter(w, { mode, grade, won: true, stats: { min }, role } as unknown as GameResult, log);
  return { role, notes: log.notes, next: roleTonight(w, me, "college", base, depth) };
};

describe("earned minutes", () => {
  it("start from his rating, and say who he is measured against", () => {
    const r = roleTonight(world(), me, "college", base, depth);
    expect(r).toMatchObject({ share: 0.4, mins: 16, of: 40, base: 0.4 });
    expect(r.rival).toMatchObject({ name: "A. Starter", ovr: 74, ahead: true });
    expect(r.more).toBeGreaterThan(r.mins!);
  });
  it("a run of good nights earns more, a run of bad ones costs, and he is told", () => {
    const [up, down] = [world(), world()];
    const said: string[] = [];
    for (let i = 0; i < 6; i++) (said.push(...night(up, 88).notes), night(down, 40));
    expect(night(up, 66).role.mins).toBeGreaterThanOrEqual(20);
    expect(night(down, 66).role.mins).toBeLessThanOrEqual(12);
    expect(said.some((x) => /up from/.test(x))).toBe(true);
  });
  it("never more than eight either way, and ordinary nights bring it back", () => {
    const w = world();
    for (let i = 0; i < 60; i++) night(w, 99, 36);
    expect(earnedOf(w)).toBeGreaterThan(5);
    expect(earnedOf(w)).toBeLessThanOrEqual(EARN.most);
    for (let i = 0; i < 90; i++) night(w, EARN.par);
    expect(Math.abs(earnedOf(w))).toBeLessThan(1);
  });
  it("stays behind when he changes teams, and an old career starts at nothing", () => {
    const w = world(3);
    for (let i = 0; i < 5; i++) night(w, 90);
    expect(earnedOf(w)).toBeGreaterThan(3);
    w.col!.s = 8;
    expect(earnedOf(w)).toBe(0);
    expect(earnedOf(world())).toBe(0);
  });
  it("a good night is one better than his own: a weak player isn't bled dry, a star has to stay one", () => {
    const [weak, star] = [world(), world()];
    weak.mins!.hand = 50;
    star.mins!.hand = 84;
    for (let i = 0; i < 30; i++) (night(weak, 50), night(star, 84));
    expect(earnedOf(weak)).toBeGreaterThan(-2);
    expect(earnedOf(star)).toBeLessThan(3);
    expect(earnedOf(star)).toBeGreaterThan(0);
  });
  it("one lucky first night doesn't make ordinary ones bad", () => {
    const w = world();
    w.mins = { k: "", v: 0, on: true };
    night(w, 84);
    for (let i = 0; i < 8; i++) night(w, 56);
    expect(earnedOf(w)).toBeGreaterThan(-2);
  });
  it("a game played without it changes nothing", () => {
    const w = world();
    delete w.mins;
    minutesAfter(w, { mode: "sim", grade: 95, won: true, stats: { min: 30 } } as unknown as GameResult, new Log());
    expect(w.mins).toBeUndefined();
  });
});
