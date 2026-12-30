/** What made-up men wear (numbers.ts, and each world's nums.ts): fitting numbers, no doubles, and nobody real, nor the user, ever changed. */
import { describe, expect, it } from "vitest";
import { ROSTER_MIX, makeRoster } from "./nfl/world/roster";
import { fitAsk as fitFootballAsk, fitNumbers as fitFootball, isMade } from "./nfl/world/nums";
import { fitAsk as fitHoopsAsk, fitNumbers as fitHoops } from "./nba/world/nums";
import { schoolRoster } from "./nba/world/people";
import { fits, newNumbers, oldNum, wearNumber, type Man } from "./numbers";
import type { CareerPlayer, GameAsk, Level } from "./contract";

const LEVELS: Level[] = ["hs", "college", "pro"], HOOPS = ["PG", "SG", "SF", "PF", "C"];
const OFF = /^(QB|RB|WR|TE|OT|IOL)$/, side = (p: string) => (OFF.test(p) ? "o" : /^[KP]$/.test(p) ? "k" : "d");
const doubles = (men: Man[], by: (p: string) => string) => men.length - new Set(men.map((m) => by(m.p) + m.j)).size;
const him = { num: "12" } as CareerPlayer;

describe("one man's number", () => {
  it("fits his spot at every position and level, the same every time", () => {
    for (const level of LEVELS) for (let seed = 0; seed < 300; seed++) {
      for (const p of Object.keys(ROSTER_MIX)) {
        const j = wearNumber("nfl", p, level, new Set(), seed);
        expect(fits("nfl", p, level, j), `${p} ${j}`).toBe(true);
        expect(wearNumber("nfl", p, level, new Set(), seed)).toBe(j);
      }
      for (const p of HOOPS) expect(Number(wearNumber("nba", p, level, new Set(), seed))).toBeLessThanOrEqual(55);
    }
  });
  it("knows what looks wrong", () => {
    for (const [p, j] of [["RB", "93"], ["WR", "62"], ["QB", "44"], ["OT", "12"], ["CB", "71"], ["WR", ""], ["QB", "07"]] as const) expect(fits("nfl", p, "pro", j), `${p} ${j}`).toBe(false);
    for (const j of ["62", "56", "17", "39", "8", ""]) expect(fits("nba", "PG", "hs", j), j).toBe(false);
    expect(fits("nba", "PG", "pro", "8")).toBe(true);
  });
  it("in basketball is a popular one most of the time, and a big one mostly on a big man", () => {
    const high = (p: string) => Array.from({ length: 2000 }, (_, s) => Number(wearNumber("nba", p, "hs", new Set(), s))).filter((x) => x >= 40).length / 2000;
    expect(high("PG")).toBe(0);
    expect(high("SF")).toBeLessThan(0.08);
    expect(high("C")).toBeGreaterThan(0.1);
    expect(high("C")).toBeLessThan(0.28);
  });
});

describe("a team", () => {
  it("football: made from the seed, all fit and nobody shares one", () => {
    for (const level of LEVELS) for (let s = 0; s < 20; s++) {
      const men = makeRoster(s, `T${s}`, 60, level, 2026);
      for (const m of men) expect(fits("nfl", m.p, level, m.j), `${m.p} ${m.j}`).toBe(true);
      expect(doubles(men, () => "")).toBe(0);
    }
  });
  it("gives way to the user and to real men, and leaves both alone", () => {
    const men: Man[] = [{ id: "00-001", p: "RB", j: "22" }, { id: "me-1", p: "WR", j: "12" }, { id: "pr1", p: "RB", j: "22" }, { id: "pr2", p: "WR", j: "12" }, { id: "00-002", p: "WR", j: "62" }, { id: "pr3", p: "QB", j: "" }];
    const got = newNumbers(men, { sport: "nfl", level: "pro", seed: 5, made: isMade });
    expect([...got.keys()].sort()).toEqual(["pr1", "pr2", "pr3"]);
  });
  it("a second time changes nothing, however crowded", () => {
    for (let s = 0; s < 60; s++) {
      const men: Man[] = Array.from({ length: 95 }, (_, i) => ({ id: i % 3 ? `pr${i}` : `00-${i}`, p: ["WR", "CB", "QB", "S", "TE", "RB", "K"][(i + s) % 7]!, j: String((i * 37 + s) % 100) }));
      const rule = { sport: "nfl" as const, level: "pro" as const, seed: s, made: isMade }, by = newNumbers(men, rule);
      const after = men.map((m) => ({ ...m, j: by.get(m.id) ?? m.j }));
      expect(newNumbers(after, rule).size).toBe(0);
      for (const m of after) if (!isMade(m.id)) expect(m.j).toBe(men.find((x) => x.id === m.id)!.j);
    }
  });
});

