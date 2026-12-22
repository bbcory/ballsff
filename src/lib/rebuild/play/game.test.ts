import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { makeRng, mixSeed } from "../../games/rng";
import { lineupFrom } from "../depth";
import { answerCall, asks, completeCall, finishCall, isJumpDefense, startCall, userGameNow, type CallMode } from "../live";
import { pickOffPlay } from "./ai";
import { rebuildPackUrl, type RebuildPack } from "../pack";
import { depthOf, newSave, rosterOf, type RebuildSave } from "../season";
import { encodePlayed, Game, parsePlayed, type DefPlay, type Question } from "../sim";
import { ALL_PLAYS, PASS_PLAYS, RUN_PLAYS, SCREEN_PLAYS, type DefLook } from "./design";
import { botStep, PlaySim } from "./sim";

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack;
const lookOf = (d: DefPlay | null): DefLook => (!d ? "zone" : d.pres === "blitz" ? "blitz" : d.cov);

/** Play the user's whole game with the bot on every offensive snap. */
function playGame(save: RebuildSave, stopAfter = Infinity) {
  const s = startCall(save, "jump")!;
  const me = s.side === 0 ? s.g.h : s.g.a;
  const foe = s.side === 0 ? s.g.a : s.g.h;
  const off = lineupFrom(depthOf(save, me), rosterOf(save, me));
  const def = lineupFrom(depthOf(save, foe), rosterOf(save, foe));
  const theirOff = def;
  const myDef = off;
  let defSnaps = 0;
  const menu = [...PASS_PLAYS, ...RUN_PLAYS, ...RUN_PLAYS, ...SCREEN_PLAYS];
  let snaps = 0;
  let over = s.game.over;
  while (!over && snaps < stopAfter) {
    const w = s.game.waiting!;
    expect(w.side).toBe(s.side);
    if (w.kind === "fourth" || w.kind === "kick") {
      over = answerCall(save, s, null);
      continue;
    }
    const mine = w.kind === "off";
    if (!mine) expect(isJumpDefense(w)).toBe(true);
    const rng = makeRng(mixSeed(save.seed, `${s.g.id}:${snaps}`));
    const play = mine ? menu[snaps % menu.length]! : pickOffPlay(w.down, w.togo, w.yl, rng);
    // On defense the sides swap: their offense against my defense, and I control a linebacker who chases the ball.
    const sim = mine ? new PlaySim({ off, def, play, look: lookOf(s.game.snapDef), los: w.yl, rng }) : new PlaySim({ off: theirOff, def: myDef, play, look: (["man", "zone", "deep", "blitz"] as const)[snaps % 4]!, los: w.yl, rng });
    const lb = mine ? undefined : sim.ents.find((e) => e.role === "LB2");
    if (lb) sim.control(lb.id);
    sim.snap();
    for (let i = 0; i < 60 * 14 && !sim.result; i++) {
      botStep(sim);
      if (lb) {
        const m = Math.hypot(sim.ball.x - lb.x, sim.ball.y - lb.y) || 1;
        sim.moveDef((sim.ball.x - lb.x) / m, (sim.ball.y - lb.y) / m);
      }
      sim.step();
    }
    if (!mine) defSnaps++;
    const r = sim.result!;
    over = answerCall(save, s, encodePlayed({ k: r.kind, y: r.yards, air: r.air, who: r.kind === "sack" || r.kind === "away" ? undefined : r.target, by: r.by, td: r.td, oob: r.note === "Out of bounds", pid: play.id }));
    snaps++;
  }
  return { s, snaps, over, defSnaps };
}

