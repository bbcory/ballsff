import { describe, expect, it } from "vitest";
import { boxTables } from "../../box";
import type { BoxLine, FootballPos, GameAsk, Level } from "../../contract";
import { shareOut } from "./box";
import { makeRoster } from "./roster";
import { simCareerGame } from "./sim";
import { testPlayer } from "./testkit";

function ask(pos: FootballPos, ovr: number, team: number, opp: number, level: Level, g: number, starter = true, share = 1): GameAsk {
  return {
    sport: "nfl",
    mode: "sim",
    level,
    seed: 5000 + g,
    player: testPlayer(pos, ovr, { seed: 11 }),
    us: { name: "Us", ab: "US", c: "#000000", c2: "#ffffff", ovr: team, roster: makeRoster(3, "us", team, level, 2027) },
    them: { name: "Them", ab: "TH", c: "#000000", c2: "#ffffff", ovr: opp, roster: makeRoster(3, `op${g}`, opp, level, 2027) },
    home: g % 2 === 0,
    role: { starter, share },
    trust: 60,
    chem: 60,
  };
}
const sum = (ls: BoxLine[], k: string) => ls.reduce((t, l) => t + (l.stats[k] ?? 0), 0);
const POS: FootballPos[] = ["QB", "RB", "WR", "TE", "EDGE", "LB", "CB", "S"];
const LEVELS: [Level, number, number][] = [["hs", 62, 50], ["college", 76, 68], ["pro", 84, 79]];

describe("a simmed game's box score", () => {
  it("shares a total out in whole numbers that add up", () => {
    expect(shareOut(10, [3, 3, 3])).toEqual([4, 3, 3]);
    expect(shareOut(7, [0, 0])).toEqual([7, 0]);
    expect(shareOut(0, [5, 1])).toEqual([0, 0]);
    expect(shareOut(23, [9, 4, 1, 0]).reduce((a, b) => a + b, 0)).toBe(23);
  });

  it("carries his own line exactly as the career counts it", () => {
    for (const pos of POS) {
      const r = simCareerGame(ask(pos, 76, 68, 66, "college", 3));
      const me = r.box?.us.find((l) => l.me);
      expect(me, pos).toBeTruthy();
      for (const [k, v] of Object.entries(r.stats)) if (v) expect(me?.stats[k], `${pos} ${k}`).toBe(v);
    }
  });

  it("adds up at every position and level: passes thrown are passes caught, sacks and picks match across the line", () => {
    const off: string[] = [];
    let games = 0;
    for (const [level, mine, team] of LEVELS)
      for (const pos of POS)
        for (let g = 0; g < 12; g++) {
          const r = simCareerGame(ask(pos, mine, team, team - 3 + (g % 4) * 2, level, g * 7 + POS.indexOf(pos)));
          const b = r.box;
          if (!b) throw new Error("no box");
          games++;
          const tag = `${level} ${pos} #${g}`;
          const check = (what: string, a: number, c: number) => a !== c && off.push(`${tag}: ${what} ${a} vs ${c}`);
          check("our catches/completions", sum(b.us, "rec"), sum(b.us, "cmp"));
          check("our receiving/passing yards", sum(b.us, "recyd"), sum(b.us, "pyd"));
          check("our receiving/passing TDs", sum(b.us, "rectd"), sum(b.us, "ptd"));
          check("their catches/completions", sum(b.them, "rec"), sum(b.them, "cmp"));
          check("their receiving/passing yards", sum(b.them, "recyd"), sum(b.them, "pyd"));
          check("our picks thrown/their picks", sum(b.us, "int"), sum(b.them, "dint"));
          check("their picks thrown/our picks", sum(b.them, "int"), sum(b.us, "dint"));
          check("our sacks taken/their sacks", sum(b.us, "sck"), sum(b.them, "sack"));
          check("their sacks taken/our sacks", sum(b.them, "sck"), sum(b.us, "sack"));
          for (const l of [...b.us, ...b.them]) {
            if ((l.stats["rec"] ?? 0) > (l.stats["tgt"] ?? 0) && !l.me) off.push(`${tag}: ${l.name} caught more than he was thrown`);
            if ((l.stats["cmp"] ?? 0) > (l.stats["att"] ?? 0)) off.push(`${tag}: ${l.name} completed more than he threw`);
            for (const [k, v] of Object.entries(l.stats)) if (v < 0 && !/yd$/.test(k)) off.push(`${tag}: ${l.name} ${k} ${v}`);
          }
        }
    expect(games).toBe(288);
    expect(off.slice(0, 12)).toEqual([]);
  });

  it("keeps touchdowns near the scoreboard", () => {
    let far = 0;
    let n = 0;
    for (const pos of POS)
      for (let g = 0; g < 20; g++) {
        const r = simCareerGame(ask(pos, 78, 68, 67, "college", 100 + g));
        const b = r.box as NonNullable<typeof r.box>;
        const tds = sum(b.us, "ptd") + sum(b.us, "rtd") + sum(b.us, "dtd");
        const kicks = sum(b.us, "fgm") * 3 + sum(b.us, "xpm");
        n++;
        // Six a touchdown plus the kicks, give or take a two-point try, a safety or a return score.
        if (Math.abs(tds * 6 + kicks - r.score[0]) > 8) far++;
      }
    expect(far / n).toBeLessThan(0.12);
  });

  it("a backup's few snaps still leave a box that adds up", () => {
    const r = simCareerGame(ask("QB", 66, 70, 68, "college", 9, false, 0.2));
    const b = r.box as NonNullable<typeof r.box>;
    expect(sum(b.us, "rec")).toBe(sum(b.us, "cmp"));
    expect(sum(b.us, "recyd")).toBe(sum(b.us, "pyd"));
  });

  it("reads as passing, rushing, receiving, defense and kicking", () => {
    const r = simCareerGame(ask("WR", 76, 68, 66, "college", 4));
    const ids = boxTables("nfl", r.box?.us ?? []).map((t) => t.id);
    expect(ids).toEqual(["pass", "rush", "rec", "def", "kick"]);
  });
});
