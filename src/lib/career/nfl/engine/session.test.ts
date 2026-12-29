import { readFileSync } from "node:fs";
import { DUELS } from "@/lib/rebuild/play/duel";
import { describe, expect, it, onTestFinished } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { callCode, callFor, DEF_LOOKS, PASS_PLAYS, RUN_PLAYS } from "@/lib/rebuild/play/design";
import { PlaySim, replayDown } from "@/lib/rebuild/play/sim";
import type { RebuildPack } from "@/lib/rebuild/pack";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import type { CareerPlayer, FootballPos, GameAsk, GameMode } from "../../contract";
import { autoDown, autoStep } from "./auto";
import { CareerDown } from "./down";
import { CareerSession } from "./session";
import { dropNight, heldScore } from "./night";
import { finishNight, keepSession, openSession } from "./open";
import { tables } from "./tables";

const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack;
const save = newSave(pack, 6, 0, 3);
const T = tables();

function player(pos: FootballPos, age = 24, starter = 0): CareerPlayer {
  const b = T[pos].starters[starter]!.build;
  return {
    id: "me-1", first: "Test", last: "Player", num: "7", town: "", origin: "", sport: "nfl", pos, age, body: b.body, ceil: b.ceil, now: T[pos].start(b, age), part: {}, points: 0, breaks: 0,
    look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "", color: "" }, beard: { style: "", color: "" }, shape: {}, tattoos: {} },
    gear: {}, badges: {}, loadouts: [[], []], loadout: 0, anims: {}, persona: { me: 0, loud: 0, brand: 0 }, wear: 10,
  };
}
function ask(pos: FootballPos, mode: GameMode, seed = 11, over: Partial<GameAsk> = {}): GameAsk {
  const side = (t: number) => ({ name: save.teams[t]!.nick, ab: save.teams[t]!.ab, c: "#111111", c2: "#eeeeee", ovr: 80, roster: rosterOf(save, t) });
  return { sport: "nfl", mode, level: "pro", seed, player: player(pos), us: side(6), them: side(20), home: true, role: { starter: true, share: 1 }, trust: 70, chem: 70, ...over };
}
/** Play a game with the scripted thumb. */
function play(a: GameAsk, skill = 0.7) {
  const s = new CareerSession(a);
  const thumb = makeRng(a.seed + 99);
  let n = 0;
  for (let b = s.next(); b && n < 400; b = s.next(), n++) s.done(autoDown(b.down, skill, thumb));
  return { s, r: s.result(), n };
}

