import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { rebuildPackUrl, type RebuildPack } from "@/lib/rebuild/pack";
import { newSave, playoffSeeds, redoWildCard, simWeek } from "@/lib/rebuild/season";

const pack = JSON.parse(readFileSync(`public/${rebuildPackUrl().slice(1)}`, "utf8")) as RebuildPack;

describe("the first play-off round follows the last week's results", () => {
  it("is drawn again from the standings, and left alone once under way", () => {
    const save = newSave(pack, 6, 0, 5);
    while (save.week < 19) simWeek(save);
    for (const g of save.schedule.filter((x) => x.week === 18)) [g.hs, g.as] = [g.as!, g.hs!];
    redoWildCard(save);
    const s = playoffSeeds(save), round = () => save.schedule.filter((g) => g.po === 1);
    expect(round().map((g) => [g.h, g.a])).toEqual((["AFC", "NFC"] as const).flatMap((c) => [[s[c][1]!, s[c][6]!], [s[c][2]!, s[c][5]!], [s[c][3]!, s[c][4]!]]));
    round()[0]!.hs = 20;
    round()[0]!.as = 10;
    const was = JSON.stringify(round());
    for (const g of save.schedule.filter((x) => x.week === 18)) [g.hs, g.as] = [g.as!, g.hs!];
    redoWildCard(save);
    expect(JSON.stringify(round())).toBe(was);
  }, 60_000);
});
