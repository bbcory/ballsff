import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { keeper, lender } from "./stills";

describe("the story's pictures that are kept", () => {
  it("keeps the last twelve", () => {
    const k = keeper(12);
    for (let i = 0; i < 40; i++) k.set(`p${i}`, `pic${i}`);
    expect(k.size).toBe(12);
    expect([k.get("p27"), k.get("p28"), k.get("p39")]).toEqual([undefined, "pic28", "pic39"]);
  });

  it("never throws out one on the screen, and throws it out in its turn once it has left", () => {
    const k = keeper(3);
    const leave = k.hold(["coach"]);
    k.set("coach", "c");
    for (let i = 0; i < 10; i++) k.set(`p${i}`, "x");
    expect([k.get("coach"), k.size]).toEqual(["c", 3]);
    leave();
    for (let i = 0; i < 3; i++) k.set(`q${i}`, "x");
    expect(k.get("coach")).toBeUndefined();
  });

  it("holds more than its number while they are all on the screen", () => {
    const k = keeper(2);
    const leave = k.hold(["a", "b", "c"]);
    for (const x of ["a", "b", "c"]) k.set(x, x);
    expect(k.size).toBe(3);
    leave();
    expect(k.size).toBe(2);
  });

  it("a scene that comes back finds its picture, or draws it again", () => {
    const k = keeper(2);
    k.set("mom", "m");
    k.set("coach", "c");
    expect(k.get("mom")).toBe("m");
    k.set("writer", "w");
    // Mom was looked at last, so the coach is the one that went.
    expect([k.get("mom"), k.get("coach")]).toEqual(["m", undefined]);
    k.set("coach", "again");
    expect(k.get("coach")).toBe("again");
  });
});

describe("the painter", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  const painters = () => {
    const made: { gone: boolean; dispose(): void }[] = [];
    return { made, make: () => (made.push({ gone: false, dispose() { this.gone = true; } }), made.at(-1)!) };
  };
  const paint = async () => "pic";

  it("is the same one for two scenes in a row, and is given back after five seconds", async () => {
    const { made, make } = painters();
    const l = lender(5000);
    await l.use(make, paint);
    vi.advanceTimersByTime(4000);
    await l.use(make, paint);
    vi.advanceTimersByTime(4999);
    expect([made.length, made[0]!.gone]).toEqual([1, false]);
    vi.advanceTimersByTime(1);
    expect(made[0]!.gone).toBe(true);
    await l.use(make, paint);
    expect(made.length).toBe(2);
  });

  it("is given back at once for a game or the closet, also in the middle of a picture", async () => {
    const { made, make } = painters();
    const l = lender(5000);
    let done = () => {};
    const job = l.use(make, () => new Promise<void>((ok) => (done = ok)));
    l.free();
    expect(made[0]!.gone).toBe(true);
    await l.use(make, paint);
    done();
    await job;
    // The picture that was cut off leaves the new painter alone.
    expect([made.length, made[1]!.gone]).toEqual([2, false]);
  });

  it("is not used again after it fails", async () => {
    const { made, make } = painters();
    const l = lender(5000);
    await expect(l.use(make, async () => Promise.reject(new Error("no")))).rejects.toThrow("no");
    expect(made[0]!.gone).toBe(true);
  });
});
