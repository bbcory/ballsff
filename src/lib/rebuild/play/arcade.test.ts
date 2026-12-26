import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { makeRng } from "../../games/rng";
import { autoDepth, lineupFrom, type Lineup } from "../depth";
import type { RebuildPack } from "../pack";
import { newSave, rosterOf } from "../season";
import type { AttrKey, Player } from "../types";
import { pickOffPlay } from "./ai";
import { BEATS, bookHeat, cleanHeat, cpuFires, graceFor, hearLag, HOST_LATE_MOST, heatAfter, newLag, nextLate, SHAPE, startOf } from "./arcade";
import { DEF_LOOKS, PASS_PLAYS, RUN_PLAYS } from "./design";
import { applyDown, applyFourth, applyTryKick, cleanRules, DEFAULT_RULES, matchOutcome, newMatch, TRY_AT, tryOptions } from "./match";
import { acceptInput, applySnapshot, hostView, makeMirror, pingFor, pingSnap, snapshotOf, STICK_EVERY, stickOut, type NetInput } from "./net";
import { botStep, PlaySim, replayDown, type PlayOptions, type PlayResult } from "./sim";
import { defenseThumb, offenseThumb, theirOffense, use, type Thumb } from "./thumbs";

const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack, 6, 0, 3);
const teams = Array.from({ length: 32 }, (_, t) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t)));
const spot = (k: number, arcade: PlayOptions["arcade"] | null = { o: 0, d: 0 }, more: Partial<PlayOptions> = {}): PlayOptions => {
  const r = makeRng(k * 31 + 7);
  const [down, togo, los] = [1 + r.int(3), 2 + r.int(9), 15 + r.int(60)];
  return { off: teams[k % 32]!, def: teams[(k * 7 + 5) % 32]!, play: pickOffPlay(down, togo, los, r), look: DEF_LOOKS[r.int(4)]!, los, rng: makeRng(k), ...(arcade ? { arcade } : {}), ...more };
};
const offense = (k: number, thumb: Thumb, o = spot(k)) => {
  const s = new PlaySim(o);
  const r = makeRng(k + 5e5);
  s.snap();
  for (let i = 0; i < 1500 && !s.result; i++) (offenseThumb(s, thumb, r), s.step());
  return s;
};
const defense = (k: number, thumb: Thumb, role = "LB1", o = spot(k)) => {
  const s = new PlaySim(o);
  const r = makeRng(k + 7e5);
  s.control(s.at("d", role).id);
  s.snap();
  let [press, was] = [0, ""];
  for (let i = 0; i < 1500 && !s.result; i++) {
    const u = use(s, "d");
    if (u === "press" && was !== "press") press++;
    was = u;
    theirOffense(s);
    defenseThumb(s, thumb, r);
    s.step();
  }
  return { s, press };
};
const yards = (r: PlayResult | null) => (r && ["run", "pass", "sack"].includes(r.kind) ? r.yards : r?.kind === "int" || r?.kind === "fum" ? -30 : 0);
const mean = (n: number, f: (k: number) => number) => Array.from({ length: n }, (_, k) => f(k)).reduce((a, b) => a + b, 0) / n;

describe("arcade football is off unless it's asked for", () => {
  it("off: none of the new presses do anything, nothing new is reported, no new dice are rolled", () => {
    for (let k = 0; k < 40; k++) {
      const run = (press: boolean) => {
        const s = new PlaySim(spot(k, null));
        s.control(s.at("d", "LB1").id);
        s.snap();
        for (let i = 0; i < 1500 && !s.result; i++) {
          botStep(s);
          if (press) for (const f of [() => s.hurdle(), () => s.wrap(), () => s.dodge(), () => s.igniteO(), () => s.igniteD(), () => s.jumpRoute(), () => s.rushMove(0)]) expect(f()).toBe(false);
          s.step();
        }
        return s;
      };
      const [a, b] = [run(false), run(true)];
      expect(b.result).toEqual(a.result);
      expect(b.ents.map((e) => [e.x, e.y])).toEqual(a.ents.map((e) => [e.x, e.y]));
      expect(a.result).not.toHaveProperty("heat");
      expect([a.duel, a.cue, a.rusher, a.canJump]).toEqual([null, null, null, false]);
    }
  });
  it("online: not there in a ranked game, refused by name, and there for both phones when a match has it", () => {
    expect(DEFAULT_RULES).not.toHaveProperty("arcade");
    expect(newMatch(5)).not.toHaveProperty("heat");
    expect(cleanRules({ arcade: "yes" })).toEqual(DEFAULT_RULES);
    const m = newMatch(5, { ...DEFAULT_RULES, arcade: true });
    expect(m.heat).toEqual([0, 0]);
    const s = new PlaySim(spot(1, null));
    s.snap();
    for (const a of ["hurdle", "dodge", "igniteO", "look"]) expect(acceptInput(s, "o", [a])).toBe(false);
    for (const a of ["wrap", "igniteD", "rushMove", "jump"]) expect(acceptInput(s, "d", [a, 0])).toBe(false);
    expect(s.inputs).toHaveLength(1);
    expect(snapshotOf(s, "o", [])).not.toHaveProperty("ar");
  });
});

