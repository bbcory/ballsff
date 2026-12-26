import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { makeRng } from "../../games/rng";
import { autoDepth, lineupFrom, type Lineup } from "../depth";
import { rebuildPackUrl, type RebuildPack } from "../pack";
import { newSave, rosterOf } from "../season";
import type { AttrKey, Player } from "../types";
import { pickOffPlay } from "./ai";
import { ALL_PLAYS, CATS, DEF_LOOKS, FIELD_W, HOT_ROUTES, MOTIONS, PASS_PLAYS, RUN_PLAYS, SCREEN_PLAYS, type Play } from "./design";
import { botStep, isRunDrag, PlaySim, replayDown, RING_OPEN, RING_TIGHT, runBot, slingshot, type PlayResult } from "./sim";
import { ABILITY, abilityOf } from "./stars";
import { hasSignature } from "../traits";

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack;

/** The balance numbers are measured on the spread plays, the same ones they were set on. New formations have their own range test in calls.test.ts. */
const SPREAD = PASS_PLAYS.filter((p) => !p.form);

describe("Jump In: one down of passing", () => {
  const save = newSave(pack, 6, 0, 3);
  const L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
  const sample = (off: (t: number) => Lineup, def: (t: number) => Lineup, per = 2) => {
    const out: PlayResult[] = [];
    let seed = 1;
    for (let o = 0; o < 32; o += 2) for (const play of SPREAD) for (const look of DEF_LOOKS) for (let k = 0; k < per; k++) out.push(runBot({ off: off(o), def: def((o + 7) % 32), play, look, los: 30, rng: makeRng(seed++) }));
    return out;
  };
  const line = (rs: PlayResult[]) => {
    const att = rs.filter((r) => r.kind !== "sack");
    const cmp = att.filter((r) => r.kind === "pass");
    return { cmp: cmp.length / att.length, ypa: cmp.reduce((s, r) => s + r.yards, 0) / att.length, int: att.filter((r) => r.kind === "int").length / att.length, sack: rs.filter((r) => r.kind === "sack").length / rs.length };
  };
  const tweak = (l: Lineup, pick: (l: Lineup) => (Player | undefined)[], keys: AttrKey[], to: number): Lineup => {
    const ids = new Set(pick(l).map((p) => p?.id));
    const fix = (p: Player | undefined) => (p && ids.has(p.id) ? { ...p, a: { ...p.a, ...Object.fromEntries(keys.map((k) => [k, to])) } } : p);
    const arr = (ps: Player[]) => ps.map((p) => fix(p) as Player);
    return { ...l, QB: fix(l.QB) as Player, RB: arr(l.RB), WR: arr(l.WR), TE: arr(l.TE), OT: arr(l.OT), IOL: arr(l.IOL), EDGE: arr(l.EDGE), IDL: arr(l.IDL), LB: arr(l.LB), CB: arr(l.CB), S: arr(l.S) };
  };

  it("the same seed and the same inputs give the same play", () => {
    const o = () => ({ off: L(6), def: L(20), play: PASS_PLAYS[1]!, look: "man" as const, los: 40, rng: makeRng(99) });
    expect(runBot(o())).toEqual(runBot(o()));
  });

  it("every play lines up 11 on 11 inside the field and sits in a section of the call sheet", () => {
    for (const play of ALL_PLAYS)
      for (const look of DEF_LOOKS) {
        const sim = new PlaySim({ off: L(3), def: L(9), play, look, los: 25, rng: makeRng(1) });
        expect(sim.ents.filter((e) => e.side === "o")).toHaveLength(11);
        expect(sim.ents.filter((e) => e.side === "d")).toHaveLength(11);
        expect(sim.skill).toHaveLength(5);
        expect(sim.targets).toHaveLength(Object.keys(play.routes).length);
        expect(CATS.some((c) => c.k === play.cat)).toBe(true);
        if (play.kind === "run") expect(sim.runPath().length).toBeGreaterThan(2);
        for (const e of sim.ents) expect(e.x > 0 && e.x < FIELD_W).toBe(true);
        for (const r of sim.targets) expect(sim.routePath(r).length).toBeGreaterThan(1);
      }
  });

  it("an average thumb lands in a believable range", () => {
    const s = line(sample(L, L));
    expect(s.cmp).toBeGreaterThan(0.5);
    // (Dec 23, 2026: an open man catches it now, so a passer who mostly waits for one completes more than he used to.)
    expect(s.cmp).toBeLessThan(0.8);
    expect(s.ypa).toBeGreaterThan(5.5);
    expect(s.ypa).toBeLessThan(13);
    expect(s.int).toBeLessThan(0.06);
    expect(s.sack).toBeGreaterThan(0.01);
    expect(s.sack).toBeLessThan(0.12);
  }, 60_000);

  it("ratings set the limits: accuracy, the line and coverage all show up", () => {
    const acc: AttrKey[] = ["ths", "thm", "thd", "tup", "awr"];
    const good = line(sample((t) => tweak(L(t), (l) => [l.QB], acc, 97), L));
    const bad = line(sample((t) => tweak(L(t), (l) => [l.QB], acc, 55), L));
    expect(good.cmp).toBeGreaterThan(bad.cmp + 0.04);
    // The line: a quarterback who holds the ball 3.6 seconds behind a wall (the pocket got a second longer on Dec 22, 2026, so the hold did too), and behind a sieve. (The bot gets the
    // ball out when it's hot, so its own sack rate hides the line; a held ball doesn't.)
    const held = (pbk: number) => {
      let sacks = 0;
      for (let k = 0; k < 96; k++) {
        const sim = new PlaySim({ off: tweak(L(k % 32), (l) => [...l.OT, ...l.IOL], ["pbk"], pbk), def: L((k + 7) % 32), play: PASS_PLAYS[k % 4]!, look: DEF_LOOKS[k % 4]!, los: 30, rng: makeRng(700 + k) });
        sim.snap();
        for (let i = 0; i < 216 && !sim.result; i++) sim.step();
        if (sim.result?.kind === "sack") sacks++;
      }
      return sacks;
    };
    expect(held(50)).toBeGreaterThan(held(97) + 10);
    const lock = line(sample(L, (t) => tweak(L(t), (l) => [...l.CB, ...l.S, ...l.LB], ["man", "zon"], 97)));
    const soft = line(sample(L, (t) => tweak(L(t), (l) => [...l.CB, ...l.S, ...l.LB], ["man", "zon"], 50)));
    expect(soft.cmp).toBeGreaterThan(lock.cmp + 0.03);
  }, 180_000);

  // Dec 22, 2026 (Cory: "it's either a catch or it's not, I don't feel like the stats matter"; "players rarely get open
  // off their route running, if they get open it's pure speed"; "a 95 man coverage should sit on routes better but even
  // a 95 gets beat sometimes"). WR1 runs the curl from Curl-Flat against man. The ball goes only once his ring has
  // shown open for a third of a second, the way a person would throw it; otherwise it is forced a second after the break.
  const curlGrid = (wr: number, cb: number, n = 150) => {
    const curls = PASS_PLAYS.find((p) => p.id === "curls")!;
    let open = 0;
    let caughtOpen = 0;
    let forced = 0;
    let caughtForced = 0;
    for (let k = 1; k <= n; k++) {
      const off = tweak(L(k % 32), (l) => [l.WR[0]], ["rte", "agi", "rel"], wr);
      const def = tweak(L((k + 7) % 32), (l) => [l.CB[0]], ["man", "zon", "agi", "awr", "prs"], cb);
      // Same speed on both sides, so this measures the route against the coverage and nothing else.
      const sim = new PlaySim({ off: tweak(off, (l) => [l.WR[0]], ["spd", "acc"], 90), def: tweak(def, (l) => [l.CB[0]], ["spd", "acc"], 90), play: curls, look: "man", los: 30, rng: makeRng(k * 7919 + 13) });
      const w = sim.targets.find((r) => r.role === "WR1")!;
      sim.snap();
      let brokeAt = -1;
      let green = 0;
      let how: "open" | "forced" | null = null;
      for (let i = 0; i < 60 * 9 && !sim.result && sim.phase !== "run"; i++) {
        sim.step();
        if (sim.phase !== "live") continue;
        if (brokeAt < 0 && w.done) brokeAt = sim.t;
        if (brokeAt < 0 || how) continue;
        green = sim.catchChance(w) >= RING_OPEN ? green + 1 / 60 : 0;
        if (green >= 0.3) how = "open";
        else if (sim.t - brokeAt >= 1) how = "forced";
        if (how) sim.throwTo(w.id, 0, [0, 0], "touch");
      }
      if (!how) continue;
      const caught = sim.phase === "run" || sim.result?.kind === "pass";
      if (how === "open") (open++, caught && caughtOpen++);
      else (forced++, caught && caughtForced++);
    }
    return { open: open / (open + forced), caughtOpen: caughtOpen / Math.max(1, open), caughtForced: caughtForced / Math.max(1, forced) };
  };

  it("route running against man coverage: better route runners come open more, better corners deny more, and even a 95 gets beat", () => {
    const poorVsGreat = curlGrid(70, 95);
    const greatVsGreat = curlGrid(97, 95);
    const midVsMid = curlGrid(85, 80);
    const midVsPoor = curlGrid(85, 65);
    const midVsGreat = curlGrid(85, 95);
    // Route running: same corner, better receiver.
    expect(greatVsGreat.open).toBeGreaterThan(poorVsGreat.open + 0.12);
    // Coverage: same receiver, better corner.
    expect(midVsPoor.open).toBeGreaterThan(midVsMid.open + 0.15);
    expect(midVsMid.open).toBeGreaterThan(midVsGreat.open + 0.08);
    // A 95 sits on a poor route runner, and still loses his share to a great one.
    expect(poorVsGreat.open).toBeLessThan(0.3);
    // (Green is a stricter word than it was: it now means he catches it, so a great corner gives up fewer of them.)
    expect(greatVsGreat.open).toBeGreaterThan(0.18);
    // Open means open: a man who came open off his break catches it.
    for (const g of [greatVsGreat, midVsMid, midVsPoor]) expect(g.caughtOpen).toBeGreaterThan(0.85);
    // The corner's rating shows up mostly in how often the man comes open at all: throwing the curl at a great corner
    // every time is caught a lot less than throwing it at a poor one.
    const all = (g: { open: number; caughtOpen: number; caughtForced: number }) => g.open * g.caughtOpen + (1 - g.open) * g.caughtForced;
    expect(all(midVsGreat)).toBeLessThan(all(midVsPoor) - 0.12);
  }, 120_000);

  it("the rings tell the truth: throws to green and yellow rings are caught far more than throws to a red ring", () => {
    const tally = { green: { n: 0, c: 0 }, yellow: { n: 0, c: 0 }, red: { n: 0, c: 0 } };
    let seed = 1;
    for (let o = 0; o < 32; o += 4)
      for (const play of PASS_PLAYS)
        for (const look of DEF_LOOKS) {
          const pick = makeRng(90_000 + seed);
          const sim = new PlaySim({ off: L(o), def: L((o + 7) % 32), play, look, los: 30, rng: makeRng(seed++) });
          sim.snap();
          const at = 1 + pick.next() * 1.8;
          const to = sim.targets[Math.floor(pick.next() * sim.targets.length)]!;
          let ring: keyof typeof tally | null = null;
          for (let i = 0; i < 60 * 9 && !sim.result && sim.phase !== "run"; i++) {
            sim.step();
            if (ring || sim.phase !== "live" || sim.t < at) continue;
            // Underneath and intermediate throws: the ones a ring is read for on every down.
            if (sim.future(to, 0.6)[1] > 16) break;
            const p = sim.catchChance(to);
            ring = p >= RING_OPEN ? "green" : p >= RING_TIGHT ? "yellow" : "red";
            sim.throwTo(to.id, 0, [0, 0], "touch");
          }
          if (!ring) continue;
          tally[ring].n++;
          if (sim.phase === "run" || sim.result?.kind === "pass") tally[ring].c++;
        }
    const rate = (k: keyof typeof tally) => tally[k].c / Math.max(1, tally[k].n);
    expect(tally.green.n).toBeGreaterThan(40);
    expect(tally.red.n).toBeGreaterThan(40);
    expect(rate("green")).toBeGreaterThan(0.8);
    expect(rate("red")).toBeLessThan(0.62);
    // Red is the one that has to mean something: forcing it there is a coin flip, and the picks live there.
    expect(rate("green")).toBeGreaterThan(rate("red") + 0.25);
    expect(rate("yellow")).toBeGreaterThan(rate("red") + 0.15);
  }, 120_000);

  it("arm strength caps how far the ball goes", () => {
    const far = (thp: number) => {
      const sim = new PlaySim({ off: tweak(L(6), (l) => [l.QB], ["thp"], thp), def: L(20), play: PASS_PLAYS[2]!, look: "deep", los: 20, rng: makeRng(5), ease: 4 });
      sim.snap();
      for (let i = 0; i < 60 * 5; i++) sim.step();
      const wr = sim.targets.find((r) => r.role === "WR1")!;
      expect(sim.throwTo(wr.id, 0.6)).toBe(true);
      return Math.hypot((sim.ball.air?.x1 ?? 0) - sim.qb.x, (sim.ball.air?.y1 ?? 0) - sim.qb.y);
    };
    expect(far(99)).toBeGreaterThan(far(60) + 8);
  });

  const downs = (play: Play, per = 3, mod?: (l: Lineup) => Lineup, modD?: (l: Lineup) => Lineup) => {
    const out: PlayResult[] = [];
    let seed = 500;
    for (let o = 0; o < 32; o += 2) for (const look of DEF_LOOKS) for (let k = 0; k < per; k++) out.push(runBot({ off: mod ? mod(L(o)) : L(o), def: modD ? modD(L((o + 7) % 32)) : L((o + 7) % 32), play, look, los: 30, rng: makeRng(seed++) }));
    return out;
  };
  const avg = (rs: PlayResult[]) => rs.reduce((t, r) => t + (r.kind === "run" || r.kind === "pass" ? r.yards : 0), 0) / rs.length;

  it("runs: a handoff becomes a run, gains land in a football range, and nobody throws", () => {
    for (const play of RUN_PLAYS) {
      const rs = downs(play);
      expect(rs.every((r) => r.kind === "run" || r.kind === "fum")).toBe(true);
      const a = avg(rs);
      expect(a).toBeGreaterThan(2.5);
      expect(a).toBeLessThan(9.5); // the bot's jukes are perfectly timed; a thumb won't be
      expect(rs.filter((r) => r.yards < 0).length / rs.length).toBeLessThan(0.4);
      const sim = new PlaySim({ off: L(2), def: L(9), play, look: "zone", los: 30, rng: makeRng(2) });
      sim.snap();
      for (let i = 0; i < 240 && sim.phase === "motion"; i++) sim.step();
      expect(sim.phase).toBe("run");
      expect(sim.throwTo(sim.skill[0]!.id)).toBe(false);
      if (play.id !== "sneak") expect(sim.juke(1)).toBe(false); // not before the handoff (a sneak has none)
    }
  }, 30_000);

  it("Jet Sweep hands it to the receiver in motion; screens put blockers in front", () => {
    const jet = RUN_PLAYS.find((p) => p.id === "jet")!;
    const sim = new PlaySim({ off: L(6), def: L(20), play: jet, look: "man", los: 30, rng: makeRng(8) });
    expect(sim.runner?.role).toBe("WR1");
    // He starts out wide and comes in motion before the ball is snapped.
    expect(sim.runner!.x).toBeLessThan(6);
    sim.snap();
    expect(sim.phase).toBe("motion");
    expect(sim.ball.held).toBeNull();
    for (let i = 0; i < 300 && sim.ball.held !== sim.runner?.id; i++) sim.step();
    expect(sim.ball.held).toBe(sim.runner?.id);
    expect(sim.runner!.x).toBeGreaterThan(14);
    for (const play of SCREEN_PLAYS) {
      const rs = downs(play);
      const cmp = rs.filter((r) => r.kind === "pass");
      expect(cmp.length / rs.length).toBeGreaterThan(0.7);
      expect(avg(rs)).toBeGreaterThan(3);
      // At the catch, somebody on offense is blocking.
      const s2 = new PlaySim({ off: L(6), def: L(20), play, look: "zone", los: 30, rng: makeRng(4) });
      s2.snap();
      let blocks = 0;
      for (let i = 0; i < 60 * 6 && !s2.result; i++) {
        botStep(s2);
        s2.step();
        blocks += s2.events.splice(0).filter((e) => e === "block").length;
      }
      expect(blocks).toBeGreaterThan(0);
    }
  }, 30_000);

  it("run ratings matter: a better line and a more elusive back gain more; better tacklers allow less", () => {
    const iz = RUN_PLAYS[0]!;
    const line = (to: number) => avg(downs(iz, 4, (l) => tweak(l, (x) => [...x.OT, ...x.IOL], ["rbk"], to)));
    expect(line(97)).toBeGreaterThan(line(55) + 0.4);
    const back = (to: number) => avg(downs(iz, 4, (l) => tweak(l, (x) => [x.RB[0]], ["elu", "pow", "yac", "spd", "agi"], to)));
    expect(back(97)).toBeGreaterThan(back(60) + 0.5);
    const tackle = (to: number) => avg(downs(iz, 4, undefined, (l) => tweak(l, (x) => [...x.LB, ...x.S, ...x.CB, ...x.EDGE, ...x.IDL], ["tak", "rsh"], to)));
    expect(tackle(55)).toBeGreaterThan(tackle(97) + 0.5);
  }, 60_000);

  it("a juke or a lowered shoulder only works with the ball, and has a cooldown", () => {
    const sim = new PlaySim({ off: L(6), def: L(20), play: RUN_PLAYS[0]!, look: "deep", los: 30, rng: makeRng(11) });
    sim.snap();
    for (let i = 0; i < 90 && sim.ball.held === sim.qb.id; i++) sim.step();
    expect(sim.juke(-1)).toBe(true);
    expect(sim.truck()).toBe(false);
    for (let i = 0; i < 70 && !sim.result; i++) sim.step();
    if (!sim.result) expect(sim.truck()).toBe(true);
  });

  it("slingshot: the ball goes to the spot, the nearest receiver goes for it, and a rushed release sprays more", () => {
    const miss = (settle: number) => {
      let sum = 0;
      for (let k = 0; k < 150; k++) {
        const sim = new PlaySim({ off: L(6), def: L(20), play: PASS_PLAYS[3]!, look: "deep", los: 30, rng: makeRng(700 + k) });
        sim.snap();
        for (let i = 0; i < 80; i++) sim.step();
        const aim = sim.aimAt(6, 12, "lob");
        expect(aim.on).toBe(true); // the curl is right there: the throw goes to him, not to grass
        expect(sim.throwAt(6, 12, "lob", settle)).toBe(true);
        sum += Math.hypot((sim.ball.air?.x1 ?? 0) - aim.x, (sim.ball.air?.y1 ?? 0) - aim.y);
        if (k === 0) expect(sim.byId.get(sim.ball.air!.to)?.role).toBe("WR1"); // the curl on that side
      }
      return sum / 150;
    };
    expect(miss(0)).toBeGreaterThan(miss(0.6) * 1.25);
    const sim = new PlaySim({ off: L(6), def: L(20), play: PASS_PLAYS[2]!, look: "deep", los: 20, rng: makeRng(1), ease: 3 });
    sim.snap();
    for (let i = 0; i < 60; i++) sim.step();
    sim.throwAt(20, 90, "lob", 0.6);
    expect(Math.hypot(sim.ball.air!.x1 - sim.qb.x, sim.ball.air!.y1 - sim.qb.y)).toBeLessThanOrEqual(sim.armRange + 0.01);
  });

  it("the quarterback can leave the pocket: past the line he's a runner, and faster QBs get there sooner", () => {
    const go = (spd: number) => {
      const sim = new PlaySim({ off: tweak(L(6), (l) => [l.QB], ["spd", "acc", "awr"], spd), def: L(20), play: PASS_PLAYS[2]!, look: "deep", los: 30, rng: makeRng(21), ease: 4 });
      sim.snap();
      sim.moveQb(0.7, 0.7);
      let t = 0;
      for (let i = 0; i < 60 * 6 && sim.phase === "live"; i++) {
        sim.step();
        t = sim.t;
      }
      expect(sim.scramble).toBe(true);
      sim.steerDir(0.3, 1);
      for (let i = 0; i < 60 * 12 && !sim.result; i++) sim.step();
      expect(sim.result?.kind).toBe("run");
      return t;
    };
    expect(go(95)).toBeLessThan(go(60) - 0.15);
  });

  it("a down is its inputs: replaying the recorded inputs on the same seed gives the same play, step for step", () => {
    let seed = 900;
    for (const play of ALL_PLAYS)
      for (const look of DEF_LOOKS) {
        const o = () => ({ off: L(6), def: L(20), play, look, los: 35, rng: makeRng(seed) });
        const live = new PlaySim(o());
        live.snap();
        for (let i = 0; i < 60 * 14 && !live.result; i++) {
          botStep(live);
          if (i === 20) live.moveQb(0.31234, -0.2); // a thumb on the stick too
          live.step();
        }
        const again = replayDown(o(), JSON.parse(JSON.stringify(live.inputs)));
        expect(again.result).toEqual(live.result);
        expect(again.tick).toBe(live.tick);
        expect(again.ents.map((e) => [e.x, e.y])).toEqual(live.ents.map((e) => [e.x, e.y]));
        expect(live.inputs.every((i) => i[1] === "o" && Number.isInteger(i[0]))).toBe(true);
        seed++;
      }
  });

  it("motion and hot routes: his man follows the motion, a zone doesn't, and a hot route replaces the play's", () => {
    const slot = MOTIONS.find((m) => m.id === "slot")!.motion!;
    const where = (look: "man" | "zone") => {
      const sim = new PlaySim({ off: L(6), def: L(20), play: PASS_PLAYS[0]!, look, los: 30, rng: makeRng(3), motion: slot });
      const cb = sim.ents.find((e) => e.role === "CB3")!;
      const x0 = cb.x;
      sim.snap();
      for (let i = 0; i < 300 && sim.phase === "motion"; i++) sim.step();
      expect(sim.phase).toBe("live");
      expect(Math.abs(sim.mover!.x - slot.to[0])).toBeLessThan(1);
      return Math.abs(cb.x - x0);
    };
    expect(where("man")).toBeGreaterThan(10);
    expect(where("zone")).toBeLessThan(0.5);
    const go = HOT_ROUTES.find((h) => h.id === "go")!.route;
    const hot = new PlaySim({ off: L(6), def: L(20), play: PASS_PLAYS[0]!, look: "zone", los: 30, rng: makeRng(3), hot: { TE: go, RB: null } });
    expect(hot.routes.TE?.name).toBe("Go");
    expect(hot.targets.some((e) => e.role === "RB")).toBe(false);
    expect(hot.targets).toHaveLength(4);
    // A run play keeps its blockers and its runner whatever is asked.
    const run = new PlaySim({ off: L(6), def: L(20), play: RUN_PLAYS[0]!, look: "zone", los: 30, rng: makeRng(3), hot: { WR1: go }, motion: { slot: "RB", to: [8, -1] } });
    expect(run.targets).toHaveLength(0);
    expect(run.mover).toBeUndefined();
  });

  it("a slide ends the play safely for a quarterback; anyone else dives forward; no throw goes backwards", () => {
    const qb = new PlaySim({ off: L(6), def: L(20), play: PASS_PLAYS[2]!, look: "deep", los: 30, rng: makeRng(21), ease: 4 });
    qb.snap();
    expect(qb.aimAt(20, -30, "lob").y).toBeGreaterThanOrEqual(qb.qb.y - 4);
    qb.moveQb(0.7, 0.7);
    for (let i = 0; i < 60 * 6 && qb.phase === "live"; i++) qb.step();
    for (let i = 0; i < 20; i++) qb.step();
    expect(qb.plunge()).toBe(true);
    expect(qb.result?.note).toBe("Slides");
    expect(qb.result?.yards).toBe(Math.round(qb.qb.y));
    const rb = new PlaySim({ off: L(6), def: L(20), play: RUN_PLAYS[0]!, look: "deep", los: 30, rng: makeRng(11) });
    rb.snap();
    expect(rb.plunge()).toBe(false); // no ball yet
    for (let i = 0; i < 90 && rb.ball.held === rb.qb.id; i++) rb.step();
    for (let i = 0; i < 12 && !rb.result; i++) rb.step();
    if (!rb.result) {
      const y0 = rb.carrier()!.y;
      expect(rb.plunge()).toBe(true);
      for (let i = 0; i < 40 && !rb.result; i++) rb.step();
      expect((rb as PlaySim).result?.kind).toBe("run");
      expect(rb.carrier() === undefined || (rb as PlaySim).result!.yards >= Math.floor(y0)).toBe(true);
    }
  });

  it("nothing happens outside the field: a ball past the back line or over the sideline is incomplete, never caught or picked", () => {
    for (let k = 0; k < 60; k++) {
      const sim = new PlaySim({ off: L(k % 32), def: L((k + 5) % 32), play: PASS_PLAYS[2]!, look: DEF_LOOKS[k % 4]!, los: 88, rng: makeRng(4000 + k), ease: 3 });
      sim.snap();
      for (let i = 0; i < 100; i++) sim.step();
      // Aimed 20 yards past the back line: the quarterback keeps it in the field.
      expect(sim.aimAt(20, 60, "lob").y).toBeLessThanOrEqual(109 - 88);
      sim.throwAt(k % 2 ? 20 : 39.9, 60, k % 3 ? "lob" : "bullet", 0);
      for (let i = 0; i < 600 && !sim.result; i++) sim.step();
      const r = sim.result!;
      const air = sim.ball.air;
      expect(air).toBeNull();
      // Whatever happened, everyone is still on the field.
      for (const e of sim.ents) expect(88 + e.y).toBeLessThanOrEqual(110);
      if (r.note === "Out the back of the end zone" || r.note === "Out of bounds") expect(r.kind).toBe("inc");
      if (r.kind === "pass") expect(r.td).toBe(true); // a catch in the end zone is a touchdown, at most 12 yards
      if (r.kind === "pass") expect(r.yards).toBe(12);
    }
  });

  it("slingshot direction: the throw goes opposite the pull in every direction except clearly backwards", () => {
    const down = slingshot(0, 100, 150)!;
    expect(down.dy).toBeGreaterThan(0.99);
    expect(down.power).toBeCloseTo(100 / 150);
    // Pull down and to the right: the ball goes up and to the left.
    const diag = slingshot(60, 80, 150)!;
    expect(diag.dx).toBeLessThan(0);
    expect(diag.dy).toBeGreaterThan(0);
    expect(slingshot(0, 400, 150)!.power).toBe(1);
    // Straight sideways (a screen, a swing pass, the flat) is a throw, and so is a little behind sideways.
    expect(slingshot(100, 0, 150)!.dx).toBe(-1);
    expect(slingshot(-100, 0, 150)!.dx).toBe(1);
    expect(slingshot(100, -20, 150)).not.toBeNull();
    // Clearly backwards is not a throw; straight up the field runs the quarterback instead.
    expect(slingshot(0, -100, 150)).toBeNull();
    expect(slingshot(60, -80, 150)).toBeNull();
    // A pull that points a little too far back is held at the limit (the aim never flickers off and on).
    const held = slingshot(80, -40, 150)!;
    expect(held.dy).toBeCloseTo(-0.35);
    expect(held.dx).toBeLessThan(0);
    expect(isRunDrag(0, -100)).toBe(true);
    expect(isRunDrag(100, 0)).toBe(false);
    expect(isRunDrag(0, 100)).toBe(false);
    expect(isRunDrag(80, -40)).toBe(false);
    expect(slingshot(0, 8, 150)).toBeNull(); // a tap
  });

  it("every receiver on every play can be thrown to with the slingshot, including screens behind the line", () => {
    for (const play of ALL_PLAYS.filter((p) => p.kind !== "run"))
      for (const at of [45, 80, 110]) {
        const sim = new PlaySim({ off: L(6), def: L(20), play, look: "zone", los: 30, rng: makeRng(77), ease: 4 });
        sim.snap();
        for (let i = 0; i < at; i++) sim.step();
        for (const r of sim.targets) {
          // The pull that points from the receiver back through the quarterback (in screen pixels, y down).
          const fx = r.x - sim.qb.x;
          const fy = r.y - sim.qb.y;
          const d = Math.hypot(fx, fy);
          const pull = slingshot((-fx / d) * 100, (fy / d) * 100, 150);
          expect(pull, `${play.id} ${r.role} at step ${at}`).not.toBeNull();
        }
      }
  });

  it("ratings decide matchups: agile backs gain more, a great jump-ball receiver wins more contested deep balls, a great edge gets home sooner", () => {
    const iz = RUN_PLAYS[0]!;
    const agile = (to: number) => avg(downs(iz, 4, (l) => tweak(l, (x) => [x.RB[0]], ["agi", "elu"], to)));
    expect(agile(97)).toBeGreaterThan(agile(60) + 0.5);
    const verts = PASS_PLAYS[2]!;
    // The deep ball goes up to the outside receiver two seconds in, covered or not. (It used to be whatever the bot
    // chose to throw; the bot rarely throws a covered bomb now, so that stopped measuring the jump ball.)
    const jump = (to: number) => {
      let caught = 0;
      let n = 0;
      for (let k = 0; k < 160; k++) {
        const sim = new PlaySim({ off: tweak(L(k % 32), (x) => [...x.WR, ...x.TE], ["cit", "cth"], to), def: L((k + 11) % 32), play: verts, look: DEF_LOOKS[k % 4]!, los: 30, rng: makeRng(4100 + k) });
        const w = sim.targets.find((r) => r.role === "WR1")!;
        sim.snap();
        for (let i = 0; i < 60 * 12 && !sim.result && sim.phase !== "run"; i++) {
          if (sim.phase === "live" && sim.t >= 2) sim.throwTo(w.id, 0.5);
          sim.step();
        }
        if (sim.phase === "run" || sim.result?.kind === "pass" || sim.result?.kind === "inc" || sim.result?.kind === "int") n++;
        if (sim.phase === "run" || sim.result?.kind === "pass") caught++;
      }
      return caught / n;
    };
    expect(jump(97)).toBeGreaterThan(jump(60) + 0.04);
    const rush = (to: number) => {
      // How many quarterbacks are already down 3.2 seconds after the snap if nobody throws.
      let sacked = 0;
      for (let k = 0; k < 48; k++) {
        const sim = new PlaySim({ off: L(k % 32), def: tweak(L((k + 7) % 32), (x) => [...x.EDGE, ...x.IDL], ["prp", "prf"], to), play: verts, look: "zone", los: 30, rng: makeRng(300 + k) });
        sim.snap();
        for (let i = 0; i < 192 && !sim.result; i++) sim.step();
        if (sim.result?.kind === "sack") sacked++;
      }
      return sacked / 48;
    };
    expect(rush(97)).toBeGreaterThan(rush(55) + 0.2);
    const burn = (to: number) => {
      // How far the outside receiver gets from his man on a go route after 2.5 seconds.
      let sum = 0;
      for (let k = 0; k < 16; k++) {
        const sim = new PlaySim({ off: tweak(L(k * 2), (x) => [x.WR[0]], ["spd", "acc"], to), def: L((k * 2 + 7) % 32), play: verts, look: "man", los: 30, rng: makeRng(60 + k), ease: 4 });
        sim.snap();
        for (let i = 0; i < 150; i++) sim.step();
        const wr = sim.targets.find((e) => e.role === "WR1")!;
        const cb = sim.ents.find((e) => e.role === "CB1")!;
        sum += wr.y - cb.y;
      }
      return sum / 16;
    };
    expect(burn(97)).toBeGreaterThan(burn(75) + 1);
  }, 90_000);

  it("signature abilities: only players whose trait has earned one, picked from ratings, and they show up in the play", () => {
    const all = save.players.filter((p) => p.t >= 0);
    for (const p of all) {
      const ab = abilityOf(p);
      if (!hasSignature(p)) expect(ab).toBeNull();
      else expect(ABILITY[ab!].name.length).toBeGreaterThan(2);
    }
    // Several different abilities exist among the league's receivers and quarterbacks.
    const kinds = (pos: string) => new Set(all.filter((p) => p.p === pos).map(abilityOf).filter(Boolean)).size;
    expect(kinds("WR")).toBeGreaterThanOrEqual(3);
    expect(kinds("QB")).toBeGreaterThanOrEqual(2);
    // Same ratings, star or not: a star pass rush gets home more often, a star line holds up longer.
    // (A "star" here is a proven Cornerstone; 80 strips the trait so the unit has no abilities.)
    const star = (l: Lineup, pick: (l: Lineup) => (Player | undefined)[], ovr: number): Lineup => {
      const ids = new Set(pick(l).map((p) => p?.id));
      const fix = (p: Player | undefined): Player | undefined => (p && ids.has(p.id) ? { ...p, ovr, dev: ovr >= 90 ? 3 : 0, ft: 40 } : p);
      const arr = (ps: Player[]) => ps.map((p) => fix(p) as Player);
      return { ...l, QB: fix(l.QB) as Player, RB: arr(l.RB), WR: arr(l.WR), TE: arr(l.TE), OT: arr(l.OT), IOL: arr(l.IOL), EDGE: arr(l.EDGE), IDL: arr(l.IDL), LB: arr(l.LB), CB: arr(l.CB), S: arr(l.S) };
    };
    const sacks = (dl: number, ol: number) => {
      let n = 0;
      let starred = 0;
      for (let k = 0; k < 64; k++) {
        const sim = new PlaySim({ off: star(L(k % 32), (x) => [...x.OT, ...x.IOL], ol), def: star(L((k + 7) % 32), (x) => [...x.EDGE, ...x.IDL], dl), play: PASS_PLAYS[2]!, look: "zone", los: 30, rng: makeRng(300 + k) });
        sim.snap();
        for (let i = 0; i < 200 && !sim.result; i++) sim.step();
        if (sim.result?.kind === "sack") n++;
        if (sim.events.some((e) => e.startsWith("star:"))) starred++;
      }
      return { n, starred };
    };
    const plain = sacks(80, 80);
    expect(plain.starred).toBe(0);
    expect(sacks(95, 80).n).toBeGreaterThan(plain.n + 3);
    expect(sacks(95, 80).starred).toBeGreaterThan(5);
    expect(sacks(80, 95).n).toBeLessThan(plain.n - 3);
  });

  it("defense that's worth playing: hands off he does his job, a timed swat and a hit stick matter, a juke beats the dive", () => {
    const run = (style: "ai" | "idle") => {
      const out: (PlayResult | null)[] = [];
      for (let k = 0; k < 20; k++) {
        const sim = new PlaySim({ off: L(k), def: L((k + 9) % 32), play: PASS_PLAYS[k % PASS_PLAYS.length]!, look: DEF_LOOKS[k % 4]!, los: 30, rng: makeRng(4000 + k) });
        if (style === "idle") sim.control(sim.ents.find((e) => e.role === "S1")!.id);
        sim.snap();
        for (let i = 0; i < 60 * 14 && !sim.result; i++) {
          botStep(sim);
          sim.step();
        }
        out.push(sim.result);
      }
      return out;
    };
    // Controlling a defender and not touching anything is exactly the computer's defense.
    expect(run("idle")).toEqual(run("ai"));
    // Swat timing at the catch point: same throws, the safety parked on the landing spot.
    const contest = (press: "none" | "timed") => {
      let caught = 0;
      for (let k = 0; k < 60; k++) {
        // A quick throw underneath (a deep ball into a parked safety is already a bad idea without any help).
        const sim = new PlaySim({ off: L(k % 32), def: L((k + 9) % 32), play: PASS_PLAYS[0]!, look: "deep", los: 30, rng: makeRng(5000 + k), ease: 4 });
        const me = sim.ents.find((e) => e.role === "S1")!;
        sim.control(me.id);
        sim.snap();
        for (let i = 0; i < 70; i++) sim.step();
        const wr = sim.targets.find((e) => e.role === "WR1")!;
        if (!sim.throwTo(wr.id, 0.3)) continue;
        for (let i = 0; i < 400 && sim.ball.air; i++) {
          const a = sim.ball.air;
          me.x = a.x1 + 0.4;
          me.y = a.y1 + 0.4;
          me.stun = 0;
          if (press === "timed" && a.dur - a.t < 0.2 && a.dur - a.t > 0.1) sim.swat();
          sim.step();
        }
        if (sim.phase === "run" || sim.result?.kind === "pass") caught++;
      }
      return caught;
    };
    expect(contest("timed")).toBeLessThan(contest("none") - 8);
    // The action button reads the moment.
    const sim = new PlaySim({ off: L(3), def: L(12), play: PASS_PLAYS[2]!, look: "zone", los: 30, rng: makeRng(8), ease: 4 });
    sim.control(sim.ents.find((e) => e.role === "S1")!.id);
    sim.snap();
    for (let i = 0; i < 100; i++) sim.step();
    expect(sim.defAction).toBe("hit");
    sim.throwTo(sim.targets[0]!.id, 0.5);
    expect(sim.defAction).toBe("swat");
    // Auto-switch only moves you when someone else is clearly closer to where the ball is going.
    const before = sim.userDef;
    sim.switchDef(1);
    const air = sim.ball.air!;
    const now = sim.byId.get(sim.userDef!)!;
    const was = sim.byId.get(before!)!;
    if (sim.userDef !== before) expect(Math.hypot(now.x - air.x1, now.y - air.y1)).toBeLessThan(Math.hypot(was.x - air.x1, was.y - air.y1) - 1.4);
  });

  it("turnovers are live: picks get run back (sometimes all the way), fumbles happen, and both replay exactly", () => {
    const seen = { int: 0, back: 0, six: 0, fum: 0, n: 0 };
    let checked = 0;
    for (let k = 0; k < 1400; k++) {
      const o = () => ({ off: L(k % 32), def: L((k + 11) % 32), play: ALL_PLAYS[k % ALL_PLAYS.length]!, look: DEF_LOOKS[k % 4]!, los: 20 + (k % 5) * 12, rng: makeRng(70000 + k) });
      const sim = new PlaySim(o());
      // A linebacker under a person's thumb who hit-sticks everything he gets near: that's where fumbles come from.
      const lb = sim.ents.find((e) => e.role === "LB1")!;
      sim.control(lb.id);
      sim.snap();
      let sawRet = false;
      for (let i = 0; i < 60 * 30 && !sim.result; i++) {
        botStep(sim);
        const me = sim.byId.get(sim.userDef!)!;
        const m = Math.hypot(sim.ball.x - me.x, sim.ball.y - me.y) || 1;
        if (sim.phase === "run") {
          sim.moveDef((sim.ball.x - me.x) / m, (sim.ball.y - me.y) / m);
          if (m < 1.4) sim.lunge();
        } else if (sim.phase === "ret") {
          sawRet = true;
          sim.moveDef(0, -1);
        }
        sim.step();
      }
      const r = sim.result!;
      expect(r).toBeTruthy();
      seen.n++;
      if (r.kind === "fum") {
        seen.fum++;
        expect(r.by).toBeTruthy();
        expect(o().los + r.yards).toBeLessThan(100);
      }
      if (r.kind === "int") {
        seen.int++;
        expect(sawRet).toBe(true);
        expect(r.ret).toBeGreaterThanOrEqual(0);
        // The man who picked it is the one a person on defense is running with.
        expect(sim.userDef).toBe(r.by!);
        if ((r.ret ?? 0) > 0) seen.back++;
        if (r.defTd) seen.six++;
      }
      if ((r.kind === "int" || r.kind === "fum") && checked < 12) {
        checked++;
        expect(replayDown(o(), JSON.parse(JSON.stringify(sim.inputs))).result).toEqual(r);
      }
    }
    expect(seen.int).toBeGreaterThan(10);
    // The offense tackles: about half of picks get a real return, and only a few go all the way.
    expect(seen.back).toBeGreaterThan(seen.int * 0.4);
    // (Picks are rarer now that a throw to an open man is safe, so a touchdown return may not show up in this many downs.)
    expect(seen.six).toBeLessThan(seen.int * 0.35);
    expect(seen.fum).toBeGreaterThan(3);
    expect(seen.fum).toBeLessThan(seen.n * 0.04);
    if (process.env["SHOW"]) console.log(seen);
  }, 30_000);

  it("playing the ball: he breaks on it himself, swat is the safe play, pick is the gamble, and you can set up before the snap", () => {
    const run = (mode: "none" | "swat" | "pick", frames: number) => {
      const out = { caught: 0, inc: 0, int: 0, n: 0, moved: 0 };
      for (let k = 0; k < 90; k++) {
        const sim = new PlaySim({ off: L(k % 32), def: L((k + 9) % 32), play: PASS_PLAYS[2]!, look: "deep", los: 30, rng: makeRng(6000 + k), ease: 4 });
        const me = sim.ents.find((e) => e.role === "S1")!;
        sim.control(me.id);
        sim.snap();
        for (let i = 0; i < 110; i++) sim.step();
        const wr = sim.targets.find((e) => e.role === "WR1")!;
        if (!sim.throwTo(wr.id, 0.5)) continue;
        out.n++;
        const air = sim.ball.air!;
        const d0 = Math.hypot(me.x - air.x1, me.y - air.y1);
        // React a few frames after the throw, the way a person does, and never touch the stick.
        for (let i = 0; i < 400 && sim.ball.air; i++) {
          if (i === frames && mode !== "none") sim.playBall(mode === "pick" ? 1 : 0);
          sim.step();
        }
        if (Math.hypot(me.x - air.x1, me.y - air.y1) < d0 - 2) out.moved++;
        for (let i = 0; i < 60 * 20 && !sim.result; i++) sim.step();
        const r = sim.result!;
        if (r.kind === "int") out.int++;
        else if (r.kind === "inc") out.inc++;
        else out.caught++;
      }
      return out;
    };
    const none = run("none", 0);
    const swat = run("swat", 12);
    const pick = run("pick", 12);
    const late = run("swat", 70);
    // One tap and he goes and gets there on his own.
    expect(swat.moved).toBeGreaterThan(swat.n * 0.6);
    // Swatting breaks up a lot more than leaving him alone; reacting late is worth much less.
    expect(swat.caught).toBeLessThan(none.caught - 10);
    expect(late.caught).toBeGreaterThan(swat.caught + 5);
    // Going for the pick gets more interceptions than swatting, and gives up more catches when it misses.
    expect(pick.int).toBeGreaterThan(swat.int + 4);
    expect(pick.caught).toBeGreaterThan(swat.caught);
    if (process.env["SHOW"]) console.log({ none, swat, pick, late });
    // Before the snap you can walk your man around (not across the line), and the down still replays.
    const o = () => ({ off: L(3), def: L(12), play: PASS_PLAYS[1]!, look: "zone" as const, los: 30, rng: makeRng(77) });
    const sim = new PlaySim(o());
    const s1 = sim.ents.find((e) => e.role === "S1")!;
    sim.control(s1.id);
    const [x0, y0] = [s1.x, s1.y];
    sim.moveDef(0.6, -1);
    for (let i = 0; i < 400; i++) sim.step();
    expect(sim.phase).toBe("pre");
    expect(s1.y).toBeLessThan(y0 - 3);
    expect(s1.y).toBeGreaterThanOrEqual(1.2);
    expect(s1.x).toBeGreaterThan(x0 + 1);
    sim.moveDef(0, 0);
    sim.snap();
    for (let i = 0; i < 60 * 20 && !sim.result; i++) {
      botStep(sim);
      sim.step();
    }
    expect(replayDown(o(), JSON.parse(JSON.stringify(sim.inputs))).result).toEqual(sim.result);
  });

  it("a person on defense: controls any defender, moves him, switches to the man nearest the ball", () => {
    const sim = new PlaySim({ off: L(6), def: L(20), play: PASS_PLAYS[2]!, look: "zone", los: 30, rng: makeRng(5), ease: 4 });
    const dl = sim.ents.find((e) => e.role === "DL1")!;
    const lb = sim.ents.find((e) => e.role === "LB2")!;
    expect(sim.control(dl.id)).toBe(true);
    expect(sim.control(sim.qb.id)).toBe(false);
    expect(sim.control(lb.id)).toBe(true);
    sim.snap();
    const x0 = lb.x;
    sim.moveDef(1, 0);
    for (let i = 0; i < 60; i++) sim.step();
    expect(lb.x).toBeGreaterThan(x0 + 4);
    // A faster linebacker covers more ground with the same stick.
    const fast = (spd: number) => {
      const s2 = new PlaySim({ off: L(6), def: tweak(L(20), (l) => l.LB, ["spd", "acc"], spd), play: PASS_PLAYS[2]!, look: "zone", los: 30, rng: makeRng(5), ease: 4 });
      const e = s2.ents.find((x) => x.role === "LB2")!;
      s2.control(e.id);
      s2.snap();
      s2.moveDef(1, 0);
      for (let i = 0; i < 60; i++) s2.step();
      return e.x;
    };
    expect(fast(95)).toBeGreaterThan(fast(65) + 1);
    // Throw it deep; switching takes the defender nearest where it will come down.
    sim.moveDef(0, 0);
    for (let i = 0; i < 90; i++) sim.step();
    const wr = sim.targets.find((e) => e.role === "WR1")!;
    expect(sim.throwTo(wr.id, 0.6)).toBe(true);
    sim.switchDef();
    const now = sim.byId.get(sim.userDef!)!;
    const air = sim.ball.air!;
    const d = (e: { x: number; y: number }) => Math.hypot(e.x - air.x1, e.y - air.y1);
    for (const e of sim.ents) if (e.side === "d" && !e.role.startsWith("DL") && e.id !== lb.id) expect(d(now)).toBeLessThanOrEqual(d(e) + 1e-9);
  });

  it("rushing the passer yourself: the blocker holds you, shedding in rhythm gets you home sooner, mashing doesn't add more", () => {
    const rush = (taps: "none" | "rhythm" | "mash") => {
      let free = 0;
      let sacks = 0;
      const n = 40;
      for (let k = 0; k < n; k++) {
        const sim = new PlaySim({ off: L(k % 32), def: L((k + 9) % 32), play: PASS_PLAYS[2]!, look: "zone", los: 30, rng: makeRng(900 + k) });
        const edge = sim.ents.find((e) => e.role === "DL3")!;
        sim.control(edge.id);
        sim.snap();
        let at = 0;
        for (let i = 0; i < 240 && !sim.result; i++) {
          const m = Math.hypot(sim.qb.x - edge.x, sim.qb.y - edge.y) || 1;
          sim.moveDef((sim.qb.x - edge.x) / m, (sim.qb.y - edge.y) / m);
          if (taps === "mash" || (taps === "rhythm" && i % 21 === 0)) sim.shed();
          if (!at && sim.t > 0.3 && sim.defAction !== "shed") at = sim.t;
          sim.step();
        }
        free += at || 4;
        if (sim.result?.kind === "sack" && sim.result.by === edge.id) sacks++;
      }
      return { free: free / n, sacks };
    };
    const none = rush("none");
    const rhythm = rush("rhythm");
    const mash = rush("mash");
    // Nobody walks in: even shedding well, the block costs most of a second.
    expect(rhythm.free).toBeGreaterThan(0.7);
    expect(rhythm.free).toBeLessThan(none.free - 0.5);
    expect(rhythm.sacks).toBeGreaterThan(none.sacks);
    // The cooldown is the limit, so hammering the button is no better than keeping time.
    expect(mash.free).toBeGreaterThan(rhythm.free - 0.2);
    if (process.env["SHOW"]) console.log(none, rhythm, mash);
  });

  it("a controlled defender can't just run through the line: a blocker picks him up, so no instant sacks", () => {
    let early = 0;
    for (let k = 0; k < 24; k++) {
      const sim = new PlaySim({ off: L(k % 32), def: L((k + 9) % 32), play: PASS_PLAYS[2]!, look: "zone", los: 30, rng: makeRng(800 + k) });
      const lb = sim.ents.find((e) => e.role === "LB1")!;
      sim.control(lb.id);
      sim.snap();
      for (let i = 0; i < 66 && !sim.result; i++) {
        // Straight at the quarterback, every step.
        const m = Math.hypot(sim.qb.x - lb.x, sim.qb.y - lb.y) || 1;
        sim.moveDef((sim.qb.x - lb.x) / m, (sim.qb.y - lb.y) / m);
        sim.step();
      }
      if (sim.result?.kind === "sack" && sim.result.by === lb.id) early++;
    }
    expect(early).toBeLessThanOrEqual(1);
  });

  it("a down with a person on defense replays from its inputs too, and the offense's play fits the situation", () => {
    const o = () => ({ off: L(6), def: L(20), play: PASS_PLAYS[1]!, look: "man" as const, los: 40, rng: makeRng(321) });
    const live = new PlaySim(o());
    const s1 = live.ents.find((e) => e.role === "S1")!;
    live.control(s1.id);
    live.snap();
    for (let i = 0; i < 60 * 14 && !live.result; i++) {
      botStep(live);
      if (i % 20 === 0) live.moveDef(Math.sin(i), -0.5);
      if (i === 100) live.swat();
      if (i === 130) live.switchDef();
      if (i === 150) live.lunge();
      live.step();
    }
    const again = replayDown(o(), JSON.parse(JSON.stringify(live.inputs)));
    expect(again.result).toEqual(live.result);
    expect(again.userDef).toBe(live.userDef);
    expect(live.inputs.some((i) => i[1] === "d")).toBe(true);
    // Short yardage leans on the run; third and long is almost all passes.
    const count = (down: number, togo: number) => {
      const rng = makeRng(9);
      let runs = 0;
      for (let i = 0; i < 300; i++) if (pickOffPlay(down, togo, 40, rng).kind === "run") runs++;
      return runs / 300;
    };
    expect(count(3, 1)).toBeGreaterThan(0.5);
    expect(count(3, 12)).toBeLessThan(0.15);
    const rng = makeRng(4);
    for (let i = 0; i < 200; i++) expect(pickOffPlay(1, 5, 95, rng).cat).not.toBe("deep");
  });

  it("a throw can't happen before the snap or after the play is over, and a sack ends it", () => {
    const sim = new PlaySim({ off: L(6), def: L(20), play: PASS_PLAYS[0]!, look: "blitz", los: 30, rng: makeRng(3) });
    expect(sim.throwTo(sim.targets[0]!.id)).toBe(false);
    sim.snap();
    for (let i = 0; i < 60 * 12 && !sim.result; i++) sim.step();
    expect(sim.result?.kind === "sack" || sim.result?.kind === "away").toBe(true);
    expect(sim.throwTo(sim.targets[0]!.id)).toBe(false);
  });
});

