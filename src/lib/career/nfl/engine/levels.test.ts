import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import type { RebuildPack } from "@/lib/rebuild/pack";
import type { Player } from "@/lib/rebuild/types";
import { footAsk } from "../../../../../scripts/film/ask";
import type { GameAsk, Level } from "../../contract";
import { LEVELS, onScale } from "./me";
import { openSession } from "./open";

const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack;
const ask = (pos: "QB" | "WR", level: Level, by = 0): GameAsk => {
  const a = footAsk(pack, pos, 1, "full"), low = (r: unknown) => (r as Player[]).map((p) => ({ ...p, a: Object.fromEntries(Object.entries(p.a).map(([k, v]) => [k, v - by])) as Player["a"], ovr: p.ovr - by }));
  return { ...a, level, us: { ...a.us, roster: low(a.us.roster) }, them: { ...a.them, roster: low(a.them.roster) } };
};
const sum = (r: unknown, ps: string[], k: keyof Player["a"]) => (r as Player[]).filter((p) => ps.includes(p.p)).reduce((n, p) => n + (p.a[k] ?? 0), 0);
afterEach(() => void (LEVELS.on = true));

describe("a passer's way up", () => {
  it("high school, every other position and the old way are what they were", () => {
    for (const [pos, level] of [["QB", "hs"], ["WR", "hs"], ["WR", "college"], ["WR", "pro"]] as const) expect(onScale(ask(pos, level, 15), true), `${pos} ${level}`).toEqual(onScale(ask(pos, level, 15)));
  });
  it("in college his throws are lifted less than his legs and than everybody round him", () => {
    const was = onScale(ask("QB", "college", 20)), now = onScale(ask("QB", "college", 20), true);
    for (const k of ["thp", "ths", "thm", "thd"] as const) expect(now.me.a[k]!, k).toBeLessThanOrEqual(was.me.a[k]!);
    expect(now.me.a.thd! + now.me.a.thm!).toBeLessThan(was.me.a.thd! + was.me.a.thm!);
    expect(now.me.a.spd).toBe(was.me.a.spd);
  });
  it("in the pros a weak passer is rushed less and a strong one more, and covered better", () => {
    const at = (v: number) => {
      const a = ask("QB", "pro"), p = { ...a.player, now: { ...a.player.now, thp: v, ths: v, thm: v, thd: v, awr: v } } as GameAsk["player"], was = onScale({ ...a, player: p }), now = onScale({ ...a, player: p }, true);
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
  it("a star in college isn't left alone with a better team's coverage, in the pros he is", () => {
    const at = (level: Level) => {
      const a = ask("QB", level, level === "college" ? 15 : 0), p = { ...a.player, now: { ...a.player.now, thp: 97, ths: 97, thm: 97, thd: 97, awr: 97 } } as GameAsk["player"], weak = (a.us.roster as Player[]).map((x) => ({ ...x, a: { ...x.a, rte: 40 } })), b = { ...a, player: p, us: { ...a.us, roster: weak } };
      return sum(onScale(b, true).ask.them.roster, ["CB", "S"], "man") - sum(onScale(b).ask.them.roster, ["CB", "S"], "man");
    };
    expect(at("college")).toBeLessThan(0);
    expect(at("pro")).toBeGreaterThan(0);
  });
  it("a new game in the new look has it, the old look doesn't", () => {
    expect(openSession(ask("QB", "pro"), { arcade: true, rotate: true }).steps).toBe(true);
    expect(openSession(ask("QB", "pro"), { arcade: false, rotate: true }).steps).toBe(false);
  });
});
