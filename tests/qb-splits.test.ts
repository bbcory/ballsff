import { describe, expect, it } from "vitest";
import { DEFAULT_SCORING } from "../src/lib/league-settings";
import {
  CLEAN_SHARE,
  espnByGsisFromCsv,
  parseWeeklyStats,
  playerQbSplits,
  qbOutlook,
  qbProfile,
  shrinkRatio,
  teamGameKey,
  teamGames,
  usualQb,
  type GameLine,
} from "../src/lib/qb-splits";

let seq = 0;
const line = (o: Partial<GameLine> & { id: string; pos: string; s: Record<string, number> }): GameLine => ({
  season: 2025,
  week: 1,
  post: false,
  game: "2025_01_CIN_CLE",
  team: "CIN",
  opp: "CLE",
  espn: `e${o.id}`,
  name: o.id,
  ...o,
});

/** One CIN game: a QB line plus a WR line. */
function game(week: number, qbs: [string, number][], wr: Record<string, number>, season = 2025, team = "CIN", wrId = "chase") {
  const g = `${season}_${String(week).padStart(2, "0")}_${team}_OPP${seq++}`;
  return [
    ...qbs.map(([id, att]) => line({ id, name: `Joe ${id}`, pos: "QB", season, week, game: g, team, s: { pass_att: att, pass_yd: att * 7, pass_td: 1 } })),
    line({ id: wrId, name: "Ja'Marr Chase", pos: "WR", season, week, game: g, team, s: wr }),
  ];
}

describe("teamGames", () => {
  it("credits a game to a QB only above the clean share", () => {
    const lines = [...game(1, [["burrow", 30]], { rec_tgt: 10 }), ...game(2, [["burrow", 13], ["browning", 32]], { rec_tgt: 16 })];
    const games = teamGames(lines);
    const [g1, g2] = [...games.values()];
    expect(g1!.primary!.id).toBe("burrow");
    expect(g1!.clean).toBe(true);
    expect(g2!.primary!.id).toBe("browning");
    expect(g2!.share).toBeLessThan(CLEAN_SHARE);
    expect(g2!.clean).toBe(false);
    expect(g2!.passAtt).toBe(45);
  });

  it("counts sacks as dropbacks and ignores QBs with none", () => {
    const g = "2025_03_CIN_X";
    const lines = [
      line({ id: "a", pos: "QB", game: g, s: { pass_att: 20, sacked: 6 } }),
      line({ id: "b", pos: "QB", game: g, s: { pass_att: 8 } }),
      line({ id: "c", pos: "QB", game: g, s: { rush_att: 3 } }),
    ];
    const tg = teamGames(lines).get(`${g}|CIN`)!;
    expect(tg.qbs.map((q) => q.id)).toEqual(["a", "b"]);
    expect(tg.share).toBeCloseTo(26 / 34, 5);
  });
});

describe("playerQbSplits", () => {
  const lines = [
    ...game(1, [["burrow", 35]], { rec_tgt: 10, rec: 7, rec_yd: 90, rec_td: 1 }),
    ...game(2, [["burrow", 36]], { rec_tgt: 9, rec: 6, rec_yd: 70 }),
    ...game(3, [["burrow", 34]], { rec_tgt: 11, rec: 8, rec_yd: 110 }),
    ...game(6, [["flacco", 45]], { rec_tgt: 12, rec: 10, rec_yd: 94, rec_td: 1 }),
    ...game(7, [["flacco", 47]], { rec_tgt: 23, rec: 16, rec_yd: 161, rec_td: 1 }),
    ...game(8, [["burrow", 13], ["browning", 32]], { rec_tgt: 16, rec: 14, rec_yd: 165, rec_td: 1 }),
  ];
  const games = teamGames(lines);
  const sp = playerQbSplits(lines.filter((l) => l.id === "chase"), games, DEFAULT_SCORING);

  it("splits games by the primary QB and keeps mixed games apart", () => {
    expect(sp.splits.map((s) => [s.qb.id, s.games])).toEqual([["burrow", 3], ["flacco", 2]]);
    expect(sp.mixed).toHaveLength(1);
    expect(sp.mixed[0]!.qbs).toBe("browning 32 att, burrow 13 att");
    expect(sp.overall!.games).toBe(6);
  });

  it("scores with the league's rules and averages per game", () => {
    const flacco = sp.splits.find((s) => s.qb.id === "flacco")!;
    // PPR: (10 + 9.4 + 6) and (16 + 16.1 + 6)
    expect(flacco.sum.pts).toBe(31.8);
    expect(flacco.sum.tgt).toBe(17.5);
    expect(flacco.sum.tgtShare).toBeCloseTo(35 / 92, 2);
    expect(flacco.log[0]!.week).toBe(7);
  });

  it("picks the regular starter as the usual QB", () => {
    expect(sp.usual).toBe("burrow");
  });

  it("does not let a short fill-in replace the regular starter", () => {
    const mk = (id: string, season: number, count: number) => ({
      qb: { id, espn: null, name: id }, games: count, seasons: [season], teams: ["BAL"], sample: "solid" as const,
      sum: {} as never,
      log: Array.from({ length: count }, (_, i) => ({ season, week: i + 1, post: false, team: "BAL", opp: "X", pts: 10, s: {}, qbs: "", teamAtt: 30 })),
    });
    const lamar = mk("lamar", 2025, 12);
    lamar.log.push(...mk("lamar", 2026, 3).log);
    expect(usualQb([lamar, mk("huntley", 2026, 3)], "BAL")).toBe("lamar");
  });
});

