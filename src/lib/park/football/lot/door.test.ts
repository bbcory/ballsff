import { describe, expect, it } from "vitest";
import { crew } from "../people";
import { readFileSync } from "node:fs";
import { ENGINE_PRESSES, LOT_CLOCK, LOT_PRESSES, LotDoor, type LotSave } from "./door";

/** A second person's man. */
const guest = () => ({ ...crew("Guest", 5)[4]!, id: "guest", n: "Guest" });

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
  it("knows every press the engine records, so a screen showing somebody else's door lets none through", () => {
    const src = readFileSync("src/lib/rebuild/play/sim.ts", "utf8");
    const names = new Set([...src.matchAll(/this\.rec\("[od]", "([A-Za-z]+)"/g)].map((m) => m[1]!));
    expect(names.size).toBeGreaterThan(30);
    expect([...names].filter((n) => !ENGINE_PRESSES.has(n))).toEqual([]);
    expect([...LOT_PRESSES].filter((n) => !ENGINE_PRESSES.has(n))).toEqual([]);
  });
  it("takes his choices and his presses, and only his", () => {
    const door = new LotDoor("night", 2);
    expect(door.stage).toBe("call");
    expect(door.snap(0)).toBe(false);
    expect(door.call(1, "deep", true)).toBe(false);
    expect(door.call(0, "deep", true)).toBe(true);
    expect(door.stage).toBe("line");
    expect(door.picture().job).toEqual(["qb", null]);
    expect(door.picture().turn).toBe(0);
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
  it("is exactly the one-seat game while the second seat is never sat in", { timeout: 120_000 }, () => {
    const [a, b] = [new LotDoor("cold", 4), new LotDoor("cold", 4, undefined, 0, undefined, undefined, false, guest())];
    alone(a);
    alone(b);
    expect(b.picture().score).toEqual(a.picture().score);
  });
  it("a far phone that loads the save and gets the same thumbs at the same steps shows the same game", { timeout: 120_000 }, () => {
    const a = new LotDoor("bus", 11, undefined, 0, undefined, undefined, false, guest());
    a.seat(1, true);
    // Play a few downs first, so the far phone joins in the middle of a game.
    for (let d = 0; d < 3; d++) {
      until(a, ["play"]);
      until(a, ["call", "try", "over"]);
    }
    while (!a.top) a.step();
    const b = LotDoor.load(JSON.parse(JSON.stringify(a.save())) as LotSave, undefined, guest());
    b.at = a.at;
    // (Who is seated comes with the save, and the save of the loaded door reads the same, letter for letter.)
    expect(JSON.stringify(b.save())).toBe(JSON.stringify(a.save()));
    // The same thumbs, stamped a few steps ahead, given to both; the far phone runs twenty steps behind.
    const thumbs: [number, number, Parameters<LotDoor["stamp"]>[2], ...unknown[]][] = [];
    const pics: string[] = [];
    for (let i = 0; i < 2400; i++) {
      if (i % 37 === 5) thumbs.push([a.at + 6, i % 2, "stick", (i % 5) / 5 - 0.4, 0.8]);
      if (i % 211 === 40) thumbs.push([a.at + 6, 0, "call", "deep", false], [a.at + 6, 1, "call", "flood", false]);
      if (i % 97 === 60) thumbs.push([a.at + 6, i % 2, "press", "flick", "left"], [a.at + 6, 1 - (i % 2), "press", "grab", 0]);
      for (const t of thumbs.splice(0)) (a.stamp(...t), b.stamp(...t));
      a.step();
      pics.push(JSON.stringify(a.picture()));
      if (i >= 20) {
        b.step();
        expect(JSON.stringify(b.picture())).toBe(pics[i - 20]);
      }
    }
    expect(a.late + b.late).toBe(0);
    expect(a.at).toBe(b.at + 20);
  });
  it("seats a second person on the other team: his call, his snap, his try, his presses, and the free man without the ball", { timeout: 120_000 }, () => {
    const door = new LotDoor("night", 6, undefined, 1, undefined, undefined, false, guest());
    door.seat(1, true);
    // Their ball first: it is his to call, and seat 0 can't.
    expect(door.picture().turn).toBe(1);
    expect(door.call(0, "deep", true)).toBe(false);
    expect(door.call(1, "deep", true)).toBe(true);
    let p = door.picture();
    // Two people: the one with the ball is the receiver, the other one covers exactly him. Nobody throws to a computer.
    expect(p.job).toEqual(["def", "skill"]);
    expect(door.game.now!.against!.id).toBe("guest");
    expect(door.cast()[p.who[1]]!.id).toBe("guest");
    expect(door.cast()[p.who[1]]!.side).toBe(1);
    expect(door.cast()[p.who[0]]!.side).toBe(0);
    // (At the line it is nobody's turn: his teammate snaps it.)
    expect(p.turn).toBe(-1);
    expect(door.snap(0)).toBe(false);
    until(door, ["play"]);
    for (let i = 0; i < 30; i++) door.step();
    expect(door.press(1, "lunge")).toBe(false); // a defender's press, and his team has the ball
    expect(door.press(0, "throwAway")).toBe(false);
    expect(door.press(1, "throwAway")).toBe(false); // his teammate throws
    until(door, ["call", "try", "over"]);
    // He goes away: his man is the computer's from here, and the game still ends.
    door.seat(1, false);
    door.seat(0, false);
    let [downs, his] = [0, 0];
    while (door.over() === null && downs < 300) {
      // Back for every third down, away in the middle of some.
      door.seat(1, downs % 3 === 0);
      until(door, ["play", "over"]);
      p = door.picture();
      if (p.job[1]) his++;
      if (downs % 6 === 0) for (let i = 0; i < 40; i++) door.step(), door.seat(1, false);
      until(door, ["call", "try", "over"]);
      downs++;
    }
    expect(door.over()).not.toBeNull();
    expect(his).toBeGreaterThan(3);
    expect(his).toBeLessThan(downs);
  });
});
