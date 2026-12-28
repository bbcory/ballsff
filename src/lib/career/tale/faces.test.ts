import { describe, expect, it } from "vitest";
import { BEARDS, FRAMES, HAIRS, HEADS } from "@/components/rebuild/athlete/hero-look";
import { gearOfOutfit, outfitText, readOutfit } from "@/components/park/clothes/wear";
import { faceOf, figurePlayer, inMood, parentFace, TALE_FACES, type TaleFace } from "./faces";

const real = (f: TaleFace) => {
  const l = f.look;
  expect([HEADS.some((x) => x.v === l.head), HAIRS.some((x) => x.v === l.hair.style), BEARDS.some((x) => x.v === l.beard.style), FRAMES.some((x) => x.v === l.frame)], `${f.id} ${l.head} ${l.hair.style} ${l.beard.style} ${l.frame}`).toEqual([true, true, true, true]);
  for (const c of [l.skin, l.hair.color, l.beard.color, l.eye!]) expect(c, f.id).toMatch(/^#[0-9a-f]{6}$/);
  expect(f.wear["usual"], f.id).toBeDefined();
  for (const o of Object.values(f.wear)) expect(readOutfit(outfitText(o)), f.id).toEqual(o);
};

describe("how the story's people look", () => {
  it("everybody is made of parts the game has, and clothes it can keep", () => {
    expect(TALE_FACES.map((f) => f.id)).toEqual(["bell", "manny", "tay", "amos", "junie", "reyes", "lou", "dez", "nickel", "pike", "vance", "junie-grown", "dell"]);
    TALE_FACES.forEach(real);
  });
  it("is found by a line's `who`, however it is written", () => {
    for (const [who, id] of [["bell", "bell"], ["Marcus Bell", "bell"], ["nba.bell", "bell"], ["marcus", "bell"], ["Coach Amos", "amos"], ["Ms. Reyes", "reyes"], ["Manny Reyes", "manny"]]) expect(faceOf(who!)?.id, who).toBe(id);
    for (const who of ["you", "narrator", "Dale Pruitt", "mom"]) expect(faceOf(who), who).toBeUndefined();
  });
  it("Mom and Dad look like whoever was built, whatever was built", () => {
    for (const head of HEADS)
      for (const hair of HAIRS)
        for (const who of ["mom", "dad"] as const) {
          const look = { ...TALE_FACES[0]!.look, head: head.v, hair: { style: hair.v, color: "#2f9fd0" }, face: { nose: 1, jaw: -1 } };
          const p = parentFace({ look, ht: 79 }, who, -7);
          real(p);
          expect([p.look.skin, p.look.head, p.look.eye]).toEqual([look.skin, head.v, look.eye]);
          // (Dyed hair is the player's own: they have what grows.)
          expect(p.look.hair.color).not.toContain("2f9fd0");
          for (const v of Object.values(p.look.face)) expect(Math.abs(v)).toBeLessThanOrEqual(1);
        }
    expect(parentFace({ look: TALE_FACES[0]!.look, ht: 79 }, "dad", 4)).toEqual(parentFace({ look: TALE_FACES[0]!.look, ht: 79 }, "dad", 4));
  });
  it("a mood changes the face and nothing else; the figure gets what it takes", () => {
    const b = TALE_FACES[0]!, cold = inMood(b, "cold");
    expect(cold.look.face["smile"]).toBe(-1);
    expect({ ...cold, look: { ...cold.look, face: b.look.face } }).toEqual(b);
    expect(inMood(b, "none such")).toBe(b);
    const p = figurePlayer(b, gearOfOutfit(b.wear["usual"]!));
    expect([p.last, p.body.ht, p.gear.home["clTop"]]).toEqual(["Bell", 74, "hoodie"]);
  });
});
