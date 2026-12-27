import { afterEach, expect, it } from "vitest";
import { L, play } from "../../../../../scripts/air/feel";
import { coverDrives } from "../../../../../scripts/air/two-cover";
import { makeRng } from "@/lib/games/rng";
import { setParkField } from "@/lib/park/field";
import type { YouCover } from "@/lib/rebuild/play/you-cover";
import { newDrive, twoOnTwo } from "./drive";
import { countStop, keptStops, YOU_COVER } from "./you-cover";

afterEach(() => setParkField(null));
it("is off as it ships", () => expect(YOU_COVER.on).toBe(false));
it("he is one of the two who cover, nobody else steers him, and what is up in the picture is toward the passer", () => {
  setParkField("lot");
  const s = twoOnTwo({ off: L[0]!, def: L[1]!, play, rng: makeRng(3) }, newDrive(), "B", "cover") as YouCover;
  expect([s.me.side, s.me === s.cb1, s.his.side]).toEqual(["d", true, "o"]);
  s.snap();
  const x = s.me.x, y = s.me.y;
  for (let i = 0; i < 60; i++) s.step();
  expect(Math.hypot(s.me.x - x, s.me.y - y)).toBeLessThan(0.6);
  s.thumb(0, 1);
  for (let i = 0; i < 20; i++) s.step();
  expect(s.me.vy).toBeLessThan(-3);
});
it("skill decides, and whoever leaves his man too soon is beaten", () => {
  const kept = (w: Parameters<typeof coverDrives>[0]) => ((e) => e.filter((d) => d.over !== "touchdown").length / e.length)(coverDrives(w, 40).ends), good = kept("good");
  expect(good).toBeGreaterThan(0.45);
  expect(good).toBeGreaterThan(kept("random") + 0.35);
  expect(good).toBeGreaterThan(kept("away") + 0.2);
}, 60000);
it("keeps the stops in a row, and the best of them", () => {
  const m = new Map<string, string>(), s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  countStop(true, s), countStop(true, s);
  expect(keptStops(s)).toEqual({ row: 2, best: 2 });
  expect(countStop(false, s)).toEqual({ row: 0, best: 2 });
});
