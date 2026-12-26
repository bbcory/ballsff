import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { newAir, newMan, stepAir } from "@/lib/rebuild/play/air";
import { ALL_CUTS, Cuts, type Playing } from "./cuts";

/** Runs a man by the real rules; `thumb` says where his thumb is at each moment. What he was seen doing, picture by picture. */
function run(thumb: (t: number) => [number, number], secs = 3, seed = 0) {
  const m = newMan({ id: "a", side: "o", tall: 2.9, x: 26, y: 20, spd: 88, acc: 88, agi: 88, spring: 88, hands: 88, hold: 80 }), w = newAir([m]), c = new Cuts(seed);
  const seen: { t: number; p: Playing | null; at: number; v: number }[] = [];
  let stride = 0.3 + seed * 0.1;
  for (let i = 0; i < secs * 60; i++) {
    const t = i / 60;
    m.stick = thumb(t);
    stepAir(w);
    [m.x, m.y] = [26, 40];
    const p = c.step({ stick: m.stick, vx: m.vx, vy: m.vy, dir: m.dir, top: m.top, free: true, stride });
    stride = p?.stride ?? (stride + Math.hypot(m.vx, m.vy) / 2.9 / 1.66 / 60) % 1;
    seen.push({ t, p, at: p?.at ?? -1, v: Math.hypot(m.vx, m.vy) });
  }
  const ids: { id: string; t: number; top: boolean; flip: boolean }[] = [];
  let n = -1;
  for (const s of seen) if (s.p && s.p.n !== n) (n = s.p.n), ids.push({ id: s.p.id, t: s.t, top: s.p.top, flip: s.p.flip });
  return { seen, ids };
}
const way = (deg: number, len = 1): [number, number] => [Math.sin((deg * Math.PI) / 180) * len, Math.cos((deg * Math.PI) / 180) * len];

describe("cuts by the thumb", () => {
  it("leaves a small bend, a twitch and an unsteady thumb alone", () => {
    expect(run((t) => way(t < 1 ? 0 : 24)).ids).toEqual([]);
    expect(run((t) => way(t > 1 && t < 1.02 ? 90 : 0)).ids).toEqual([]);
    expect(run((t) => way(Math.sin(t * 9) * 12)).ids).toEqual([]);
  });
  it("answers within three pictures, to the side of the thumb", () => {
    for (const deg of [45, 90, 135, 175, -45, -90, -135, -175]) {
      const { ids } = run((t) => way(t < 1 ? 0 : deg));
      expect(ids.length, `${deg}`).toBe(1);
      expect(ids[0]!.t, `${deg}`).toBeLessThanOrEqual(1.051);
      expect(ids[0]!.flip, `${deg}`).toBe(deg > 0);
      // (Three quarters round there is only the one off his outer foot so far: off the other it is his upper body.)
      if (Math.abs(deg) !== 135) expect(ids[0]!.top, `${deg}`).toBe(false);
    }
  });
  it("goes only forward, is never longer than what he does, and is over soon after", () => {
    for (const deg of [45, 90, 135, 175]) {
      const { seen } = run((t) => way(t < 1 ? 0 : deg)), mine = seen.filter((s) => s.p);
      for (let i = 1; i < mine.length; i++) expect(mine[i]!.at).toBeGreaterThanOrEqual(mine[i - 1]!.at);
      expect(mine.at(-1)!.t - mine[0]!.t, `${deg}`).toBeLessThan(0.75);
      expect(mine.at(-1)!.t - mine[0]!.t, `${deg}`).toBeGreaterThan(0.12);
    }
  });
  it("changes over in the middle when the thumb does", () => {
    const { ids } = run((t) => way(t < 1 ? 0 : t < 1.15 ? 90 : -90));
    expect(ids.length).toBe(2);
    expect(ids[1]!.t).toBeLessThanOrEqual(1.201);
    expect(ids.map((x) => x.flip)).toEqual([true, false]);
  });
  it("shows less from a jog, and stops and starts", () => {
    expect(run((t) => way(t < 1 ? 0 : 90, 0.45)).ids.map((x) => x.top)).toEqual([true]);
    expect(run((t) => (t < 1 ? way(0) : [0, 0])).ids.map((x) => x.id)).toEqual(["ckStop"]);
    expect(run((t) => (t < 1 ? [0, 0] : way(90))).ids.map((x) => x.id)).toEqual(["ckOff"]);
  });
  it("makes many different ones, never the same twice running where two fit", () => {
    const r = run((t) => way([0, 45, 140, 230, 330, 60, 200, 290, 20, 110, 160, 250][Math.floor(t / 0.8) % 12]!), 90);
    expect(new Set(r.ids.map((x) => x.id)).size).toBeGreaterThanOrEqual(9);
    r.ids.forEach((x, i) => i && !/^ck(Stop|Off|Back|Wheel)$/.test(x.id) && expect(x.id, `${i}`).not.toBe(r.ids[i - 1]!.id));
  });
  it("keeps his own legs in step, whatever his stride is when the thumb comes, and only his upper body cuts if nobody says", () => {
    for (let seed = 0; seed < 10; seed++) {
      const { seen, ids } = run((t) => way(t < 1 ? 0 : 90), 3, seed), mine = seen.filter((s) => s.p);
      expect(ids[0]!.top, `${seed}`).toBe(false);
      for (const s of mine) expect(s.p!.stride! >= 0 && s.p!.stride! < 1, `${seed}`).toBe(true);
    }
    const c = new Cuts();
    let top: boolean | undefined;
    for (let i = 0; i < 6; i++) top = c.step({ stick: [1, 0], vx: 0, vy: 9, dir: 0, top: 9, free: true })?.top ?? top;
    expect(top).toBe(true);
  });
  it("stands back for anything else", () => {
    const c = new Cuts();
    for (let i = 0; i < 20; i++) expect(c.step({ stick: [1, 0], vx: 0, vy: 9, dir: 0, top: 9, free: false })).toBeNull();
  });
  it("only names drawings that there are, as long as it thinks", () => {
    const bar = ["nfl-routes", "nfl-cut"].map((p) => JSON.parse(readFileSync(`scripts/athlete/go/${p}.json`, "utf8")) as Record<string, unknown[]>);
    for (const id of ALL_CUTS) expect(bar.some((b) => id in b), id).toBe(true);
    expect(existsSync("src/components/rebuild/athlete/packs/nfl-cut.ts")).toBe(true);
  });
});
