import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import type { RebuildPack } from "@/lib/rebuild/pack";
import type { Player } from "@/lib/rebuild/types";
import { footAsk } from "../../../../../scripts/film/ask";
import type { GameAsk, Level } from "../../contract";
import { armOf, BACKERS, CATCHERS, FEET, feetOf, LEVELS, onScale, strictOf, WEAKEST, WINDOWS } from "./me";
import { openSession } from "./open";

const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack;
const ask = (pos: "QB" | "WR" | "LB" | "S" | "EDGE", level: Level, by = 0): GameAsk => {
  const a = footAsk(pack, pos, 1, "full"), low = (r: unknown) => (r as Player[]).map((p) => ({ ...p, a: Object.fromEntries(Object.entries(p.a).map(([k, v]) => [k, v - by])) as Player["a"], ovr: p.ovr - by }));
  return { ...a, level, us: { ...a.us, roster: low(a.us.roster) }, them: { ...a.them, roster: low(a.them.roster) } };
};
const sum = (r: unknown, ps: string[], k: keyof Player["a"]) => (r as Player[]).filter((p) => ps.includes(p.p)).reduce((n, p) => n + (p.a[k] ?? 0), 0);
afterEach(() => void ((LEVELS.on = true), (FEET.on = true), (CATCHERS.on = true), (WINDOWS.on = false), (BACKERS.on = false)));

