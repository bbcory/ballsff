import { describe, expect, it } from "vitest";
import { LOT_CLOCK, LotDoor, type LotSave } from "./door";

/** Step until the stage is one of these (or give up). */
function until(door: LotDoor, stages: readonly string[], most = 200_000) {
  let n = 0;
  while (!stages.includes(door.stage) && n++ < most) door.step();
  return n;
}
/** Nobody there: the computer chooses and plays his man. */
function alone(door: LotDoor) {
  door.seat(0, false);
  let [steps, big] = [0, 0];
  while (door.over() === null && steps++ < 400_000) {
    door.step();
    if (door.stage === "play" && steps % 7 === 0) big = Math.max(big, JSON.stringify(door.picture()).length);
  }
  return { steps, big };
}

describe("park football, the front door without a screen", () => {
  it("plays a whole game by steps alone when his phone is gone", { timeout: 120_000 }, () => {
    const door = new LotDoor("night", 5);
    const { steps, big } = alone(door);
    expect(door.over()).not.toBeNull();
    until(door, ["over"]); // (the last result stays up a moment)
    expect(door.stage).toBe("over");
    console.log(`picture: at most ${big} bytes as JSON; ${steps} steps (${(steps / 3600).toFixed(1)} minutes of game)`);
    const p = door.picture();
    expect(Math.max(...p.score)).toBeGreaterThanOrEqual(26);
    // Ten men and the ball, small enough to send often.
    expect(big).toBeGreaterThan(100);
    expect(big).toBeLessThan(900);
    expect(steps).toBeLessThan(400_000);
  });
  it("is the same game twice, and the same game picked up from a save at the top of a down", { timeout: 120_000 }, () => {
    const [a, b] = [new LotDoor("keys", 8), new LotDoor("keys", 8)];
    a.seat(0, false);
    // Twelve downs in, between two downs.
    for (let i = 0; i < 12; i++) (until(a, ["play"]), until(a, ["call", "try", "over"]));
    const save = JSON.parse(JSON.stringify(a.save())) as LotSave;
    const c = LotDoor.load(save);
    alone(a);
    alone(b);
    alone(c);
    expect(a.picture().score).toEqual(b.picture().score);
    expect(c.picture().score).toEqual(a.picture().score);
    expect(c.over()).toBe(a.over());
  });
  it("takes his choices and his presses, and only his", () => {
    const door = new LotDoor("night", 2);
    expect(door.stage).toBe("call");
    expect(door.snap(0)).toBe(false);
    expect(door.call(1, "deep", true)).toBe(false);
    expect(door.call(0, "deep", true)).toBe(true);
    expect(door.stage).toBe("line");
    expect(door.picture().men).toHaveLength(10);
    expect(door.cast()).toHaveLength(10);
    expect(door.press(0, "throwAway")).toBe(false); // not snapped yet
    expect(door.snap(0)).toBe(true);
    for (let i = 0; i < 30; i++) door.step();
    expect(door.press(0, "control", "night0")).toBe(false); // never his to press
    expect(door.press(0, "juke", 1)).toBe(true); // the passer may run with it
    door.stick(0, 0.5, -0.5);
    expect(door.press(0, "throwAway")).toBe(true);
    expect(door.press(0, "juke", 1)).toBe(false); // the ball is gone
    until(door, ["after"]);
    expect(door.picture().line?.text.length).toBeGreaterThan(3);
    expect(door.picture().down).toBe(2);
  });
  it("never waits for ever: a choice not made is made for him", () => {
    const door = new LotDoor("night", 3);
    for (let i = 0; i <= LOT_CLOCK.choose; i++) door.step();
    expect(door.stage).toBe("line");
    // He throws (his last choice stands) and never snaps: the ball is snapped for him.
    for (let i = 0; i <= LOT_CLOCK.snap; i++) door.step();
    expect(door.stage).toBe("play");
  });
});
