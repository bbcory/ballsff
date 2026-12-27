import { afterEach, expect, it } from "vitest";
import { L, play } from "../../../../../scripts/air/feel";
import { coverDrives } from "../../../../../scripts/air/two-cover";
import { makeRng } from "@/lib/games/rng";
import { setParkField } from "@/lib/park/field";
import type { YouCover } from "@/lib/rebuild/play/you-cover";
import { newDrive, twoOnTwo } from "./drive";
import { countStop, keptStops, YOU_COVER } from "./you-cover";

afterEach(() => setParkField(null));
it("is on, beside catching and throwing", () => expect(YOU_COVER.on).toBe(true));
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
it("as the ball gets there he stands in the middle of the picture, and the camera never swings off the passer", async () => {
  const { AirCam } = await import("@/components/rebuild/gameday/air-shot"), { coverDown } = await import("../../../../../scripts/air/two-cover");
  setParkField("lot");
  let seen = 0;
  for (let n = 0; n < 12; n++) {
    const s = twoOnTwo({ off: L[0]!, def: L[1]!, play, rng: makeRng(n * 13 + 5) }, newDrive(), "B", "cover") as YouCover, cam = new AirCam();
    let first = true;
    coverDown(s, "good", n, (q) => {
      const c = cam.shot(q, 1 / 60, first, true), b = q.free.ball;
      first = false;
      expect(Math.abs(c.orbit! - Math.PI)).toBeLessThan(0.01);
      if (q.flying && b && Math.abs(b.aim.t - q.free.t - 0.1) < 0.009) seen++, expect(Math.abs(c.fx - q.me.x)).toBeLessThan(0.5);
    });
  }
  expect(seen).toBeGreaterThan(5);
});
it("the man with the ball jukes him, to the side he goes to; and the chase and the tackle are in the picture, clear of its edges", async () => {
  const { AirCam } = await import("@/components/rebuild/gameday/air-shot"), { coverDown } = await import("../../../../../scripts/air/two-cover");
  setParkField("lot");
  let jukes = 0, tackles = 0, seen = 0, out = 0;
  for (let n = 0; n < 60; n++) {
    const s = twoOnTwo({ off: L[0]!, def: L[1]!, play, rng: makeRng(n * 13 + 5) }, newDrive(), "B", "cover") as YouCover, cam = new AirCam();
    let first = true, at = -1, x = 0, vx = 0;
    coverDown(s, "average", n, (q) => {
      const c = cam.shot(q, 1 / 60, first, true), m = q.move;
      first = false;
      if (m && m.at !== at) (at = m.at), (x = q.wr.x), (vx = q.wr.vx), jukes++, expect(m.kind).toBe("juke");
      if (m && q.t - m.at > 0.25 && q.t - m.at < 0.27 && q.carry && !q.carry.over) expect((q.wr.x - x - vx * (q.t - m.at)) * m.way).toBeGreaterThan(-0.05), expect(q.free.events.some((e) => e.startsWith("cut:"))).toBe(false);
      // (Once it has got there: how far off its middle he is, and never behind the camera, which stands `back` yards up the field of what it looks at.)
      if (q.carry && !q.carry.over && q.t - q.carry.at > 0.6 && q.wr !== q.me) for (const w of [q.wr, q.me]) seen++, (Math.abs(w.x - c.fx) > 9 || w.y - c.fy > c.back - 5) && out++;
    });
    if (s.carry?.over === "tackled") tackles++, expect(s.fell).not.toBeNull();
  }
  expect([jukes > 8, tackles > 4]).toEqual([true, true]);
  expect(out / seen).toBeLessThan(0.05);
}, 60000);
it("the man with the ball dodges with a juke that is told, to the side he goes", () => {
  const { downs } = coverDrives("good", 40), jukes = downs.filter((s) => s.move?.kind === "juke");
  expect(jukes.length).toBeGreaterThan(5);
  for (const s of jukes) expect([Math.abs(s.move!.way), s.move!.won, [s.cb1.id, s.cb2.id].includes(s.move!.foe!)]).toEqual([1, null, true]);
}, 60000);
it("whoever is right across the field from the man with the ball still sees himself; and his mate with the ball is in the middle", async () => {
  const { airShot } = await import("@/components/rebuild/gameday/air-shot");
  setParkField("lot");
  const s = twoOnTwo({ off: L[0]!, def: L[1]!, play, rng: makeRng(3) }, newDrive(), "B", "cover") as YouCover;
  Object.assign(s, { carry: { at: 0, y: 0, yards: 0, over: null }, wr: s.mate });
  [s.me.x, s.me.y, s.mate.x, s.mate.y] = [8, 12, 44, 14];
  const c = airShot(s);
  expect(Math.abs(c.fx - s.me.x)).toBeLessThanOrEqual(12);
  expect(c.back).toBeGreaterThan(22);
  const t = twoOnTwo({ off: L[0]!, def: L[1]!, play, rng: makeRng(3) }, newDrive(), "B");
  Object.assign(t, { gone: 1, carry: { at: 0, y: 0, yards: 0, over: null }, wr: t.mate });
  [t.me.x, t.me.y, t.mate.x, t.mate.y] = [8, 12, 44, 14];
  expect(t.forWhom).toBe(t.mate);
  expect(Math.abs(airShot(t).fx - t.mate.x)).toBeLessThanOrEqual(2.5);
});
