import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PATIENCE, waitForHim, type Word } from "./stage-wait";

const never = () => new Promise<never>(() => undefined);
const stage = (o: { there?: boolean; lost?: boolean } = {}) => ({ on: { there: false, lost: false, ...o }, stopped: 0, there() { return this.on.there; }, lost() { return this.on.lost; }, stop() { this.stopped++; } });
type S = ReturnType<typeof stage>;
const run = (open: () => Promise<S>, away?: () => boolean) => {
  const words: Word[] = [];
  const got: (S | null)[] = [];
  const tries = vi.fn(open);
  return { words, got, tries, w: waitForHim<S>({ open: tries, got: (s) => void got.push(s), say: (x) => void words.push(x), ...(away ? { away } : {}) }) };
};
const pass = (s: number) => vi.advanceTimersByTimeAsync(s * 1000);
beforeEach(() => { vi.useFakeTimers(); vi.spyOn(console, "error").mockImplementation(() => undefined); });
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe("waiting for him to be drawn", () => {
  it("a picture that never comes: again by itself after twelve seconds, then a word and a button that works", async () => {
    const r = run(never);
    await pass(11);
    expect(r.tries).toHaveBeenCalledTimes(1);
    await pass(2);
    expect(r.tries).toHaveBeenCalledTimes(2);
    expect(r.words).toEqual(["wait"]);
    await pass(13);
    expect(r.words).toEqual(["wait", "stuck"]);
    await pass(60);
    expect(r.tries).toHaveBeenCalledTimes(2);
    const he = stage({ there: true });
    r.tries.mockImplementation(async () => he);
    r.w.again();
    await pass(1);
    expect(r.words).toEqual(["wait", "stuck", "wait", "there"]);
    expect(r.got.at(-1)).toBe(he);
    r.w.stop();
    expect(he.stopped).toBe(1);
  });
  it("files there but he is never drawn: more time for the paint, then the same way out", async () => {
    const all: S[] = [];
    const r = run(async () => (all.push(stage()), all.at(-1)!));
    await pass(PATIENCE.paint - 1);
    expect(r.tries).toHaveBeenCalledTimes(1);
    await pass(3);
    expect(all.map((s) => s.stopped)).toEqual([1, 0]);
    await pass(PATIENCE.paint + 1);
    expect(r.words.at(-1)).toBe("stuck");
    // Late, but he comes.
    all[1]!.on.there = true;
    await pass(1);
    expect(r.words.at(-1)).toBe("there");
    r.w.stop();
  });
  it("graphics lost, before or after he stood there: a new picture, unless they come back at once", async () => {
    const all: S[] = [];
    const r = run(async () => (all.push(stage({ there: true })), all.at(-1)!));
    await pass(1);
    all[0]!.on.lost = true;
    await pass(1);
    all[0]!.on.lost = false;
    await pass(3);
    expect(r.tries).toHaveBeenCalledTimes(1);
    all[0]!.on.lost = true;
    await pass(4);
    expect(r.tries).toHaveBeenCalledTimes(2);
    expect(all[0]!.stopped).toBe(1);
    expect(r.words.at(-1)).toBe("there");
    r.w.stop();
  });
  it("a phone that can't draw him says so at once, not after half a minute", async () => {
    const r = run(() => Promise.reject(new Error("no graphics")));
    await pass(2);
    expect(r.tries).toHaveBeenCalledTimes(2);
    expect(r.words.at(-1)).toBe("stuck");
    r.w.stop();
  });
  it("doesn't count the time the app is put away, and stops what comes too late", async () => {
    let away = true;
    let come: (s: S) => void = () => undefined;
    const r = run(() => new Promise((ok) => (come = ok)), () => away);
    await pass(300);
    expect(r.tries).toHaveBeenCalledTimes(1);
    away = false;
    r.w.stop();
    const late = stage();
    come(late);
    await pass(1);
    expect(late.stopped).toBe(1);
  });
});
