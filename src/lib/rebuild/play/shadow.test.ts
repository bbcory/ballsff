import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { makeRng } from "../../games/rng";
import { lineupFrom } from "../depth";
import { startCall } from "../live";
import { rebuildPackUrl, type RebuildPack } from "../pack";
import { depthOf, newSave, rosterOf } from "../season";
import { PASS_PLAYS } from "./design";
import { PlaySim } from "./sim";
import { traded } from "./shadow";

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack;
const save = newSave(pack, 6, 0, 3), L = (t: number) => lineupFrom(depthOf(save, t), rosterOf(save, t));
/** The same team with its best receiver in this place of the list. */
const with1 = (at: 0 | 1 | 2) => { const l = L(4), wr = [...l.WR].sort((a, b) => b.ovr - a.ovr); const top = { ...wr[0]!, ovr: 99 }, rest = wr.slice(1); return { ...l, WR: [...rest.slice(0, at), top, ...rest.slice(at)] }; };
const down = (at: 0 | 1 | 2, look: string, shadow?: true) => new PlaySim({ off: with1(at), def: L(9), play: PASS_PLAYS[0]!, look: look as never, los: 30, rng: makeRng(5), ...(shadow ? { shadow } : {}) });

describe("shadow their best receiver, by hand", () => {
  it("the top corner stands over him and has him, in zone as in man, and the others change places", () => {
    for (const at of [0, 1, 2] as const) for (const look of ["zone", "deep", "cover2", "man", "twoman", "blitz"]) {
      const s = down(at, look, true), him = s.ents.find((e) => e.side === "o" && e.p.ovr === 99)!, top = s.ents.find((e) => e.id === L(9).CB[0]!.id)!;
      expect(top.man, `${look} ${at}`).toBe(him.id);
      expect(top.role).toBe(["CB1", "CB2", "CB3"][at]);
      const others = s.ents.filter((e) => e.side === "d" && e.role.startsWith("CB") && e !== top);
      expect(others.some((e) => e.man === him.id)).toBe(false);
      expect(new Set(s.ents.map((e) => e.side + e.id)).size).toBe(22);
    }
  });
  it("left out, nobody follows anybody in a zone", () => {
    const s = down(1, "zone");
    expect(s.follows).toBeNull();
    expect(s.ents.find((e) => e.id === L(9).CB[0]!.id)!.man).toBeUndefined();
  });
  it("whoever plays the top corner goes on playing him", () => {
    const over = { role: "CB2", slot: "WR2" } as const;
    expect(["CB1", "CB2", "CB3", "S1"].map((r) => traded(over, r))).toEqual(["CB2", "CB1", "CB3", "S1"]);
    expect(traded(over, traded(over, "CB1"))).toBe("CB1");
    expect(traded(null, "CB1")).toBe("CB1");
  });
  it("only in games that begin now", () => {
    const a = newSave(pack, 6, 0, 3), b = newSave(pack, 6, 0, 3);
    startCall(a, "jump");
    startCall(a, "jump", false, true);
    startCall(b, "jump", false, true);
    expect([a.call?.sh, b.call?.sh]).toEqual([undefined, 1]);
  });
});
