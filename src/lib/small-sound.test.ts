import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** An iPhone's engine: starts only inside a tap, and is taken away by a call. */
let finger = false;
const made: Phone[] = [];
class Phone {
  state = "suspended";
  constructor(public deaf = false) {
    made.push(this);
  }
  resume() {
    if (!finger && this.state === "suspended") return Promise.reject(new Error("not allowed"));
    if (!this.deaf) this.state = "running";
    return Promise.resolve();
  }
  suspend() {
    this.state = "suspended";
    return Promise.resolve();
  }
  close() {
    this.state = "closed";
    return Promise.resolve();
  }
}
let t = 0;
const on: Record<string, ((e: unknown) => void)[]> = {};
const lift = () => {
  finger = true;
  for (const f of on["touchend"] ?? []) f({});
  finger = false;
};
let S: typeof import("./small-sound");
beforeEach(async () => {
  made.length = 0;
  t = 100_000;
  for (const k of Object.keys(on)) delete on[k];
  const listen = (e: string, f: (e: unknown) => void) => void (on[e] ??= []).push(f);
  vi.stubGlobal("window", { AudioContext: Phone, addEventListener: listen });
  vi.stubGlobal("document", { visibilityState: "visible", addEventListener: listen });
  vi.stubGlobal("navigator", {});
  vi.spyOn(performance, "now").mockImplementation(() => t);
  vi.resetModules();
  S = await import("./small-sound");
});
afterEach(() => (vi.unstubAllGlobals(), vi.restoreAllMocks()));

describe("the small sounds' engine on an iPhone", () => {
  it("card sound remembered as on: nothing is made as the page opens, the first tap starts it", () => {
    S.wishSound(true);
    expect(made.length).toBe(0);
    lift();
    expect(made.length).toBe(1);
    expect(S.smallEngine()?.state).toBe("running");
  });
  it("a sound from a tap is heard, one from a timer before any tap isn't saved up", () => {
    expect(S.smallEngine()).not.toBeNull();
    t += 2000;
    expect(S.smallEngine()).toBeNull();
    lift();
    expect(S.smallEngine()?.state).toBe("running");
  });
  it("after a call the next tap brings it back", () => {
    S.wishSound(true);
    lift();
    made[0]!.state = "interrupted";
    t += 60_000;
    lift();
    expect(S.smallEngine()?.state).toBe("running");
    expect(made.length).toBe(1);
  });
  it("one that no tap wakes is replaced, the old one closed", () => {
    S.wishSound(true);
    lift();
    Object.assign(made[0]!, { state: "suspended", deaf: true });
    t += 10_000;
    lift();
    t += 1000;
    lift();
    expect(made.length).toBe(2);
    expect(made[0]!.state).toBe("closed");
    expect(S.smallEngine()?.state).toBe("running");
  });
});
