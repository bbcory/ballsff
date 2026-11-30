import { describe, expect, it } from "vitest";
import { projectTopDown, teamTotals, type TdInput, type TdPlayer, type TdTeam } from "./projection-topdown";

const WEEKS = [5, 6, 7, 8, 9, 10, 11, 12];
const qbGame = (att = 34) => ({ pass_att: att, pass_cmp: att * 0.65, pass_yd: att * 7.1, pass_td: att * 0.045, pass_int: att * 0.02, rush_att: 3, rush_yd: 12, rush_td: 0.05 });
const wrGame = (tgt: number, td = 0.4) => ({ rec_tgt: tgt, rec: tgt * 0.65, rec_yd: tgt * 8.2, rec_td: td });
const rbGame = (car: number, tgt = 3) => ({ rush_att: car, rush_yd: car * 4.4, rush_td: car * 0.03, rec_tgt: tgt, rec: tgt * 0.78, rec_yd: tgt * 6 });
const games = (weeks: number[], line: (w: number) => Record<string, number>) => weeks.map((week) => ({ week, stats: line(week) }));
const player = (id: string, position: string, g: TdPlayer["games"], extra: Partial<TdPlayer> = {}): TdPlayer => ({ id, position, team: "CLE", injuryStatus: "", qbStarter: false, games: g, matchupRatio: 1, ...extra });
const team = (extra: Partial<TdTeam> = {}): TdTeam => ({ weeks: WEEKS, impliedTotal: 22.5, spread: 0, windMph: 0, precipPct: 0, dome: true, bye: false, ...extra });

/** A normal offense: QB, lead back, change-of-pace back, three receivers and a tight end. */
function offense(over: Partial<Record<string, Partial<TdPlayer>>> = {}): TdPlayer[] {
  return [
    player("qb", "QB", games(WEEKS, () => qbGame()), { qbStarter: true, ...over["qb"] }),
    player("qb2", "QB", [], over["qb2"]),
    player("rb1", "RB", games(WEEKS, () => rbGame(17, 4)), over["rb1"]),
    player("rb2", "RB", games(WEEKS, () => rbGame(7, 2)), over["rb2"]),
    player("wr1", "WR", games(WEEKS, () => wrGame(10)), over["wr1"]),
    player("wr2", "WR", games(WEEKS, () => wrGame(7)), over["wr2"]),
    player("wr3", "WR", games(WEEKS, () => wrGame(4, 0.2)), over["wr3"]),
    player("te", "TE", games(WEEKS, () => wrGame(5, 0.3)), over["te"]),
  ];
}
const run = (players: TdPlayer[], t: Partial<TdTeam> = {}): Map<string, ReturnType<typeof projectTopDown>[number]> =>
  new Map(projectTopDown({ week: 13, players, teams: new Map([["CLE", team(t)]]) } satisfies TdInput).map((r) => [r.playerId, r]));

