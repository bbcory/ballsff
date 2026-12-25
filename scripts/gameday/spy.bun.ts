// The checks' own clock (spy.js): bun test scripts/gameday/spy.bun.ts
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
test("time never goes back, however often it is sped up and slowed down", async () => {
  const w: any = { cancelAnimationFrame: clearTimeout, addEventListener() {} };
  const perf = { now: performance.now.bind(performance) };
  // (A screen's stamp may be a little older than the moment it was asked for, as in a real browser.)
  w.requestAnimationFrame = (f: (t: number) => void) => setTimeout(() => f(perf0() - 3), 16);
  const perf0 = perf.now;
  new Function("window", "performance", "MessageChannel", readFileSync(new URL("./spy.js", import.meta.url), "utf8"))(w, perf, MessageChannel);
  const seen: number[] = [];
  const own: number[] = [];
  let on = true;
  const frame = (t: number) => (seen.push(t), own.push(perf.now()), on && w.requestAnimationFrame(frame));
  w.requestAnimationFrame(frame);
  for (let i = 0; i < 6; i++) {
    await Bun.sleep(60);
    w.__fast = i % 2 === 0 ? 1 : 0;
  }
  await Bun.sleep(60);
  on = false;
  w.__fast = 0;
  await Bun.sleep(40);
  expect(seen.length).toBeGreaterThan(100);
  for (const l of [seen, own]) for (let i = 1; i < l.length; i++) expect(l[i]! - l[i - 1]!).toBeGreaterThanOrEqual(0);
});