describe("Jump In: the spin move and timed jukes (Dec 22, 2026)", () => {
  const save = newSave(pack, 6, 0, 3);
  const L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
  /** Run every run play with a thumb that does `move` when `when` says so; returns yards a carry. */
  const carry = (move: (sim: PlaySim, gap: number, side: number) => void) => {
    let yards = 0;
    let n = 0;
    for (const t of [6, 12, 25, 0])
      for (const play of RUN_PLAYS)
        for (const look of DEF_LOOKS) {
          const sim = new PlaySim({ off: L(t), def: L((t + 11) % 32), play, look, los: 30, rng: makeRng(900 + n) });
          sim.snap();
          for (let i = 0; i < 60 * 14 && !sim.result; i++) {
            const c = sim.carrier();
            if (c && sim.phase === "run" && sim.ball.held === c.id) {
              let gap = 9;
              let side = 1;
              for (const e of sim.ents) {
                if (e.side !== "d" || e.blk || e.stun > 0) continue;
                const d = Math.hypot(e.x - c.x, e.y - c.y);
                if (d < gap) [gap, side] = [d, c.x >= e.x ? 1 : -1];
              }
              move(sim, gap, side);
            }
            sim.step();
          }
          yards += sim.result?.kind === "fum" ? 0 : (sim.result?.yards ?? 0);
          n++;
        }
    return yards / n;
  };

  it("a spin is a recorded input: the down replays to the same result", () => {
    const o = () => ({ off: L(6), def: L(17), play: RUN_PLAYS[0]!, look: "zone" as const, los: 30, rng: makeRng(41) });
    const sim = new PlaySim(o());
    sim.snap();
    for (let i = 0; i < 60 * 14 && !sim.result; i++) {
      if (i % 25 === 0) sim.spin();
      sim.step();
    }
    expect(sim.inputs.some((x) => x[2] === "spin")).toBe(true);
    expect(replayDown(o(), JSON.parse(JSON.stringify(sim.inputs))).result).toEqual(sim.result);
  });

  it("timing is the skill: a move at the right moment gains yards, mashing the button gains nothing", () => {
    const none = carry(() => {});
    const timedSpin = carry((sim, gap) => void (gap < 1.6 && sim.spin()));
    const timedJuke = carry((sim, gap, side) => void (gap < 1.35 && sim.juke(side)));
    const mash = carry((sim) => void sim.spin());
    expect(timedSpin).toBeGreaterThan(none + 0.3);
    expect(timedJuke).toBeGreaterThan(none + 1);
    expect(mash).toBeLessThan(timedSpin);
    expect(mash).toBeLessThan(none + 0.3);
  }, 60_000);
});

