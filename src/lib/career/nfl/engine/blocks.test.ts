import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { KICK_BLOCKS } from "@/lib/rebuild/kick-block";
import type { RebuildPack } from "@/lib/rebuild/pack";
import type { FootballPos } from "../../contract";
import { footAsk } from "../../../../../scripts/film/ask";
import { autoDown } from "./auto";
import { kickAfter } from "./kicks";
import { fgWord, puntWord, xpWord, type KickAsk } from "./my-kick";
import { CareerSession } from "./session";

const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack;
const good = (k: KickAsk) => (k.kind === "fg" ? fgWord(true) : k.kind === "xp" ? xpWord(true) : k.kind === "punt" ? puntWord({ gross: 40, hang: 4, back: 0, net: 40, touchback: false, theirs: Math.max(5, k.toGoal - 40) }) : "");
function game(pos: FootballPos, n: number, o: { blocks?: boolean; hand?: boolean; shots?: string[] }) {
  const s = new CareerSession(footAsk(pack, pos, n, "full"), { kicks: true, ...o }), rng = makeRng(n), told: KickAsk[] = [];
  s.arcade = [0, 0];
  for (let i = 0; i < 700; i++) {
    const k = s.myKick;
    if (k && o.hand && !o.shots) {
      if (k.blocked) told.push(k);
      s.kicked(good(k));
      continue;
    }
    const b = s.next();
    if (!b) break;
    s.done(autoDown(b.down, 0.6, rng));
  }
  return { s, told, plays: s.game.plays };
}
afterEach(() => void (KICK_BLOCKS.on = false));

describe("blocked kicks", { timeout: 300_000 }, () => {
  it("are off, and then a game is what it was", () => {
    expect(KICK_BLOCKS.on).toBe(false);
    expect(game("QB", 1, { blocks: true }).plays).toEqual(game("QB", 1, {}).plays);
  });
  it("on: rare, never good, and the ball is theirs where it is picked up", () => {
    KICK_BLOCKS.on = true;
    let kicks = 0, blocked = 0;
    for (let n = 1; n <= 45; n++) {
      const { plays } = game("LB", n, { blocks: true });
      plays.forEach((p, i) => {
        if (!["fg", "fgx", "xp", "xpx", "punt"].includes(p.k)) return;
        kicks++;
        if (!p.blk) return;
        blocked++;
        expect(["fgx", "xpx", "punt"]).toContain(p.k);
        expect(p.txt).toMatch(/BLOCKED by /);
        const next = plays[i + 1];
        if (p.k !== "xpx" && next && next.q === p.q && ["run", "pass", "inc", "sack"].includes(next.k)) {
          expect(next.o).not.toBe(p.o);
          expect(next.yl - next.y).toBeGreaterThan(100 - p.yl);
        }
        if (p.k !== "xpx") expect(kickAfter(plays, i, 0)?.blocked).toMatchObject({ by: p.blk, line: expect.stringMatching(/^Blocked by /) });
      });
    }
    expect(blocked).toBeGreaterThan(0);
    expect(blocked / kicks).toBeLessThan(0.04);
  });
  it("one of his own: known before he kicks it, whatever he does with it, and the same when it is opened again", () => {
    KICK_BLOCKS.on = true;
    let found = 0;
    for (let n = 1; n <= 60 && found < 2; n++) {
      const one = game("QB", n, { blocks: true, hand: true });
      const ours = one.plays.filter((p) => p.blk && p.o === one.s.side);
      expect(one.told.map((k) => k.blocked)).toEqual(ours.map((p) => p.blk));
      if (!ours.length) continue;
      found++;
      expect(game("QB", n, { blocks: true, hand: true, shots: [...one.s.shots] }).plays).toEqual(one.plays);
    }
    expect(found).toBeGreaterThan(0);
  });
});
