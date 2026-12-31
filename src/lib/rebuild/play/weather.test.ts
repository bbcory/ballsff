import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { makeRng } from "../../games/rng";
import { lineupFrom } from "../depth";
import { startCall, userGameNow } from "../live";
import { rebuildPackUrl, type RebuildPack } from "../pack";
import { depthOf, newSave, rosterOf } from "../season";
import { playById } from "./design";
import { botStep, PlaySim } from "./sim";
import { GRIP, hourOf, SLIPPERY, WET_WORD, wetOf } from "./weather";

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack, save = newSave(pack, 6, 0, 3), L = (t: number) => lineupFrom(depthOf(save, t), rosterOf(save, t));
afterEach(() => void (SLIPPERY.on = true));
const run = (grip: number | undefined, i: number) => {
  const s = new PlaySim({ off: L(i % 32), def: L((i + 9) % 32), play: playById(["stretch", "outs", "slants", "verts"][i % 4]!) ?? playById("outs")!, look: "man", los: 40, rng: makeRng(i), arcade: { o: 0, d: 0 }, ...(grip === undefined ? {} : { grip }) });
  s.snap();
  for (let k = 0; k < 900 && !s.result; k++) botStep(s), s.step();
  return s;
};

describe("rain and snow", () => {
  it("a game has what the stadium shows, whoever is at home", () => {
    const names = save.teams.map((t) => t.nick);
    let wet = 0, all = 0;
    for (const a of names) for (const b of names) if (a < b) {
      const h = hourOf(a.toUpperCase(), b.toUpperCase()), w = wetOf(a, b);
      expect(w).toBe(h === "rain" || h === "snow" ? h : null);
      expect(wetOf(b, a)).toBe(w);
      all++, (wet += w ? 1 : 0);
    }
    expect(wet / all).toBeGreaterThan(0.08);
    expect(wet / all).toBeLessThan(0.25);
    SLIPPERY.on = false;
    expect(names.some((a) => names.some((b) => wetOf(a, b)))).toBe(false);
    expect(Object.values(WET_WORD).every((w) => w.length < 40)).toBe(true);
  });
  it("turning is slower, running straight and stopping are not", () => {
    const s = run(undefined, 0) as unknown as { go: (e: object, x: number, y: number, v: number, dt: number) => void; o: { grip?: number } };
    const man = () => ({ x: 20, y: 5, vx: 0, vy: 8, accel: 20, dir: 0 });
    const step = (grip: number | undefined, tx: number, ty: number, from: Partial<ReturnType<typeof man>> = {}) => { const e = { ...man(), ...from }; if (grip) s.o.grip = grip; else delete s.o.grip; for (let i = 0; i < 6; i++) s.go(e, tx, ty, 8, 1 / 60); return e; };
    const side = (g?: number) => step(g, 40, 5).vx, ahead = (g?: number) => step(g, 20, 40, { vy: 4 }).vy;
    expect(side(GRIP.rain)).toBeLessThan(side() * 0.9);
    expect(side(GRIP.snow)).toBeLessThan(side(GRIP.rain));
    expect(ahead(GRIP.snow)).toBeCloseTo(ahead(), 6);
    const start = (g?: number) => step(g, 40, 5, { vy: 0 }).vx;
    expect(start(GRIP.snow)).toBeCloseTo(start(), 6);
  });
  it("a dry field is the game as it was, and yards stay about where they are in snow", () => {
    let dry = 0, snow = 0;
    for (let i = 0; i < 240; i++) {
      const a = run(undefined, i).result!;
      expect(run(1, i).result).toEqual(a);
      dry += a.yards, (snow += run(GRIP.snow, i).result!.yards);
    }
    expect(Math.abs(snow - dry) / 240).toBeLessThan(1.6);
  });
  it("Franchise: kept with the game, and only in one he plays by hand and begins now", () => {
    let wet = 0;
    for (let team = 0; team < 32; team++) {
      const s = newSave(pack, team, 0, 3), g = userGameNow(s);
      if (!g) continue;
      const want = wetOf(s.teams[g.h]!.nick, s.teams[g.a]!.nick);
      startCall(s, "jump", false, true);
      expect(s.call?.wet ?? null).toBe(want);
      if (want) wet++;
      const old = newSave(pack, team, 0, 3);
      startCall(old, "jump");
      startCall(old, "jump", false, true);
      expect(old.call?.wet).toBeUndefined();
    }
    expect(wet).toBeGreaterThan(0);
  }, 30_000);
});