describe("Jump In: the catch button (Dec 22, 2026)", () => {
  const save = newSave(pack, 6, 0, 3);
  const L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
  /** Every pass play with the bot throwing and a thumb that presses CATCH `before` seconds ahead of the ball landing (null = never). */
  const throws = (before: number | null) => {
    let cmp = 0;
    let att = 0;
    let int = 0;
    let n = 0;
    for (const t of [6, 12, 25, 0, 17, 3])
      for (const play of PASS_PLAYS)
        for (const look of DEF_LOOKS) {
          const sim = new PlaySim({ off: L(t), def: L((t + 11) % 32), play, look, los: 30, rng: makeRng(1300 + n++) });
          sim.snap();
          let thrown = false;
          for (let i = 0; i < 60 * 14 && !sim.result; i++) {
            botStep(sim);
            const air = sim.ball.air;
            if (air) thrown = true;
            if (air && before !== null && air.dur - air.t <= before) sim.grab();
            if (thrown && !air && sim.phase === "run") break;
            sim.step();
          }
          if (!thrown) continue;
          att++;
          if (sim.result?.kind === "int") int++;
          else if (sim.result?.kind !== "inc") cmp++;
        }
    return { cmp: cmp / att, int: int / att };
  };

  it("a timed press helps, and pressing too soon doesn't use it up", () => {
    const none = throws(null);
    const timed = throws(0.2);
    // Pressing from the moment it leaves his hand: the early ones are ignored, the first one inside the window counts.
    const mash = throws(5);
    expect(timed.cmp).toBeGreaterThan(none.cmp + 0.02);
    expect(timed.int).toBeLessThanOrEqual(none.int);
    expect(mash.cmp).toBeGreaterThan(none.cmp + 0.01);
    expect(mash.cmp).toBeLessThanOrEqual(timed.cmp + 0.005);
  }, 60_000);
});

