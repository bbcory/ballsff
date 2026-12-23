import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CAREER_POSITIONS, CAREER_SPORTS, HOOPS_ATTR_NAME, HOOPS_ATTRS, HOOPS_GROUPS } from "./contract";
import { loadEngine, loadWorld } from "./registry";

describe("career contract", () => {
  afterEach(() => void vi.unstubAllGlobals());
  it("basketball's 22 attributes are each named and in exactly one group", () => {
    expect(HOOPS_ATTRS).toHaveLength(22);
    const grouped = HOOPS_GROUPS.flatMap((g) => g.attrs);
    expect([...grouped].sort()).toEqual([...HOOPS_ATTRS].sort());
    for (const k of HOOPS_ATTRS) expect(HOOPS_ATTR_NAME[k]).toBeTruthy();
  });
  it("has eight football positions and five basketball positions", () => {
    expect(CAREER_POSITIONS.nfl).toHaveLength(8);
    expect(CAREER_POSITIONS.nba).toHaveLength(5);
  });
  it("every sport's two halves load, built or not", async () => {
    // A world waits for its league file; there's no web server here, so it's read from the public folder.
    vi.stubGlobal("fetch", async (u: string) => new Response(readFileSync(`public${String(u).split("?")[0]}`)));
    for (const s of CAREER_SPORTS) {
      const [e, w] = [await loadEngine(s), await loadWorld(s)];
      if (e) expect(e.sport).toBe(s);
      if (w) expect(w.sport).toBe(s);
    }
  });
});