describe("a passer's way up", () => {
  it("every other position is what it was, and high school for a passer with an arm", () => {
    for (const [pos, level] of [["WR", "hs"], ["WR", "pro"]] as const) expect(onScale(ask(pos, level, 15), true), `${pos} ${level}`).toEqual(onScale(ask(pos, level, 15)));
    const a = ask("QB", "hs", 15), p = { ...a.player, now: { ...a.player.now, thp: 70 } } as GameAsk["player"];
    expect(onScale({ ...a, player: p }, true)).toEqual(onScale({ ...a, player: p }));
  });
  it("in college his throws are lifted less than his legs and than everybody round him", () => {
    const was = onScale(ask("QB", "college", 20)), now = onScale(ask("QB", "college", 20), true);
    for (const k of ["thp", "ths", "thm", "thd"] as const) expect(now.me.a[k]!, k).toBeLessThanOrEqual(was.me.a[k]!);
    expect(now.me.a.thd! + now.me.a.thm!).toBeLessThan(was.me.a.thd! + was.me.a.thm!);
    expect(now.me.a.spd).toBe(was.me.a.spd);
  });
  it("in the pros a weak passer is rushed less and a strong one more, and covered better", () => {
    const at = (v: number) => {
      const a = ask("QB", "pro"), p = { ...a.player, now: { ...a.player.now, thp: Math.max(66, v), ths: v, thm: v, thd: v, awr: v } } as GameAsk["player"], was = onScale({ ...a, player: p }), now = onScale({ ...a, player: p }, true);
      return { ovr: was.me.ovr, rush: sum(now.ask.them.roster, ["EDGE", "IDL"], "prp") - sum(was.ask.them.roster, ["EDGE", "IDL"], "prp"), hands: sum(now.ask.them.roster, ["CB", "S"], "bsk") - sum(was.ask.them.roster, ["CB", "S"], "bsk"), tackle: sum(now.ask.them.roster, ["CB", "S", "LB"], "tak") - sum(was.ask.them.roster, ["CB", "S", "LB"], "tak"), cover: sum(now.ask.them.roster, ["CB", "S"], "man") - sum(was.ask.them.roster, ["CB", "S"], "man"), arm: now.me.a.thp! - was.me.a.thp! };
    };
    const [low, high] = [at(55), at(97)];
    expect(low.rush).toBeLessThan(0);
    expect(high.rush).toBeGreaterThan(low.rush);
    expect(high.cover).toBeGreaterThan(low.cover);
    expect(low.hands).toBeLessThan(0);
    expect(low.tackle).toBe(0);
    expect(high.tackle).toBeGreaterThan(0);
    expect([low.arm, high.arm]).toEqual([0, 0]);
  });
  it("nobody walks: slow feet are brought to just under the weakest pro's, more is still more, and a quick man is untouched", () => {
    for (let v = 25; v < 99; v++) expect(feetOf(v + 1, 75)).toBeGreaterThan(feetOf(v, 75));
    expect([feetOf(25, 75), feetOf(75, 75), feetOf(90, 75)]).toEqual([70, 75, 90]);
    const at = (spd: number, steps: boolean) => { const a = ask("WR", "pro"); return onScale({ ...a, player: { ...a.player, now: { ...a.player.now, spd, acc: 80, agi: 80 } } as GameAsk["player"] }, steps).me.a; };
    expect(at(39, true).spd).toBeGreaterThan(WEAKEST.WR.spd - 6);
    expect(at(39, false).spd).toBe(39);
    expect(at(88, true)).toEqual(at(88, false));
    FEET.on = false;
    expect(at(39, true).spd).toBe(39);
  });
  it("a receiver's own skills count less in college, his legs and everybody else don't change", () => {
    const now = onScale(ask("WR", "college", 20), true);
    CATCHERS.on = false;
    const was = onScale(ask("WR", "college", 20), true);
    for (const k of CATCHERS.own) expect(now.me.a[k]!, k).toBe(was.me.a[k]! - CATCHERS.less);
    expect([now.me.a.spd, now.me.a.acc]).toEqual([was.me.a.spd, was.me.a.acc]);
    expect(now.ask).toEqual(was.ask);
  });
  it("a passer's short throws are judged strictly only when he is nearly finished, and only with the switch on", () => {
    const at = (v: number, pos: "QB" | "WR" = "QB") => { const p = ask(pos, "pro").player; return strictOf({ ...p, open: undefined, base: undefined, now: Object.fromEntries(Object.keys(p.now).map((k) => [k, v])) } as never); };
    expect(at(95)).toBe(0);
    WINDOWS.on = true;
    expect([at(70), at(95), at(95, "WR")]).toEqual([0, 1, 0]);
  });
  it("a linebacker of the builder gets his bonuses in new games only", () => {
    BACKERS.on = true;
    const has = (pos: "LB" | "S" | "EDGE", steps: boolean, built = true) => { const a = ask(pos, "pro"); return !!(onScale({ ...a, player: { ...a.player, ...(built ? { open: true, base: 50, norm: 90 } : { open: undefined, base: undefined }) } as never }, steps).me as { solid?: boolean }).solid; };
    expect([has("LB", true), has("S", true), has("EDGE", true), has("LB", false), has("LB", true, false)]).toEqual([true, false, false, false, false]);
    BACKERS.on = false;
    expect(has("LB", true)).toBe(false);
  });
  it("the weakest arm still throws a football, a stronger one throws it farther, and a good one is untouched", () => {
    const yards = (thp: number) => 30 + (armOf(thp) - 60) * 0.85;
    expect(yards(25)).toBeGreaterThan(26);
    for (let v = 25; v < 99; v++) expect(yards(v + 1), String(v)).toBeGreaterThan(yards(v));
    expect([66, 67, 80, 99].map(armOf)).toEqual([66, 67, 80, 99]);
    for (const level of ["hs", "college", "pro"] as const) {
      const a = ask("QB", level, level === "pro" ? 0 : 20), p = { ...a.player, now: { ...a.player.now, thp: 25 } } as GameAsk["player"];
      expect(onScale({ ...a, player: p }, true).me.a.thp!, level).toBeGreaterThan(57);
    }
  });
  it("a new game in the new look has it, the old look doesn't", () => {
    expect(openSession(ask("QB", "pro"), { arcade: true, rotate: true }).steps).toBe(true);
    expect(openSession(ask("QB", "pro"), { arcade: false, rotate: true }).steps).toBe(false);
  });
});