describe("team-down model", () => {
  it("projects a steady offense close to what it has been doing", () => {
    const out = run(offense());
    expect(out.get("wr1")!.stats["rec_tgt"]).toBeGreaterThan(8.5);
    expect(out.get("wr1")!.stats["rec_tgt"]).toBeLessThan(11.5);
    expect(out.get("rb1")!.stats["rush_att"]).toBeGreaterThan(14.5);
    expect(out.get("rb1")!.stats["rush_att"]).toBeLessThan(19.5);
    expect(out.get("qb")!.points).toBeGreaterThan(13);
    expect(out.get("qb")!.points).toBeLessThan(21);
    expect(out.get("qb2")!.points).toBe(0);
  });

  it("makes the team add up: targets fit the pass attempts, and the QB's yards are his receivers' yards", () => {
    const rows = projectTopDown({ week: 13, players: offense(), teams: new Map([["CLE", team()]]) });
    const t = teamTotals(rows).get("CLE")!;
    expect(t.targets).toBeLessThanOrEqual(t.passAtt);
    expect(t.targets).toBeGreaterThan(t.passAtt * 0.8);
    expect(Math.abs(t.passYd - t.recYd / 0.99)).toBeLessThan(1);
    expect(Math.abs(t.passTd - t.recTd / 0.99)).toBeLessThan(0.05);
  });

  it("hands an absent receiver's targets to the others, within a limit", () => {
    const all = run(offense());
    const out = run(offense({ wr1: { injuryStatus: "Out" } }));
    expect(out.get("wr1")!.points).toBe(0);
    expect(out.get("wr2")!.stats["rec_tgt"]).toBeGreaterThan(all.get("wr2")!.stats["rec_tgt"]! * 1.15);
    // Share scale is capped at 1.35; the QB/receiver agreement step can nudge it a little more.
    expect(out.get("wr2")!.stats["rec_tgt"]).toBeLessThan(all.get("wr2")!.stats["rec_tgt"]! * 1.4);
    expect(out.get("wr2")!.notes).toContain("Bigger share with teammates out");
  });

  it("gives a returning starter his share back, and takes it from the fill-in", () => {
    // wr1 missed the last three games; wr2 soaked up targets while he was out.
    const early = [5, 6, 7, 8, 9], late = [10, 11, 12];
    const players = offense({
      wr1: { games: games(early, () => wrGame(10)) },
      wr2: { games: [...games(early, () => wrGame(6)), ...games(late, () => wrGame(11))] },
    });
    const out = run(players);
    // Version 1 cut a player like this to about a third of himself.
    expect(out.get("wr1")!.stats["rec_tgt"]).toBeGreaterThan(5);
    // The fill-in is projected below what he did while the starter was out.
    expect(out.get("wr2")!.stats["rec_tgt"]).toBeLessThan(9.5);
    expect(out.get("wr1")!.sig).not.toBe(run(offense()).get("wr1")!.sig);
  });

  it("doesn't let a touchdown binge carry over", () => {
    const hot = offense({ wr3: { games: games(WEEKS, (w) => wrGame(4, w === 12 ? 3 : 0.2)) } });
    const out = run(hot);
    const usual = run(offense());
    // Three scores on four targets: the next projection moves by a fraction of a touchdown.
    expect(out.get("wr3")!.stats["rec_td"]! - usual.get("wr3")!.stats["rec_td"]!).toBeLessThan(0.15);
  });

  it("scores follow the team's expected points, yards follow matchup and weather", () => {
    const low = run(offense(), { impliedTotal: 16 }), high = run(offense(), { impliedTotal: 29 });
    expect(high.get("rb1")!.stats["rush_td"]!).toBeGreaterThan(low.get("rb1")!.stats["rush_td"]! * 1.3);
    const windy = run(offense(), { dome: false, windMph: 25 });
    expect(windy.get("qb")!.stats["pass_yd"]!).toBeLessThan(run(offense()).get("qb")!.stats["pass_yd"]! * 0.93);
    const soft = run(offense({ wr1: { matchupRatio: 1.6 } }));
    expect(soft.get("wr1")!.stats["rec_yd"]!).toBeLessThan(run(offense()).get("wr1")!.stats["rec_yd"]! * 1.16);
  });

  it("a heavy favourite runs more, an underdog throws more", () => {
    const fav = run(offense(), { spread: -10 }), dog = run(offense(), { spread: 10 });
    expect(fav.get("rb1")!.stats["rush_att"]!).toBeGreaterThan(dog.get("rb1")!.stats["rush_att"]!);
    expect(dog.get("qb")!.stats["pass_att"]!).toBeGreaterThan(fav.get("qb")!.stats["pass_att"]!);
  });

  it("a promoted quarterback with no games gets a league-average line, and a team on bye gets nothing", () => {
    const out = run(offense({ qb: { injuryStatus: "Out" }, qb2: { qbStarter: true } }));
    expect(out.get("qb")!.points).toBe(0);
    expect(out.get("qb2")!.points).toBeGreaterThan(10);
    expect(out.get("wr1")!.points).toBeGreaterThan(8);
    for (const r of run(offense(), { bye: true }).values()) expect(r.points).toBe(0);
  });

  it("never invents a role for a player with no games, and never returns a broken number", () => {
    const out = run([...offense(), player("new", "WR", [])]);
    expect(out.get("new")!.points).toBe(0);
    for (const r of out.values()) {
      expect(Number.isFinite(r.points)).toBe(true);
      expect(r.points).toBeGreaterThanOrEqual(0);
      for (const v of Object.values(r.stats)) expect(Number.isFinite(v as number)).toBe(true);
    }
  });
});

describe("team-down model, td-2 share fixes", () => {
  // Week 5: four games in, with the depth players who show up on a real roster.
  const W = [1, 2, 3, 4];
  const deep = (): TdPlayer[] => [
    player("qb", "QB", games(W, () => qbGame()), { qbStarter: true }),
    player("rb1", "RB", games(W, () => rbGame(17, 4))), player("rb2", "RB", games(W, () => rbGame(6, 2))), player("rb3", "RB", games([2], () => rbGame(1, 0))),
    player("wr1", "WR", games(W, () => wrGame(9))), player("wr2", "WR", games(W, () => wrGame(7))), player("wr3", "WR", games(W, () => wrGame(5))),
    player("wr4", "WR", games([1, 3], () => wrGame(1, 0))), player("wr5", "WR", games([4], () => wrGame(1, 0))),
    player("te1", "TE", games(W, () => wrGame(5))), player("te2", "TE", games([1, 2, 3], () => wrGame(1, 0))),
  ];
  const out = new Map(projectTopDown({ week: 5, players: deep(), teams: new Map([["CLE", team({ weeks: W })]]) }).map((r) => [r.playerId, r]));

  it("keeps the starters' work: a 9-target receiver and a 17-carry back stay close to it", () => {
    // td-1 had them at 7.1 targets and 14.1 carries.
    expect(out.get("wr1")!.stats["rec_tgt"]).toBeGreaterThan(8.2);
    expect(out.get("rb1")!.stats["rush_att"]).toBeGreaterThan(15.8);
  });

  it("never lifts a depth player toward a typical share", () => {
    // td-1 gave a one-target WR5 1.7 targets.
    expect(out.get("wr5")!.stats["rec_tgt"] ?? 0).toBeLessThan(0.5);
    expect(out.get("wr4")!.stats["rec_tgt"] ?? 0).toBeLessThan(0.8);
    expect(out.get("rb3")!.points).toBeLessThan(1);
  });
});
