import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { backFor, paceFor } from "@/components/career/nfl/engine/kick-watch";
import { answerCall, startCall } from "@/lib/rebuild/live";
import type { RebuildPack } from "@/lib/rebuild/pack";
import { KICKOFF_HAND } from "@/lib/rebuild/play/kick-hand";
import { seeded } from "@/lib/rebuild/ratings";
import { newSave } from "@/lib/rebuild/season";
import type { Man } from "./kick-return";
import { kickUnit } from "./kick-unit";
import { kickedOff, scramble, type KickoffWay } from "./kickoff-by-hand";

const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack;
/** A whole game, every down the coaches'; his kickoffs as `foot` has them. */
function play(seed: number, off: boolean, foot: (n: number) => string | null) {
  const save = newSave(pack, 6, 0, seed), s = startCall(save, "jump", true, false, off)!;
  const words: { word: string | null; at: number }[] = [];
  for (let i = 0, over = s.game.over; i < 900 && !over; i++) {
    const kick = s.game.waiting?.kind === "kick" && off, word = kick ? foot(words.length) : null;
    if (kick) words.push({ word, at: s.game.plays.length });
    over = answerCall(save, s, word);
  }
  return { save, s, words, plays: s.game.plays, ours: s.game.plays.filter((p) => p.k === "ko" && p.o === s.side && !p.td).length };
}

describe("kickoffs by hand", { timeout: 120_000 }, () => {
  it("are on", () => expect(KICKOFF_HAND.on).toBe(true));
  it("left to the kicker, the game is the same, and every one of his was asked", () => {
    for (const seed of [1, 2, 3, 4]) {
      const was = play(seed, false, () => null), now = play(seed, true, () => null);
      expect(now.plays).toEqual(was.plays);
      expect(now.words.length).toBeGreaterThanOrEqual(now.ours);
      expect(now.words.length).toBeGreaterThan(0);
    }
  });
  it("what is seen, what is said and what is booked agree, for 300 pulls of every kind", () => {
    const g = seeded(5), kinds = new Set<string>();
    for (let i = 0; i < 300; i++) {
      const way = (["deep", "squib", "onside"] as KickoffWay[])[i % 3]!, r = kickedOff(way, 70 + (i % 25), { power: way === "onside" ? 0.4 + g.next() * 0.3 : g.next(), aim: Math.max(-1, Math.min(1, g.normal() * 0.35)) });
      const m = /^ko:([tsr]):(\d+)$/.exec(r.word);
      if (way === "onside") expect(r.kick.onside === "got").toBe(r.word === "onside+"), expect(r.line).toBe(r.word === "onside+" ? "WE GET THE BALL" : "THEY GET THE BALL");
      else {
        expect(r.line).toContain(m![2]!);
        // (A run back ends on the field where it is booked: caught at 65 less what it carried, and so far back.)
        if (m![1] === "r") expect(65 - r.kick.far + paceFor(r.kick) * backFor(r.kick)).toBeCloseTo(Number(m![2]), 0);
        else expect(r.kick.back).toBeNull();
      }
      kinds.add(way + (m?.[1] ?? r.word));
    }
    expect([...kinds].sort()).toEqual(expect.arrayContaining(["deepr", "deeps", "deept", "onsideonside+", "onsideonside-", "squibr", "squibs"]));
  });
  it("a short one ends with the man who has it, of the right side, and nobody inside anybody", () => {
    for (const got of [true, false]) for (const x of [14, 26]) for (const fps of [30, 60]) {
      const men = (kickUnit("ko", 35, undefined, true).fake as unknown as { ents: Man[] }).ents, at = { x, y: 12 };
      let has: string | null = null;
      for (let t = 0; t < 2; t += 1 / fps) has = scramble(men, at, got, t, 1 / fps);
      expect(men.find((m) => m.id === has)?.side, `${got} ${x}`).toBe(got ? "o" : "d");
      for (const a of men) for (const b of men) if (a.id < b.id) expect(Math.hypot(a.x - b.x, a.y - b.y), `${a.id} ${b.id}`).toBeGreaterThan(0.8);
    }
  });
  it("the game goes on from there, the same after he left and came back", () => {
    const words = [kickedOff("deep", 80, { power: 1, aim: 0 }).word, kickedOff("deep", 80, { power: 0.7, aim: 0 }).word, kickedOff("squib", 80, { power: 0.8, aim: 0.1 }).word, "onside+"];
    const r = play(7, true, (n) => words[n % words.length]!);
    for (const { word, at } of r.words) {
      const p = r.plays.slice(at).find((x) => x.k === "ko")!, m = /^ko:([tsr]):(\d+)$/.exec(word!);
      expect(p.o).toBe(r.s.side);
      expect(p.txt).toMatch(m ? (m[1] === "t" ? /touchback/ : new RegExp(`returned to the (opponent )?${Number(m[2]) > 50 ? 100 - Number(m[2]) : m[2]}\\b`)) : /recovered by the kicking team/);
    }
    const save = newSave(pack, 6, 0, 7), one = startCall(save, "jump", true, false, true)!;
    for (let i = 0, n = 0; i < 40 && one.game.waiting; i++) answerCall(save, one, one.game.waiting.kind === "kick" ? words[n++ % words.length]! : null);
    expect(startCall(save, "jump", true, false, true)!.game.plays).toEqual(one.game.plays);
    // (A game begun before he could: it goes on without, whatever the switch says now.)
    const old = newSave(pack, 6, 0, 7), first = startCall(old, "jump", true)!, again = startCall(old, "jump", true, false, true)!;
    expect(again.game.waiting?.kind).toBe(first.game.waiting?.kind);
    expect(old.call?.ko).toBeUndefined();
  });
});
