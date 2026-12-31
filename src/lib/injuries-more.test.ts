import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { forceArcade } from "./rebuild/arcade";
import { rollInjuries } from "./rebuild/office";
import { rebuildPackUrl, type RebuildPack } from "./rebuild/pack";
import { newSave, rosterOf, type RebuildSave } from "./rebuild/season";

if (typeof (vi as { setConfig?: unknown }).setConfig === "function") vi.setConfig({ testTimeout: 120_000 });
afterEach(() => forceArcade(false));

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack;
const season = (save: RebuildSave) => Array.from({ length: 18 }, (_, i) => rollInjuries(save, `g${i}`, rosterOf(save, 0).filter((p) => p.st === "act" && !p.inj)).map((x) => x.id)).flat();

describe("more injuries", () => {
  it("leaves a running franchise exactly as it began", () => {
    forceArcade(false);
    const old = newSave(pack, 0, 0, 11);
    expect(old.bumps).toBeUndefined();
    const before = season(structuredClone(old));
    forceArcade(true);
    expect(season(structuredClone(old))).toEqual(before);
  });
  it("hurts more in one started now", () => {
    forceArcade(true);
    let more = 0, same = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const now = newSave(pack, 0, 0, seed);
      expect(now.bumps).toBe(true);
      const old = structuredClone(now);
      delete old.bumps;
      more += season(now).length;
      same += season(old).length;
    }
    expect(more).toBeGreaterThan(same);
  });
});
