import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { appearanceOf, BUILD_RANGE, buildOf, FACE, HAIR, knownLook, type Build } from "./appearance";
import { headwear } from "@/components/rebuild/nba/gameday/hair";
import { LOOKS } from "./looks-data";
import { HoopSim, toPlayer } from "./sim";

const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")) as { players: (Parameters<typeof toPlayer>[0] & { wt: number })[] };
const who = (n: string) => pack.players.find((p) => p.n === n)!;

describe("what a player looks like", () => {
  it("reads every line, once each, with a real color", () => {
    const lines = LOOKS.trim().split("\n");
    expect(new Set(lines.map((l) => l.split(" ")[0])).size).toBe(lines.length);
    for (const l of lines) expect(l).toMatch(/^\d+ [bzscatTkrvdDpmwl][01ghfFX][WBTXGNLYRP]* [0-9a-f]{6}( [mslhie]+)?$/);
    expect(pack.players.filter((p) => knownLook(p.id)).length).toBeGreaterThan(pack.players.length * 0.95);
  });
  it("gives known players their own look", () => {
    const sga = appearanceOf(who("Shai Gilgeous-Alexander"));
    expect([sga.hair.style, sga.band.kind]).toEqual(["cornrows", "wide"]);
    expect(appearanceOf(who("James Harden"))).toMatchObject({ hand: "left", face: { style: "huge" } });
    expect(appearanceOf(who("Derrick White")).hair.style).toBe("bald");
  });
  it("builds them from their real size", () => {
    const zion = appearanceOf(who("Zion Williamson")).build;
    const chet = appearanceOf(who("Chet Holmgren")).build;
    expect(zion.chest).toBeGreaterThan(chet.chest * 1.25);
    expect(zion.arms).toBeGreaterThan(chet.arms * 1.3);
    for (const p of pack.players) {
      const b = appearanceOf(p).build;
      for (const k of Object.keys(b) as (keyof Build)[]) expect(b[k], `${p.n} ${k}`).toBeGreaterThan(BUILD_RANGE[k][0] - 0.12);
    }
    expect(buildOf(79, 215).chest).toBeCloseTo(1, 1);
  });
  it("lets a created player choose any part, and keeps the rest", () => {
    const p = { id: "mc1", ht: 77, wt: 200, look: { hair: { style: "afro" as const }, build: { arms: 1.2 }, band: { kind: "wide" as const, color: "#d02030" } } };
    const a = appearanceOf(p);
    expect(a.hair.style).toBe("afro");
    expect(a.hair.color).toMatch(/^#/);
    expect(a.build.arms).toBe(1.2);
    expect(a.build.legs).toBeGreaterThan(0.7);
    expect(appearanceOf(p)).toEqual(a);
  });
  it("makes sound geometry for every style on the menu", () => {
    const base = appearanceOf({ id: "mc2", ht: 78 });
    for (const h of HAIR)
      for (const f of FACE)
        for (const kind of ["none", "wide", "thin"] as const) {
          const g = headwear({ ...base, hair: { style: h.v, color: "#222222" }, face: { style: f.v, color: "#222222" }, band: { kind, color: "#ffffff" }, goggles: true }, 12345, 6.5)!;
          const p = g.getAttribute("position").array;
          expect(p.every((v) => Number.isFinite(v) && Math.abs(v) < 2), `${h.v} ${f.v} ${kind}`).toBe(true);
          expect(g.getIndex()!.count / 3).toBeLessThan(9000);
        }
  });
  it("never changes the game", () => {
    const run = (dress: boolean) => {
      const off = pack.players.slice(0, 5).map((p) => toPlayer(dress ? { ...p, look: { hair: { style: "afro" } } } : { ...p, wt: 0 }));
      const s = new HoopSim({ seed: 5, off, def: pack.players.slice(5, 10).map(toPlayer), mode: "half", human: [false, false] });
      for (let i = 0; i < 1800; i++) s.step();
      return s.ents.map((e) => [e.x, e.y]);
    };
    expect(run(true)).toEqual(run(false));
  });
});
