/** The four shared people: the pack holds, and each of them has enough to say. */
import { describe, expect, it } from "vitest";
import { SHARED_CHAPTER } from "../story/chapter-shared";
import { checkPack } from "./check";
import { SHARED } from "./shared";

describe("the shared people", () => {
  it("nothing is wrong with them in two thousand careers", () => {
    const t = Date.now();
    expect(checkPack(SHARED)).toEqual([]);
    expect(Date.now() - t).toBeLessThan(60_000);
  }, 90_000);
  it("four threads, each long enough, with two or three ways to end", () => {
    const by = new Map<string, { moments: number; lines: number; ends: number }>();
    for (const m of SHARED.moments) {
      const x = by.get(m.thread) ?? { moments: 0, lines: 0, ends: 0 };
      if (m.lines.length) x.moments++;
      if (m.end) x.ends++;
      x.lines += m.lines.length + (m.choices ?? []).reduce((n, c) => n + 1 + (c.lines?.length ?? 0), 0);
      by.set(m.thread, x);
    }
    expect([...by.keys()]).toEqual(["all.parent", "all.promise", "all.press", "all.kid"]);
    for (const [k, x] of by) {
      expect(x.lines, k).toBeGreaterThanOrEqual(60);
      expect(x.lines, k).toBeLessThanOrEqual(95);
      expect(x.ends, k).toBeGreaterThanOrEqual(2);
      expect(x.ends, k).toBeLessThanOrEqual(3);
    }
  });
  it("no line is borrowed from today's first chapter", () => {
    const old = new Set(SHARED_CHAPTER.flatMap((s) => [...s.beats, ...(s.choices ?? []).flatMap((c) => c.then ?? [])]).map((b) => b.t));
    for (const m of SHARED.moments) for (const l of m.lines) if (typeof l.t === "string") expect(old.has(l.t), l.t).toBe(false);
  });
});
