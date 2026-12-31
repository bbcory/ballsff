import { describe, expect, it } from "vitest";
import { beginStart, startLoad, startMounted, startStep, startUp, watchStart } from "./start-load";

describe("how far a game's start has come", () => {
  it("only goes forward, ends at 1 and ready, and starts over for the next game", () => {
    beginStart();
    const seen: number[] = [];
    const stop = watchStart((s) => seen.push(s.progress));
    startStep(0.4);
    startStep(0.2);
    startStep(2);
    startUp();
    startStep(0.5);
    startUp();
    stop();
    expect(seen).toEqual([0.4, 0.99, 1]);
    expect(startLoad().ready).toBe(true);
    startMounted();
    expect(startLoad()).toEqual({ progress: 0, ready: false });
  });
});
