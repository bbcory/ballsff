import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { autoDepth } from "./depth";
import type { RebuildPack } from "./pack";
import { newSave } from "./season";
import { playYouth } from "./youth";

const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack;

describe("a rebuilding team plays its young men", () => {
  it("starts a man under 24 within three points of a veteran, and nobody further off", () => {
    const s = newSave(pack, 6, 0, 5);
    const [vet, kid] = s.players.filter((p) => p.p === "QB").slice(0, 2);
    Object.assign(vet!, { age: 31, ovr: 75, t: s.team, st: "act", inj: undefined });
    Object.assign(kid!, { age: 22, ovr: 72, t: s.team, st: "act", inj: undefined });
    const byId = new Map([vet!, kid!].map((p) => [p.id, p]));
    expect(playYouth(autoDepth([vet!, kid!]), byId).QB![0]).toBe(kid!.id);
    kid!.ovr = 71;
    expect(playYouth(autoDepth([vet!, kid!]), byId).QB![0]).toBe(vet!.id);
    kid!.ovr = 74;
    vet!.age = 25;
    expect(playYouth(autoDepth([vet!, kid!]), byId).QB![0]).toBe(vet!.id);
  });
});
