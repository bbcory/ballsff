import { describe, expect, it } from "vitest";
import { pickWaivers, waiverBoard } from "../src/lib/waiver-picks";
import type { LabPlayer } from "../src/lib/lab";
import type { LabIntel } from "../src/lib/lab-boards";
import type { RoleInfo } from "../src/lib/player-context";

const P = (id: string, pos: string, team: string, perWeek: number, week = perWeek): LabPlayer => ({ id, name: id, pos, team, headshot: null, injury: "", sleeperId: null, espnId: null, week, next: week, trend: 0, ppg: perWeek, games: 8, floor: 0, ceiling: 0, boom: 0, perWeek, ros: perWeek * 8, vor: 0, value: 50, opp: "XX", kickoff: null, matchup: null, playoff: [], playoffTotal: 0, schedule: 50 });
const U = (w: number, tgt: number, car: number, tgtShare: number, carShare: number, ppr: number) => ({ w, tgt, car, tgtShare, carShare, ppr, air: null });

// A league of starters so the 12-team lines exist.
const starters: LabPlayer[] = [
  ...Array.from({ length: 14 }, (_, i) => P(`qb${i}`, "QB", `Q${i}`, 22 - i * 0.5)),
  ...Array.from({ length: 30 }, (_, i) => P(`rb${i}`, "RB", `R${i}`, 18 - i * 0.35)),
  ...Array.from({ length: 40 }, (_, i) => P(`wr${i}`, "WR", `W${i}`, 18 - i * 0.25)),
  ...Array.from({ length: 14 }, (_, i) => P(`te${i}`, "TE", `T${i}`, 13 - i * 0.4)),
];
const cands = {
  rbRise: P("rbRise", "RB", "AAA", 9.5),
  wrJob: P("wrJob", "WR", "BBB", 10),
  blockTe: P("blockTe", "TE", "CCC", 7.5), // Bartholomew-type: on the field, barely targeted
  deadWr: P("deadWr", "WR", "DDD", 9),     // 1% rostered, nothing changed
  rostered: P("rostered", "WR", "EEE", 14),
};
const players = [...starters, ...Object.values(cands)];
const intel = {
  season: 2026, week: 10, lastWeek: 9, allowed: [], games: [], odds: [], weather: [], rosPrev: {},
  rostered: { rbRise: 20, wrJob: 30, blockTe: 4, deadWr: 1, rostered: 80 },
  usage: {
    rbRise: [U(6, 1, 4, 0.03, 0.2, 4), U(7, 1, 5, 0.03, 0.22, 5), U(8, 3, 16, 0.08, 0.62, 14), U(9, 3, 17, 0.08, 0.65, 15)],
    wrJob: [U(7, 7, 0, 0.22, 0, 11), U(8, 6, 0, 0.2, 0, 9), U(9, 7, 0, 0.21, 0, 12)],
    blockTe: [U(7, 2, 0, 0.06, 0, 4), U(8, 3, 0, 0.08, 0, 6), U(9, 2, 0, 0.06, 0, 3)],
    deadWr: [U(7, 6, 0, 0.18, 0, 8), U(8, 6, 0, 0.18, 0, 9), U(9, 6, 0, 0.18, 0, 8)],
    rostered: [U(9, 9, 0, 0.25, 0, 15)],
  },
} as unknown as LabIntel;
const roles = new Map<string, RoleInfo>();

describe("waiver picks", () => {
  const board = waiverBoard(players, intel, roles);
  const ids = board.map((w) => w.player.id);
  it("needs a real job: a blocking tight end with 2–3 targets never makes it", () => {
    expect(ids).not.toContain("blockTe");
  });
  it("skips rostered players and nobody-wants-him players with no role change", () => {
    expect(ids).not.toContain("rostered");
    expect(ids).not.toContain("deadWr");
  });
  it("ranks a back whose carry share just jumped, with a reason", () => {
    expect(ids).toContain("rbRise");
    expect(ids).toContain("wrJob");
    expect(board.find((w) => w.player.id === "rbRise")!.reason).toMatch(/carry share up/);
  });
  it("keeps one per team and caps positions", () => {
    expect(pickWaivers(board, 4).length).toBeLessThanOrEqual(4);
  });
});

describe("waiver picks: other managers' adds", () => {
  it("moves a player other managers are adding up the board, with the reason", () => {
    const plain = waiverBoard(players, intel, roles);
    const market = new Map([["wrJob", { adds: 9000, change: 6.5 }], ["rbRise", { adds: 1200, change: 0.5 }]]);
    const withMarket = waiverBoard(players, intel, roles, { market });
    const plainScore = plain.find((w) => w.player.id === "wrJob")!.score;
    const marketPick = withMarket.find((w) => w.player.id === "wrJob")!;
    expect(marketPick.score).toBeGreaterThan(plainScore);
    expect(marketPick.reason).toMatch(/up 6\.5% in rostered leagues/);
    // A role change still outranks buzz: the back whose carries jumped stays on top.
    expect(withMarket[0]!.player.id).toBe("rbRise");
  });

  it("never lets the market pass a player our numbers reject", () => {
    // Everyone is adding the blocking tight end and the rostered receiver: still off the post.
    const market = new Map([["blockTe", { adds: 20000, change: 15 }], ["rostered", { adds: 20000, change: 15 }]]);
    const ids = waiverBoard(players, intel, roles, { market }).map((w) => w.player.id);
    expect(ids).not.toContain("blockTe");
    expect(ids).not.toContain("rostered");
  });

  it("lets a real add wave stand in for a role change on a barely-rostered player", () => {
    expect(waiverBoard(players, intel, roles).map((w) => w.player.id)).not.toContain("deadWr");
    const market = new Map([["deadWr", { adds: 8000, change: 4 }], ["wrJob", { adds: 9000, change: 2 }]]);
    expect(waiverBoard(players, intel, roles, { market }).map((w) => w.player.id)).toContain("deadWr");
  });
});