describe("career football: one game as one player", () => {
  it("a full game: every position plays its snaps, the score and his line come from the league's own book", () => {
    for (const pos of ["QB", "RB", "WR", "CB"] as FootballPos[]) {
      const { s, r, n } = play(ask(pos, "full"));
      expect(s.over, pos).toBe(true);
      // His unit's snaps in a game: a few dozen.
      expect(n, pos).toBeGreaterThan(35);
      expect(n, pos).toBeLessThan(110);
      expect(r.mode).toBe("full");
      expect(r.score).toEqual(s.score);
      expect(r.won).toBe(r.score[0] > r.score[1]);
      expect(r.plays, pos).toBe(n);
      expect(r.stats["snaps"], pos).toBe(n);
      expect(r.grade, pos).toBeGreaterThan(25);
      expect(r.grade, pos).toBeLessThan(99);
      expect(r.growth.length, pos).toBeGreaterThan(1);
      expect(r.wear, pos).toBeGreaterThan(0);
      expect(r.wear, pos).toBeLessThanOrEqual(10);
      const book = s.game.result().players["me-1"];
      if (pos === "QB") {
        expect(r.stats["att"], pos).toBeGreaterThan(12);
        expect(r.stats["pyd"]).toBe(book?.py);
      }
      if (pos === "RB") expect(r.stats["car"], pos).toBeGreaterThan(5);
      if (pos === "WR") expect((r.stats["tgt"] ?? 0) + 0, pos).toBeGreaterThan(1);
      if (pos === "CB") expect(r.growth.some((g) => g.group === "cov"), pos).toBe(true);
    }
  }, 120_000);

  it("arcade moments: a receiver and a tight end always have a route or the ball", () => {
    for (const pos of ["WR", "TE"] as FootballPos[])
      for (const seed of [3, 8, 21, 34]) {
        const s = new CareerSession(ask(pos, "moments", seed));
        s.arcade = [0, 0];
        const thumb = makeRng(seed);
        for (let b = s.next(), i = 0; b && i < 60; b = s.next(), i++) {
          const { sim } = b.down;
          const me = sim.byId.get("me-1")!;
          const p = sim.o.play;
          expect(p.kind === "run" ? p.run?.carrier === me.role : !!(sim.routes as Record<string, unknown>)[me.role], `${pos} ${seed} ${p.name}`).toBe(true);
          s.done(autoDown(b.down, 0.7, thumb));
        }
      }
  }, 60_000);

  it("moments: four to six situations of up to three snaps, the rest simulated with him in the lineup", () => {
    for (const pos of ["QB", "WR", "CB"] as FootballPos[])
      for (const seed of [3, 8, 21]) {
        const { s, r, n } = play(ask(pos, "moments", seed));
        expect(s.over).toBe(true);
        expect(n, `${pos} ${seed}`).toBeGreaterThanOrEqual(4);
        expect(n, `${pos} ${seed}`).toBeLessThanOrEqual(18);
        // He was still on the field for the rest of it.
        expect(r.stats["snaps"], `${pos} ${seed}`).toBeGreaterThan(n + 15);
        expect(r.mode).toBe("moments");
      }
  }, 120_000);

  it("the other four positions (tight end, edge, linebacker, safety) play a game the same way", () => {
    for (const pos of ["TE", "EDGE", "LB", "S"] as FootballPos[]) {
      const { s, r, n } = play(ask(pos, "moments", 23));
      expect(s.over, pos).toBe(true);
      expect(n, pos).toBeGreaterThanOrEqual(4);
      expect(n, pos).toBeLessThanOrEqual(18);
      expect(r.grade, pos).toBeGreaterThan(25);
      expect(r.grade, pos).toBeLessThan(99);
      expect(r.stats["snaps"], pos).toBeGreaterThan(20);
      const groups = r.growth.map((g) => g.group);
      expect(groups, pos).toContain(pos === "TE" ? "rec" : "rund");
      expect(r.wear, pos).toBeGreaterThan(0);
    }
  });

  it("a coach's trust opens the line of scrimmage, for quarterbacks only", () => {
    const at = (pos: FootballPos, trust: number) => new CareerSession(ask(pos, "full", 11, { trust }));
    expect(at("QB", 20).tools).toEqual([]);
    expect(at("QB", 50).tools.sort()).toEqual(["audible", "flip"]);
    expect(at("QB", 90).tools).toHaveLength(5);
    expect(at("WR", 90).tools).toEqual([]);
    const s = at("QB", 90);
    const b = s.next()!;
    const was = b.down.sim.o.play.id;
    const to = s.checks()[0]!.play;
    expect(to.id).not.toBe(was);
    expect(b.down.sim.audible(callCode(callFor(to)))).toBe(true);
    s.done(autoDown(b.down, 0.7, makeRng(1)));
    // The defense remembers the play that was run, not the one the coach sent in.
    expect(s.history[0]).toBe(to.id);
  });

  it("a star's day looks like a star's day, not a cheat code", () => {
    let [cmp, att, pyd] = [0, 0, 0];
    const n = 6;
    for (let i = 0; i < n; i++) {
      const { r } = play(ask("QB", "full", 40 + i));
      cmp += r.stats["cmp"] ?? 0;
      att += r.stats["att"] ?? 0;
      pyd += r.stats["pyd"] ?? 0;
    }
    expect(cmp / att).toBeLessThan(0.84);
    expect(pyd / n).toBeLessThan(340);
    expect(pyd / n).toBeGreaterThan(170);
  });

  it("a backup plays his share of the drives and no more", () => {
    const full = play(ask("RB", "full", 5)).n;
    const part = play(ask("RB", "full", 5, { role: { starter: false, share: 0.3 } })).n;
    expect(part).toBeLessThan(full * 0.7);
    expect(part).toBeGreaterThan(0);
  }, 60_000);

  it("with the rotation on, a man sharing the job plays about his share, is told why he sat, and the game still finishes and repeats", () => {
    const go = (rotate: boolean, seed: number) => {
      const s = new CareerSession(ask("RB", "full", seed, { role: { starter: false, share: 0.5 }, trust: 50 }), rotate ? { rotate } : {});
      const r = makeRng(seed);
      let [snaps, sat, told] = [0, 0, 0];
      for (let b = s.next(), n = 0; b && n < 300; b = s.next(), n++) {
        snaps++;
        if (b.sat) {
          sat += b.sat.snaps;
          told += +(b.sat.why.length > 10);
          // The lines are the engine's own plays, in order, and the score never runs backwards.
          expect(b.sat.lines.length).toBeLessThanOrEqual(7);
          b.sat.lines.forEach((l, i, all) => expect(l.text.length > 0 && l.us + l.them >= (all[i - 1]?.us ?? 0) + (all[i - 1]?.them ?? 0)).toBe(true));
          expect(b.sat.relief?.name).toBeTruthy();
        }
        s.done(autoDown(b.down, 0.5, r));
      }
      return { snaps, sat, told, over: s.over, score: s.result().score };
    };
    let [on, out] = [0, 0];
    for (let g = 0; g < 6; g++) {
      const a = go(true, 40 + g);
      expect(a.over).toBe(true);
      expect(a.told).toBeGreaterThan(2);
      [on, out] = [on + a.snaps, out + a.sat];
    }
    expect(on / (on + out)).toBeGreaterThan(0.4);
    expect(on / (on + out)).toBeLessThan(0.62);
    expect(go(true, 40)).toEqual(go(true, 40));
    expect(go(false, 40).sat).toBe(0);
  }, 60_000);

  it("the same game twice is the same game", () => {
    const a = play(ask("WR", "full", 17)).r;
    const b = play(ask("WR", "full", 17)).r;
    expect(a).toEqual(b);
  }, 60_000);

  it("a trusted quarterback gets choices; an untrusted one gets the play sent in", () => {
    expect(new CareerSession(ask("QB", "full", 4, { trust: 10 })).next()?.options.length).toBe(1);
    expect(new CareerSession(ask("QB", "full", 4, { trust: 50 })).next()?.options.length).toBe(2);
    const s = new CareerSession(ask("QB", "full", 4, { trust: 90 }));
    const b = s.next()!;
    expect(b.options.length).toBe(3);
    s.choose(2);
    expect(b.down.sim.o.play.id).toBe(b.options[2]!.play.id);
  });

  it("goals are checked against his own line", () => {
    const r = play(ask("QB", "full", 9, { goals: [{ k: "att", v: 1, t: "Throw a pass" }, { k: "ptd", v: 30, t: "Thirty touchdowns" }] })).r;
    expect(r.goals).toEqual([true, false]);
  }, 60_000);
});

