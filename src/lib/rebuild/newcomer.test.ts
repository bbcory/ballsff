import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { placeNewcomer, placedLine, whySits } from "./newcomer";
import type { RebuildPack } from "./pack";
import { depthOf, newSave } from "./season";

const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack;

describe("a man you trade for or sign", () => {
  it("goes where his overall puts him, and says so", () => {
    const s = newSave(pack, 6, 0, 5);
    const byId = new Map(s.players.map((p) => [p.id, p]));
    const best = s.players.filter((p) => p.p === "QB" && p.t !== s.team && p.k).sort((a, b) => b.ovr - a.ovr)[0]!;
    const mine = byId.get(depthOf(s, s.team).QB![0]!)!;
    best.t = s.team;
    best.st = "act";
    delete best.inj;
    best.ovr = mine.ovr + 5;
    expect(whySits(s, "QB", best.id)).toContain("just came");
    const r = placeNewcomer(s, best.id)!;
    expect(r.behind).toBeUndefined();
    expect(depthOf(s, s.team).QB![0]).toBe(best.id);
    expect(placedLine(r)).toContain("starts now");
    expect(whySits(s, "QB", best.id)).toContain("order on your chart");
    best.ovr = mine.ovr - 5;
    expect(placeNewcomer(s, best.id)!.behind?.id).toBe(mine.id);
    expect(depthOf(s, s.team).QB![1]).toBe(best.id);
  });
});