describe("a career already running", () => {
  it("basketball: school, league and tonight's teams", () => {
    const mates = schoolRoster(4, 3, 2026).map((m, i) => ({ ...m, j: ["62", "12", "12", "7", "55"][i % 5]! }));
    const men = [{ id: "123", p: "PG", t: 0, j: "77" }, { id: "c99", p: "SG", t: 0, j: "37" }, { id: "d1", p: "PG", t: 0, j: "12", gen: 1 }, { id: "me-1", p: "SG", t: 0, j: "12" }, { id: "d2", p: "C", t: 0, j: "77", gen: 1 }, { id: "g3", p: "C", t: -1, j: "48", gen: 1 }];
    const w = { seed: 9, stage: "hs", hs: { mates }, lg: { players: men } } as unknown as Parameters<typeof fitHoops>[0];
    const old = [...mates, ...men].map((x) => x.j);
    fitHoops(w, "12");
    // (Later rolls of the dice still go by what they had.)
    expect([...mates, ...men].map(oldNum)).toEqual(old);
    expect(men.slice(0, 2).map((x) => x.j)).toEqual(["77", "37"]);
    expect(men[3]!.j).toBe("12");
    for (const x of [men[2]!, men[4]!, men[5]!]) expect(fits("nba", x.p, "pro", x.j), x.id).toBe(true);
    for (const m of mates) expect(fits("nba", m.p, "hs", m.j) && m.j !== "12", m.j).toBe(true);
    expect(doubles(mates, () => "")).toBe(0);
    expect(doubles(men.slice(0, 5), () => "")).toBe(0);
    const was = JSON.stringify(w);
    fitHoops(w, "12");
    expect(JSON.stringify(w)).toBe(was);
    const roster = [{ id: "me-1", p: "SG", j: "12" }, { id: "s1-2026-0", p: "PG", j: "62" }, { id: "123", p: "C", j: "77" }], ask = { level: "college", us: { roster }, them: { roster } } as unknown as GameAsk;
    const seen = fitHoopsAsk(w, him, ask).us.roster as Man[];
    expect([seen[0]!.j, seen[2]!.j]).toEqual(["12", "77"]);
    expect(Number(seen[1]!.j)).toBeLessThanOrEqual(55);
    // (The men handed in are somebody else's.)
    expect(roster[1]!.j).toBe("62");
  });
  it("football: his college team, the league, and his friend keeps one number", () => {
    const roster = makeRoster(3, "OSU:2027", 66, "college", 2027).map((m, i) => ({ ...m, j: String((i * 31) % 99) }));
    const players = [{ id: "00-0033", p: "RB", t: 1, j: "93" }, { id: "00-0034", p: "S", t: 1, j: "" }, { id: "pr2027-a", p: "RB", t: 1, j: "" }, { id: "me-1", p: "WR", t: 1, j: "12" }, { id: "guy-2-x", p: "WR", t: 1, j: "62" }];
    const w = { seed: 9, stage: "hs", col: { roster }, tale: { num: "62", src: "hs:AAA-WR0" }, guys: [{ id: "guy-friend", pos: "WR" }], pro: { league: { players } } } as unknown as Parameters<typeof fitFootball>[0];
    fitFootball(w, "12");
    expect(players.slice(0, 2).map((x) => x.j)).toEqual(["93", ""]);
    expect(players[3]!.j).toBe("12");
    for (const x of [players[2]!, players[4]!]) expect(fits("nfl", x.p, "pro", x.j), x.id).toBe(true);
    for (const m of roster) expect(fits("nfl", m.p, "college", m.j) && m.j !== "12", `${m.p} ${m.j}`).toBe(true);
    expect(doubles(roster, side)).toBe(0);
    expect(fits("nfl", "WR", "hs", w.tale!.num)).toBe(true);
    const was = JSON.stringify(w);
    fitFootball(w, "12");
    expect(JSON.stringify(w)).toBe(was);
    // Somebody before him on the list has his friend's number: that man gives way.
    const us = [{ id: "hs:AAA-QB0", p: "QB", j: "12" }, { id: "hs:AAA-RB0", p: "RB", j: "5" }, { id: "hs:AAA-WR0", p: "WR", j: "5" }];
    const seen = fitFootballAsk(w, him, { level: "hs", us: { roster: us }, them: { roster: [] } } as unknown as GameAsk).us.roster as Man[];
    expect(seen[2]!.j).toBe("5");
    expect(new Set([...seen.map((x) => x.j), "12"]).size).toBe(4);
  });
});