describe("Jump In: the strip (Dec 22, 2026)", () => {
  const save = newSave(pack, 6, 0, 3);
  const L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
  /** Run plays against a linebacker you control who runs at the ball and, in range, does `move`. */
  const chase = (move: (sim: PlaySim) => void) => {
    let fum = 0;
    let yards = 0;
    let n = 0;
    for (let k = 0; k < 6; k++)
      for (const t of [6, 12, 25, 0, 17, 3])
        for (const play of RUN_PLAYS.filter((p) => !p.form)) {
          const sim = new PlaySim({ off: L(t), def: L((t + 11) % 32), play, look: "zone", los: 30, rng: makeRng(2100 + n) });
          const lb = sim.ents.find((e) => e.role === "LB2")!;
          sim.control(lb.id);
          sim.snap();
          for (let i = 0; i < 60 * 14 && !sim.result; i++) {
            botStep(sim);
            const d = Math.hypot(sim.ball.x - lb.x, sim.ball.y - lb.y) || 1;
            sim.moveDef((sim.ball.x - lb.x) / d, (sim.ball.y - lb.y) / d);
            if (d < 1.5) move(sim);
            sim.step();
          }
          if (sim.result?.kind === "fum") fum++;
          yards += sim.result?.kind === "fum" ? 0 : (sim.result?.yards ?? 0);
          n++;
        }
    return { fum: fum / n, yards: yards / n };
  };

  it("more fumbles, more missed tackles: a gamble, and a recorded input that replays", () => {
    const plain = chase(() => {});
    const strip = chase((sim) => void sim.strip());
    expect(strip.fum).toBeGreaterThan(plain.fum * 1.8);
    expect(strip.yards).toBeGreaterThan(plain.yards);
    const o = () => ({ off: L(6), def: L(17), play: RUN_PLAYS[1]!, look: "man" as const, los: 30, rng: makeRng(77) });
    const sim = new PlaySim(o());
    sim.control(sim.ents.find((e) => e.role === "LB1")!.id);
    sim.snap();
    for (let i = 0; i < 60 * 14 && !sim.result; i++) {
      if (i % 30 === 10) sim.strip();
      sim.step();
    }
    expect(replayDown(o(), JSON.parse(JSON.stringify(sim.inputs))).result).toEqual(sim.result);
  }, 90_000);
});

