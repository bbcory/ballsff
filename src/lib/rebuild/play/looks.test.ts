import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { beardDef, FRAMES, hairDef } from "@/components/rebuild/athlete/hero-look";
import type { Player } from "../types";
import { FACE_CODE, footballLook, HAIR_CODE, knownFootballLook } from "./looks";
import { LOOKS } from "./looks-data";
import { kickUnit } from "@/components/rebuild/gameday/kick-unit";

const players = (
  JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as { players: Player[] }
).players;
const who = (n: string) => players.find((p) => p.n === n)!;

describe("what a football player looks like", () => {
  it("reads every line, once each, for a man in the league file", () => {
    const lines = LOOKS.trim().split("\n");
    const ids = new Set(players.map((p) => p.id));
    expect(new Set(lines.map((l) => l.split(" ")[0])).size).toBe(lines.length);
    for (const l of lines) {
      expect(l).toMatch(/^\d{5} [a-zA-Z][01ughvfFX][NLYRPGyre]* [0-9a-f]{6}( [VbglrB]+)?$/);
      expect(ids.has(`00-00${l.slice(0, 5)}`), l).toBe(true);
    }
  });
  it("only uses hair, beards and builds the model has", () => {
    for (const v of Object.values(HAIR_CODE)) expect(hairDef(v).v).toBe(v);
    for (const v of Object.values(FACE_CODE)) expect(beardDef(v).v).toBe(v);
    for (const p of players)
      expect(
        FRAMES.some((f) => f.v === footballLook(p).hero.frame),
        p.n,
      ).toBe(true);
  });
  it("covers nearly everybody on a team", () => {
    const on = players.filter((p) => p.t >= 0);
    expect(on.filter((p) => knownFootballLook(p.id)).length).toBeGreaterThan(on.length * 0.99);
  });
  it("gives known players their own look", () => {
    expect(footballLook(who("George Kittle")).hero).toMatchObject({
      hair: { style: "long" },
      beard: { style: "full" },
    });
    expect(footballLook(who("CeeDee Lamb")).hero.hair?.style).toBe("longdreads");
    expect(footballLook(who("Keenan Allen")).hero.hair?.style).toBe("bald");
    expect(footballLook(who("Patrick Mahomes")).bare).toBe(true);
    expect(footballLook(who("Saquon Barkley")).visor).toBe(true);
  });
  it("gives the men on a kick a look, with only a name and a number", () => {
    const bare = { n: "OL3", j: "69" } as Partial<Player>;
    expect(footballLook(bare).skin).toMatch(/^#[0-9a-f]{6}$/);
    for (const kind of ["fg", "punt"] as const) {
      const men = kickUnit(kind, 60).sim.ents.map((e) => footballLook(e.p, e.role));
      for (const l of men) {
        expect(l.skin).toMatch(/^#[0-9a-f]{6}$/);
        expect(FRAMES.some((f) => f.v === l.hero.frame)).toBe(true);
      }
      expect(new Set(men.map((l) => l.skin + JSON.stringify(l.hero.hair))).size).toBeGreaterThan(8);
      expect(men[0]!.bare).toBe(true);
    }
  });
  it("is steady, plain for a man nobody has read, and varied for made-up ones", () => {
    const p = { id: "00-0099999", p: "WR" as const, ht: 73, wt: 200 };
    expect(footballLook(p)).toEqual(footballLook(p));
    expect(footballLook(p)).toMatchObject({
      skin: footballLook({ ...p, id: "00-0099998" }).skin,
      hero: { hair: { style: "short" }, beard: { style: "none" } },
    });
    const made = new Set(
      Array.from({ length: 40 }, (_, i) =>
        JSON.stringify(footballLook({ ...p, id: `g-${i}` }).hero.hair),
      ),
    );
    expect(made.size).toBeGreaterThan(8);
  });
});
