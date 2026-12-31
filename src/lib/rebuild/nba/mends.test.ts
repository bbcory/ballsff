import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import "./wire";
import { NGameSim } from "./engine";
import { newSave, setupGame } from "./league";
import type { NbaPack } from "./pack";

const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")) as NbaPack;
const save = newSave(pack, { slot: 0, team: 0, seed: 11, start: "opening" });

const totals = (opts: { blk2?: boolean; ft2?: boolean }) => {
  let blk = 0, fta = 0;
  const lines: string[] = [];
  for (const g of save.games.slice(0, 80)) {
    const s = setupGame(save, g);
    const out = new NGameSim(s.home, s.away, s.seed, opts).runAll();
    lines.push(JSON.stringify(out));
    for (const row of [...out.hl, ...out.al]) { fta += row[8]!; blk += row[13]!; }
  }
  return { blk, fta, lines };
};

describe("the engine mends (blocks, fouls)", () => {
  const off = totals({});
  it("change nothing until a franchise asks for them", () => {
    expect(totals({ blk2: false, ft2: false }).lines).toEqual(off.lines);
  });
  it("send more men to the line with the fouls mend", () => {
    expect(totals({ ft2: true }).fta).toBeGreaterThan(off.fta);
  });
});