describe("arcade football: a down", () => {
  it("plays back to exactly the same result from its inputs, on both sides, with fires", () => {
    for (let k = 0; k < 60; k++) {
      const arcade = { o: k % 3 ? 0.4 : 1, d: k % 4 ? 0.2 : 1, ...(k % 5 === 0 ? { fireD: true } : {}) };
      const o = () => spot(k, arcade);
      const a = new PlaySim(o());
      const r = makeRng(k);
      if (k % 2) a.control(a.at("d", ["LB1", "CB1", "DL3"][k % 3]!).id);
      if (k % 3 === 0) a.igniteO();
      a.snap();
      for (let i = 0; i < 1500 && !a.result; i++) (k % 2 ? (theirOffense(a), defenseThumb(a, 0.6, r)) : offenseThumb(a, 0.6, r), a.step());
      const b = replayDown(o(), a.inputs);
      expect(b.result).toEqual(a.result);
      expect(b.result?.heat).toBeDefined();
      expect(b.t).toBe(a.t);
    }
  });

  it("every way a tackler can come has one answer, and it's the one on the button", () => {
    for (const how of ["low", "square", "side"] as const) {
      const best = (["juke", "spin", "power", "hurdle"] as const).filter((m) => BEATS[m][how] === 2);
      expect(best).toEqual([SHAPE[how].move]);
    }
    // Spin is never wrong and never the best.
    expect(Object.values(BEATS.spin).every((x) => x === 1)).toBe(true);
  });

  /** One tackler shown `how`, one press `at` seconds before he gets there: how often the runner gets by. */
  const meet = (move: "juke" | "spin" | "truck" | "hurdle" | null, how: "low" | "square" | "side", at: number, n = 260, off?: (l: Lineup) => Lineup) => {
    let [got, all] = [0, 0];
    for (let k = 0; all < n && k < n * 12; k++) {
      const o = spot(k, { o: 0, d: 0 }, { play: RUN_PLAYS[k % 8]! });
      const s = new PlaySim(off ? { ...o, off: off(o.off) } : o);
      s.snap();
      let who = "";
      for (let i = 0; i < 1200 && !s.result; i++) {
        const d = s.duel;
        if (!who && d && d.how === how && d.eta <= at) {
          who = d.id;
          if (move === "juke") s.juke(1);
          else if (move) s[move]();
        }
        s.step();
        if (who && (s.byId.get(who)!.stun > 0 || s.result)) break;
      }
      if (!who || (!s.result && s.byId.get(who)!.stun <= 0) || (s.result && s.result.by !== who)) continue;
      all++;
      got += +!s.result;
    }
    return got / all;
  };
  it("the right move beats the tackler, timing matters, and the wrong one is worse than nothing", () => {
    const [right, early, help, wrong, none] = [meet("hurdle", "low", 0.12), meet("hurdle", "low", 0.32), meet("spin", "low", 0.12), meet("truck", "low", 0.12), meet(null, "low", 0.12)];
    expect(right).toBeGreaterThan(early + 0.08);
    expect(early).toBeGreaterThan(help);
    expect(help).toBeGreaterThan(none + 0.05);
    expect(wrong).toBeLessThanOrEqual(none + 0.03);
    expect(right).toBeLessThan(0.93);
    expect(meet("juke", "square", 0.12)).toBeGreaterThan(meet("hurdle", "square", 0.12) + 0.3);
    expect(meet("truck", "side", 0.12)).toBeGreaterThan(meet("juke", "side", 0.12) + 0.3);
  }, 60_000);
  it("ratings still matter: the same press is worth more to a better runner", () => {
    const back = (to: number) => (l: Lineup): Lineup => ({ ...l, RB: l.RB.map((p: Player) => ({ ...p, a: { ...p.a, ...Object.fromEntries((["elu", "agi", "pow", "str", "acc", "yac"] as AttrKey[]).map((x) => [x, to])) } })) });
    expect(meet("juke", "square", 0.12, 260, back(96))).toBeGreaterThan(meet("juke", "square", 0.12, 260, back(62)) + 0.12);
  }, 60_000);

  it("a dodge buys the quarterback time: a press as the rusher arrives works, an early one and a second one much less", () => {
    /** Still standing 0.6 s (time to look and throw) after the first free rusher was `when` seconds away. */
    const stands = (when: number, press: boolean, before = false) => {
      let [up, all] = [0, 0];
      for (let k = 0; k < 220; k++) {
        const s = new PlaySim(spot(k, { o: 0, d: 0 }, { play: PASS_PLAYS[k % 6]!, look: "blitz" }));
        s.snap();
        if (before) s.dodge();
        let at = -1;
        for (let i = 0; i < 400 && !s.result && (at < 0 || s.t < at + 0.6); i++) {
          if (at < 0 && s.rusher && s.rusher.eta <= when) {
            at = s.t;
            if (press) s.dodge();
          }
          s.step();
        }
        if (at < 0) continue;
        all++;
        up += +!s.result;
      }
      return up / all;
    };
    const [none, timed, early, second] = [stands(0.12, false), stands(0.12, true), stands(0.5, true), stands(0.12, true, true)];
    expect(timed).toBeGreaterThan(none + 0.3);
    expect(timed).toBeGreaterThan(early + 0.1);
    expect(timed).toBeGreaterThan(second + 0.15);
  }, 60_000);

  it("on offense a good thumb gains more than a lazy one, and no mashed button beats playing it well", () => {
    const n = 500;
    const y = (t: Thumb) => mean(n, (k) => yards(offense(k, t).result));
    const [good, lazy] = [y(0.9), y("lazy")];
    expect(good).toBeGreaterThan(lazy + 0.8);
    for (const t of ["spam:juke", "spam:spin", "spam:power", "spam:hurdle", "spam:dodge", "spam:all"] as Thumb[]) expect(y(t), String(t)).toBeLessThan(good - 0.3);
  }, 120_000);
  it("on defense a good thumb gives up less than a lazy one, no mashed button beats it, and there is something to do on nearly every down", () => {
    const n = 500;
    const y = (t: Thumb) => mean(n, (k) => yards(defense(k, t).s.result));
    const [good, lazy] = [y(0.9), y("lazy")];
    expect(good).toBeLessThan(lazy - 0.5);
    for (const t of ["spam:hit", "spam:wrap", "spam:jump", "spam:pick", "spam:swat", "spam:all"] as Thumb[]) expect(y(t), String(t)).toBeGreaterThan(good + 0.3);
    expect(mean(n, (k) => +(defense(k, 0.5).press === 0))).toBeLessThan(0.1);
  }, 120_000);
  it("the passing game is untouched: every throw to a green man ends just as it does without the option", () => {
    const thrown = (arcade: PlayOptions["arcade"] | null) => Array.from({ length: 300 }, (_, k) => {
      const s = new PlaySim(spot(k, arcade, { play: PASS_PLAYS[k % PASS_PLAYS.length]! }));
      s.snap();
      let green = false;
      for (let i = 0; i < 900 && !s.result && s.phase !== "run"; i++) {
        botStep(s);
        green ||= s.catchIsOpen;
        s.step();
      }
      return [green, s.phase === "run" ? "caught" : s.result?.kind, s.ball.held, s.t];
    });
    const now = thrown(null);
    expect(now.filter((x) => x[0]).length).toBeGreaterThan(80);
    expect(thrown({ o: 0, d: 0 })).toEqual(now);
  }, 60_000);
});