// Dec 23, 2026 (Cory: "if you are able to perfect not using the target pass it should be quite a bit better and have
// way more upside"; "half the time i have a deep/contested catch i cant even tell it was a catch").
describe("Jump In: free aim and coming down with it", () => {
  const save = newSave(pack, 6, 0, 3);
  const L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
  /** Throw to the first read a second and a half in: locked, or free and `off` yards from where he'll be. */
  const throwAll = (free: boolean, off: number) => {
    let yards = 0;
    let caught = 0;
    let n = 0;
    for (const play of PASS_PLAYS)
      for (const look of DEF_LOOKS)
        for (let k = 0; k < 4; k++) {
          const sim = new PlaySim({ off: L((k * 3) % 32), def: L((k * 3 + 7) % 32), play, look, los: 30, rng: makeRng(9000 + n) });
          sim.snap();
          for (let i = 0; i < 60 * 14 && !sim.result; i++) {
            if (sim.phase === "live" && sim.t >= 1.5) {
              // (The locked aim knows where he'll be; the free throw is measured from there.)
              const r = sim.targets.find((x) => x.role === play.read) ?? sim.targets[0]!;
              const a = sim.aimAt(r.x, r.y, "lob");
              // (Misses go every way round him, not just to one side.)
              if (free) sim.throwAt(a.x + Math.cos(n * 2.4) * off, a.y + Math.sin(n * 2.4) * off, "lob", 0.4, 1);
              else sim.throwAt(r.x, r.y, "lob", 0.4);
            }
            sim.step();
          }
          n++;
          if (sim.result?.kind === "pass") {
            caught++;
            yards += sim.result.yards;
          }
        }
    return { yds: yards / n, cmp: caught / n };
  };

  it("a perfect free throw beats a locked one by a lot, and a bad one is worse", () => {
    const locked = throwAll(false, 0);
    const perfect = throwAll(true, 0);
    const bad = throwAll(true, 5);
    expect(perfect.yds).toBeGreaterThan(locked.yds * 1.3);
    expect(perfect.cmp).toBeGreaterThanOrEqual(locked.cmp - 0.02);
    expect(bad.yds).toBeLessThan(locked.yds);
    expect(bad.cmp).toBeLessThan(locked.cmp - 0.1);
  }, 60_000);

  it("a contested catch is held long enough to be seen before the tackle, and a free throw replays exactly", () => {
    let seen = 0;
    for (let k = 0; k < 200 && seen < 12; k++) {
      const o = () => ({ off: L(k % 32), def: L((k + 9) % 32), play: PASS_PLAYS[k % PASS_PLAYS.length]!, look: DEF_LOOKS[k % 4]!, los: 40, rng: makeRng(5200 + k) });
      const sim = new PlaySim(o());
      sim.snap();
      let at = -1;
      for (let i = 0; i < 60 * 14 && !sim.result; i++) {
        if (sim.phase === "live" && sim.t >= 1.7) {
          const r = sim.targets[k % sim.targets.length]!;
          sim.throwAt(r.x, r.y + 1, "lob", 0.4, k % 2);
        }
        sim.step();
        if (at < 0 && sim.events.some((e) => /^catch:(jump|traffic|dive)/.test(e))) at = sim.t;
      }
      if (at < 0 || sim.result?.td) continue;
      seen++;
      expect(sim.t - at).toBeGreaterThan(0.15);
      expect(replayDown(o(), JSON.parse(JSON.stringify(sim.inputs))).result).toEqual(sim.result);
    }
    expect(seen).toBeGreaterThan(5);
  }, 60_000);
});
