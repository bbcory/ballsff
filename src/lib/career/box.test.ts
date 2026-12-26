import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import type { RebuildPack } from "@/lib/rebuild/pack";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import { addToBook, bookRows, boxSummary, boxTables, footballStatLine, footballStats, type MateBook } from "./box";
import type { BoxLine, CareerPlayer, FootballPos, GameAsk, GameMode } from "./contract";
import { autoDown } from "./nfl/engine/auto";
import { CareerSession } from "./nfl/engine/session";
import { tables } from "./nfl/engine/tables";

const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack;
const save = newSave(pack, 6, 0, 3);
const T = tables();

function player(pos: FootballPos): CareerPlayer {
  const b = T[pos].starters[0]!.build;
  return {
    id: "me-1", first: "Test", last: "Player", num: "7", town: "", origin: "", sport: "nfl", pos, age: 24, body: b.body, ceil: b.ceil, now: T[pos].start(b, 24), part: {}, points: 0, breaks: 0,
    look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "", color: "" }, beard: { style: "", color: "" }, shape: {}, tattoos: {} },
    gear: {}, badges: {}, loadouts: [[], []], loadout: 0, anims: {}, persona: { me: 0, loud: 0, brand: 0 }, wear: 10,
  };
}
function ask(pos: FootballPos, mode: GameMode, seed = 11): GameAsk {
  const side = (t: number) => ({ name: save.teams[t]!.nick, ab: save.teams[t]!.ab, c: "#111111", c2: "#eeeeee", ovr: 80, roster: rosterOf(save, t) });
  return { sport: "nfl", mode, level: "pro", seed, player: player(pos), us: side(6), them: side(20), home: seed % 2 === 1, role: { starter: true, share: 1 }, trust: 70, chem: 70 };
}
const sum = (ls: BoxLine[], k: string) => ls.reduce((t, l) => t + (l.stats[k] ?? 0), 0);

describe("box scores", () => {
  it("a game played by hand hands back a box score that adds up, with his line as the career counts it", () => {
    for (const [pos, mode, seed] of [["QB", "full", 11], ["WR", "moments", 12], ["CB", "full", 13], ["RB", "moments", 14]] as [FootballPos, GameMode, number][]) {
      const s = new CareerSession(ask(pos, mode, seed));
      const thumb = makeRng(seed + 99);
      for (let b = s.next(), n = 0; b && n < 400; b = s.next(), n++) s.done(autoDown(b.down, 0.7, thumb));
      s.finish();
      const r = s.result();
      const b = r.box;
      if (!b) throw new Error("no box");
      const me = b.us.find((l) => l.me);
      expect(me?.stats, pos).toEqual(Object.fromEntries(Object.entries(r.stats).filter(([, v]) => v)));
      expect(b.us.filter((l) => l.me).length, pos).toBe(1);
      expect(b.them.some((l) => l.me), pos).toBe(false);
      expect(sum(b.us, "rec"), pos).toBe(sum(b.us, "cmp"));
      expect(sum(b.us, "recyd"), pos).toBe(sum(b.us, "pyd"));
      expect(sum(b.them, "rec"), pos).toBe(sum(b.them, "cmp"));
      expect(sum(b.us, "int"), pos).toBe(sum(b.them, "dint"));
      expect(b.us.length, pos).toBeGreaterThan(12);
      expect(b.them.length, pos).toBeGreaterThan(12);
      // Real names from the league on both sides.
      expect(b.them.every((l) => l.name.length > 2 && l.pos.length > 0), pos).toBe(true);
    }
  });

  it("turns the engine's keys into the contract's and back", () => {
    const s = footballStats({ pc: 20, pa: 31, py: 244, ptd: 2, sk: 3, fgm: 2, fga: 3, gp: 1, rl: 40 });
    expect(s).toEqual({ cmp: 20, att: 31, pyd: 244, ptd: 2, sck: 3, fgm: 2, fga: 3 });
    expect(footballStatLine(s)).toEqual({ pc: 20, pa: 31, py: 244, ptd: 2, sk: 3, fgm: 2, fga: 3 });
  });

  it("adds games up into a season for every teammate", () => {
    const book: MateBook = {};
    const g = (yd: number): BoxLine[] => [
      { id: "a", name: "Al Day", pos: "WR", num: "1", stats: { rec: 4, tgt: 6, recyd: yd } },
      { id: "me", name: "Me", pos: "QB", me: true, stats: { cmp: 4, att: 6, pyd: yd } },
    ];
    addToBook(book, g(50));
    addToBook(book, g(70));
    addToBook(book, [{ id: "b", name: "Bo Ray", pos: "RB", stats: { car: 9, ryd: 41 } }]);
    const rows = bookRows(book, "me", (id) => (id === "a" ? { year: "JR", ovr: 71 } : undefined));
    expect(rows.find((r) => r.id === "a")).toEqual({ id: "a", name: "Al Day", pos: "WR", num: "1", gp: 2, stats: { rec: 8, tgt: 12, recyd: 120 }, year: "JR", ovr: 71 });
    expect(rows.find((r) => r.id === "me")?.me).toBe(true);
    expect(rows.find((r) => r.id === "b")?.gp).toBe(1);
    const t = boxTables("nfl", rows);
    expect(t.map((x) => x.id)).toEqual(["pass", "rush", "rec"]);
    expect(t[2]?.rows[0]?.cells).toEqual(["8", "12", "120", "0"]);
    expect(boxSummary("nfl", rows)).toBe("120 passing, 41 rushing, 0 turnovers");
  });

  it("reads a basketball box as one table, most minutes first", () => {
    const t = boxTables("nba", [
      { id: "a", name: "A", pos: "PG", stats: { min: 12, pts: 4 } },
      { id: "b", name: "B", pos: "C", stats: { min: 31, pts: 18, reb: 11, fgm: 7, fga: 12 } },
    ]);
    expect(t).toHaveLength(1);
    expect(t[0]?.rows.map((r) => r.line.id)).toEqual(["b", "a"]);
    expect(t[0]?.rows[0]?.cells.slice(0, 3)).toEqual(["31", "18", "11"]);
  });
});