describe("Jump In: a real game played down by down", () => {
  it("a played down round-trips as a saved answer", () => {
    const p = { k: "pass" as const, y: 14, air: 9, who: "a", by: "b", td: false, oob: true, pid: "mesh" };
    expect(parsePlayed(encodePlayed(p))).toEqual(p);
    expect(parsePlayed("o|quick|gun")).toBeNull();
    expect(parsePlayed(null)).toBeNull();
  });

  it("the engine books every down: score, downs, stats and play list agree, and the game counts", () => {
    const save = newSave(pack, 6, 0, 11);
    const g = userGameNow(save)!;
    const { s, snaps, over, defSnaps } = playGame(save);
    expect(defSnaps).toBeGreaterThan(8);
    expect(defSnaps).toBeLessThan(snaps * 0.6);
    expect(over).toBe(true);
    expect(snaps).toBeGreaterThan(35);
    const res = completeCall(save, s);
    const side = s.side;
    const mine = Object.entries(res.players).filter(([id]) => res.side[id] === side);
    const sum = (k: string) => mine.reduce((t, [, l]) => t + ((l as Record<string, number>)[k] ?? 0), 0);
    // Team totals are the players' totals.
    // (kneel-downs count for the player but not the team, as in simulated games)
    expect(Math.abs(sum("ry") - res.team[side].ry)).toBeLessThanOrEqual(6);
    expect(sum("py") - sum("sky")).toBe(res.team[side].py);
    expect(sum("rc")).toBe(sum("pc"));
    expect(sum("pa")).toBeGreaterThan(15);
    expect(sum("ra")).toBeGreaterThan(8);
    // Every down the user played is in the play list with its Jump In play id.
    const played = (res.plays ?? []).filter((p) => ["run", "pass", "inc", "int", "sack", "safety", "fum"].includes(p.k) && p.pid && ALL_PLAYS.some((x) => x.id === p.pid));
    expect(played.length).toBe(snaps);
    // Touchdowns on the field are touchdowns on the scoreboard.
    const tds = (res.plays ?? []).filter((p) => p.o === side && p.td && p.k !== "int").length;
    expect(side === 0 ? res.hs : res.as).toBeGreaterThanOrEqual(tds * 6);
    // The game is in the books and the call is closed.
    expect(save.call).toBeUndefined();
    expect(save.schedule.find((x) => x.id === g.id)?.hs).toBe(res.hs);
    expect(save.plays[g.id]?.length).toBeGreaterThan(80);
  }, 60_000);

  it("can't be replayed: leaving after ten downs keeps them, and the same answers give the same game", () => {
    const a = newSave(pack, 6, 0, 11);
    const b = newSave(pack, 6, 0, 11);
    playGame(a, 10);
    playGame(b, 10);
    expect(a.call?.answers).toEqual(b.call?.answers);
    const first = [...(a.call?.answers ?? [])];
    expect(first.filter((x) => x?.startsWith("j|")).length).toBe(10);
    const ra = finishCall(a)!;
    const rb = finishCall(b)!;
    expect([ra.hs, ra.as]).toEqual([rb.hs, rb.as]);
    // Every down that was played by hand is in the final play list, whichever side of the ball it was on. (This used
    // to count only the user's offensive plays, which passed or failed on how the first ten downs happened to split
    // between offense and defense, not on whether they were kept.)
    const kept = (ra.plays ?? []).filter((p) => p.pid && first.some((x) => parsePlayed(x)?.pid === p.pid));
    expect(kept.length).toBeGreaterThanOrEqual(10);
  }, 60_000);
  it("offense only and defense only: the game only stops on your side's snaps, and the mode sticks for the whole game", () => {
    for (const [mode, kinds] of [
      ["jumpoff", ["off", "fourth"]],
      ["jumpdef", ["def"]],
    ] as [CallMode, string[]][]) {
      const save = newSave(pack, 6, 0, 31);
      const s = startCall(save, mode)!;
      expect(save.call?.mode).toBe(mode);
      let over = s.game.over;
      const seen = new Set<string>();
      let n = 0;
      while (!over && n < 400) {
        const w = s.game.waiting!;
        expect(kinds).toContain(w.kind);
        expect(asks(mode, w, n, false)).toBe(true);
        if (w.kind === "def") expect(w.down).toBeLessThan(4);
        seen.add(w.kind);
        // Let the coordinator answer: the point here is which snaps are yours.
        over = answerCall(save, s, null);
        n++;
      }
      expect(over).toBe(true);
      expect(n).toBeGreaterThan(25);
      expect(seen.has(kinds[0]!)).toBe(true);
      // Reopening the game keeps the side it started with, whatever is asked for now.
      const again = newSave(pack, 6, 0, 31);
      startCall(again, mode);
      expect(startCall(again, "jump")!.mode).toBe(mode);
    }
  });
});

function userSide(save: RebuildSave): 0 | 1 {
  const g = save.schedule.find((x) => x.week === 1 && (x.h === save.team || x.a === save.team))!;
  return g.h === save.team ? 0 : 1;
}

describe("Jump In: the kickoff question (Dec 22, 2026)", () => {
  const save = newSave(pack, 6, 0, 11);
  const home = lineupFrom(depthOf(save, 6), rosterOf(save, 6));
  const away = lineupFrom(depthOf(save, 17), rosterOf(save, 17));

  it("nobody asking, or an answer of null, plays the same game as before", () => {
    const plain = new Game(home, away, makeRng(99), { keepPlays: true }).run();
    const nulls = new Game(home, away, makeRng(99), { keepPlays: true, ask: () => null }).run();
    expect([nulls.hs, nulls.as]).toEqual([plain.hs, plain.as]);
    expect(nulls.plays?.length).toBe(plain.plays?.length);
  });

  it("an onside kick the user recovered gives the kicking team the ball; the game pauses for the answer and carries on", () => {
    let seen = 0;
    const g = new Game(home, away, makeRng(99), { keepPlays: true, ask: (q) => (q.kind === "kick" && seen++ === 0 ? undefined : null) });
    g.advance();
    expect(g.waiting?.kind).toBe("kick");
    const kicker = g.waiting!.side;
    g.answer("onside+");
    g.advance();
    const i = g.plays.findIndex((p) => /onside kick recovered by the kicking team/.test(p.txt));
    expect(i).toBeGreaterThanOrEqual(0);
    // The kicking team has the ball on the next snap.
    expect(g.plays[i + 1]?.o).toBe(kicker);
    expect(g.run().hs).toBeGreaterThanOrEqual(0);
  });

  it("only asked in Jump In, late and behind, in games started since the change", () => {
    const q = (over: Partial<Question>): Question => ({ kind: "kick", side: 0, q: 4, clock: 200, down: 1, togo: 10, yl: 35, score: [10, 17], off: 0, ...over });
    expect(asks("jump", q({}), 0, false, true)).toBe(true);
    expect(asks("jump", q({}), 0, false)).toBe(false);
    expect(asks("jump", q({ q: 2 }), 0, false, true)).toBe(false);
    expect(asks("jump", q({ score: [17, 10] }), 0, false, true)).toBe(false);
    expect(asks("jump", q({ score: [0, 21] }), 0, false, true)).toBe(false);
    for (const m of ["moments", "full", "jumpdef"] as CallMode[]) expect(asks(m, q({}), 0, false, true)).toBe(false);
  });
});
