import { describe, expect, it } from "vitest";
import pack from "../../../../public/rebuild-data/nfl.v7.json";
import { makeRng } from "../../games/rng";
import { autoDepth, lineupFrom } from "../depth";
import type { RebuildPack } from "../pack";
import { newSave, rosterOf } from "../season";
import { dealHand, pickOffPlay } from "./ai";
import { DEF_LOOKS, PASS_PLAYS } from "./design";
import { fgGood, fgNeed, fgWindow, puntNet } from "./kick";
import { applyDown, applyFourth, cleanRules, DEFAULT_RULES, downSeed, driveLabel, fieldGoal, ladderAfter, matchOutcome, MATCH_KICKER, MATCH_OT_ROUNDS, newMatch, rulesLine, styleEase } from "./match";
import { acceptInput, applySnapshot, EventTap, makeMirror, snapshotOf, type NetInput } from "./net";
import { botStep, PlaySim, type PlayResult } from "./sim";

const save = newSave(pack as unknown as RebuildPack, 6, 0, 3);
const L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
const R = (kind: PlayResult["kind"], yards: number, extra: Partial<PlayResult> = {}): PlayResult => ({ kind, yards, air: 0, td: false, note: "", ...extra });

describe("Jump In online: match rules", () => {
  it("downs, first downs, scores and drives work like football", () => {
    const m = newMatch(8);
    const first = m.poss;
    expect([m.yl, m.down, m.togo]).toEqual([25, 1, 10]);
    applyDown(m, R("run", 4));
    expect([m.yl, m.down, m.togo]).toEqual([29, 2, 6]);
    applyDown(m, R("pass", 9));
    expect([m.yl, m.down, m.togo]).toEqual([38, 1, 10]);
    applyDown(m, R("sack", -6));
    applyDown(m, R("inc", 0));
    applyDown(m, R("away", 0));
    expect([m.yl, m.down, m.togo]).toEqual([32, 4, 16]);
    // Stopped on fourth: the other side takes over right there.
    applyDown(m, R("run", 3));
    expect(m.poss).not.toBe(first);
    expect([m.yl, m.down, m.togo, m.drive]).toEqual([65, 1, 10, 1]);
    applyDown(m, R("pass", 35, { td: true }));
    expect(m.score[m.poss === 0 ? 1 : 0]).toBe(7);
    expect(m.poss).toBe(first);
    expect(m.yl).toBe(25);
    // Goal to go.
    applyDown(m, R("pass", 70));
    expect([m.yl, m.togo]).toEqual([95, 5]);
  });

  it("turnovers flip the field, returns count, a pick six scores for the defense, a safety is two", () => {
    let m = newMatch(3);
    const o = m.poss;
    const d = o === 0 ? 1 : 0;
    applyDown(m, R("int", 0, { air: 20, ret: 12 }));
    expect(m.poss).toBe(d);
    expect(m.yl).toBe(100 - 45 + 12);
    m = newMatch(3);
    applyDown(m, R("int", 0, { air: 10, ret: 35, defTd: true }));
    expect(m.score[d]).toBe(7);
    expect(m.score[o]).toBe(0);
    m = newMatch(3);
    applyDown(m, R("fum", 8));
    expect(m.poss).toBe(d);
    expect(m.yl).toBe(100 - 33);
    m = newMatch(3);
    m.yl = 2;
    applyDown(m, R("sack", -4));
    expect(m.score[d]).toBe(2);
  });

  it("fourth down by hand: the meter decides it, a longer kick needs more leg and a straighter needle, punts flip the field", () => {
    // A chip shot forgives a lot; a 55-yarder needs nearly everything.
    expect(fgGood(25, 86, 86, { power: 0.3, aim: 0.4 }).good).toBe(true);
    expect(fgGood(55, 86, 86, { power: 0.8, aim: 0 })).toEqual({ good: false, why: "short" });
    expect(fgGood(55, 86, 86, { power: 0.97, aim: 0.3 })).toEqual({ good: false, why: "wide right" });
    expect(fgGood(55, 86, 86, { power: 0.97, aim: -0.3 }).why).toBe("wide left");
    expect(fgGood(55, 86, 86, { power: 0.97, aim: 0.1 }).good).toBe(true);
    expect(fgGood(70, 86, 86, { power: 1, aim: 0 }).good).toBe(false);
    // A better kicker has more room.
    expect(fgWindow(45, 95)).toBeGreaterThan(fgWindow(45, 75) + 0.08);
    expect(fgNeed(50, 95)).toBeLessThan(fgNeed(50, 75));
    expect(puntNet(86, { power: 1, aim: 0 })).toBeGreaterThan(puntNet(86, { power: 0.5, aim: 0 }) + 10);
    expect(puntNet(86, { power: 1, aim: 0.9 })).toBeLessThan(puntNet(86, { power: 1, aim: 0 }) - 12);
    // In a match: the same two numbers give the same result on any phone.
    const kick = (k?: { power: number; aim: number }) => {
      const m = newMatch(11);
      m.down = 4;
      m.yl = 70; // a 47-yarder
      const p = m.poss;
      applyFourth(m, "fg", k);
      return { pts: m.score[p], flipped: m.poss !== p, yl: m.yl };
    };
    expect(kick({ power: 0.95, aim: 0.05 })).toEqual({ pts: 3, flipped: true, yl: 25 });
    expect(kick({ power: 0.95, aim: 0.9 })).toEqual({ pts: 0, flipped: true, yl: 30 });
    expect(kick({ power: Number.NaN, aim: 0 })).toEqual(kick()); // junk from the other phone = the automatic kick
    expect(kick()).toEqual(kick());
    const m = newMatch(11);
    m.down = 4;
    m.yl = 30;
    const o = m.poss;
    applyFourth(m, "punt", { power: 1, aim: 0 });
    expect(m.poss).not.toBe(o);
    expect(m.yl).toBe(100 - 30 - puntNet(MATCH_KICKER.kpw, { power: 1, aim: 0 }));
    expect(fieldGoal(40).dist).toBe(77);
  });

  it("match settings: cleaned on the way in, and they change the game the way they say", () => {
    expect(cleanRules(null)).toEqual(DEFAULT_RULES);
    expect(cleanRules({ drives: 99, pick: 1, start: "moon", style: "shootout", turbo: 1, overtime: false })).toEqual({ ...DEFAULT_RULES, drives: 6, pick: 10, style: "shootout", overtime: false });
    expect(rulesLine(DEFAULT_RULES)).toBe("");
    expect(rulesLine(cleanRules({ drives: 1, start: "redzone", fourth: "go", turbo: true }))).toBe("1 drive each · start in the red zone · no kicking · turbo speed");
    const rz = newMatch(4, cleanRules({ start: "redzone", drives: 1, overtime: false }));
    expect([rz.yl, rz.togo, rz.drives]).toEqual([80, 10, 1]);
    // After a score the next drive starts in the red zone too; a turnover still starts where it happened.
    applyDown(rz, R("pass", 20, { td: true }));
    expect(rz.yl).toBe(80);
    applyDown(rz, R("int", 0, { air: 5, ret: 0 }));
    // One drive each, no overtime: it's over, whoever is ahead wins.
    expect(rz.over).toBe(true);
    const tie = newMatch(4, cleanRules({ drives: 1, overtime: false }));
    for (let i = 0; i < 2; i++) {
      tie.down = 4;
      applyFourth(tie, "punt", { power: 1, aim: 0 });
    }
    expect(tie.over).toBe(true);
    expect(matchOutcome(tie)).toBe(0.5);
    expect(styleEase(cleanRules({ style: "shootout" }))).toBeGreaterThan(0);
    expect(styleEase(cleanRules({ style: "defense" }))).toBeLessThan(0);
    // Turbo: everyone is faster by the same share, so nobody's matchup changes.
    const mk = (speed?: number) => new PlaySim({ off: L(6), def: L(20), play: PASS_PLAYS[2]!, look: "zone", los: 30, rng: makeRng(5), speed });
    const [a, b] = [mk(), mk(1.12)];
    a.ents.forEach((e, i) => expect(b.ents[i]!.top / e.top).toBeCloseTo(1.12, 5));
  });

  it("each side gets the same number of drives; ties go to overtime rounds and can end in a draw", () => {
    const m = newMatch(5, 2);
    const starts = [0, 0];
    let guard = 0;
    while (!m.over && guard++ < 50) {
      starts[m.poss] = (starts[m.poss] ?? 0) + 1;
      m.down = 4;
      applyFourth(m, "punt");
    }
    // Nobody ever scores: two drives each, then three overtime rounds, then a draw.
    expect(starts).toEqual([2 + MATCH_OT_ROUNDS, 2 + MATCH_OT_ROUNDS]);
    expect(matchOutcome(m)).toBe(0.5);
    const w = newMatch(5, 2);
    expect(driveLabel(w)).toBe("Drive 1 of 2");
    applyDown(w, R("run", 80, { td: true }));
    for (let i = 0; i < 3; i++) {
      w.down = 4;
      applyFourth(w, "punt");
    }
    expect(w.over).toBe(true);
    expect(matchOutcome(w)).toBe(w.score[0] > 0 ? 1 : 0);
    // Overtime starts in scoring range.
    const t = newMatch(5, 1);
    for (let i = 0; i < 2; i++) {
      t.down = 4;
      applyFourth(t, "punt");
    }
    expect(t.over).toBe(false);
    expect(t.yl).toBe(65);
    expect(driveLabel(t)).toBe("Overtime");
  });

  it("the ladder moves more for an upset and is zero-sum", () => {
    const [a, b] = ladderAfter(1000, 1000, 1);
    expect([a, b]).toEqual([1016, 984]);
    const up = ladderAfter(900, 1200, 1);
    expect(up[0] - 900).toBeGreaterThan(24);
    expect(up[0] + up[1]).toBe(2100);
    expect(ladderAfter(1000, 1000, 0.5)).toEqual([1000, 1000]);
  });

  it("a whole match between two bots finishes with a sane score, and both phones would deal the same call sheets", () => {
    for (const seed of [1, 2, 3, 4]) {
      const m = newMatch(seed);
      const teams = [6, 20];
      let guard = 0;
      while (!m.over && guard++ < 300) {
        if (m.down === 4 && !(m.togo <= 2 && m.yl > 45)) {
          applyFourth(m, fieldGoal(m.yl).p > 0.55 ? "fg" : "punt");
          continue;
        }
        const hand = dealHand(m.down, m.togo, m.yl, m.recent[m.poss], makeRng(downSeed(m, "hand")));
        expect(hand.map((p) => p.id)).toEqual(dealHand(m.down, m.togo, m.yl, m.recent[m.poss], makeRng(downSeed(m, "hand"))).map((p) => p.id));
        const play = pickOffPlay(m.down, m.togo, m.yl, makeRng(downSeed(m, "pick")));
        const sim = new PlaySim({ off: L(teams[m.poss]!), def: L(teams[m.poss === 0 ? 1 : 0]!), play, look: DEF_LOOKS[m.snap % 4]!, los: m.yl, rng: makeRng(downSeed(m)) });
        sim.snap();
        for (let i = 0; i < 60 * 30 && !sim.result; i++) {
          botStep(sim);
          sim.step();
        }
        applyDown(m, sim.result!, play.id);
      }
      expect(m.over).toBe(true);
      expect(m.score[0] + m.score[1]).toBeLessThan(90);
      expect(m.drive).toBeGreaterThanOrEqual(6);
    }
  });
});

