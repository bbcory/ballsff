import { describe, expect, it } from "vitest";
import { creatorGameEvidence } from "../src/lib/creator-game";
import type { LabPlayer } from "../src/lib/lab";
import type { LabIntel } from "../src/lib/lab-boards";
import type { GraphicTable } from "../src/lib/box-score-graphic";

const swift = { id: "swift", espnId: "4259545", name: "D'Andre Swift", pos: "RB", team: "CHI" } as LabPlayer;
const other = { id: "other", espnId: "999", name: "D'Andre Swift", pos: "RB", team: "CHI" } as LabPlayer;
const intel = { usage: { swift: [{ w: 8, ppr: 3 }, { w: 7, ppr: 12 }], other: [{ w: 8, ppr: 90 }] } } as unknown as LabIntel;
const row = (values: string[]) => ({ athleteId: "4259545", name: "D. Swift", detail: "RB", headshot: "", values });
const tables: GraphicTable[] = [
  { team: "CHI", title: "Chicago Rushing", columns: ["CAR", "YDS", "TD"], rows: [row(["27", "69", "3"])] },
  { team: "CHI", title: "Chicago Receiving", columns: ["REC", "YDS", "TD"], rows: [row(["2", "10", "0"])] },
];
describe("Creator exact-game evidence", () => {
  it("replaces a stale weekly score with Swift's finished-game line: 69 rush yards, 3 TD, 2 catches, 10 receiving yards = 27.9 PPR", () => {
    const result = creatorGameEvidence([swift, other], intel, tables, 8, "ppr");
    expect(result.players.map((p) => p.id)).toEqual(["swift"]);
    expect(result.intel?.usage.swift?.find((u) => u.w === 8)).toMatchObject({ ppr: 27.9, car: 27, rushYd: 69, rec: 2, recYd: 10 });
    expect(intel.usage.swift?.find((u) => u.w === 8)?.ppr).toBe(3);
  });
  it("applies the selected scoring preset without changing the original weekly intel", () => {
    expect(creatorGameEvidence([swift], intel, tables, 8, "half").intel?.usage.swift?.find((u) => u.w === 8)?.ppr).toBe(26.9);
    expect(creatorGameEvidence([swift], intel, tables, 8, "std").intel?.usage.swift?.find((u) => u.w === 8)?.ppr).toBe(25.9);
  });
  it("never uses another athlete's name or stale weekly results when game stats are absent", () => {
    const result = creatorGameEvidence([swift, other], intel, [], 8, "ppr");
    expect(result.players).toEqual([]);
    expect(result.intel?.usage).toEqual({});
  });
  it("preserves TE premium on actual game receptions", () => {
    const te = { ...swift, pos: "TE" };
    expect(creatorGameEvidence([te], intel, tables, 8, "tep").intel?.usage.swift?.find((u) => u.w === 8)?.ppr).toBe(28.9);
  });
});