describe("career football: one down, graded on his own job", () => {
  const L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
  const down = (pos: FootballPos, id: string, k: number, play = PASS_PLAYS[k % PASS_PLAYS.length]!, chem = 60) => new CareerDown({ off: L(6), def: L(20), play, look: DEF_LOOKS[k % 4]!, los: 30, togo: 10, rng: makeRng(700 + k), me: id, pos, chem });

  it("a receiver's feet are his own: let go and he settles, unless route help is on", () => {
    const wr = L(6).WR[0]!;
    const after = (help: boolean) => {
      const d = new CareerDown({ off: L(6), def: L(20), play: PASS_PLAYS.find((p) => p.id === "curls")!, look: DEF_LOOKS[1]!, los: 30, togo: 10, rng: makeRng(701), me: wr.id, pos: "WR", chem: 60, help });
      d.sim.snap();
      const x0 = d.me.x;
      d.sim.moveMe(1, 0);
      for (let i = 0; i < 40; i++) d.sim.step();
      expect(d.me.x).toBeGreaterThan(x0 + 3);
      d.sim.moveMe(0, 0);
      const y0 = d.me.y;
      for (let i = 0; i < 40 && !d.sim.result; i++) d.sim.step();
      // Recorded like any other input: the down replays exactly.
      const again = replayDown(d.sim.o, JSON.parse(JSON.stringify(d.sim.inputs)), d.sim.tick);
      expect([again.byId.get(wr.id)!.x, again.byId.get(wr.id)!.y]).toEqual([d.me.x, d.me.y]);
      return d.me.y - y0;
    };
    expect(Math.abs(after(false))).toBeLessThan(1.5);
    expect(after(true)).toBeGreaterThan(2);
  });

  it("a receiver who works his route gets open more than one who runs straight, and mashing CUT doesn't help", () => {
    const wr = L(6).WR[0]!;
    const open = (how: "work" | "mash") => {
      let t = 0;
      for (let k = 0; k < 160; k++) {
        const d = down("WR", wr.id, k, PASS_PLAYS.find((p) => p.id === (k % 2 ? "curls" : "slants"))!, 0);
        const thumb = makeRng(k);
        for (let i = 0; i < 60 * 3 && !d.sim.result && (d.sim.phase === "live" || d.sim.phase === "pre"); i++) {
          if (how === "work") autoStep(d, 1, thumb);
          else if (d.sim.phase === "pre") (d.sim.moveMe(0, 1), d.sim.snap());
          else if (i % 32 === 0) (d.sim.moveMe(i % 64 ? 0.7 : -0.7, 0.7), d.sim.cut());
          d.sim.step();
          if (d.sim.t > 0.9 && d.sim.rings[wr.id] === 2) t += 1 / 60;
        }
      }
      return t;
    };
    expect(open("work")).toBeGreaterThan(open("mash") * 1.15);
  }, 60_000);

  it("nothing stops him at a cut: CUT pressed early, or a thumb crossing the middle, keeps his speed", () => {
    const wr = L(6).WR[0]!;
    for (const how of ["fake", "early", "cross", "turn"] as const) {
      const d = down("WR", wr.id, 4, PASS_PLAYS.find((p) => p.id === "slants")!, 0);
      d.sim.moveMe(0, 1);
      d.sim.snap();
      let slow = 1;
      for (let i = 0; i < 110; i++) {
        if (i === 60 && how !== "turn") d.sim.cut();
        if (i === 60 && how === "cross") d.sim.moveMe(0, 0);
        if (i === (how === "turn" ? 60 : 68) && how !== "fake") d.sim.moveMe(0.7, 0.7);
        d.sim.step();
        if (i >= 60 && d.sim.phase === "live") slow = Math.min(slow, Math.hypot(d.me.vx, d.me.vy) / d.me.top);
      }
      expect(slow, how).toBeGreaterThan(0.6);
      if (how !== "fake") expect(d.me.vx, how).toBeGreaterThan(2);
    }
  });

  it("he calls with a window and it comes his way most of the time", () => {
    const wr = L(6).WR[0]!;
    let [asked, came] = [0, 0];
    for (let k = 0; k < 200; k++) {
      const d = down("WR", wr.id, k, PASS_PLAYS[k % PASS_PLAYS.length]!, 50);
      if (!(d.sim.routes as Record<string, unknown>)[d.me.role]) continue;
      d.sim.moveMe(0, 1);
      d.sim.snap();
      let called = false;
      for (let i = 0; i < 1200 && !d.sim.result; i++) {
        if (d.sim.phase === "live" && d.sim.t > 1) d.sim.moveMe(d.me.x > 20 ? -0.8 : 0.8, 0.6);
        if (!called && d.sim.phase === "live" && d.sim.t > 1.1 && d.sim.rings[wr.id]! >= 1) called = d.sim.callBall();
        d.step();
      }
      if (called) (asked++, (came += d.report().extra["tgt"] ? 1 : 0));
    }
    expect(asked).toBeGreaterThan(40);
    expect(came / asked).toBeGreaterThan(0.8);
  }, 60_000);

  it("calling for it open gets him the ball; calling for it covered costs him", () => {
    const wr = L(6).WR[1]!;
    const run = (call: boolean) => {
      let [n, ear] = [0, 0];
      for (let k = 0; k < 160; k++) {
        const d = down("WR", wr.id, k, PASS_PLAYS[k % PASS_PLAYS.length]!, 40);
        d.sim.moveMe(0, 1);
        d.sim.snap();
        for (let i = 0; i < 1200 && !d.sim.result; i++) {
          if (call && d.sim.phase === "live" && d.sim.t > 0.8 && d.sim.rings[wr.id] === 2) d.sim.callBall();
          d.step();
        }
        const r = d.report();
        if (r.result.target === wr.id && r.result.kind !== "run") n++;
        ear += r.ear;
      }
      return { n, ear };
    };
    expect(run(true).n).toBeGreaterThan(run(false).n * 1.25);
    const d = down("WR", wr.id, 3, PASS_PLAYS[0]!, 40);
    d.sim.snap();
    for (let i = 0; i < 1200 && !d.sim.result; i++) {
      if (d.sim.rings[wr.id] === 0) d.sim.callBall();
      d.step();
    }
    if (d.sim.callAt > 0) expect(d.report().ear).toBeLessThan(3);
  }, 60_000);

  it("a block thrown on time beats standing there, and the run is better for it", () => {
    const go = (skill: number) => {
      let [score, yards] = [0, 0];
      for (let k = 0; k < 240; k++) {
        const play = RUN_PLAYS.filter((p) => p.run?.carrier === "RB")[k % 12]!;
        const d = down("WR", L(6).WR[k % 2]!.id, k, play);
        const thumb = makeRng(k);
        d.sim.snap();
        for (let i = 0; i < 1200 && !d.sim.result; i++) {
          if (skill >= 0) autoStep(d, skill, thumb);
          d.step();
        }
        score += d.report().score;
        yards += d.sim.result!.yards;
      }
      return { score: score / 240, yards: yards / 240 };
    };
    const [idle, sharp] = [go(-1), go(0.95)];
    expect(sharp.score).toBeGreaterThan(idle.score + 0.3);
    expect(sharp.yards).toBeGreaterThan(idle.yards);
  }, 60_000);

  it("a quarterback's thumb left on the stick doesn't steer the back he handed it to", () => {
    const backs = RUN_PLAYS.filter((p) => p.run?.carrier === "RB");
    const go = (dx: number, dy: number) => {
      const yards: number[] = [];
      let out = 0;
      for (let k = 0; k < 90; k++) {
        const d = down("QB", L(6).QB.id, k, backs[k % backs.length]!);
        d.sim.snap();
        for (let i = 0; i < 1500 && !d.sim.result; i++) {
          // (What the screen used to pass on: the stick as it was when he took the snap, and again as it moved.)
          if ((dx || dy) && d.sim.phase === "run" && i % 9 === 0) d.sim.steerDir(dx, dy);
          d.step();
        }
        yards.push(d.sim.result!.yards);
        out += +(d.sim.result!.note === "Out of bounds");
      }
      return { mean: yards.reduce((a, b) => a + b, 0) / yards.length, worst: Math.min(...yards), out };
    };
    const alone = go(0, 0);
    for (const [dx, dy] of [[0, -1], [1, 0], [-1, 0]] as const) {
      const r = go(dx, dy);
      expect(r.worst).toBeGreaterThan(-9);
      expect(r.mean).toBeGreaterThan(alone.mean - 2);
      expect(r.out).toBeLessThan(9);
    }
  }, 60_000);

  it("an edge rusher who reads his blocker gets home more than one who guesses, on runs too", () => {
    const edge = L(20).EDGE[0]!;
    const free = (right: boolean, run: boolean) => {
      let t = 0;
      const plays = run ? RUN_PLAYS : PASS_PLAYS;
      for (let k = 0; k < 120; k++) {
        const d = new CareerDown({ off: L(6), def: L(20), play: plays[k % plays.length]!, look: DEF_LOOKS[k % 3]!, los: 30, togo: 10, rng: makeRng(900 + k), me: edge.id, pos: "EDGE", chem: 60 });
        d.sim.snap();
        for (let i = 0; i < 150 && !d.sim.result; i++) {
          if (d.sim.lockedBy && i % 20 === 0) d.sim.rushMove(right ? d.sim.tellNow : (d.sim.tellNow + 1) % 3);
          d.step();
          if (d.sim.lockedBy) t += 1 / 60;
        }
      }
      return t;
    };
    expect(free(true, false)).toBeLessThan(free(false, false) * 0.8);
    expect(free(true, true)).toBeLessThan(free(false, true) * 0.8);
  }, 60_000);

  it("a quarterback's read on a run: keeping it when the end crashes beats keeping it when he stays home", () => {
    const qb = L(6).QB;
    const got = { right: [0, 0], wrong: [0, 0] };
    for (let k = 0; k < 500; k++) {
      const d = down("QB", qb.id, k, RUN_PLAYS[k % RUN_PLAYS.length]!);
      d.sim.snap();
      let how: "right" | "wrong" | null = null;
      for (let i = 0; i < 1200 && !d.sim.result; i++) {
        if (d.sim.canKeep && d.sim.t > 0.5) d.sim.keep();
        for (const e of d.sim.events.splice(0)) if (e.startsWith("read:")) how = e.slice(5) as "right" | "wrong";
        d.step();
      }
      if (how) (got[how][0]!++, (got[how][1]! += d.sim.result!.yards));
    }
    expect(got.right[0]).toBeGreaterThan(20);
    expect(got.wrong[0]).toBeGreaterThan(20);
    expect(got.right[1]! / got.right[0]!).toBeGreaterThan(got.wrong[1]! / got.wrong[0]! + 1.5);
  }, 60_000);

  it("with route help on, a cut pressed on time wins more breaks than no cut at all", () => {
    const wr = L(6).WR[0]!;
    const run = (skill: number) => {
      let open = 0;
      for (let k = 0; k < 120; k++) {
        const d = new CareerDown({ off: L(6), def: L(20), play: PASS_PLAYS.find((p) => p.id === (k % 2 ? "curls" : "slants"))!, look: DEF_LOOKS[k % 4]!, los: 30, togo: 10, rng: makeRng(700 + k), me: wr.id, pos: "WR", chem: 0, help: true });
        const thumb = makeRng(k);
        d.sim.snap();
        // Seconds his ring is green once he has made his break.
        for (let i = 0; i < 60 * 4 && !d.sim.result && d.sim.phase === "live"; i++) {
          const nb = d.sim.nextBreak();
          if (nb && nb.eta < 0.12 && nb.eta > 0.08 && thumb.next() < skill) d.sim.cut();
          d.sim.step();
          if (d.sim.t > 1 && d.sim.rings[wr.id] === 2) open += 1 / 60;
        }
      }
      return open / 120;
    };
    expect(run(1)).toBeGreaterThan(run(0) * 1.15);
  }, 60_000);

  it("the quarterback looks for a receiver he trusts", () => {
    const wr = L(6).WR[1]!;
    const tgt = (chem: number) => {
      let n = 0;
      for (let k = 0; k < 160; k++) {
        const d = down("WR", wr.id, k, PASS_PLAYS[k % PASS_PLAYS.length]!, chem);
        const r = autoDown(d, 0.6, makeRng(k)).result;
        if (r.target === wr.id && r.kind !== "run") n++;
      }
      return n;
    };
    expect(tgt(95)).toBeGreaterThan(tgt(10) * 1.3);
  }, 60_000);

  it("the grade is about him: a sack with no time is not on the quarterback, a throw into coverage is", () => {
    const qb = L(6).QB;
    let quick = 0;
    let slow = 0;
    let picks = 0;
    for (let k = 0; k < 300 && (quick < 3 || picks < 3); k++) {
      const d = down("QB", qb.id, k);
      const rep = autoDown(d, 0.6, makeRng(k));
      if (rep.result.kind === "sack") {
        if (d.sim.t <= 3.6) (quick++, expect(rep.score).toBe(0));
        else (slow++, expect(rep.score).toBeLessThan(0));
      }
      if (rep.result.kind === "int") (picks++, expect(rep.score).toBeLessThan(-1));
      if (rep.result.kind === "pass") expect(rep.score).toBeGreaterThan(-0.5);
      expect(rep.line.length).toBeGreaterThan(3);
    }
    expect(quick + slow).toBeGreaterThan(0);
  }, 60_000);

  it("nothing changes for a game that isn't a career game", () => {
    const o = () => ({ off: L(6), def: L(20), play: PASS_PLAYS[3]!, look: DEF_LOOKS[1]!, los: 30, rng: makeRng(5) });
    const a = new PlaySim(o());
    expect(a.userOff).toBeNull();
  });

  it("a takeover waits for his tap with the arcade rules, comes on for the down that is up, and by itself late in the game", () => {
    const b = T.WR.starters[0]!.build;
    const p = { ...player("WR"), now: b.ceil, pie: b.pie, sig: T.WR.pies.skill[0]!.main.id } as CareerPlayer;
    const s = new CareerSession(ask("WR", "full", 11, { player: p }));
    s.arcade = [0, 0];
    expect(s.takeOver()).toBe(false);
    const first = s.next()!;
    expect(first.ready).toBe(false);
    expect(s.takeOver()).toBe(false);
    s.heat = 1;
    const thumb = makeRng(5);
    s.done(autoDown(first.down, 0.7, thumb));
    // Full: it stays his, down after down.
    for (let k = 0; k < 2; k++) {
      const w = s.next()!;
      expect([w.ready, w.hot, w.heat], `down ${k}`).toEqual([true, false, 1]);
      s.done(autoDown(w.down, 0.7, thumb));
    }
    const was = s.next()!;
    expect(s.takeOver()).toBe(true);
    const now = s.next()!;
    expect([now.ready, now.hot, now.lit, now.hotLeft]).toEqual([false, true, true, s.lasts]);
    expect(now.down).not.toBe(was.down);
    expect([now.down.sim.o.play.id, now.down.sim.o.look, now.q]).toEqual([was.down.sim.o.play.id, was.down.sim.o.look, was.q]);
    expect(s.takeOver()).toBe(false);
    s.done(autoDown(now.down, 0.7, thumb));
    expect(s.hotLeft).toBe(s.lasts - 1);
    // Never tapped again: it comes on by itself in the last quarter (a receiver has few downs left by then).
    [s.heat, s.hotLeft] = [1, 0];
    let on = 0;
    for (let w = s.next(), n = 0; w && n < 200; w = s.next(), n++) {
      if (w.lit) on = w.q.q >= 4 && w.q.clock <= 900 ? 1 : -1;
      if (on) break;
      s.done(autoDown(w.down, 0.7, thumb));
    }
    expect(on).toBe(1);
  }, 60_000);

  it("a receiver's full takeover is not lost because he had no down late: ten games, never tapped", () => {
    const b = T.WR.starters[0]!.build;
    const p = { ...player("WR"), now: b.ceil, pie: b.pie, sig: T.WR.pies.skill[0]!.main.id } as CareerPlayer;
    let lost = 0;
    for (let g = 0; g < 10; g++) {
      const s = new CareerSession(ask("WR", "full", 100 + g, { player: p })), thumb = makeRng(g + 1);
      s.arcade = [0, 0];
      let on = false;
      for (let w = s.next(); w && !on; w = s.next()) {
        if (w.q.q < 4) s.heat = 1;
        on = w.lit;
        s.done(autoDown(w.down, 0.7, thumb));
      }
      if (!on) lost++;
    }
    expect(lost).toBe(0);
  }, 60_000);

  it("what a receiver and a corner win in the one-on-one counts for them, and losing at the line never does", () => {
    // (Off for everybody since Dec 26, 2026; its own rules are still held to.)
    DUELS.on = true;
    onTestFinished(() => void (DUELS.on = false));
    for (const [pos, wins] of [["WR", ["cut:perfect", "shook"]], ["CB", ["jumped.route", "jam"]]] as const) {
      const s = new CareerSession(ask(pos, "full", 21)), thumb = makeRng(3), got: Record<string, number> = {};
      s.arcade = [0, 0];
      for (let w = s.next(); w; w = s.next()) {
        const r = autoDown(w.down, 0.9, thumb);
        for (const k of wins) got[k] = (got[k] ?? 0) + (r.feats[k] ?? 0);
        s.done(r);
      }
      for (const k of wins) expect(got[k], `${pos} ${k}`).toBeGreaterThan(0);
      // (In parts: a game of it is worth a few of the old ones, not a dozen.)
      expect(got[wins[1]]).toBeLessThan(5);
    }
  }, 60_000);

  it("a quarterback who picked another play before he taps his takeover keeps the play he picked", () => {
    const b = T.QB.starters[0]!.build;
    const s = new CareerSession(ask("QB", "full", 11, { trust: 90, player: { ...player("QB"), now: b.ceil, pie: b.pie, sig: T.QB.pies.skill[0]!.main.id } as CareerPlayer }));
    s.arcade = [0, 0];
    s.heat = 1;
    const was = s.next()!;
    const at = was.options.findIndex((o) => o.play.id !== was.down.sim.o.play.id);
    expect(at).toBeGreaterThan(0);
    s.choose(at);
    const [picked, list] = [was.options[at]!.play.id, was.options.map((o) => o.play.id)];
    expect(s.takeOver()).toBe(true);
    const now = s.next()!;
    expect(now.down.sim.o.play.id).toBe(picked);
    expect(now.options.map((o) => o.play.id)).toEqual(list);
    // And he can still change his mind, with it on.
    s.choose(0);
    expect([s.next()!.down.sim.o.play.id, s.next()!.hot]).toEqual([list[0], true]);
  });

  it("two takeovers take turns on one meter, the first one first", () => {
    const b = T.WR.starters[0]!.build;
    const [first, second] = [T.WR.pies.skill[0]!.main.id, T.WR.pies.skill[2]!.main.id];
    const s = new CareerSession(ask("WR", "full", 11, { player: { ...player("WR"), now: b.ceil, open: true, pie: { ...b.pie!, open: true, main: first, also: second } } as CareerPlayer }));
    s.arcade = [0, 0];
    const seen: string[] = [];
    const thumb = makeRng(5);
    for (let n = 0; n < 60 && seen.length < 3; n++) {
      s.heat = s.hotLeft ? s.heat : 1;
      if (!s.next()) break;
      if (s.takeOver()) seen.push(s.sig!.id);
      s.done(autoDown(s.next()!.down, 0.7, thumb));
    }
    expect(seen).toEqual([first, second, first]);
  }, 60_000);
});