describe("Jump In online: one phone runs the down, the other mirrors it", () => {
  const opts = () => ({ off: L(6), def: L(20), play: PASS_PLAYS[2]!, look: "zone" as const, los: 30, rng: makeRng(99) });

  it("the mirror follows the host through a whole down and ends on the same result", () => {
    const host = new PlaySim(opts());
    const sent: NetInput[] = [];
    const mirror = makeMirror(opts(), (i) => sent.push(i));
    const tap = new EventTap();
    const heard: string[] = [];
    host.snap();
    for (let i = 0; i < 60 * 20 && !host.result; i++) {
      botStep(host);
      host.step();
      tap.push(host.events.splice(0));
      if (i % 5 === 0 || host.result) {
        // Over the wire and back.
        const snap = JSON.parse(JSON.stringify(snapshotOf(host, "d", tap.take())));
        expect(snap.r).toBeUndefined(); // the defense never gets the offense's open/covered rings
        applySnapshot(mirror, snap);
        heard.push(...mirror.events.splice(0));
      }
      for (let f = 0; f < 3; f++) mirror.step(1 / 60);
    }
    for (let f = 0; f < 30; f++) mirror.step(1 / 60);
    expect(mirror.result).toEqual(host.result);
    expect(mirror.phase).toBe("done");
    host.ents.forEach((e, i) => {
      expect(Math.abs(mirror.ents[i]!.x - e.x)).toBeLessThan(0.2);
      expect(Math.abs(mirror.ents[i]!.y - e.y)).toBeLessThan(0.2);
    });
    expect(heard).toContain("snap");
    expect(heard.some((e) => e === host.result!.kind || e === "td")).toBe(true);
    // An old snapshot arriving late is ignored.
    expect(applySnapshot(mirror, { ...snapshotOf(host, "d", []), k: 1 })).toBe(false);
    // The offense's phone does get the rings.
    expect(snapshotOf(host, "o", []).r?.length).toBe(host.targets.length);
    expect(sent.length).toBe(0);
  });

  it("the joining phone feels its own stick at once and looks smooth between updates", () => {
    const host = new PlaySim(opts());
    const sent: NetInput[] = [];
    const mirror = makeMirror(opts(), (i) => sent.push(i));
    const lbH = host.ents.find((e) => e.role === "LB1")!;
    host.control(lbH.id);
    host.snap();
    const wire: { at: number; fn: () => void }[] = [];
    const LAG = 9; // frames each way (150 ms)
    let frame = 0;
    const lbM = mirror.ents.find((e) => e.role === "LB1")!;
    let firstMove = -1;
    let worst = 0;
    let jerk = 0;
    const wr = mirror.ents.find((e) => e.role === "WR1")!;
    let lastStep = 0;
    for (frame = 0; frame < 150 && !host.result; frame++) {
      for (const w of wire.splice(0)) (w.at <= frame ? w.fn() : wire.push(w));
      host.step();
      if (frame % 7 === 0) {
        const snap = JSON.parse(JSON.stringify(snapshotOf(host, "d", host.events.splice(0))));
        wire.push({ at: frame + LAG, fn: () => applySnapshot(mirror, snap) });
      }
      // The guest pushes the stick right at frame 30.
      if (frame === 30) {
        mirror.moveDef(1, 0);
        const inp = sent[sent.length - 1]!;
        wire.push({ at: frame + LAG, fn: () => acceptInput(host, "d", inp) });
      }
      const x0 = lbM.x;
      const w0 = wr.x * 0 + wr.y;
      mirror.step(1 / 60);
      if (frame >= 30 && firstMove < 0 && Math.abs(lbM.x - x0) > 0.01) firstMove = frame;
      if (frame > 60) worst = Math.max(worst, Math.abs(lbM.x - lbH.x));
      // A receiver running his route moves every single frame on the mirror, without jumps.
      if (frame > 40 && frame < 90) {
        const step = Math.abs(wr.y - w0);
        if (lastStep > 0.02) jerk = Math.max(jerk, step / lastStep);
        lastStep = step;
      }
    }
    // He moves on the very frame the stick does, not a round trip later.
    expect(firstMove).toBe(30);
    // And never drifts far from where the host has him.
    expect(worst).toBeLessThan(2.2);
    expect(lbM.x).toBeGreaterThan(lbH.x - 2.2);
    // No frame is more than about double the one before it (a stepwise mirror would stop and lurch).
    expect(jerk).toBeLessThan(2.5);
  });

  it("the mirror never plays the down itself: what its player does is sent, and the host only takes his side's actions", () => {
    const host = new PlaySim(opts());
    const sent: NetInput[] = [];
    const mirror = makeMirror(opts(), (i) => sent.push(i));
    const lb = host.ents.find((e) => e.role === "LB1")!;
    // The guest plays defense.
    mirror.control(lb.id);
    mirror.moveDef(1, 0.123456);
    mirror.snap(); // not his to do, but his screen can try
    expect(mirror.userDef).toBeNull();
    expect(mirror.phase).toBe("pre");
    expect(sent).toEqual([["control", lb.id], ["moveDef", 1, 0.12], ["snap"]]);
    const took = sent.map((i) => acceptInput(host, "d", JSON.parse(JSON.stringify(i))));
    expect(took).toEqual([true, true, false]);
    expect(host.userDef).toBe(lb.id);
    expect(host.phase).toBe("pre");
    // Junk is refused.
    expect(acceptInput(host, "d", ["moveDef", Number.NaN, 0])).toBe(false);
    expect(acceptInput(host, "d", ["throwTo", "x"])).toBe(false);
    expect(acceptInput(host, "o", ["lunge"])).toBe(false);
    // The host's own record has the guest's inputs as defense inputs, so the down still replays.
    expect(host.inputs.filter((i) => i[1] === "d").length).toBeGreaterThanOrEqual(2);
    const x0 = lb.x;
    host.snap();
    for (let i = 0; i < 40; i++) host.step();
    expect(lb.x).toBeGreaterThan(x0 + 1.5);
  });
});
