import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { allPro, OWN, votedLine } from "@/lib/rebuild/awards";
import { rebuildPackUrl, type RebuildPack } from "@/lib/rebuild/pack";
import { newSave } from "@/lib/rebuild/season";
import { footAsk } from "../../../../../scripts/film/ask";
import { autoStep } from "./auto";
import { SHARED } from "./down";
import { keepSession, openSession } from "./open";

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack;
const box = new Map<string, string>();
beforeEach(() => {
  box.clear();
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v), removeItem: (k: string) => void box.delete(k) };
});
afterEach(() => {
  SHARED.on = true;
  delete (globalThis as { localStorage?: unknown }).localStorage;
});
const O = { arcade: true, rotate: false };
const game = (pos: "LB" | "S" | "RB", n: number, arcade = true) => {
  const ask = footAsk(pack, pos, n, "full"), s = openSession(ask, { ...O, arcade }), rng = makeRng(n);
  for (let b = s.next(), i = 0; b && i < 200; b = s.next(), i++) {
    b.down.sim.snap();
    for (let k = 0; k < 2400 && !b.down.sim.result; k++) autoStep(b.down, 0.7, rng), b.down.step();
    s.done(b.down.report());
  }
  return { ask, s, r: s.result() };
};

describe("shared tackles", () => {
  it("count in his season, and leave his grade, his growth and the score alone", () => {
    let more = 0, words = 0;
    for (let n = 1; n <= 5; n++) {
      const now = game("LB", n);
      box.clear();
      SHARED.on = false;
      const was = game("LB", n);
      box.clear();
      SHARED.on = true;
      const shared = now.s.reports.filter((r) => r.extra["shared"]).length;
      expect((now.r.stats["tkl"] ?? 0) - (was.r.stats["tkl"] ?? 0)).toBe(shared);
      expect([now.r.grade, now.r.growth, now.r.score, now.r.badgeXp]).toEqual([was.r.grade, was.r.growth, was.r.score, was.r.badgeXp]);
      expect(now.r.stats["tfl"] ?? 0).toBe(was.r.stats["tfl"] ?? 0);
      expect(was.r.own).toBeUndefined();
      more += shared;
      words += now.s.reports.filter((r) => r.line === "Shared tackle.").length;
      // (He has the tackle himself, or he shares it. Never both.)
      expect(now.s.reports.some((r) => r.extra["shared"] && r.result.by === now.s.me.id)).toBe(false);
    }
    expect(more).toBeGreaterThan(2);
    expect(words).toBeGreaterThan(0);
  });
  it("a reload finds them again, and a game begun before has none", () => {
    const { ask, s, r } = game("S", 2);
    keepSession(ask, O, s);
    expect(openSession(ask, O).result().stats).toEqual(r.stats);
    const night = JSON.parse(box.get("bb-career-night-nfl")!);
    delete night.shared;
    box.set("bb-career-night-nfl", JSON.stringify(night));
    expect(openSession(ask, O).shared).toBe(false);
    box.clear();
    expect(game("S", 2, false).r.own).toBeUndefined();
    box.clear();
    expect(game("RB", 2).r.own).toBeUndefined();
  });
});

describe("the vote", () => {
  it("reads his own games a little lower, and nobody else's", () => {
    const save = newSave(pack, 6, 0, 3), [a, b] = save.players.filter((p) => p.p === "S" && p.t >= 0).sort((x, y) => y.ovr - x.ovr) as [typeof save.players[0], typeof save.players[0]];
    save.stats[a.id] = { gp: 17, tk: 60, pd: 30, dint: 10 };
    save.stats[b.id] = { gp: 17, tk: 60, pd: 30, dint: 10 };
    save.handD = { [a.id]: { pd: 20, dint: 5, tfl: 0, sks: 0, tk: 0 } };
    const k = OWN.S!;
    expect(votedLine(save, a).pd).toBeCloseTo(30 - 20 * (1 - k.pd));
    expect(votedLine(save, a).dint).toBeCloseTo(10 - 5 * (1 - k.dint));
    expect(votedLine(save, a).tk).toBe(60);
    save.handD[b.id] = { pd: 0, dint: 0, tfl: 0, sks: 0, tk: 40 };
    expect(votedLine(save, { id: b.id, p: "LB" }).tk).toBeCloseTo(60 + 40 * (OWN.LB!.tk - 1));
    delete save.handD[b.id];
    expect(votedLine(save, b)).toBe(save.stats[b.id]);
    expect(save.stats[a.id]!.pd).toBe(30);
    expect(allPro(save).some((x) => x.p.id === b.id)).toBe(true);
  });
});
