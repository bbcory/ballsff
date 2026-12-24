import { readdirSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { CARD_TYPES } from "../card-types";
import { CARD_TIERS } from "../cards";
import type { Finish, SetDesign } from "../packs";
import type { SetCardArtSpec } from "../card-art";
import { distance } from "./distance";
import { multiplierFace, momentFace, playerFace, setFace } from "./faces";
import { ART_FILES } from "./art-files";
import { BALLS, lum, momentLook, multiplierLook, paint, setLook, tierLook, vivid, type Look } from "./looks";
import { PLATE_FILES } from "./plate-files";
import { CARD4_FRAG, CARD4_UNIFORMS, PACK4_FRAG, PACK4_UNIFORMS } from "./shader";

const SETS: SetDesign[] = ["pinstripe", "rings", "circuit", "monolith", "halo", "wave"];
const FINISHES: Finish[] = ["base", "holo", "refractor", "ice", "glass", "nebula", "goldfoil", "molten", "super", "moment", "black"];
const TEAMS = ["#fb4f14", "#00338d", "#004c54", "#a5acaf", "#000000", "#ffffff", "#ffb612"];
const card = (o: Partial<SetCardArtSpec> = {}): SetCardArtSpec => ({ design: "pinstripe", setName: "Genesis", setNumber: 1, setColor: "#ff7a1a", sport: "nfl", name: "Ja'Marr Chase", position: "WR", team: "CIN", opponent: "BAL", jersey: "1", teamColor: "#fb4f14", gameDate: "2026-11-08", finalScore: "W 34-27", statLine: { rec: 11, rec_yd: 161 }, bbScore: 97, finish: "base", serial: null, printRun: null, stamps: [], ...o });
const sound = (l: Look) => {
  expect(ART_FILES[l.art], l.art).toBeTruthy();
  for (const b of [l.face, l.edge, l.name]) expect(BALLS).toContain(b);
  expect(l.sheen).toBeGreaterThan(0); expect(l.sheen).toBeLessThanOrEqual(1);
  for (const c of [l.glow, l.ink, l.accent]) expect(c).toMatch(/^#[0-9a-f]{6}$/i);
};

describe("looks", () => {
  it("every set, insert, finish and team has a scene, materials and colours", () => {
    for (const d of SETS) for (const t of CARD_TYPES) for (const f of FINISHES) for (const c of TEAMS) sound(setLook(d, t, f, c));
  });
  it("small print is bright: every card's front is dark", () => { for (const d of SETS) for (const t of CARD_TYPES) for (const f of FINISHES) { const l = setLook(d, t, f, "#00338d"); expect(lum(l.ink), `${d} ${t} ${f}`).toBeGreaterThan(0.75); expect(lum(l.accent), `${d} ${t} ${f}`).toBeGreaterThan(0.5); } });
  it("every level has a scene of its own", () => { const seen = CARD_TIERS.map((t) => { const { look } = tierLook(t); sound(look); return look.art; }); expect(new Set(seen).size).toBe(CARD_TIERS.length); });
  it("Multipliers and Moments have theirs", () => { for (const f of ["base", "holo", "goldfoil"]) sound(multiplierLook(f, "#d9b45a")); for (const m of ["highlight", "signature", "historic"] as const) sound(momentLook(m)); });
  it("paint stays visible for black and white teams", () => { for (const c of TEAMS) { expect(lum(paint(c)), c).toBeGreaterThan(0.12); expect(lum(paint(c)), c).toBeLessThan(0.8); } });
  it("dark team colours are lifted enough to glow", () => { expect(lum(vivid("#241773"))).toBeGreaterThan(0.3); expect(vivid("#000000")).toMatch(/^#/); });
});

describe("faces", () => {
  it("two cards that differ in anything printed never share lettering", () => {
    const keys = [card(), card({ jersey: "2" }), card({ finish: "holo" }), card({ serial: 3, printRun: 50 }), card({ statLine: { rec: 12 } }), card({ stamps: ["primetime"] }), card({ cardType: "duo", partnerName: "Josh Allen" }), card({ design: "halo" })].map((c) => setFace(c, (x) => x).key);
    expect(new Set(keys).size).toBe(keys.length);
  });
  it("uses the art of the set, or of the insert when it is one", () => { expect(setFace(card({ design: "wave" }), (x) => x).plate).toBe("wave"); expect(setFace(card({ design: "wave", cardType: "city" }), (x) => x).plate).toBe("city"); });
  it("a Player Card can be drawn at the level it's leaving", () => {
    const p = { sport: "nfl" as const, name: "A B", position: "QB", team: "KC", jersey: "15", tier: "gold" as const, progress: 0.4, xp: 1200, mint: 3, minted: 9, season: "2026", games: 4, bestScore: 80, moments: [] };
    expect(playerFace(p).plate).toBe("gem"); expect(playerFace(p, "silver").plate).toBe("metal"); expect(playerFace(p).key).not.toBe(playerFace(p, "silver").key);
  });
  it("Multipliers and Moments have faces of their own", () => {
    expect(multiplierFace({ sport: "nba", stat: "blk", finish: "holo", strength: 1.5, setColor: "#5ee7ff" }).plate).toBe("multiplier");
    const m = momentFace({ sport: "nfl", name: "A B", position: "WR", team: "CIN", opponent: "BAL", gameDate: "2026-11-08", finalScore: "W 1-0", rarity: "historic", bbScore: 99, milestone: "", headline: "", statLine: {}, copyNo: null, copies: 5 }, "Historic");
    expect([m.w, m.h]).toEqual([1400, 1000]);
  });
});

describe("the art files", () => {
  const have = readdirSync("public/cards-art").filter((f) => /^(art|geo|balls|plate)-/.test(f)), listed = [...Object.values(ART_FILES), PLATE_FILES.pack];
  it("one for every scene, none left over", () => { expect(have.sort()).toEqual(listed.sort()); });
  it("every scene has the shape that goes with it", () => { for (const k of Object.keys(ART_FILES)) if (k.startsWith("art-")) expect(ART_FILES[`geo-${k.split("-")[1]}`], k).toBeTruthy(); });
  it("each stays light enough to fetch on a phone", () => { for (const f of have) expect(statSync(`public/cards-art/${f}`).size, f).toBeLessThan(340_000); });
});

it("the lighting programs use every setting they're given", () => { for (const [src, names] of [[CARD4_FRAG, CARD4_UNIFORMS], [PACK4_FRAG, PACK4_UNIFORMS]] as const) for (const n of names) expect(src.split(n).length, n).toBeGreaterThan(1); });

describe("distance to an edge", () => {
  const w = 60, h = 60, px = new Uint8Array(w * h * 4); for (let y = 20; y < 40; y += 1) for (let x = 20; x < 40; x += 1) px[(y * w + x) * 4] = 255;
  const out = new Float32Array(w * h * 4); distance(px, w, h, 1, 16, out, 1);
  const at = (x: number, y: number) => (out[(y * w + x) * 4 + 1]! - 0.5) * 32;
  it("is positive inside, negative outside, and grows a step per pixel", () => { expect(at(30, 30)).toBeGreaterThan(8); expect(at(10, 30)).toBeLessThan(-8); expect(at(16, 30) - at(15, 30)).toBeCloseTo(1, 0); });
  it("is round off the corners, not square", () => { expect(at(14, 14)).toBeCloseTo(-Math.hypot(6, 6) + 0.5, 0); });
  it("leaves the other channels alone and copes with an empty picture", () => { expect(out[(30 * w + 30) * 4]).toBe(0); const e = new Float32Array(w * h * 4).fill(9); distance(new Uint8Array(w * h * 4), w, h, 1, 16, e, 0); expect(e[0]).toBe(0); });
});
