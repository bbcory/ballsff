import { beforeEach, describe, expect, it } from "vitest";
import { Keeper } from "./keeper";

/** A phone's audio engine that can be taken away the ways an iPhone does it. */
class Engine {
  state = "suspended";
  currentTime = 0;
  asked = 0;
  /** What asking for it back does: works, is refused, is never answered, or works only as a finger is lifted. */
  how: "works" | "refused" | "silent" | "finger" = "works";
  /** Says it runs, and its clock stands still: until it has slept ("nap"), or for good. */
  stuck: "" | "nap" | "ever" = "";
  resume() {
    this.asked++;
    if (this.how === "refused" || (this.how === "finger" && !finger))
      return Promise.reject(new Error("not allowed"));
    if (this.how === "silent") return new Promise<void>(() => undefined);
    this.state = "running";
    return Promise.resolve();
  }
  suspend() {
    if (this.stuck === "nap") this.stuck = "";
    this.state = "suspended";
    return Promise.resolve();
  }
  close() {
    this.state = "closed";
    return Promise.resolve();
  }
  taken(how: Engine["how"]) {
    this.how = how;
    this.state = "interrupted";
  }
}
let [finger, shown, t] = [false, true, 0];
let made: Engine[] = [];
let k: Keeper;
let next: Engine["how"] = "works";
/** Frames of a game: how much of the time it could be heard. */
const run = (secs: number) => {
  let heard = 0;
  for (let i = 0; i < secs * 60; i++) {
    t += 1 / 60;
    for (const e of made) if (e.state === "running" && !e.stuck) e.currentTime += 1 / 60;
    if (k.get()) heard++;
  }
  return heard / (secs * 60);
};
/** A tap in a game: the finger lands, then is lifted. */
const tap = () => {
  k.want();
  finger = true;
  k.tap();
  finger = false;
};
const on = () => made.at(-1)!;

beforeEach(() => {
  [t, shown, made, finger, next] = [100, true, [], false, "works"];
  k = new Keeper({
    make: () => {
      const e = new Engine();
      e.how = next;
      made.push(e);
      return e as unknown as AudioContext;
    },
    now: () => t,
    shown: () => shown,
  });
});
const playing = () => {
  tap();
  expect(run(2)).toBeGreaterThan(0.95);
};

describe("an engine the phone takes away", () => {
  it("none before the first tap, one after it, however often he taps", () => {
    run(2);
    k.back();
    expect(made.length).toBe(0);
    for (let i = 0; i < 20; i++) {
      tap();
      run(0.2);
    }
    expect(made.length).toBe(1);
    expect(run(1)).toBe(1);
  });
  it("a call or an alarm: quiet while it lasts, and heard again by itself after it", () => {
    playing();
    on().taken("silent");
    expect(run(20)).toBe(0);
    on().how = "works";
    expect(run(3)).toBeGreaterThan(0.6);
    expect(made.length).toBe(1);
  });
  it("the app put away and brought back: left alone while away, heard within half a second of coming back", () => {
    for (const how of ["interrupted", "running"]) {
      playing();
      shown = false;
      on().state = how;
      const n = on().asked;
      expect(run(30)).toBe(0);
      expect(on().asked).toBe(n);
      shown = true;
      k.back();
      run(0.5);
      expect(run(1)).toBe(1);
    }
    expect(made.length).toBe(1);
  });
  it("says it runs but its clock stands still: a short sleep brings it back, no tap needed", () => {
    playing();
    on().stuck = "nap";
    run(1.5);
    expect(run(1)).toBe(1);
    expect(made.length).toBe(1);
  });
  it("and when sleep doesn't help: the next tap makes a new one, and the old one is closed", () => {
    playing();
    run(3);
    const old = on();
    old.stuck = "ever";
    expect(run(6)).toBeLessThan(0.3);
    expect(made.length).toBe(1);
    tap();
    expect(made.length).toBe(2);
    expect(old.state).toBe("closed");
    expect(run(1)).toBeGreaterThan(0.95);
  });
  it("a phone that wants a finger first: heard after the next tap", () => {
    playing();
    on().taken("finger");
    k.back();
    expect(run(3)).toBe(0);
    tap();
    expect(run(1)).toBe(1);
    expect(made.length).toBe(1);
  });
  it("one that never answers again: the second tap makes a new one", () => {
    playing();
    run(3);
    on().taken("silent");
    run(2);
    tap();
    run(1.5);
    tap();
    expect(made.length).toBe(2);
    expect(run(1)).toBeGreaterThan(0.95);
  });
  it("closed under us (headphones out): the next tap makes a new one", () => {
    playing();
    run(3);
    on().state = "closed";
    expect(run(1)).toBe(0);
    tap();
    expect(run(1)).toBeGreaterThan(0.95);
  });
  it("a phone where nothing works: never more than one open, and it never throws", () => {
    next = "refused";
    for (let i = 0; i < 100; i++) {
      tap();
      run(0.1);
    }
    expect(made.length).toBeLessThan(5);
    expect(made.filter((e) => e.state !== "closed").length).toBe(1);
  });
  it("no game on the screen: a tap elsewhere in the app wakes nothing", () => {
    playing();
    on().taken("works");
    t += 60;
    const n = on().asked;
    k.tap();
    expect(on().asked).toBe(n);
  });
});
