import { readdirSync, statSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { assignValues, bestLineup, checkTrade, DEFAULT_LAB_SCORING, packageValue, startSit, type LabPlayer } from "../src/lib/lab";
import { buildNameIndex, parseQuestion } from "../src/lib/lab-ask";

const P = (id: string, name: string, pos: string, perWeek: number, week = perWeek, extra: Partial<LabPlayer> = {}): LabPlayer => ({
  id, name, pos, team: "DAL", headshot: null, injury: "", sleeperId: null, espnId: null, week, next: week, trend: 0, ppg: perWeek, games: 5,
  floor: perWeek * 0.6, ceiling: perWeek * 1.4, boom: 0, perWeek, ros: 0, vor: 0, value: 1, opp: "NYG", kickoff: null, matchup: null,
  playoff: [], playoffTotal: perWeek * 3, schedule: 50, ...extra,
});

describe("Lab values", () => {
  it("kickers and defenses are worth far less than a comparable skill player", () => {
    const list = [P("w1", "W1", "WR", 18), ...Array.from({ length: 40 }, (_, i) => P(`w${i + 2}`, `W${i}`, "WR", 8)), P("k1", "K1", "K", 18), ...Array.from({ length: 14 }, (_, i) => P(`k${i + 2}`, `K${i}`, "K", 8))];
    assignValues(list, DEFAULT_LAB_SCORING);
    const wr = list.find((p) => p.id === "w1")!, k = list.find((p) => p.id === "k1")!;
    expect(k.vor).toBeLessThan(wr.vor * 0.5);
  });
  it("two average players don't beat one star on package value", () => {
    expect(packageValue([{ vor: 6 }, { vor: 6 }])).toBeLessThan(packageValue([{ vor: 12 }]));
  });
});

describe("Lab lineups and trades", () => {
  const slots = ["QB", "RB", "WR", "FLEX", "BN"];
  it("best lineup fills fixed slots before flex", () => {
    const r = bestLineup([P("q", "Q", "QB", 20), P("r1", "R1", "RB", 15), P("r2", "R2", "RB", 14), P("w", "W", "WR", 10)], slots);
    expect(r.slots.map((s) => s.player?.id)).toEqual(["q", "r1", "w", "r2"]);
  });
  it("start/sit picks the higher projection", () => {
    expect(startSit([P("a", "A", "WR", 10), P("b", "B", "WR", 14)]).pick?.id).toBe("b");
  });
  it("a fair 1-for-1 is called Fair", () => {
    const a = { ...P("a", "A", "WR", 15), vor: 7 }, b = { ...P("b", "B", "WR", 15), vor: 7 };
    expect(checkTrade([a], [a], [b], slots, 10).verdict).toBe("Fair");
  });
});

describe("Ask the Lab", () => {
  const idx = buildNameIndex([
    { id: "1", name: "Ashton Jeanty" }, { id: "2", name: "Breece Hall" }, { id: "3", name: "Ja'Marr Chase" },
    { id: "4", name: "Bijan Robinson" }, { id: "5", name: "George Pickens" }, { id: "6", name: "Jaylen Wright" },
  ]);
  it("reads start/sit questions", () => {
    const r = parseQuestion("Jeanty or Hall this week?", idx);
    expect(r.intent).toBe("startsit");
    expect(r.players.map((p) => p.id)).toEqual(["1", "2"]);
  });
  it("reads trade questions", () => {
    const r = parseQuestion("Is Chase for Bijan and Pickens fair?", idx);
    expect(r.intent).toBe("trade");
    expect(r.give.map((p) => p.id)).toEqual(["3"]);
    expect(r.get.map((p) => p.id)).toEqual(["4", "5"]);
  });
  it("reads pickup and drop questions", () => {
    expect(parseQuestion("Who should I pick up at RB?", idx)).toMatchObject({ intent: "pickup", position: "RB" });
    expect(parseQuestion("Should I drop Jaylen Wright?", idx).players[0]?.id).toBe("6");
  });
});

describe("Lab privacy", () => {
  it("never imports the private admin Trade Lab model", () => {
    const files = [
      ...readdirSync("src/routes").filter((f) => f.startsWith("lab")).map((f) => join("src/routes", f)),
      ...readdirSync("src/components/lab").map((f) => join("src/components/lab", f)),
      "src/lib/lab.ts", "src/lib/lab.server.ts", "src/lib/lab.functions.ts", "src/lib/lab-ask.ts",
    ];
    for (const f of files.filter((p) => statSync(p).isFile())) expect(readFileSync(f, "utf8")).not.toMatch(/admin-trade-lab|trade-lab"|fantasy-hq/);
  });
});

import { scheduleBoard } from "@/lib/lab";
describe("playoff schedule board", () => {
  it("leads with schedule but drops players outside weekly-starter projection ranks", () => {
    const wrs = Array.from({ length: 50 }, (_, i) => ({ id: `w${i}`, pos: "WR", playoffTotal: 60 - i, schedule: 50 }));
    wrs[10]!.schedule = 95; // a starter with the easiest slate
    wrs[49]!.schedule = 100; // a deep backup with an even easier slate
    const board = scheduleBoard(wrs);
    expect(board[0]!.p.id).toBe("w10");
    expect(board.some((b) => b.p.id === "w49")).toBe(false);
  });
});
