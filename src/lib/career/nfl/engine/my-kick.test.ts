import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import type { RebuildPack } from "@/lib/rebuild/pack";
import type { FootballPos } from "../../contract";
import { footAsk } from "../../../../../scripts/film/ask";
import { autoDown } from "./auto";
import { fgWord, fits, kickoffWord, puntWord, xpWord, type KickAsk } from "./my-kick";
import { CareerSession } from "./session";

const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack;
type Foot = (k: KickAsk) => string;
const PERFECT: Foot = (k) => (k.kind === "fg" ? fgWord(true) : k.kind === "xp" ? xpWord(true) : k.kind === "punt" ? puntWord({ gross: Math.min(45, k.toGoal - 5), hang: 4, back: 0, net: 45, touchback: false, theirs: Math.max(5, k.toGoal - 45) }) : kickoffWord({ carry: 66, hang: 4, end: "touchback", theirs: 35 }));
/** A whole game: downs by an ordinary thumb, his kicks by `foot`, or left to the kicker. */
function game(pos: FootballPos, n: number, o: { hand?: boolean; foot?: Foot; shots?: string[]; till?: number }) {
  const s = new CareerSession(footAsk(pack, pos, n, "full"), { kicks: true, ...(o.hand ? { hand: true } : {}), ...(o.shots ? { shots: o.shots } : {}) }), rng = makeRng(n), took: KickAsk[] = [];
  s.arcade = [0, 0];
  for (let i = 0; i < 700; i++) {
    const k = s.myKick;
    if (k && o.foot) {
      took.push(k);
      s.kicked(o.foot(k));
      continue;
    }
    const b = s.next();
    if (!b || (o.till !== undefined && s.reports.length >= o.till)) break;
    s.done(autoDown(b.down, 0.6, rng));
  }
  return { s, took, plays: s.game.plays };
}

describe("his team's kicks are his", { timeout: 200_000 }, () => {
  it("switched on and every one left to the kicker, a game is what it was", () => {
    for (const [pos, n] of [["QB", 1], ["WR", 2], ["LB", 3]] as const) expect(game(pos, n, { hand: true }).plays, pos).toEqual(game(pos, n, {}).plays);
  });
  it("the game stops for each of them, and the scoreboard says what he did", () => {
    const kinds = new Set<string>();
    for (const [pos, n] of [["QB", 1], ["RB", 2], ["WR", 3], ["LB", 4]] as const) {
      const { s, took, plays } = game(pos, n, { hand: true, foot: PERFECT }), side = s.side, ours = plays.filter((p) => p.o === side && !p.td);
      for (const k of took) kinds.add(k.kind);
      const count = (...ks: string[]) => ours.filter((p) => ks.includes(p.k)).length, took1 = (k: string) => took.filter((x) => x.kind === k).length;
      expect([count("fgx"), count("xpx")], pos).toEqual([0, 0]);
      expect([count("fg"), count("xp"), count("punt"), count("ko")], pos).toEqual([took1("fg"), took1("xp"), took1("punt"), took1("kickoff")]);
      const last = [...plays].reverse().find((p) => p.s)?.s;
      if (last) expect([...s.game.score].map((x, i) => x - last[i]!).every((d) => d >= 0)).toBe(true);
      expect(s.over).toBe(true);
    }
    expect([...kinds].sort()).toEqual(["fg", "kickoff", "punt", "xp"]);
  });
  it("a punt and a kickoff leave the ball where he put it, and he isn't shown his own again", () => {
    const { s, plays } = game("QB", 5, { hand: true, foot: PERFECT, till: 40 });
    const after = plays.map((p, i) => [p, plays[i + 1]] as const).filter(([p, next]) => p.k === "ko" && p.o === s.side && next && next.k !== "pen" && next.o !== s.side);
    expect(after.length).toBeGreaterThan(0);
    // (The list has a play down where it ended.)
    for (const [, next] of after) expect(next!.yl - next!.y, next!.txt).toBe(35);
    const seen = game("QB", 6, { hand: true, foot: PERFECT, till: 25 }).s;
    expect(seen.kicksNow.filter((k) => k.ours)).toEqual([]);
  });
  it("opened again it goes the same way, his kicks with it", () => {
    const wild: Foot = (k) => (k.kind === "fg" ? fgWord(k.q % 2 === 0) : k.kind === "xp" ? xpWord(k.q % 2 === 1) : PERFECT(k));
    const one = game("QB", 7, { hand: true, foot: wild }), two = game("QB", 7, { hand: true, foot: () => "", shots: [...one.s.shots] });
    expect(two.took).toEqual([]);
    expect(two.plays).toEqual(one.plays);
    expect(two.s.shots).toEqual(one.s.shots);
  });
  it("a word that doesn't fit the kick is the kicker's", () => {
    expect([fits("fg+", "punt"), fits("punt:44:7:33", "punt"), fits("ko:t:35", "kickoff"), fits("onside+", "kickoff"), fits("", "xp"), fits("ko:t:35", "xp")]).toEqual([false, true, true, true, false, false]);
    const a = game("QB", 1, { hand: true, foot: () => "nonsense" });
    expect(a.plays).toEqual(game("QB", 1, {}).plays);
  });
});
