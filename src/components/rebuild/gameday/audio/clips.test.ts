import { statSync } from "node:fs";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { TAKES } from "./bodies";
import {
  clip,
  cutOut,
  fetchBytes,
  fetchTape,
  loudOf,
  forgetTapes,
  takesOf,
  tapeState,
  TAPES,
  type Tape,
} from "./clips";

const RATE = 1000;
const pcm = new Float32Array(3000);
pcm.fill(0.2, 1015, 1200).fill(-0.4, 2005, 2300);
const ctx = {
  decodeAudioData: (_: ArrayBuffer, ok: (b: unknown) => void) =>
    void ok({ sampleRate: RATE, getChannelData: () => pcm }),
  createBuffer: (_c: number, n: number, rate: number) => ({
    length: n,
    sampleRate: rate,
    data: null as Float32Array | null,
    copyToChannel(o: Float32Array) {
      this.data = o;
    },
  }),
} as unknown as AudioContext;
const tapes: { hoops: Tape } = {
  hoops: {
    file: "/x",
    cuts: {
      rim: [
        [1, 0.2],
        [2, 0.3],
      ],
    },
  },
};

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  forgetTapes();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("both sports have their tape, small, and every file is there", () => {
  for (const t of Object.values(TAPES))
    expect(statSync(`public${t.file}`).size).toBeLessThan(1.5 * 1024 * 1024);
  expect(Object.keys(TAPES).sort()).toEqual(["foot", "hoops"]);
});
it("a sport with nothing on the list has nothing fetched", () => {
  const f = vi.fn();
  vi.stubGlobal("fetch", f);
  fetchTape("foot", ctx, 0, {});
  expect(f).not.toHaveBeenCalled();
});
it("waits until the game is up, asks once, then the recordings take over and only for what is on the tape", async () => {
  const f = vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }));
  vi.stubGlobal("fetch", f);
  fetchTape("hoops", ctx, 2500, tapes);
  fetchTape("hoops", ctx, 2500, tapes);
  await vi.advanceTimersByTimeAsync(2000);
  expect(f).not.toHaveBeenCalled();
  expect(clip("rim", 0)).toBeNull();
  await vi.advanceTimersByTimeAsync(2000);
  expect(f).toHaveBeenCalledTimes(1);
  expect(tapeState("hoops")).toBe("here");
  expect(takesOf("rim")).toBe(2);
  expect(clip("rim", 3)).toBe(clip("rim", 1));
  expect(clip("swish", 0)).toBeNull();
  expect(takesOf("swish")).toBe(TAKES.swish);
});
it.each([
  ["no line", async () => Promise.reject(new Error("offline"))],
  ["not there", async () => ({ ok: false, status: 404 })],
])("%s: the made sounds stay", async (_n, f) => {
  vi.stubGlobal("fetch", f);
  fetchTape("hoops", ctx, 0, tapes);
  await vi.advanceTimersByTimeAsync(50);
  expect(tapeState("hoops")).toBe("failed");
  expect(clip("rim", 0)).toBeNull();
  expect(takesOf("rim")).toBe(TAKES.rim);
});
it("a take starts with its sound, not with the packing before it, at one height", () => {
  const o = cutOut(pcm, RATE, [1, 0.2]);
  expect(Math.abs(o[2]!)).toBeCloseTo(0.9, 2);
  expect(Math.max(...o.map(Math.abs))).toBeCloseTo(0.9, 2);
  expect(Math.abs(o[o.length - 1]!)).toBeLessThan(0.1);
});

it("fetched in a menu, the file is not asked for again by the game, and a loudness on the list is kept", async () => {
  const f = vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }));
  vi.stubGlobal("fetch", f);
  const with_: { hoops: Tape } = { hoops: { ...tapes.hoops, loud: { rim: 0.5 } } };
  fetchBytes(with_);
  fetchBytes(with_);
  expect(f).toHaveBeenCalledTimes(1);
  fetchTape("hoops", ctx, 0, with_);
  await vi.advanceTimersByTimeAsync(50);
  expect(tapeState("hoops")).toBe("here");
  expect(f).toHaveBeenCalledTimes(1);
  expect([loudOf("rim"), loudOf("swish")]).toEqual([0.5, 1]);
});