describe("arcade football: the meter", () => {
  const R = (kind: PlayResult["kind"], yards: number, more: Partial<PlayResult> = {}): PlayResult => ({ kind, yards, air: 0, td: false, note: "", ...more });
  it("fills by making plays, drains on a turnover, and stays between 0 and 1", () => {
    expect(heatAfter({ o: 0.2, d: 0.2 }, R("run", 22)).o).toBeGreaterThan(0.2);
    expect(heatAfter({ o: 0.2, d: 0.2 }, R("sack", -7)).d).toBeGreaterThan(0.2);
    expect(heatAfter({ o: 0.2, d: 0.9 }, R("int", 0))).toEqual({ o: 0, d: 1 });
    expect(heatAfter({ o: 0.2, d: 0.2 }, R("run", 3))).toEqual({ o: 0.2, d: 0.2 });
    expect(cleanHeat(["x", 7])).toEqual([0, 1]);
    expect(cleanHeat(undefined)).toEqual([0, 0]);
  });
  it("only a full one lights, once a down, and it's spent", () => {
    const s = new PlaySim(spot(3, { o: 0.95, d: 1 }));
    expect(s.igniteO()).toBe(false);
    expect(s.igniteD()).toBe(true);
    expect(s.igniteD()).toBe(false);
    expect([s.lit.d, s.heat.d]).toEqual([true, 0]);
  });
  it("the computer spends its own on the downs that matter, never the person's", () => {
    expect(cpuFires(1, 1, 40)).toBe(false);
    expect(cpuFires(1, 3, 40)).toBe(true);
    expect(cpuFires(0.9, 3, 90)).toBe(false);
    expect(startOf([1, 1], 0, 1, 3, 40)).toEqual({ o: 1, d: 1, fireD: true });
    expect(startOf([1, 1], 1, null, 3, 90)).toEqual({ o: 1, d: 1 });
    expect(bookHeat(1, { o: 0.3, d: 0.6 }, [0, 0])).toEqual([0.6, 0.3]);
  });
  it("being on fire helps, without deciding the down", () => {
    const y = (fire: object) => mean(500, (k) => yards(offense(k, 0.5, spot(k, { o: 0, d: 0, ...fire })).result));
    const [cold, hot, theirs] = [y({}), y({ fireO: true }), y({ fireD: true })];
    expect(hot).toBeGreaterThan(cold + 0.3);
    expect(hot).toBeLessThan(cold + 5);
    expect(theirs).toBeLessThan(cold);
  }, 60_000);
});

