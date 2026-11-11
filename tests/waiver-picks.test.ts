import { describe, expect, it } from "vitest";
import { openingFor, pickWaivers, waiverBoard } from "../src/lib/waiver-picks";
import { depthChart } from "../src/lib/player-context";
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

describe("waiver picks: jobs that just opened (injuries)", () => {
  // A backfield: the starter just got hurt; the backup barely played; a third-stringer never did.
  const team = (leadInjury: string) => {
    const lead = { ...P("lead", "RB", "OPN", 16), injury: leadInjury, ppg: 16 };
    const next = P("next", "RB", "OPN", 5.5);
    const third = P("third", "RB", "OPN", 3);
    const wr1 = { ...P("wr1o", "WR", "OPN", 15), injury: leadInjury, ppg: 15 };
    const wr2 = P("wr2o", "WR", "OPN", 11), wr3 = P("wr3o", "WR", "OPN", 10), wr4 = P("wr4o", "WR", "OPN", 6);
    const list = [...starters, lead, next, third, wr1, wr2, wr3, wr4];
    const i = {
      ...intel,
      rostered: { ...intel.rostered, next: 14, third: 2, wr4o: 8 },
      usage: {
        ...intel.usage,
        lead: [U(7, 3, 18, 0.1, 0.7, 17), U(8, 3, 19, 0.1, 0.72, 16), U(9, 2, 17, 0.08, 0.7, 15)],
        next: [U(7, 1, 3, 0.03, 0.12, 3), U(8, 0, 4, 0, 0.15, 3), U(9, 1, 3, 0.03, 0.12, 2)],
        wr1o: [U(9, 9, 0, 0.27, 0, 15)], wr2o: [U(9, 7, 0, 0.21, 0, 11)], wr3o: [U(9, 6, 0, 0.18, 0, 10)], wr4o: [U(9, 2, 0, 0.06, 0, 3)],
      },
    } as unknown as LabIntel;
    return { list, i, roles: depthChart(list, i.usage) };
  };

  it("puts the backup on the post the week the starter is out, with the reason and an inherited projection", () => {
    const { list, i, roles } = team("Out");
    expect(openingFor(list.find((p) => p.id === "next")!, roles, list)?.status).toBe("out");
    const board = waiverBoard(list, i, roles);
    const pick = board.find((w) => w.player.id === "next");
    expect(pick).toBeTruthy();
    expect(pick!.reason).toMatch(/next up with lead out/);
    expect(pick!.proj).toBeGreaterThanOrEqual(11);
    expect(board.map((w) => w.player.id)).not.toContain("third");
  });

  it("names a doubtful starter as doubtful", () => {
    const { list, i, roles } = team("Doubtful");
    expect(waiverBoard(list, i, roles).find((w) => w.player.id === "next")!.reason).toMatch(/lead doubtful/);
  });

  it("a questionable starter opens the job only when other managers are clearly moving", () => {
    const { list, i, roles } = team("Questionable");
    expect(waiverBoard(list, i, roles).map((w) => w.player.id)).not.toContain("next");
    const market = new Map([["next", { adds: 9000, change: 8 }]]);
    expect(waiverBoard(list, i, roles, { market }).map((w) => w.player.id)).toContain("next");
  });

  it("moves the fourth receiver up when a top-three receiver is out", () => {
    const { list, i, roles } = team("Out");
    expect(openingFor(list.find((p) => p.id === "wr4o")!, roles, list)?.lead.id).toBe("wr1o");
  });

  it("keeps a healthy starter's backup off the post", () => {
    const { list, i, roles } = team("");
    expect(waiverBoard(list, i, roles).map((w) => w.player.id)).not.toContain("next");
  });
});