describe("career football: what the game tells the story", () => {
  it("a quarterback: whom he threw to and what was caught, and the target; nothing without the arcade", () => {
    const a = ask("QB", "full", 21, { aim: { stat: "pyd", min: 1 } });
    expect(play(a).r.story).toBeUndefined();
    const s = new CareerSession(a);
    s.arcade = [0, 0];
    const thumb = makeRng(a.seed + 99);
    const thrown = new Map<string, number>();
    let caught = 0;
    for (let b = s.next(), n = 0; b && n < 400; b = s.next(), n++) {
      const rep = autoDown(b.down, 0.7, thumb);
      const r = rep.result;
      if ((r.kind === "pass" || r.kind === "inc" || r.kind === "int") && r.target && r.target !== "me-1") {
        thrown.set(r.target, (thrown.get(r.target) ?? 0) + 1);
        if (r.kind === "pass") caught++;
      }
      s.done(rep);
    }
    const story = s.result().story!;
    expect(story.threw!.length).toBeGreaterThan(0);
    expect(story.threw!.reduce((t, x) => t + x.caught, 0)).toBe(caught);
    expect(story.threw!.reduce((t, x) => t + x.passes, 0)).toBe([...thrown.values()].reduce((t, x) => t + x, 0));
    expect(story.threw!.every((x) => x.name)).toBe(true);
    expect(story.aim).toBe(true);
  });
});