describe("arcade football online", () => {
  it("the watching phone is told what it has to read, and only its own side's", () => {
    let [duels, cues, locks, meets] = [0, 0, 0, 0];
    for (let k = 0; k < 40; k++) {
      const host = new PlaySim(spot(k));
      host.control(host.at("d", k % 2 ? "LB1" : "DL3").id);
      const sent: NetInput[] = [];
      const off = makeMirror(spot(k), (i) => sent.push(i));
      const def = makeMirror(spot(k), (i) => sent.push(i));
      host.snap();
      const r = makeRng(k);
      for (let i = 0; i < 1500 && !host.result; i++) {
        theirOffense(host);
        defenseThumb(host, 0.5, r);
        host.step();
        if (i % 7) continue;
        applySnapshot(off, JSON.parse(JSON.stringify(snapshotOf(host, "o", []))));
        applySnapshot(def, JSON.parse(JSON.stringify(snapshotOf(host, "d", []))));
        expect(off.duel?.id).toBe(host.duel?.id);
        expect(off.cue).toBeNull();
        // The defense is told when its own man is next to meet the runner (his cue shows then), never how anybody else is coming.
        expect(def.duel?.id).toBe(host.duel?.id === host.userDef ? host.userDef : undefined);
        meets += +!!(def.duel && def.cue);
        expect(def.cue).toBe(host.cue);
        expect(def.lockedBy?.id).toBe(host.lockedBy?.id);
        expect(Math.abs(def.heat.d - host.heat.d)).toBeLessThan(0.006);
        duels += +!!off.duel;
        cues += +!!def.cue;
        locks += +!!def.lockedBy;
      }
      off.hurdle();
      def.wrap();
      expect(sent.map((x) => x[0])).toEqual(["hurdle", "wrap"]);
    }
    expect(Math.min(duels, cues, locks, meets)).toBeGreaterThan(0);
  });
  it("both phones book the same meters from the same result", () => {
    const s = offense(11, 0.9);
    const a = newMatch(5, { ...DEFAULT_RULES, arcade: true });
    const b = structuredClone(a);
    applyDown(a, s.result!);
    applyDown(b, JSON.parse(JSON.stringify(s.result)) as PlayResult);
    expect(a).toEqual(b);
  });
});

