import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { aideFa, aideResign, undoAide, undoAideFa } from "./aide";
import { fairGrade, pickWhy } from "./draft";
import { faDone, rookieReserve } from "./market";
import { advanceOffseason, beginOffseason } from "./offseason";
import { capSheet } from "./office";
import { rebuildPackUrl, type RebuildPack } from "./pack";
import { newSave, SEASON_OVER, simWeek } from "./season";

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack;

describe("Let my assistant re-sign", { timeout: 60_000 }, () => {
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

describe("Let my assistant do free agency", { timeout: 60_000 }, () => {
  it("plays it out, lists his signings, and a taken-back one returns the money and reopens a week", () => {
    const s = newSave(pack, 6, 0, 5);
    while (s.week < SEASON_OVER) simWeek(s);
    beginOffseason(s);
    while (s.off && s.off.stage !== "fa") advanceOffseason(s);
    for (let i = 0; i < 4 && !faDone(s); i++) {
      aideFa(s);
      s.off!.sheets = [];
    }
    expect(faDone(s)).toBe(true);
    const rows = [...s.off!.aideFa!];
    expect(rows.length).toBeGreaterThan(0);
    expect(capSheet(s, s.team).space).toBeGreaterThanOrEqual(rookieReserve(s, s.team));
    console.log(rows.map((x) => `${x.n} ${s.players.find((p) => p.id === x.id)!.ovr} ${x.apy}`).join(" | "), "|", s.off!.aideFaNote, "| space", capSheet(s, s.team).space, "reserve", rookieReserve(s, s.team));
    const r = rows[0]!;
    const before = capSheet(s, s.team).space;
    undoAideFa(s, r.id);
    const p = s.players.find((x) => x.id === r.id)!;
    expect(p.t).toBe(-1);
    expect(p.k).toEqual(r.k);
    expect(capSheet(s, s.team).space).toBeGreaterThan(before);
    expect(s.off!.aideFa!.length).toBe(rows.length - 1);
    expect(faDone(s)).toBe(false);
  });
  it("grades by what the reach cost, not by the number of spots", () => {
    expect(fairGrade(118, 151, false)).toBe("C");
    expect(fairGrade(22, 80, false)).toBe("F");
    expect(fairGrade(182, 128, false)).toBe("A+");
    expect(fairGrade(200, 400, false)).toBe("D");
    expect(pickWhy(86, 93, false, { best: "RB" })).toBe("Taken at No. 86, though most boards had him at No. 93. He was the best RB left.");
  });
  it("says why a pick got its grade", () => {
    expect(pickWhy(20, 12, false)).toBe("Most boards had him at No. 12, and he went at No. 20.");
    expect(pickWhy(5, 30, true)).toBe("Taken at No. 5, though most boards had him at No. 30. He plays where the team was thin.");
  });
});