describe("career football: a game left in the middle", () => {
  const kept = new Map<string, string>();
  globalThis.localStorage ??= { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) } as Storage;

  it("goes on exactly where it was, for every position, and ends as the one never left", () => {
    for (const pos of ["QB", "RB", "WR", "CB", "EDGE"] as FootballPos[])
      for (const arcade of [false, true]) {
        const a = ask(pos, "full", 7);
        const o = { arcade, rotate: arcade };
        const run = (leaveAt: number) => {
          dropNight();
          let s = openSession(a, o);
          let n = 0;
          for (let b = s.next(); b && n < 400; b = s.next(), n++) {
            if (b.lit === undefined) throw new Error("no beat");
            if (arcade && n % 9 === 4 && s.takeOver()) b = s.next()!;
            if (arcade && pos === "QB" && n % 5 === 2) s.choose(b.options.length - 1);
            // (The thumb's draws depend on the down alone, so both runs play it the same.)
            s.done(autoDown(s.next()!.down, 0.7, makeRng(a.seed + 99 + n)));
            keepSession(a, o, s);
            if (n === leaveAt) s = openSession(a, o);
          }
          return { r: s.result(), score: s.score, n, downs: s.downs.length };
        };
        const whole = run(-1);
        for (const at of [3, Math.floor(whole.n * 0.6)]) expect(run(at), `${pos} ${arcade} ${at}`).toEqual(whole);
      }
  }, 600_000);

  it("a down that is over and not yet booked is not played again, and Sim it finishes from the score as it stands", () => {
    const a = ask("WR", "full", 9);
    const o = { arcade: true, rotate: true };
    dropNight();
    const s = openSession(a, o);
    const thumb = makeRng(5);
    for (let i = 0; i < 20; i++) s.done(autoDown(s.next()!.down, 0.7, thumb));
    const report = autoDown(s.next()!.down, 0.7, thumb);
    keepSession(a, o, s, s.keptDown(report));
    const back = openSession(a, o);
    s.done(report);
    expect(back.downs.length).toBe(21);
    expect([back.score, back.game.q, back.game.clock, back.result().stats]).toEqual([s.score, s.game.q, s.game.clock, s.result().stats]);
    const done = finishNight(a)!;
    expect(done.result.score[0]).toBeGreaterThanOrEqual(s.score[0]);
    expect(done.result.score[1]).toBeGreaterThanOrEqual(s.score[1]);
    expect(heldScore(a)).toBeNull();
  }, 120_000);
});
