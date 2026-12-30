import { describe, expect, it } from "vitest";
import { act, newCareer, simGame } from "../../core";
import { OFFERS_NEW } from "../../prospect";
import { forceArcade } from "@/lib/rebuild/arcade";
import { choose, run, testKit } from "./testkit";
import type { CareerSave } from "../../contract";
import type { HoopsWorld } from "./state";

const k = testKit();
const hsOf = (s: CareerSave) => (s.world as HoopsWorld).hs!;
const one = (s: CareerSave) => {
  const t = k.world.now(s.world, s.player).todos[0]!;
  return t.kind === "game" ? simGame(k, s, t.id).save : act(k, s, t.id, { ...(choose(k, s, t) ? { option: choose(k, s, t)! } : {}), ...(t.kind === "drill" ? { score: 65 } : {}) }).save;
};
const openStart = (seed: number, pos: "PG" | "SG" | "SF" | "PF" | "C" = "SG"): CareerSave => ({ ...newCareer(k, "nba", 0, { first: "Test", last: "Player", num: "7", town: "Morristown, TN", origin: "smalltown", build: k.engine.tables[pos]!.starters[0]!.build, look: { skin: "#8d5524", head: "oval", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} }, gear: {} }, 2025, seed, 0, true), storyMode: "off" });
const to = (s: CareerSave, games: number) => run(k, s, (x) => hsOf(x).games.filter((g) => g.res).length >= Math.min(games, hsOf(x).games.length));

describe("high school offers, basketball", () => {
  const open = (seed = 5) => openStart(seed);
  it("with the switch off nothing is new", () => {
    OFFERS_NEW.on = false; forceArcade(false);
    const s = to(open(), 5);
    expect(hsOf(s).offers.length).toBeLessThanOrEqual(14);
    expect(hsOf(s).pulled).toBeUndefined();
  });
  it("the board grows week by week, and every school's news has its reason", () => {
    OFFERS_NEW.on = true; forceArcade(true);
    let s = open();
    expect((s.world as HoopsWorld).origin).toBe("open");
    const counts: number[] = [];
    expect(hsOf(s).games.length).toBe(5);
    for (let i = 1; i <= 5; i++) (s = to(s, i)), counts.push(hsOf(s).offers.length);
    expect(counts.at(-1)!).toBeGreaterThanOrEqual(counts[0]!);
    expect(counts.at(-1)!).toBeLessThanOrEqual(28);
    expect((s.world as HoopsWorld).prospect?.nights.every((n) => n.did !== undefined)).toBe(true);
    OFFERS_NEW.on = false; forceArcade(false);
  });
  it("is played through to signing day", () => {
    OFFERS_NEW.on = true; forceArcade(true);
    let s = open(9);
    for (let i = 0; i < 80 && k.world.now(s.world, s.player).stage === "hs"; i++) s = one(s);
    expect(k.world.now(s.world, s.player).stage).toBe("college");
    OFFERS_NEW.on = false; forceArcade(false);
  });
});