describe("qbProfile and outlook", () => {
  const lines: GameLine[] = [];
  // Usual QB: 4 starts, 30 attempts; the WR gets 8 targets, 5 catches, 60 yards.
  for (let w = 1; w <= 4; w += 1) lines.push(...game(w, [["usual", 30]], { rec_tgt: 8, rec: 5, rec_yd: 60, rec_td: w === 1 ? 1 : 0 }, 2025, "BAL", "zay"));
  // New QB, other team, 6 starts, 40 attempts; his WR1 gets 10 targets, 7 catches, 84 yards.
  for (let w = 1; w <= 6; w += 1) lines.push(...game(w, [["brissett", 40]], { rec_tgt: 10, rec: 7, rec_yd: 84 }, 2025, "ARI", "mwilson"));
  const games = teamGames(lines);
  const usual = qbProfile("usual", games, lines, DEFAULT_SCORING)!;
  const next = qbProfile("brissett", games, lines, DEFAULT_SCORING)!;

  it("profiles a QB's starts and his targets by role", () => {
    expect(next.games).toBe(6);
    expect(next.passAtt).toBe(40);
    expect(next.stints[0]!.team).toBe("ARI");
    expect(next.stints[0]!.leaders[0]!.id).toBe("mwilson");
    expect(next.roles.find((r) => r.role === "WR1")!.tgt).toBe(10);
  });

  it("returns null for a QB with no clean starts", () => {
    expect(qbProfile("nobody", games, lines, DEFAULT_SCORING)).toBeNull();
  });

  it("estimates the player with the new QB, pulled toward no change", () => {
    const zay = playerQbSplits(lines.filter((l) => l.id === "zay"), games, DEFAULT_SCORING);
    const base = zay.splits.find((s) => s.qb.id === "usual")!;
    const o = qbOutlook(base, "WR", usual, next, DEFAULT_SCORING)!;
    expect(o.qb.id).toBe("brissett");
    const volume = o.factors.find((f) => f.key === "volume")!;
    expect(volume.applied).toBeGreaterThan(1);
    expect(volume.applied).toBeLessThan(40 / 30);
    expect(o.pts).toBeGreaterThan(o.usualPts);
    expect(o.line.tgt).toBeCloseTo(8 * volume.applied, 0);
  });

  it("gives no outlook for the same QB or tiny samples", () => {
    const zay = playerQbSplits(lines.filter((l) => l.id === "zay"), games, DEFAULT_SCORING);
    const base = zay.splits[0]!;
    expect(qbOutlook(base, "WR", usual, usual, DEFAULT_SCORING)).toBeNull();
    expect(qbOutlook({ ...base, games: 1, log: base.log.slice(0, 1) }, "WR", usual, next, DEFAULT_SCORING)).toBeNull();
    expect(qbOutlook(base, "QB", usual, next, DEFAULT_SCORING)).toBeNull();
  });

  it("bounds and shrinks ratios", () => {
    expect(shrinkRatio(3, 1000, 6)).toBeCloseTo(1.4, 1);
    expect(shrinkRatio(1.3, 0, 6)).toBe(1);
    expect(shrinkRatio(Number.NaN, 5, 6)).toBe(1);
  });
});

describe("CSV parsing", () => {
  it("reads nflverse weekly lines with quoted fields and maps ESPN ids", () => {
    const players = "gsis_id,display_name,espn_id\n00-1,Ja'Marr Chase,4362628\n";
    const csv = [
      "player_id,player_name,player_display_name,position,headshot_url,season,week,season_type,game_id,team,opponent_team,attempts,targets,receptions,receiving_yards,receiving_tds,rushing_fumbles_lost,receiving_fumbles_lost",
      '00-1,J.Chase,Ja\'Marr Chase,WR,"https://x/a,b",2025,6,REG,2025_06_CIN_PIT,CIN,PIT,0,12,10,94,1,0,1',
      '00-2,X,Somebody,LB,"",2025,6,REG,2025_06_CIN_PIT,CIN,PIT,0,0,0,0,0,0,0',
      '00-3,Y,Quiet,WR,"",2025,6,REG,2025_06_CIN_PIT,CIN,PIT,0,0,0,0,0,0,0',
      '00-4,Z,Pre,WR,"",2025,0,PRE,2025_00_CIN_PIT,CIN,PIT,0,5,5,50,0,0,0',
    ].join("\n");
    const out = parseWeeklyStats(csv, espnByGsisFromCsv(players));
    expect(out).toHaveLength(1);
    expect(out[0]!.espn).toBe("4362628");
    expect(out[0]!.s).toEqual({ rec_tgt: 12, rec: 10, rec_yd: 94, rec_td: 1, fum_lost: 1 });
    expect(teamGameKey(out[0]!)).toBe("2025_06_CIN_PIT|CIN");
  });
});
