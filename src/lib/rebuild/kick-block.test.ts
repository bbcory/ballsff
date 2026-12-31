import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { BLOCK, KICK_BLOCKS, blockChance, blockedBy, type BlockAsk } from "./kick-block";
import { FEEL } from "./play/kick-hand";

const LINE = ["DL2", "DL3", "DL4"], N = 100_000;
const share = (ask: BlockAsk) => {
  let n = 0;
  for (let s = 1; s <= N; s++) if (blockedBy(ask, s, LINE)) n++;
  return n / N;
};

describe("blocked kicks", () => {
  afterEach(() => void (KICK_BLOCKS.on = true));
  it("switched off there are none at all", () => {
    KICK_BLOCKS.on = false;
    for (let s = 0; s < 2000; s++) expect(blockedBy({ kind: "fg", badSnap: true, late: 1 }, s, LINE)).toBeNull();
  });

  describe("switched on", () => {
    beforeEach(() => void (KICK_BLOCKS.on = true));

    it("are about 2 in 100 field goals and well under 1 in 100 extra points and punts", () => {
      expect(Math.abs(share({ kind: "fg" }) - 0.02)).toBeLessThan(0.003);
      // (The league: about 1 in 100. Never more here, whatever he does with it.)
      for (const ask of [{ kind: "xp" }, { kind: "xp", badSnap: true, late: 99 }] as const) expect(blockChance(ask)).toBe(BLOCK.extra);
      expect(BLOCK.extra).toBeLessThan(0.01);
      const punts = share({ kind: "punt" });
      expect(punts).toBeGreaterThan(0.003);
      expect(punts).toBeLessThan(0.007);
      for (const kind of ["kickoff", "onside"] as const) expect(share({ kind, badSnap: true, late: 1 })).toBe(0);
    });

    it("come more often after a bad snap and when he is late, not when he is early or a hair late", () => {
      for (const kind of ["fg", "punt"] as const) {
        const clean = blockChance({ kind });
        expect(blockChance({ kind, badSnap: true })).toBeGreaterThan(clean * 3);
        expect(blockChance({ kind, late: FEEL.worst })).toBeGreaterThan(clean * 3);
        expect(blockChance({ kind, late: (FEEL.clean + FEEL.worst) / 2 })).toBeGreaterThan(clean * 1.5);
        for (const late of [-FEEL.worst, 0, FEEL.clean, NaN]) expect(blockChance({ kind, late })).toBe(clean);
        expect(blockChance({ kind, badSnap: true, late: 99 })).toBeLessThanOrEqual(BLOCK.most[kind === "punt" ? "punt" : "goal"]);
      }
      expect(share({ kind: "fg", badSnap: true })).toBeGreaterThan(share({ kind: "fg" }) * 3);
    });

    it("are the same for the same seed, and being late never saves one", () => {
      const got = new Set<string>();
      for (let s = 1; s <= 20_000; s++) {
        const a = blockedBy({ kind: "fg" }, s, LINE);
        expect(blockedBy({ kind: "fg" }, s, LINE)).toBe(a);
        if (a) got.add(a), expect(blockedBy({ kind: "fg", late: FEEL.worst }, s, LINE)).toBe(a);
      }
      expect([...got].sort()).toEqual(LINE);
      expect(blockedBy({ kind: "fg" }, 7, [])).toBeNull();
    });
  });
});
