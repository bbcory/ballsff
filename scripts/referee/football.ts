// An independent judge of arcade football: does the better player win? Person against person, same team on both sides, whole
// matches under the game's own online rules with the arcade option on. The people here were written from
// docs/arcade-gameplay-football.md only; none of the gameplay chat's own scripted people were looked at or used.
//   GAME=<copy of the app> bun scripts/referee/football.ts good masher 200 [first seed]      (run it through heavy.sh)
// A person sees the field as it was one reaction ago, and only what his side's screen shows.
import { readFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
const G = `${process.env["GAME"] ?? "../foot-play"}/src/lib/rebuild`.replace(/\\/g, "/");
const from = (f: string) => import(/^[A-Z]:|^\//i.test(G) ? `${G}/${f}` : `${process.cwd()}/${G}/${f}`);
const [{ PlaySim, applyInput }, match, { PASS_PLAYS, RUN_PLAYS, ALL_LOOKS }, { startOf }, { autoDepth, lineupFrom }, { newSave, rosterOf }] = await Promise.all(["play/sim", "play/match", "play/design", "play/arcade", "depth", "season"].map(from));

export type Level = "good" | "average" | "masher";
const SKILL = {
  /** Reaction (seconds: middle, spread, least, most), share of cues missed, share misread, how far off a timed press is. */
  good: { react: [0.26, 0.025, 0.22, 0.3], miss: 0.08, wrong: 0.07, timing: 0.045 },
  average: { react: [0.37, 0.05, 0.28, 0.5], miss: 0.5, wrong: 0.15, timing: 0.1 },
} as const;
interface Seen { t: number; phase: string; ents: { id: string; side: string; role: string; x: number; y: number; vx: number; vy: number; down: boolean; blk: boolean }[]; duel: any; rusher: any; cue: any; locked: string | null; tell: number; jump: boolean; rings: Record<string, number>; air: any; eyes: string | null; held: string | null; me: string | null; pressure: number; open: boolean }
const hyp = Math.hypot;

class Person {
  log: Seen[] = [];
  react = 0.25;
  /** Things already answered this down, and presses waiting for their moment. */
  done = new Set<string>();
  plan: { at: number; go: () => void }[] = [];
  next = 0;
  stick: [number, number] = [0, 0];
  presses = 0;
  asks = 0;
  constructor(public level: Level, public side: "o" | "d", public sim: any, public rng: any) {
    const s = level === "masher" ? SKILL.average : SKILL[level];
    this.react = Math.max(s.react[2], Math.min(s.react[3], s.react[0] + this.bell() * s.react[1]));
  }
  bell() { return Math.sqrt(-2 * Math.log(1 - this.rng.next())) * Math.cos(6.2832 * this.rng.next()); }
  do(action: string, ...args: any[]) { this.presses++; applyInput(this.sim, [this.sim.tick, this.side, action, ...args]); }
  look() {
    const s = this.sim, o = this.side === "o";
    this.log.push({
      t: s.t, phase: s.phase, held: s.ball.held, me: s.userDef, pressure: o ? s.pressure : 0, open: o && !!s.catchIsOpen,
      ents: s.ents.map((e: any) => ({ id: e.id, side: e.side, role: e.role, x: e.x, y: e.y, vx: e.vx, vy: e.vy, down: e.stun > 0 || e.pose === "down", blk: !!e.blk })),
      duel: o && s.duel ? { ...s.duel } : null, rusher: o && s.rusher ? { ...s.rusher } : null,
      cue: o ? null : s.cue, locked: o ? null : (s.lockedBy?.id ?? null), tell: o ? 0 : s.tellNow, jump: !o && !!s.canJump,
      rings: o ? { ...s.rings } : {}, air: s.ball.air ? { ...s.ball.air } : null, eyes: o ? null : s.eyes,
    });
  }
  /** A cue seen for the first time: does he answer it, and rightly? Decided once. */
  answers(key: string): "right" | "wrong" | null {
    if (this.done.has(key)) return null;
    this.done.add(key);
    this.asks++;
    const s = SKILL[this.level as "good" | "average"];
    if (this.rng.next() < s.miss) return null;
    return this.rng.next() < s.wrong ? "wrong" : "right";
  }
  /** Press so it lands `lead` seconds before the moment, as well as his thumb can. */
  timed(moment: number, lead: number, go: () => void) {
    this.plan.push({ at: Math.max(this.sim.t, moment - lead + this.bell() * SKILL[this.level as "good" | "average"].timing), go });
  }
  step() {
    this.look();
    const s = this.sim;
    if (this.level === "masher") return this.mash();
    for (const p of this.plan.filter((p) => p.at <= s.t)) p.go();
    this.plan = this.plan.filter((p) => p.at > s.t);
    // Between his ears it is a moment ago. (Before the snap the clock stands still, so count pictures.)
    const v = this.log[this.log.length - 1 - Math.round(this.react * 60)];
    if (!v) return;
    this.side === "o" ? this.attack(v) : this.defend(v);
  }
  // ── throwing buttons around ──
  mash() {
    const s = this.sim, r = this.rng, now = this.log.length / 60;
    if (now < this.next) return;
    this.next = now + 0.1 + r.next() * 0.14;
    if (r.next() < 0.3) this.stick = [r.next() * 2 - 1, this.side === "o" ? r.next() * 1.3 - 0.3 : r.next() * 2 - 1];
    const one = (l: (() => void)[]) => l[Math.floor(r.next() * l.length)]!();
    if (this.side === "o") {
      if (s.phase === "live") {
        this.do("moveQb", ...this.stick);
        // Somebody new still wants to throw it to a man, only not to the right one.
        const t = s.targets[Math.floor(r.next() * s.targets.length)];
        if (r.next() < 0.09 && t && s.t > 0.4) this.do("throwAt", t.x, t.y, r.next() < 0.5 ? "bullet" : "lob", 0.1);
        else if (r.next() < 0.3) this.do("dodge");
      } else if (s.phase === "air") this.do("grab", Math.floor(r.next() * 3));
      else if (s.phase === "run") {
        this.do("steerDir", ...this.stick);
        one([() => this.do("juke", r.next() < 0.5 ? -1 : 1), () => this.do("spin"), () => this.do("truck"), () => this.do("hurdle")]);
      }
      if (r.next() < 0.1) this.do("igniteO");
    } else {
      this.do("moveDef", ...this.stick);
      if (s.phase === "live") one([() => this.do("jump"), () => this.do("rushMove", Math.floor(r.next() * 3)), () => this.do("switchDef")]);
      else if (s.phase === "air") one([() => this.do("playBall", 0), () => this.do("playBall", 1), () => this.do("switchDef")]);
      else if (s.phase === "run") one([() => this.do("lunge"), () => this.do("wrap"), () => this.do("strip"), () => this.do("switchDef"), () => this.do("rushMove", Math.floor(r.next() * 3))]);
      if (r.next() < 0.1) this.do("igniteD");
    }
  }
  // ── with the ball ──
  attack(v: Seen) {
    const s = this.sim, sharp = this.level === "good";
    if (s.heat.o >= 1 && !s.lit.o && !this.done.has("fire") && (!sharp || this.sit.down >= 3 || this.sit.yl >= 70 || this.sit.down === 1)) (this.done.add("fire"), this.do("igniteO"));
    const qb = v.ents.find((e) => e.role === "QB")!;
    if (v.phase === "live" && s.phase === "live") {
      if (v.rusher) {
        const a = this.answers(`rush${v.rusher.id}`);
        if (a) this.timed(v.t + v.rusher.eta, 0.13, () => s.phase === "live" && this.do("dodge"));
      }
      // Drift off whoever is nearest.
      const near = v.ents.filter((e) => e.side === "d" && !e.blk && !e.down).sort((a, b) => hyp(a.x - qb.x, a.y - qb.y) - hyp(b.x - qb.x, b.y - qb.y))[0];
      const want: [number, number] = near && hyp(near.x - qb.x, near.y - qb.y) < 4 && near.y < 3 ? [Math.sign(qb.x - near.x) * 0.7, -0.2] : [0, 0];
      if (want[0] !== this.stick[0]) ((this.stick = want), this.do("moveQb", ...want));
      if (v.t < 0.75 || this.done.has("thrown")) return;
      const men = Object.entries(v.rings).map(([id, ring]) => ({ e: v.ents.find((x) => x.id === id)!, ring })).filter((m) => m.e);
      const gain = (e: { y: number }) => Math.min(e.y, 22) + (e.y >= this.sit.togo ? 6 : 0);
      const open = men.filter((m) => m.ring === 2).sort((a, b) => gain(b.e) - gain(a.e));
      const late = v.t > 2.7 || v.pressure > 0.65;
      // An average player often doesn't see the open man at once, or picks the wrong one.
      let go = open[0];
      if (go && v.t < 1.7 && go.e.y < Math.min(6, this.sit.togo) && !late) go = undefined;
      if (!sharp && go && this.rng.next() > 0.045) go = undefined;
      if (!sharp && !go && this.rng.next() < 0.006) go = men[Math.floor(this.rng.next() * men.length)];
      if (!go && late) {
        const half = men.filter((m) => m.ring === 1).sort((a, b) => a.e.y - b.e.y)[0];
        if (half && (sharp ? this.sit.down >= 3 || v.t > 3.2 : true)) go = half;
        else if (v.t > 3.4 && sharp && this.sit.down < 4) return void (this.done.add("thrown"), this.do("throwAway"));
      }
      if (!go) return;
      this.done.add("thrown");
      const off = sharp ? 0.5 : 1.3, d = hyp(go.e.x - qb.x, go.e.y - qb.y);
      this.do("throwAt", go.e.x + go.e.vx * this.react + this.bell() * off, go.e.y + go.e.vy * this.react + this.bell() * off, d > 18 ? "lob" : "bullet", sharp ? 0.35 : 0.2);
    } else if (v.phase === "air" && s.phase === "air" && v.air) {
      const a = this.answers("catch");
      if (!a) return;
      const crowd = v.ents.some((e) => e.side === "d" && hyp(e.x - v.air.x1, e.y - v.air.y1) < 3.2);
      const kind = a === "wrong" ? Math.floor(this.rng.next() * 3) : v.open && !crowd ? 2 : crowd ? 1 : 0;
      this.timed(v.t + v.air.dur - v.air.t, 0.1, () => s.phase === "air" && this.do("grab", kind));
    } else if (v.phase === "run" && s.phase === "run") {
      const c = v.ents.find((e) => e.id === v.held);
      if (!c) return;
      if (v.duel) {
        const a = this.answers(`duel${v.duel.id}${v.duel.how}`);
        const best = ({ low: "hurdle", square: "juke", side: "truck", wrap: "truck" } as Record<string, string>)[v.duel.how]!;
        const all = ["hurdle", "juke", "truck", "spin"];
        const act = a === "right" ? best : a === "wrong" ? all[Math.floor(this.rng.next() * 4)]! : "";
        const foe = v.ents.find((e) => e.id === v.duel.id);
        if (act) this.timed(v.t + v.duel.eta, 0.12, () => s.phase === "run" && (act === "juke" ? this.do("juke", (foe?.x ?? 0) > c.x ? -1 : 1) : this.do(act)));
      }
      // Run where there is grass: seven ways to go, away from men who are free, toward the goal.
      if (this.log.length % (sharp ? 6 : 14)) return;
      let [best, way]: [number, [number, number]] = [-1e9, [0, 1]];
      for (let k = -3; k <= 3; k++) {
        const a = k * 0.36, [ux, uy] = [Math.sin(a), Math.cos(a)];
        let w = uy * 3.2 + (sharp ? 0 : this.bell() * 0.7);
        for (const T of [0.35, 0.8]) {
          const [x, y] = [c.x + ux * 7 * T, c.y + uy * 7 * T];
          if (x < 1.5 || x > 38.5) w -= 4;
          for (const e of v.ents) if (e.side === "d" && !e.down && !e.blk) w -= 5 * Math.exp(-((hyp(e.x + e.vx * T - x, e.y + e.vy * T - y) / 2.6) ** 2));
        }
        if (w > best) [best, way] = [w, [ux, uy]];
      }
      this.do("steerDir", ...way);
    }
  }
  sit = { down: 1, togo: 10, yl: 25 };
  // ── without it ──
  defend(v: Seen) {
    const s = this.sim, sharp = this.level === "good";
    if (s.heat.d >= 1 && !s.lit.d && !this.done.has("fire") && (!sharp || this.sit.down >= 2 || this.sit.yl >= 70)) (this.done.add("fire"), this.do("igniteD"));
    const me = v.ents.find((e) => e.id === v.me);
    if (!me || s.phase === "done") return;
    const go = (x: number, y: number) => {
      const [dx, dy] = [x - me.x - me.vx * this.react, y - me.y - me.vy * this.react], m = hyp(dx, dy);
      this.do("moveDef", m < 0.4 ? 0 : dx / m, m < 0.4 ? 0 : dy / m);
    };
    if (v.locked && (v.phase === "live" || v.phase === "run")) {
      const a = this.answers(`lock${v.locked}${v.tell}${Math.floor(v.t / 0.95)}`);
      if (a) this.do("rushMove", a === "right" ? v.tell : Math.floor(this.rng.next() * 3));
    }
    if (v.phase === "live" && s.phase === "live") {
      // Sit under the man the quarterback looks at; jump when he has looked a while.
      const eye = v.eyes && v.ents.find((e) => e.id === v.eyes);
      const held = eye && this.log.slice(-Math.round((this.react + 0.25) * 60) - 1, -Math.round(this.react * 60)).every((x) => x.eyes === v.eyes);
      if (v.jump && eye && held && hyp(eye.x - me.x, eye.y - me.y) < 9 && this.answers(`eyes${v.eyes}`) === "right") this.do("jump");
      if (this.log.length % 8 === 0) {
        const near = v.ents.filter((e) => e.side === "o" && /WR|SLOT|TE|RB/.test(e.role) && e.y > 0).sort((a, b) => hyp(a.x - me.x, a.y - me.y) - hyp(b.x - me.x, b.y - me.y))[0];
        if (sharp && near && hyp(near.x - me.x, near.y - me.y) < 8) go(near.x + near.vx * 0.3, near.y - 0.8 + near.vy * 0.3);
        else this.do("moveDef", 0, 0);
      }
    } else if (v.phase === "air" && v.air && s.phase === "air") {
      const land = v.t + v.air.dur - v.air.t, near = (e: any) => hyp(e.x - v.air.x1, e.y - v.air.y1);
      if (near(me) > 7 && !this.done.has("sw")) {
        this.done.add("sw");
        if (sharp || this.rng.next() < 0.5) return this.do("switchDef");
      }
      if (this.log.length % 5 === 0) go(v.air.x1, v.air.y1);
      const a = this.answers("ball");
      const man = v.ents.find((e) => e.id === v.air.to);
      if (a) this.timed(land, 0.12, () => s.phase === "air" && this.do("playBall", a === "wrong" ? Math.round(this.rng.next()) : man && near(me) + 0.6 < near(man) ? 1 : 0));
    } else if (v.phase === "run" && s.phase === "run") {
      const c = v.ents.find((e) => e.id === v.held);
      if (!c) return;
      const d = hyp(c.x - me.x, c.y - me.y);
      const mates = v.ents.filter((e) => e.side === "d" && e !== me && !e.down && !e.blk && !e.role.startsWith("DL"));
      const closer = Math.min(99, ...mates.map((e) => hyp(c.x + c.vx * 0.4 - e.x, c.y + c.vy * 0.4 - e.y)));
      if ((me.down || closer < d - 3) && this.log.length > this.next) {
        this.next = this.log.length + 45;
        if (this.answers(`sw${this.log.length}`)) return this.do("switchDef");
      }
      const T = Math.min(1.2, d / 9);
      if (this.log.length % (sharp ? 4 : 10) === 0) go(c.x + c.vx * (T + this.react), c.y + c.vy * (T + this.react));
      if (d < 4.2 && v.cue) {
        const a = this.answers(`hit${v.me}${v.cue}`);
        const act = (a === "right") === (v.cue === "cut") ? "wrap" : "lunge";
        const eta = Math.max(0, (d - 0.95) / Math.max(3, hyp(c.vx - me.vx, c.vy - me.vy)));
        if (a) this.timed(v.t + eta, act === "wrap" ? 0.25 : 0.13, () => s.phase === "run" && this.do(act));
      }
    }
  }
}

const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8"));
const save = newSave(pack, 6, 0, 3);
const lineup = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));