describe("arcade football online: one or two after a touchdown", () => {
  const R = (kind: PlayResult["kind"], yards: number, extra: Partial<PlayResult> = {}): PlayResult => ({ kind, yards, air: 0, td: false, note: "", ...extra });
  const scored = (arcade = true) => {
    const m = newMatch(8, { ...DEFAULT_RULES, ...(arcade ? { arcade: true as const } : {}) });
    applyDown(m, R("run", 75, { td: true }), "dive");
    return m;
  };
  it("a touchdown is still 7, and no try, without the option", () => {
    const m = scored(false);
    expect([m.score, m.poss, m.tryFor, m.drive]).toEqual([[7, 0], 1, undefined, 1]);
    expect(tryOptions(m)).toEqual({});
    expect(applyTryKick(structuredClone(m))).toEqual(m);
  });
  it("6, then the kick makes 7 and the other side gets the ball", () => {
    const m = scored();
    expect([m.score, m.poss, m.tryFor, m.yl, m.togo, m.drive]).toEqual([[6, 0], 0, true, TRY_AT, 100 - TRY_AT, 0]);
    applyTryKick(m);
    expect([m.score, m.poss, m.yl, m.down, m.drive, "tryFor" in m]).toEqual([[7, 0], 1, 25, 1, 1, false]);
  });
  it("6, then one down: 2 for a score, nothing for a stop or a turnover, 2 to the defense if it goes all the way back", () => {
    const after = (r: PlayResult) => applyDown(scored(), r, "slants");
    for (const [r, score] of [
      [R("pass", 5, { td: true }), [8, 0]],
      [R("run", 4), [6, 0]],
      [R("inc", 0), [6, 0]],
      [R("sack", -7), [6, 0]],
      [R("int", 0, { air: 5, ret: 20 }), [6, 0]],
      [R("fum", 2), [6, 0]],
      [R("int", 0, { air: 3, ret: 97, defTd: true }), [6, 2]],
    ] as const) {
      const m = after(r);
      expect([m.score, m.poss, m.yl, m.drive, "tryFor" in m, m.snap]).toEqual([score, 1, 25, 1, false, 2]);
      expect(after(JSON.parse(JSON.stringify(r)) as PlayResult)).toEqual(m);
    }
  });
  it("no try when the touchdown already won it on the last drive; there is one when it only ties or trails", () => {
    const last = (them: number) => {
      const m = newMatch(8, { ...DEFAULT_RULES, drives: 1, arcade: true });
      m.down = 4;
      applyFourth(m, "punt");
      m.score[0] = them;
      applyDown(m, R("pass", 90, { td: true }));
      return m;
    };
    expect([last(0).over, last(0).tryFor]).toEqual([true, undefined]);
    expect(matchOutcome(last(0))).toBe(0);
    for (const them of [6, 7]) expect([last(them).over, last(them).tryFor]).toEqual([false, true]);
    expect(applyTryKick(last(6)).over).toBe(true);
    expect(matchOutcome(applyDown(last(7), R("run", 5, { td: true })))).toBe(0);
  });
  it("the defense is dug in on a try, and changing the play at the line doesn't shake it", () => {
    const s = new PlaySim(spot(3, undefined, tryOptions(scored())));
    expect(s.keyed).toBe(1);
    s.audible(PASS_PLAYS[4]!.id);
    expect(s.keyed).toBe(1);
    expect(new PlaySim(spot(3)).keyed).toBe(0);
  });
});

