import { describe, expect, it } from "vitest";

import { compareStats, defaultQbs, qbCompare, qbOptions, type QbCompareInput } from "@/lib/lab-compare";
import { shareStamp } from "@/lib/share-stamp";
import type { LabPlayer } from "@/lib/lab";
import type { LabIntel, UsageWeek } from "@/lib/lab-boards";
import type { QbSplit, SplitSummary } from "@/lib/qb-splits";

const P = (id: string, pos: string, week = 10): LabPlayer => ({ id, name: id, pos, team: "MIN", headshot: null, week } as unknown as LabPlayer);
const U = (w: number, o: Partial<UsageWeek>): UsageWeek => ({ w, tgt: null, tgtShare: null, air: null, car: 0, carShare: null, ppr: 0, ...o });

const intel = {
  usage: {
    jj: [1, 2, 3, 4, 5].map((w) => U(w, { tgt: w < 3 ? 8 : 11, tgtShare: 0.28, ppr: w < 3 ? 14 : 22, tds: w === 4 ? 2 : 0 })),
    ja: [1, 2, 3, 4, 5].map((w) => U(w, { tgt: 6, tgtShare: 0.2, ppr: 11, tds: 0 })),
    rb: [1, 2, 3].map((w) => U(w, { tgt: 3, car: 15, carShare: 0.6, ppr: 15 })),
  },
  extra: { jj: { snap: { 1: 0.9, 2: 0.9, 3: 0.9, 4: 0.9, 5: 0.9 }, rz: { 4: 3 }, gl: {} } },
} as unknown as LabIntel;

describe("compareStats", () => {
  it("lines players up, marks the best, and only shows rows someone has", () => {
    const rows = compareStats([P("jj", "WR"), P("ja", "WR")], intel, 0);
    const tgt = rows.find((r) => r.key === "tgt")!;
    expect(tgt.text).toEqual(["9.8", "6.0"]);
    expect(tgt.best).toBe(0);
    expect(rows.find((r) => r.key === "snap")?.text).toEqual(["90%", "—"]);
    expect(rows.find((r) => r.key === "carShare")).toBe(undefined); // no RB in the group
    expect(rows.find((r) => r.key === "tds")?.text).toEqual(["2", "0"]);
  });
  it("uses only the last N games when asked", () => {
    const rows = compareStats([P("jj", "WR"), P("ja", "WR")], intel, 3);
    expect(rows.find((r) => r.key === "ppr")?.text[0]).toBe("22.0");
    expect(rows.find((r) => r.key === "games")?.text).toEqual(["3", "3"]);
  });
  it("leaves stats that don't fit a position blank for that player", () => {
    const rows = compareStats([P("jj", "WR"), P("rb", "RB")], intel, 0);
    expect(rows.find((r) => r.key === "carShare")?.text).toEqual(["—", "60%"]);
    expect(rows.find((r) => r.key === "carShare")?.best).toBeNull();
  });
  it("never shows PFF rows", () => {
    expect(compareStats([P("jj", "WR"), P("ja", "WR")], intel, 0).some((r) => /route|pff/i.test(r.key + r.label))).toBe(false);
  });
});

const sum = (pts: number, tgt: number): SplitSummary => ({ games: 0, pts, tgt, rec: tgt * 0.7, recYd: tgt * 9, recTd: 0.4, car: 0, rushYd: 0, rushTd: 0, passYd: 0, passTd: 0, tgtShare: tgt / 35, catchRate: 0.7, ydsPerTgt: 9, teamAtt: 35, boom: 0.2, bust: 0.1, best: 30, worst: 3 });
const split = (id: string, name: string, games: number, pts: number, tgt: number): QbSplit => ({ qb: { id, espn: null, name }, games, seasons: [2025], teams: ["MIN"], sample: "solid", sum: sum(pts, tgt), log: [] });

const inputs: QbCompareInput[] = [
  { playerId: "jj", name: "Justin Jefferson", pos: "WR", splits: [split("kc", "Kirk Cousins", 30, 21.5, 10), split("cw", "Carson Wentz", 6, 17.1, 9), split("jm", "J.J. McCarthy", 8, 15, 8)] },
  { playerId: "ja", name: "Jordan Addison", pos: "WR", splits: [split("kc", "Kirk Cousins", 8, 14.2, 6.5), split("cw", "Carson Wentz", 6, 12.8, 6)] },
  { playerId: "th", name: "T.J. Hockenson", pos: "TE", splits: [split("kc", "Kirk Cousins", 18, 14.9, 8), split("cw", "Carson Wentz", 5, 9.4, 5), split("sd", "Sam Darnold", 3, 8, 4)] },
];

describe("qb compare", () => {
  it("lists the QBs most of the group shared first", () => {
    expect(qbOptions(inputs).map((o) => [o.id, o.players])).toEqual([["kc", 3], ["cw", 3], ["jm", 1], ["sd", 1]]);
    expect(defaultQbs(inputs)).toEqual(["kc", "cw"]);
  });
  it("builds player × QB cells and marks each player's better QB", () => {
    const { rows, cells } = qbCompare(inputs, ["kc", "cw"]);
    const pts = rows.find((r) => r.key === "pts")!;
    expect(pts.text).toEqual([["21.5", "17.1"], ["14.2", "12.8"], ["14.9", "9.4"]]);
    expect(pts.best).toEqual([0, 0, 0]);
    expect(rows.find((r) => r.key === "games")?.text[2]).toEqual(["18", "5"]);
    expect(cells[1]?.[1]?.games).toBe(6);
  });
  it("shows a dash when a player never played with that QB", () => {
    const pts = qbCompare(inputs, ["kc", "jm"]).rows.find((r) => r.key === "pts")!;
    expect(pts.text[1]).toEqual(["14.2", "—"]);
    expect(pts.best[1]).toBeNull();
  });
});

describe("share stamp", () => {
  it("says what the screenshot was built on", () => {
    expect(shareStamp({ week: 11, scoring: "PPR", date: new Date("2026-11-11T15:00:00Z") })).toBe("BB Sports Lab · Week 11 · PPR · Nov 11");
    expect(shareStamp({ week: null, scoring: null, date: new Date("2026-11-11T15:00:00Z") })).toBe("BB Sports Lab · Nov 11");
  });
});