export function game(levels: [Level, Level], teams: [number, number], seed: number) {
  const m = match.newMatch(seed, { drives: 3, pick: 20, start: "own25", fourth: "normal", style: "normal", turbo: false, overtime: true, arcade: true });
  if (!m.heat) throw new Error("this copy has no arcade football");
  const L = teams.map(lineup), rng = makeRng(seed * 7919 + 13);
  const st = { downs: 0, time: 0, asks: [0, 0], kinds: {} as Record<string, number>, lead: 0, swaps: 0 };
  while (!m.over && st.downs < 400) {
    const o = m.poss as 0 | 1, d = (1 - o) as 0 | 1, sit = { down: m.down, togo: m.togo, yl: m.yl };
    // Everybody kicks and punts at the same sensible times: what is judged is the playing.
    if (m.down === 4 && !(m.togo <= 2 && m.yl >= 45)) { match.applyFourth(m, m.yl >= 60 ? "fg" : "punt"); continue; }
    const pick = (l: any[]) => l[Math.floor(rng.next() * l.length)];
    const run = levels[o] === "masher" ? rng.next() < 0.5 : rng.next() < (m.togo <= 3 ? 0.6 : m.down >= 3 ? 0.12 : 0.42);
    let play = pick(run ? RUN_PLAYS : PASS_PLAYS);
    if (levels[o] !== "masher") for (let k = 0; k < 4 && m.recent[o].includes(play.id); k++) play = pick(run ? RUN_PLAYS : PASS_PLAYS);
    const look = levels[d] === "masher" ? pick(ALL_LOOKS) : m.togo <= 3 ? pick(["man", "box", "zone"]) : m.down >= 3 && m.togo >= 8 ? pick(["deep", "cover2", "zone", "twoman"]) : pick(["zone", "cover2", "man", "blitz"]);
    const sim = new PlaySim({ off: L[o], def: L[d], play, look, los: m.yl, rng: makeRng(match.downSeed(m)), seen: m.recent[o], arcade: startOf(m.heat, o, null, m.down, m.yl) });
    const lb = sim.ents.find((e: any) => e.side === "d" && e.role === "LB1");
    if (lb) sim.control(lb.id);
    const A = new Person(levels[o], "o", sim, rng), B = new Person(levels[d], "d", sim, rng);
    A.sit = B.sit = sit;
    for (let i = 0; i < 25; i++) (A.look(), B.look());
    sim.snap();
    let n = 0;
    while (!sim.result && n++ < 60 * 20) {
      // Neither always moves first.
      if (n % 2) (A.step(), B.step()); else (B.step(), A.step());
      if (!sim.result) sim.step();
      sim.events.length = 0;
    }
    if (!sim.result) sim.throwAway();
    if (!sim.result) throw new Error(`a down that never ended (seed ${seed})`);
    st.downs++; st.time += sim.t; st.asks[o] += A.asks; st.asks[d] += B.asks;
    st.kinds[sim.result.kind] = (st.kinds[sim.result.kind] ?? 0) + 1;
    match.applyDown(m, sim.result, play.id);
    const lead = Math.sign(m.score[0] - m.score[1]);
    if (lead && lead !== st.lead) (st.lead && st.swaps++, (st.lead = lead));
  }
  return { score: m.score as [number, number], ...st };
}
/** Win share of the first level, half the draws counted, and how sure that is (95%). */
export function pairing(a: Level, b: Level, n: number, seed0: number, gap = 0) {
  let [w, l, t, downs, time, swaps, close] = [0, 0, 0, 0, 0, 0, 0];
  const asks = [0, 0], pts = [0, 0];
  for (let i = 0; i < n; i++) {
    const seat = i % 2, T = (i >> 1) % 32;
    const g = game(seat ? [b, a] : [a, b], [T, T], seed0 + i);
    const [me, he] = seat ? [g.score[1], g.score[0]] : g.score;
    me > he ? w++ : me < he ? l++ : t++;
    downs += g.downs; time += g.time; swaps += g.swaps; close += Math.abs(me - he) <= 7 ? 1 : 0;
    pts[0]! += me; pts[1]! += he; asks[0]! += g.asks[seat]!; asks[1]! += g.asks[1 - seat]!;
  }
  void gap;
  const p = (w + t / 2) / n, e = 1.96 * Math.sqrt((p * (1 - p)) / n);
  return `${a} v ${b}: ${(p * 100).toFixed(1)}% (±${(e * 100).toFixed(1)})  won ${w} lost ${l} tied ${t} | points ${(pts[0]! / n).toFixed(1)}-${(pts[1]! / n).toFixed(1)} | ${(downs / n).toFixed(0)} downs of ${(time / downs).toFixed(1)} s | lead changes ${(swaps / n).toFixed(2)}, within 7: ${((close / n) * 100).toFixed(0)}% | seconds between cues answered or missed ${(time / asks[0]!).toFixed(1)} / ${(time / asks[1]!).toFixed(1)}`;
}
if (import.meta.main) {
  const [a = "good", b = "masher", n = "200", s = "880000"] = process.argv.slice(2);
  const t = Date.now();
  console.log(pairing(a as Level, b as Level, Number(n), Number(s)), `| ${((Date.now() - t) / 1000).toFixed(0)} s`);
}
