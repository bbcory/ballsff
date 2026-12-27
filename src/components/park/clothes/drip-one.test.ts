import { describe, expect, it } from "vitest";
import { apart } from "@/lib/park/colors";
import { ROOM } from "@/lib/park/net/room";
import { DRIP_KEEPER, DRIP_ONE, dripOn } from "./drip-one";
import { SQUAD_NOW } from "./park-outfits";
import { outfitText, readOutfit } from "./wear";

const start = SQUAD_NOW["you"]!;

describe("Drip Shop's first collection", () => {
  it("twelve pieces: tops (one of them a jacket), trousers and caps", () => {
    expect(DRIP_ONE).toHaveLength(12);
    expect(new Set(DRIP_ONE.map((p) => p.id)).size).toBe(12);
    expect(new Set(DRIP_ONE.map((p) => p.name)).size).toBe(12);
    expect(["top", "low", "hat"].map((s) => DRIP_ONE.filter((p) => p.slot === s).length)).toEqual([6, 3, 3]);
    expect(DRIP_ONE.filter((p) => p.wear.top === "jacket")).toHaveLength(1);
  });
  it("any top, trousers and cap go on together, are kept whole and fit through to a friend's phone", () => {
    const of = (s: string) => DRIP_ONE.filter((p) => p.slot === s);
    for (const t of of("top"))
      for (const l of of("low"))
        for (const h of of("hat")) {
          const o = dripOn(dripOn(dripOn(start, t), l), h);
          expect(readOutfit(outfitText(o)), `${t.name}, ${l.name}, ${h.name}`).toEqual(o);
          expect(outfitText(o).length).toBeLessThanOrEqual(ROOM.outfit);
          // (The drop shows: on the shirt and on the cap, whichever color they share.)
          expect(apart(o.printC!, o.topA), `${t.name}: the drop on the shirt`).toBeGreaterThan(90);
          expect(apart(o.printC!, o.hatA), `${t.name} and ${h.name}: the drop on the cap`).toBeGreaterThan(90);
        }
  });
  it("a piece takes off what was there and nothing else", () => {
    const worn = { ...start, front: "bear", topX: "camo", number: true, chain: "gold" as const };
    const o = dripOn(worn, DRIP_ONE.find((p) => p.id === "drip1-pool")!);
    expect([o.front, o.topX, o.number, o.chain, o.low]).toEqual([undefined, undefined, false, "gold", start.low]);
  });
  it("Dot's clothes are clothes", () => {
    expect(readOutfit(outfitText(DRIP_KEEPER.wear))).toEqual(DRIP_KEEPER.wear);
  });
});