describe("arcade football: person against person", () => {
  /** A run where a person's linebacker is about to meet the runner, frozen `eta` seconds before. */
  const facing = (eta: number, grace = 0) => {
    for (let k = 0; k < 400; k++) {
      const s = new PlaySim(spot(k, { o: 0, d: 0, grace }, { play: RUN_PLAYS[k % 8]! }));
      const me = s.at("d", "LB1");
      s.control(me.id);
      s.snap();
      for (let i = 0; i < 300 && !s.result; i++) {
        const c = s.carrier();
        if (c) {
          const n = Math.hypot(c.x - me.x, c.y - me.y) || 1;
          s.moveDef((c.x - me.x) / n, (c.y - me.y) / n);
        }
        s.step();
        if (s.duel?.id === me.id && s.duel.eta <= eta && s.duel.eta > eta - 0.08 && !me.blk && s.ball.held === c?.id) return s;
      }
    }
    throw new Error("nobody met");
  };
  it("the runner is shown what the defender really pressed, and a loaded HIT can be called off", () => {
    const s = facing(0.45);
    expect(["square", "side"]).toContain(s.duel!.how);
    expect(s.lunge()).toBe(true);
    s.step();
    expect(s.duel!.how).toBe("low");
    expect(s.events).toContain("load");
    expect(s.wrap()).toBe(true);
    s.step();
    expect(s.duel?.how ?? "wrap").toBe("wrap");
    for (let i = 0; i < 12 && !s.result; i++) s.step();
    expect(s.events).not.toContain("lunge");
  });
  it("the defender is shown the move the runner is really in, and one change of mind is allowed", () => {
    const s = facing(0.45);
    expect(s.cue).toBeNull();
    expect(s.juke(1)).toBe(true);
    s.step();
    expect(s.cue).toBe("cut");
    expect(s.truck()).toBe(false); // too soon to change
    for (let i = 0; i < 8; i++) s.step();
    if (!s.result && s.duel) {
      expect(s.truck()).toBe(true);
      s.step();
      if (!s.result && s.duel) expect(s.cue).toBe("power");
      expect(s.juke(1)).toBe(false);
    }
  });
  it("the brakes (a juke to neither side) stop him where he is, count as a cut, and replay", () => {
    const run = (dir: number | null) => {
      const s = facing(0.5);
      const from = s.carrier()!.y;
      if (dir !== null) expect(s.juke(dir)).toBe(true);
      s.step();
      const cue = s.cue;
      for (let i = 0; i < 13 && !s.result; i++) s.step();
      return { gone: (s.carrier() ?? s.byId.get(s.result!.target!)!).y - from, cue, last: s.inputs.filter((i) => i[2] === "juke").pop() };
    };
    const [on, brakes] = [run(null), run(0)];
    expect(brakes.gone).toBeLessThan(on.gone - 0.3);
    expect(brakes.cue).toBe("cut");
    expect(brakes.last?.[3]).toBe(0);
  });
  it("the passer's eyes are where he really pulls", () => {
    const s = new PlaySim(spot(2, { o: 0, d: 0 }, { play: PASS_PLAYS[0]! }));
    s.snap();
    for (let i = 0; i < 40; i++) s.step();
    const [a, b] = s.targets;
    expect(s.look(a!.id)).toBe(true);
    expect(s.eyes).toBe(a!.id);
    s.look(b!.id);
    expect(s.eyes).toBe(b!.id);
  });
  it("a delayed press is judged at the moment it was made, one made after contact isn't taken from anybody, and it all replays", () => {
    const o = spot(5, { o: 0, d: 0, grace: 0.15 });
    let [saved, late] = [0, 0];
    for (let k = 0; k < 160; k++) {
      const run = (press: "no" | "before" | "after") => {
        const s = new PlaySim(spot(k, { o: 0, d: 0, grace: 0.15 }, { play: RUN_PLAYS[k % 8]! }));
        s.snap();
        for (let i = 0; i < 1500 && !s.result; i++) {
          const t = s.t;
          s.step();
          // The down is holding at contact: the far phone's press gets here now.
          if (press !== "no" && s.t === t && s.ball.held === s.carrier()?.id && s.duel) {
            s.seen(press === "before" ? s.tick - 4 : s.tick);
            s.spin();
            s.clearSeen();
          }
        }
        return s;
      };
      const [a, b, c] = [run("no"), run("before"), run("after")];
      saved += +(JSON.stringify(a.result) !== JSON.stringify(b.result));
      late += +(a.result!.yards !== c.result!.yards);
      const again = replayDown(spot(k, { o: 0, d: 0, grace: 0.15 }, { play: RUN_PLAYS[k % 8]! }), b.inputs, 60 * 30);
      expect(again.result).toEqual(b.result);
    }
    expect(o.arcade?.grace).toBe(0.15);
    expect(saved).toBeGreaterThan(5);
    expect(late).toBe(0);
  });
});

describe("arcade football over a slow line, with the real messages", () => {
  /**
   * The far phone catches (or swats) by its own screen: it presses when its picture shows `left` seconds. `ms` is each way.
   * Pictures go eight times a second, as in the game.
   */
  const far = (ms: number, side: "o" | "d", left = 0.12, n = 70) => {
    let [perfect, any, all] = [0, 0, 0];
    for (let k = 0; all < n && k < n * 12; k++) {
      const o = (): PlayOptions => spot(k, { o: 0, d: 0, grace: graceFor((ms * 2) / 1000), far: side }, { play: PASS_PLAYS[k % PASS_PLAYS.length]! });
      const host = new PlaySim(o());
      host.control(host.at("d", "CB1").id);
      const box: { at: number; m: string }[] = [];
      const pics: { at: number; m: string }[] = [];
      let now = 0;
      const wait = (ms / 1000) * 60;
      const guest = makeMirror(o(), (i) => box.push({ at: now + wait, m: JSON.stringify(i) }));
      host.snap();
      let pressed = false;
      let ev: string[] = [];
      let near = false;
      for (; now < 1500 && !host.result && host.phase !== "run"; now++) {
        botStep(host);
        while (box[0] && box[0].at <= now) acceptInput(host, side, JSON.parse(box.shift()!.m) as NetInput);
        host.step();
        ev.push(...host.events.splice(0));
        const a = host.ball.air;
        const me = host.byId.get(host.userDef!)!;
        if (a) near = Math.hypot(me.x - a.x1, me.y - a.y1) < 1.6;
        if (now % 7 === 0) pics.push({ at: now + wait, m: JSON.stringify(snapshotOf(host, side, [])) });
        while (pics[0] && pics[0].at <= now) applySnapshot(guest, JSON.parse(pics.shift()!.m));
        guest.step();
        const b = guest.ball.air;
        if (b && !pressed && b.dur - b.t <= left) (pressed = true), side === "o" ? guest.grab() : guest.playBall(0);
      }
      // (On defense only the balls that came down at his man say anything.)
      if (!pressed || (side === "d" && !near)) continue;
      all++;
      const word = side === "o" ? "snag" : "play";
      any += +ev.some((e) => e === `${word}:perfect` || e === `${word}:good`);
      perfect += +ev.includes(`${word}:perfect`);
    }
    return { perfect: perfect / all, any: any / all, all };
  };
  it("a catch and a swat count at 0, 50, 75 and 150 ms each way, and a well-timed one is still perfect", () => {
    for (const side of ["o", "d"] as const) for (const ms of [0, 50, 75, 150]) {
      const r = far(ms, side);
      expect(r.all, `${side} ${ms}`).toBeGreaterThan(20);
      expect(r.any, `${side} ${ms} counted`).toBeGreaterThan(0.95);
      expect(r.perfect, `${side} ${ms} perfect`).toBeGreaterThan(ms > 75 ? 0.75 : 0.88);
    }
  }, 120_000);
});

