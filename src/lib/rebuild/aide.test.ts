import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { aideResign, undoAide } from "./aide";
import { advanceOffseason, beginOffseason } from "./offseason";
import { capSheet } from "./office";
import { rebuildPackUrl, type RebuildPack } from "./pack";
import { newSave, SEASON_OVER, simWeek } from "./season";

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack;

describe("Let my assistant re-sign", () => {
  it("lists every move, and each can be taken back to how it stood", () => {
    const s = newSave(pack, 6, 0, 5);
    while (s.week < SEASON_OVER) simWeek(s);
    beginOffseason(s);
    while (s.off && s.off.stage !== "resign") advanceOffseason(s);
    const start = structuredClone({ players: s.players, tags: s.off!.tags, talks: s.off!.talks, space: capSheet(s, s.team).space });
    aideResign(s);
    const rows = [...s.off!.aide!];
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) undoAide(s, r.id);
    expect(s.off!.aide).toEqual([]);
    expect(s.off!.talks).toEqual(start.talks);
    expect(s.off!.tags).toEqual(start.tags);
    expect(s.players).toEqual(start.players);
    expect(capSheet(s, s.team).space).toBe(start.space);
  });
});
