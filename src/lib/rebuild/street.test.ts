import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import { forceArcade } from "./arcade";
import { aiRosterUpkeep } from "./office";
import { rebuildPackUrl, type RebuildPack } from "./pack";
import { newSave, rosterOf } from "./season";

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack;
afterEach(() => forceArcade(false));
const hurt = (free: boolean) => {
  const s = newSave(pack, 6, 0, 3), t = 9;
  for (const p of s.players) if (p.p === "P" && (p.t === t || (!free && p.t === -1))) p.inj = { k: "Knee sprain", w: 2 } as never;
  return { s, t, has: () => rosterOf(s, t).filter((p) => p.p === "P" && p.st === "act" && !p.inj) };
};
it("a team whose only punter is hurt has one again, even when no punter in the league is free", () => {
  forceArcade(true);
  for (const free of [true, false]) {
    const { s, t, has } = hurt(free), n = s.players.length;
    aiRosterUpkeep(s);
    expect(has().length, `free ones: ${free}`).toBe(1);
    expect(s.players.length - n).toBeLessThanOrEqual(free ? 0 : 1);
    expect(new Set(s.players.map((p) => p.id)).size).toBe(s.players.length);
    expect(rosterOf(s, t).filter((p) => p.st === "act").length).toBeLessThanOrEqual(53);
  }
});
it("the person's own team is left to him, and the old look stays as it was", () => {
  forceArcade(true);
  const s = newSave(pack, 6, 0, 3);
  for (const p of s.players) if (p.p === "P" && (p.t === 6 || p.t === -1)) p.inj = { k: "Knee sprain", w: 2 } as never;
  aiRosterUpkeep(s);
  expect(rosterOf(s, 6).filter((p) => p.p === "P" && !p.inj).length).toBe(0);
  forceArcade(false);
  const { s: old, has } = hurt(false), n = old.players.length;
  aiRosterUpkeep(old);
  expect([has().length, old.players.length]).toEqual([0, n]);
});