describe("arcade football online: the host sees it a little late too", () => {
  it("how late: nothing on a good line, as late as the far phone, 150 ms at most, and it never swings", () => {
    let n = 0;
    for (let i = 0; i < 9; i++) n = nextLate(n, 0.15);
    expect(n).toBe(8); // 133 ms: it climbs two steps a down, and the last single step is left alone as a wobble
    for (let i = 0; i < 9; i++) n = nextLate(n, 0.6);
    expect(n).toBeLessThanOrEqual(HOST_LATE_MOST * 60); // never more than the cap, however bad the line
    // A line that jumps about between downs moves it by nothing at all.
    for (const rt of [0.13, 0.16, 0.12, 0.17]) expect(nextLate(n, rt)).toBe(n);
    expect(nextLate(n, 0.03)).toBe(6);
    expect(nextLate(0, 0.035)).toBe(0);
    expect(nextLate(3, NaN)).toBe(0);
  });
  it("the down itself is untouched, the picture is exactly that many steps old, and his own man moves at once", () => {
    for (let k = 0; k < 24; k++) {
      const side = k % 2 ? ("d" as const) : ("o" as const);
      const make = () => {
        const s = new PlaySim(spot(k, { o: 0, d: 0, grace: 0.18 }));
        s.control(s.at("d", "LB1").id);
        return s;
      };
      const [plain, real] = [make(), make()];
      const seen: string[] = [];
      const view = hostView(real, side, 4, (e) => seen.push(...e));
      const film: number[][] = [];
      plain.snap();
      real.snap();
      let shown = 0;
      for (let i = 0; i < 1500 && !(real.result && view.result); i++) {
        if (!plain.result) (botStep(plain), plain.step());
        botStep(real);
        view.step();
        film.push(real.ents.map((e) => e.x));
        if (i > 6 && i % 5 === 0 && !real.result) {
          expect(view.ents.map((e) => e.x)).toEqual(film[film.length - 5]);
          shown++;
        }
      }
      expect(shown).toBeGreaterThan(3);
      expect(real.result).toEqual(plain.result);
      expect(view.result).toEqual(real.result);
      // Everything that happened is told once to the wire and once to his own screen.
      expect(view.events.filter((e) => e === "snap")).toHaveLength(1);
      expect(view.events.length).toBe(seen.length);
    }
    const real = new PlaySim(spot(4, { o: 0, d: 0, grace: 0.18 }, { play: PASS_PLAYS[0]! }));
    const view = hostView(real, "o", 4, () => {});
    view.snap();
    for (let i = 0; i < 80; i++) view.step();
    const before = view.qb.x;
    view.moveQb(1, 0);
    view.step();
    expect(view.qb.x).toBeGreaterThan(before);
    expect(real.inputs.some((i) => i[2] === "moveQb")).toBe(true);
    // A press goes in now, and says how old his picture was.
    view.look(view.targets[0]!.id);
    const said = real.inputs.filter((i) => i[2] === "seen").pop()!;
    expect(Number(said[0]) - Number(said[3])).toBe(4);
    expect(real.farLag).toBeNull();
  });
  it("his own catch counts by his own late picture, whoever is on defense and wherever that man is", () => {
    let [ok, all] = [0, 0];
    for (let k = 0; k < 400 && all < 40; k++) {
      const real = new PlaySim(spot(k, { o: 0, d: 0, grace: 0.18, near: 4 / 60, far: "d" }, { play: PASS_PLAYS[k % PASS_PLAYS.length]! }));
      real.control(real.at("d", "DL1").id); // nowhere near the ball
      const ev: string[] = [];
      const view = hostView(real, "o", 4, (e) => ev.push(...e));
      real.snap();
      let pressed = false;
      for (let i = 0; i < 1500 && !real.result && real.phase !== "run"; i++) {
        botStep(real);
        view.step();
        const a = view.ball.air;
        // The very end of the flight on his screen: on the real field the ball is already there.
        if (a && !pressed && a.dur - a.t <= 0.03) (pressed = true), view.grab();
      }
      for (let i = 0; i < 3 && !real.result; i++) view.step();
      if (!pressed) continue;
      all++;
      ok += +ev.some((e) => e === "snag:perfect");
    }
    expect(all).toBeGreaterThan(20);
    expect(ok / all).toBeGreaterThan(0.95);
  });
  it("his man is eased back at the whistle, not moved in one jump", () => {
    let whistles = 0;
    for (let k = 0; k < 40; k++) {
      const real = new PlaySim(spot(k, { o: 0, d: 0, grace: 0.18, near: 5 / 60, far: "o" }));
      real.control(real.at("d", "LB1").id);
      const view = hostView(real, "d", 5, () => {});
      real.snap();
      for (let i = 0; i < 1500 && !view.result; i++) {
        botStep(real);
        const c = view.carrier();
        const me = view.byId.get(view.userDef!)!;
        if (c) view.moveDef((c.x - me.x) / 6, (c.y - me.y) / 6);
        view.step();
      }
      const me = view.byId.get(view.userDef!)!;
      for (let i = 0; i < 60; i++) {
        const [x, y] = [me.x, me.y];
        view.step();
        expect(Math.hypot(me.x - x, me.y - y)).toBeLessThan(0.6);
      }
      const at = real.byId.get(me.id)!;
      expect(Math.hypot(me.x - at.x, me.y - at.y)).toBeLessThan(0.1);
      whistles++;
    }
    expect(whistles).toBe(40);
  });
  it("the hold follows how uneven the line is, up to half a second", () => {
    let [even, rough] = [newLag(), newLag()];
    for (let i = 0; i < 40; i++) (even = hearLag(even, 0.15)), (rough = hearLag(rough, i % 2 ? 0.08 : 0.22));
    expect(graceFor(even.avg, even.dev)).toBeCloseTo(0.185, 2);
    expect(graceFor(rough.avg, rough.dev)).toBeGreaterThan(0.25);
    expect(graceFor(0.9, 0.3)).toBe(0.5);
    expect(hearLag(even, NaN)).toEqual(even);
  });
  it("a turn of the stick goes out at once, a held one no more often than before, a let-go one always", () => {
    const run = (quick: boolean, at: (t: number) => NetInput) => {
      const out: { t: number; i: NetInput }[] = [];
      let now = 0;
      const s = stickOut((i) => out.push({ t: now, i }));
      for (; now < 1400; now += 10) (s.push(at(now), now, quick), s.tick(now, quick));
      return out;
    };
    const held = run(true, () => ["steerDir", 0, 1]);
    expect(held.length).toBeLessThanOrEqual(1400 / STICK_EVERY + 1);
    const turn = run(true, (t) => (t < 750 ? ["steerDir", 0, 1] : ["steerDir", 1, 0]));
    expect(turn.find((x) => x.i[1] === 1)!.t).toBeLessThanOrEqual(810);
    // Wiggling it can't flood the line.
    expect(run(true, (t) => ["steerDir", Math.sin(t / 30), Math.cos(t / 30)]).length).toBeLessThanOrEqual(1400 / 60 + 1);
    const stop = run(true, (t) => (t < 700 ? ["steerDir", 0, 1] : ["steerDir", 0, 0]));
    expect(stop.find((x) => x.i[2] === 0)!.t).toBe(700);
  });
  it("an older phone's bare ping says nothing: never behind, never ahead", () => {
    for (const n of [0, 1, 40]) expect(pingSnap(pingFor(n))).toBe(n);
    for (const x of [0, undefined, null, "3", NaN, -1, 2.5, {}]) expect(pingSnap(x)).toBeNull();
  });
});
