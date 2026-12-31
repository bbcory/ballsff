/**
 * Career · Basketball world — the ten practice drills and the combine as things he plays, on the same court engine and
 * with the same buttons as a game (rebuild/nba/play/sim.ts). A drill is a short set of reps. Each rep sets up a small
 * scene (one shooter, a man on him, a pick and roll, a ball coming off the rim), waits for how it ends, and is worth 0
 * to 1. The score handed back is 0 to 100: about 60 is an ordinary day.
 *
 * Pure: no screen, no clock of its own, and the same seed with the same presses always scores the same. The screen is
 * src/components/career/nba/world/drill-screen.tsx.
 */
import { makeRng, mixSeed, type Rng } from "@/lib/games/rng";
import { CT, rimDist } from "@/lib/rebuild/nba/play/court";
import { HZ, HoopSim, topOf, type Ent, type Ev, type MoveKind, type PPlayer } from "@/lib/rebuild/nba/play/sim";
import type { NPos } from "@/lib/rebuild/nba/types";
import type { CareerPlayer } from "../../contract";
import { fullMate, makeMate } from "./people";
import { liftBy, meId, mePlayer, overall, TUNED } from "./ratings";

export type DrillId = "spot" | "pull" | "ft" | "finish" | "post" | "cones" | "pnr" | "slide" | "rim" | "box" | "lane" | "sprint" | "vert" | "shoot" | "last";
export interface Words { big: string; top: string; low: string }
type XY = [number, number];

interface Def {
  name: string;
  /** What to do, in one or two plain lines, before it starts. */
  how: string;
  reps: number;
  /** Seconds a rep may take. */
  limit: number;
  side: 0 | 1;
}
export const DRILL_PLAY: Record<DrillId, Def> = {
  spot: { name: "Spot-up shooting", how: "Two shots from each of five spots. Hold SHOOT and let go at the top of the jump.", reps: 10, limit: 5, side: 0 },
  shoot: { name: "Shooting drill", how: "Twenty-five threes, five from each spot. Hold SHOOT and let go at the top.", reps: 25, limit: 4, side: 0 },
  ft: { name: "Free throws, tired", how: "Ten in a row with heavy legs. The gold window is smaller than usual.", reps: 10, limit: 6, side: 0 },
  pull: { name: "Off the dribble", how: "Get your man leaning with MOVE, then pull up inside the three-point line. A clean look counts even when it misses.", reps: 6, limit: 8, side: 0 },
  finish: { name: "Finish through contact", how: "Drive at the big man and score at the rim. Drawing the foul counts too.", reps: 6, limit: 7, side: 0 },
  post: { name: "Post moves", how: "You catch it on the block with a man on your back. Use MOVE to turn him, then score close.", reps: 6, limit: 8, side: 0 },
  cones: { name: "Handle through traffic", how: "Weave down the line of men, one side and then the other. Press MOVE as you reach each one, then lay it in.", reps: 3, limit: 13, side: 0 },
  pnr: { name: "Pick-and-roll reads", how: "Come off the screen and make the right play. A basket off your pass is worth the most.", reps: 6, limit: 12, side: 0 },
  slide: { name: "Stay in front", how: "Keep him out of the paint. Drag your left thumb to slide with him, and press the big button to go up when he shoots.", reps: 6, limit: 14, side: 1 },
  rim: { name: "Protect the rim", how: "He's coming downhill. Meet him, stay down until he goes up, then press the big button.", reps: 6, limit: 12, side: 1 },
  box: { name: "Box out", how: "The shot is going up and it's going to miss. Get between your man and the ball, then JUMP for it.", reps: 6, limit: 7, side: 1 },
  lane: { name: "Lane agility", how: "Once around the paint and back the other way. Touch every man. Shortest line wins.", reps: 1, limit: 25, side: 0 },
  sprint: { name: "Three-quarter sprint", how: "Wait for GO, then run straight at the far man. Leave early and it's a slow time.", reps: 2, limit: 9, side: 0 },
  last: { name: "Last shot", how: "One ball. Get free and shoot before the clock runs out.", reps: 1, limit: 6, side: 0 },
  vert: { name: "Vertical leap", how: "Three jumps, best one counts. Press JUMP when the marker is in the gold.", reps: 3, limit: 9, side: 0 },
};
/** The drill behind a todo ("drill:spot", "combine:lane", "workout:post"). */
export const drillIdOf = (todo: string): DrillId | null => {
  const id = todo.split(":")[1] ?? todo;
  return id in DRILL_PLAY ? (id as DrillId) : null;
};

const FIVE: XY[] = [[2.3, 6.5], [8.4, 23], [25, 30.2], [41.6, 23], [47.7, 6.5]];
const SHOTS: DrillId[] = ["spot", "shoot", "ft"];
const RUNS: DrillId[] = ["cones", "lane", "sprint", "vert"];
/** Men standing in for cones: the weave, the four corners of the paint, the finish line. */
const WEAVE: XY[] = [[25, 38], [25, 31.5], [25, 25], [25, 18.5]];
const PAINT: XY[] = [[16, 20.5], [34, 20.5], [34, 6], [16, 6]];

export class Drill {
  readonly def: Def;
  /** Whole seconds left, for the one drill that is against the clock. */
  get left(): number | null {
    return this.kind === "last" && this.live() ? Math.max(0, Math.ceil(this.def.limit - this.t / HZ)) : null;
  }
  readonly sim: HoopSim;
  readonly rng: Rng;
  /** Each finished rep, 0…1. */
  readonly done: number[] = [];
  /** What just happened, for the screen: a word and whether it was good. */
  say: { t: string; good: boolean; n: number } | null = null;
  /** Where to run next, for the arrow. */
  target: XY | null = null;
  /** The jump test's marker (0…1, gold in the middle), while it swings. */
  needle: number | null = null;
  over = false;
  /** Steps since this rep began, and until the next one (while > 0 nothing counts). */
  private t = 0;
  private wait = 40;
  private seen = 0;
  private gate = 0;
  private moved = 0;
  private go = 0;
  private early = false;
  private tries = 0;
  private readonly id: string;
  private readonly me: PPlayer;

  constructor(readonly kind: DrillId, p: CareerPlayer, readonly seed: number, tired = false) {
    const heavy = tired && kind === "spot";
    this.def = heavy ? { ...DRILL_PLAY.spot, name: "Spot-up shooting, tired", how: "Two shots from each of five spots, on heavy legs. The gold window is smaller than usual." } : DRILL_PLAY[kind];
    this.rng = makeRng(mixSeed(seed, `drill:${kind}`));
    this.id = meId(p);
    // In an empty gym nobody loses the ball just for trying a move, whatever his handle is.
    const him = mePlayer(p);
    this.me = him.cx ? { ...him, cx: { ...him.cx, f: { ...him.cx.f, hnd: Math.max(64, him.cx.f.hnd) } } } : him;
    const lvl = overall(p);
    // Practice bodies. Whoever has to make plays is a real player even in a high school gym; whoever is in the way is
    // about his own level, with slower hands than a game's (nobody learns anything from being stripped all day).
    const man = (k: string, pos: NPos, up = 0) => fullMate(seed, makeMate(makeRng(mixSeed(seed, `${kind}:${k}`)), `dr-${kind}-${k}`, pos, lvl + up, 2, new Set()));
    const pro = (k: string, pos: NPos) => man(k, pos, Math.max(0, (76 - lvl) * 0.75));
    const foe = (k: string, pos: NPos, up = 0): PPlayer => {
      const m = man(k, pos, up);
      return { ...m, a: { ...m.a, stl: Math.round(Math.min(m.a.stl, 40 + lvl * 0.2)) } };
    };
    const lift = (mine: number): { lift: [number, number] } => ({ lift: this.def.side === 0 ? [mine, 0] : [-mine, 0] });
    const career = { team: this.def.side, id: this.id, chem: 90, trust: 60 };
    const bigs: NPos = "C";
    // One on one before the pros is played on the same scale his games are (ratings.ts `onScale`), so a move that works
    // in practice works on Friday.
    const up = (x: PPlayer) => liftBy(x, Math.max(0, TUNED + 1 - lvl));
    const pos = p.pos as NPos;
    if (SHOTS.includes(kind)) this.sim = new HoopSim({ seed, off: [this.me], mode: "shoot", ...(kind === "ft" || heavy ? { ease: -1.2 } : {}) });
    else if (RUNS.includes(kind)) {
      const at = kind === "cones" ? WEAVE : kind === "lane" ? PAINT : [[25, 45] as XY];
      this.sim = new HoopSim({ seed, off: [this.me], def: kind === "vert" ? [] : at.map((_, k) => man(`c${k}`, pos, -4)), mode: "shoot" });
    } else if (kind === "pnr") this.sim = new HoopSim({ seed, off: [up(this.me), pro("s", "SG"), pro("b", bigs)], def: [up(foe("d0", pos, -3)), up(foe("d1", "SG", -3)), up(foe("d2", bigs, -3))], mode: "half", human: [true, false], career });
    else if (kind === "box") this.sim = new HoopSim({ seed, off: [man("s", "SG", -6), man("o", pos)], def: [man("d", "SG", -10), this.me], mode: "half", human: [false, true], career });
    else if (this.def.side === 1) this.sim = new HoopSim({ seed, off: [pro("o", kind === "rim" ? "SF" : pos)], def: [this.me], mode: "half", human: [false, true], career, ...lift(0.06 + Math.max(0, 76 - lvl) * 0.002) });
    else this.sim = new HoopSim({ seed, off: [up(this.me)], def: [up(foe("d", kind === "finish" || kind === "post" ? bigs : pos, -3))], mode: "half", human: [true, false], career, ...lift((kind === "finish" ? 0.2 : 0.12) * (lvl < 70 ? 0.6 : 1)) });
    this.setUp();
  }

  /** His body on the floor. */
  mine(): Ent {
    return this.sim.ents.find((e) => e.pl.id === this.id)!;
  }
  has(): boolean {
    return this.sim.ball.state === "held" && this.sim.ball.holder === this.mine().i;
  }
  /** Is a rep on (rather than the breath between two)? */
  live(): boolean {
    return !this.over && this.wait === 0;
  }
  /** 0…100. */
  score(): number {
    if (!this.done.length) return 0;
    const v = this.kind === "vert" ? Math.max(...this.done) : this.done.reduce((a, b) => a + b, 0) / this.def.reps;
    return Math.round(Math.max(0, Math.min(1, v)) * 100);
  }
  /** What the three buttons do right now. */
  words(): Words {
    if (this.kind === "vert") return { big: "JUMP", top: "", low: "" };
    if (this.kind === "lane" || this.kind === "sprint") return { big: "", top: "", low: "" };
    if (this.kind === "box") return { big: "JUMP", top: "", low: "" };
    if (this.def.side === 1) return { big: "CONTEST", top: this.kind === "slide" ? "STEAL" : "", low: "" };
    if (SHOTS.includes(this.kind)) return { big: "SHOOT", top: "", low: "" };
    if (this.kind === "pnr") return this.has() ? { big: "SHOOT", top: "PASS", low: "MOVE" } : { big: "", top: "", low: "" };
    return { big: "SHOOT", top: "", low: "MOVE" };
  }

  // ── what a thumb does ─────────────────────────────────────────────────────
  stick(dx: number, dy: number) {
    if (SHOTS.includes(this.kind) || this.kind === "vert") return;
    this.sim.stick(this.def.side, dx, dy);
  }
  down() {
    if (!this.live()) return;
    if (this.kind === "vert") return this.leap();
    if (this.kind === "lane" || this.kind === "sprint") return;
    if (this.def.side === 1) this.sim.contest(1);
    // Two cones left: nothing counts until he's through them.
    else if (this.kind !== "cones" || this.gate >= WEAVE.length) this.sim.shootDown(0);
  }
  up() {
    if (this.def.side === 0 && this.kind !== "vert") this.sim.shootUp(0);
  }
  pass(to = -1) {
    if (this.live() && this.kind === "pnr" && this.has()) this.sim.pass(0, to);
  }
  move(kind?: MoveKind, lr = 0) {
    if (!this.live() || this.def.side === 1 || !this.words().low) return;
    this.sim.dribble(0, kind, lr);
  }
  steal() {
    if (this.live() && this.kind === "slide") this.sim.steal(1);
  }

  // ── one step ──────────────────────────────────────────────────────────────
  /** A sixtieth of a second. */
  tick() {
    if (this.over) return;
    const s = this.sim;
    if (this.wait > 0) {
      s.step();
      this.seen = s.events.length;
      if (--this.wait === 0) {
        if (this.done.length >= this.def.reps) {
          this.over = true;
          return;
        }
        this.setUp();
      }
      return;
    }
    this.t++;
    // The shot he's meant to rebound, once everyone is standing where they should be.
    if (this.kind === "box" && this.t === 34) s.gather(s.ents[0]!, true);
    s.step();
    if (this.kind === "vert") this.swing();
    if (RUNS.includes(this.kind)) this.run();
    for (; this.seen < s.events.length && this.wait === 0; this.seen++) this.judge(s.events[this.seen]!);
    if (this.wait === 0 && this.t > this.def.limit * HZ && !this.mine().shot && s.ball.state !== "shot") {
      if (this.kind === "slide" || this.kind === "rim") this.end(1, "He never got a look");
      else this.end(0, this.kind === "last" ? "The buzzer beat you" : "Too slow", false);
    }
  }

  private end(v: number, t: string, good = v >= 0.6, pause = 62) {
    if (this.wait > 0) return;
    this.done.push(v);
    this.say = { t, good, n: this.done.length };
    this.wait = SHOTS.includes(this.kind) ? 34 : pause;
    this.target = null;
    this.needle = null;
    // Nothing he was holding carries into the next one.
    this.sim.stick(this.def.side, 0, 0);
  }

  private put(e: Ent, [x, y]: XY) {
    Object.assign(e, { x, y, vx: 0, vy: 0, z: 0, act: "idle", shot: null, since: 999, stun: 0, mv: 0, cd: 0, rcd: 0, jump: 0, react: -1, hands: 0, burst: 0, cut: 0, late: 0, caught: 999, from: -1, tx: x, ty: y, dir: Math.atan2(CT.rimY - y, CT.rimX - x) });
  }
  private give(e: Ent) {
    Object.assign(this.sim.ball, { state: "held", holder: e.i, x: e.x, y: e.y, z: 3.5, fl: null, pick: -1, dead: 0, lob: false });
  }
  /** Everybody to where this rep starts. */
  private setUp() {
    const s = this.sim;
    const n = this.done.length;
    const me = this.mine();
    this.t = 0;
    this.gate = 0;
    this.moved = 0;
    this.go = 0;
    this.early = false;
    this.wait = 0;
    if (s.mode === "half") s.newTrip();
    const flip = this.rng.next() < 0.5 ? -1 : 1;
    const side = (dx: number, yy: number): XY => [CT.rimX + dx * flip, yy];
    switch (this.kind) {
      case "spot":
      case "shoot": {
        const per = this.def.reps / 5;
        this.put(me, FIVE[Math.min(4, Math.floor(n / per))]!);
        this.give(me);
        break;
      }
      case "ft":
        this.put(me, [CT.rimX, CT.ftY]);
        this.give(me);
        s.phase = "ft";
        s.ft = { e: me.i, left: 99, wait: 0 };
        break;
      case "pull":
        this.put(me, side(9, 29));
        this.guard(me, 4.5);
        break;
      case "last":
        this.put(me, side(12, 30));
        this.guard(me, 4);
        break;
      case "finish":
        this.put(me, side(13, 25));
        this.put(s.ents[1]!, side(3, 11));
        break;
      case "post":
        this.put(me, side(8.5, 10));
        this.guard(me, 2.6);
        break;
      case "pnr": {
        this.put(me, side(5, 30));
        this.put(s.ents[1]!, side(-20, 9));
        this.put(s.ents[2]!, side(-1, 21));
        this.guard(me, 4.5);
        this.guard(s.ents[1]!, 5);
        this.guard(s.ents[2]!, 3);
        s.setPlay("pnr");
        break;
      }
      case "slide":
        this.put(s.ents[0]!, side(6, 39));
        this.guard(s.ents[0]!, 4.5);
        s.setPlay("iso");
        s.clock = 14 * HZ;
        break;
      case "rim":
        // He already has a step on somebody else: downhill, from the wing.
        this.put(s.ents[0]!, side(11, 21));
        this.put(me, [CT.rimX + 1.5 * flip, 8.5]);
        s.setPlay("iso");
        s.ents[0]!.vx = -7 * flip;
        s.ents[0]!.vy = -9;
        s.ents[0]!.burst = 40;
        s.clock = 12 * HZ;
        break;
      case "box": {
        this.put(s.ents[0]!, side(-15, 21));
        this.put(s.ents[2]!, side(-12, 16));
        // His man starts a step closer to where it's going than he does, half the time.
        const near = this.rng.next() < 0.5;
        this.put(s.ents[1]!, side(near ? 8 : 11, near ? 12 : 16));
        this.put(me, side(near ? 11 : 8, near ? 13 : 13));
        break;
      }
      case "cones":
        WEAVE.forEach((c, k) => this.stand(s.ents[k + 1]!, c));
        this.put(me, [CT.rimX, 44.5]);
        this.give(me);
        this.target = this.past(0);
        break;
      case "lane":
        PAINT.forEach((c, k) => this.stand(s.ents[k + 1]!, c));
        this.put(me, [PAINT[0]![0] - 2.4, PAINT[0]![1] + 1.5]);
        this.drop();
        this.target = PAINT[1]!;
        break;
      case "sprint":
        this.stand(s.ents[1]!, [CT.rimX, 45]);
        this.put(me, [CT.rimX - 3, 1.4]);
        me.dir = Math.PI / 2;
        this.drop();
        this.go = 55 + this.rng.int(80);
        this.target = null;
        break;
      case "vert":
        this.put(me, [CT.rimX + 3, 9]);
        this.drop();
        this.needle = 0;
        break;
    }
    if (s.mode === "half") for (const e of s.ents) if (e.side === 1) e.cd = 20 + this.rng.int(40);
    this.seen = s.events.length;
  }
  /** The man guarding `e`, this many feet off him toward the rim. */
  private guard(e: Ent, off: number) {
    const d = this.sim.ents[e.man];
    if (!d) return;
    const r = rimDist(e.x, e.y) || 1;
    this.put(d, [e.x + ((CT.rimX - e.x) / r) * off, e.y + ((CT.rimY - e.y) / r) * off]);
  }
  private stand(e: Ent, at: XY) {
    this.put(e, at);
    e.dir = Math.PI / 2;
  }
  /** The ball out of the way, for the drills without one. */
  private drop() {
    Object.assign(this.sim.ball, { state: "loose", holder: -1, x: 2, y: 2, z: CT.ballR, vx: 0, vy: 0, vz: 0, fl: null, dead: 0 });
  }

  // ── running, weaving, jumping ─────────────────────────────────────────────
  /** Which side of each man in the weave to go by: one side, then the other. */
  private past(k: number): XY {
    const c = WEAVE[k];
    return c ? [c[0] + (k % 2 === this.done.length % 2 ? 4 : -4), c[1]] : [CT.rimX, CT.rimY + 3];
  }
  private shook = -1;
  private run() {
    if (this.wait > 0) return;
    const me = this.mine();
    if (this.kind === "cones") {
      const c = WEAVE[this.gate];
      if (c && me.y < c[1]) {
        const want = this.past(this.gate)[0] - c[0];
        if ((me.x - c[0]) * want > 0 && Math.abs(me.x - c[0]) < 9) this.moved += 1;
        else this.moved -= 1;
        this.gate++;
        this.target = this.past(this.gate);
      }
      return;
    }
    if (this.kind === "lane") {
      // Four corners one way, then back the other: eight touches.
      const order = [1, 2, 3, 0, 3, 2, 1, 0];
      const at = PAINT[order[this.gate]!]!;
      this.target = at;
      if (Math.hypot(me.x - at[0], me.y - at[1]) < 3.4 && ++this.gate >= order.length) {
        // A perfect line, at his own top speed.
        this.time(this.t / HZ, 112 / topOf(me.pl, false) + 0.45, 0.35);
      }
      return;
    }
    if (this.kind === "sprint") {
      if (this.go > 0) {
        if (Math.hypot(me.vx, me.vy) > 1.5) this.early = true;
        if (--this.go === 0) {
          this.t = 0;
          this.target = [CT.rimX, 45];
          this.say = { t: "GO", good: true, n: 1000 + this.done.length };
        } else if (this.early) this.end(0.25, "Left early", false);
        return;
      }
      if (me.y > 41.5) this.time(this.t / HZ, 38 / topOf(me.pl, false), 0.4);
    }
  }
  /** A clocked rep: at par it's excellent, and it falls away from there. */
  private time(sec: number, par: number, slack: number) {
    const v = clamp01(1 - (sec / par - 1) / slack);
    this.end(v, `${sec.toFixed(2)} seconds`, v >= 0.6);
  }
  private swing() {
    if (this.wait > 0) return;
    // Faster every jump.
    const speed = 0.032 + this.done.length * 0.008;
    const u = (this.t * speed) % 2;
    this.needle = u < 1 ? u : 2 - u;
  }
  private leap() {
    const me = this.mine();
    if (this.needle === null || me.jump > 0) return;
    me.jump = 28;
    const off = Math.abs(this.needle - 0.5) * 2;
    const v = clamp01(1.05 - off * 2.6);
    this.end(v, off < 0.13 ? "All of it" : off < 0.4 ? "Good jump" : "Flat", off < 0.4, 70);
  }

  // ── what a rep was worth ──────────────────────────────────────────────────
  private look = 0;
  private timed = 0;
  private judge(ev: Ev) {
    const me = this.mine();
    if (ev.k === "release" && ev.e === me.i) {
      this.timed = { perfect: 1, good: 0.8, ok: 0.52, early: 0.15, late: 0.15 }[ev.grade];
      // How free he was as he went up, −1 (smothered) to 1 (nobody near).
      this.look = clamp01(((me.shot?.open ?? 0) + 0.45) / 0.8);
      this.far = ev.dist;
      this.kindOf = ev.three ? "three" : ev.kind;
    }
    if (ev.k === "move" && ev.e === me.i && this.kind === "cones") {
      const c = WEAVE[this.gate];
      if (c && Math.hypot(me.x - c[0], me.y - c[1]) < 7.5 && this.shook !== this.gate) {
        // One a man: stringing three together on the same cone is showing off, not work.
        this.shook = this.gate;
        this.moved += 0.5;
      }
    }
    switch (this.kind) {
      case "spot":
      case "shoot":
        if (ev.k === "make") this.end(0.55 * this.timed + 0.45, ev.swish ? "Swish" : "Good");
        else if (ev.k === "miss") this.end(0.55 * this.timed, this.timed > 0.7 ? "Right on time, just out" : "No good", false);
        return;
      case "ft":
        if (ev.k === "ft") this.end(0.45 * this.timed + (ev.made ? 0.55 : 0), ev.made ? "Good" : "Short", ev.made);
        return;
      case "cones":
        if (ev.k === "make" || ev.k === "miss") {
          const par = 46 / topOf(me.pl, true) + 1.35;
          const pace = clamp01(1 - (this.t / HZ / par - 1) / 0.5);
          const clean = clamp01(this.moved / 6);
          this.end(clean * 0.5 + pace * 0.3 + (ev.k === "make" ? 0.2 : 0), clean > 0.8 ? "Clean all the way down" : clean > 0.45 ? "Clipped one" : "Wrong side");
        }
        return;
      case "pull":
      case "finish":
      case "post":
        return this.alone(ev, me);
      case "last":
        if (ev.k === "steal") this.end(0, "Stripped", false);
        else if (ev.k === "clock") this.end(0, "The buzzer beat you", false);
        else if (ev.k === "foul" && ev.on === me.i) this.end(0.8, "Fouled with the shot up");
        else if (ev.k === "make") this.end(0.75 + this.timed * 0.25, "Ballgame");
        else if (ev.k === "miss" || ev.k === "block") this.end(this.look * 0.35 + this.timed * 0.25, ev.k === "block" ? "Sent back" : "Off the rim", false);
        return;
      case "pnr":
        if (ev.k === "make") {
          const dime = ev.e !== me.i;
          this.end(dime ? 1 : 0.8, dime ? "That's the read" : "You took what they gave you");
        } else if (ev.k === "miss" || ev.k === "block") {
          const other = ev.e !== me.i;
          this.end(other ? 0.6 : 0.2 + this.look * 0.3, other ? "Right pass, wrong bounce" : "He was open on the roll", other);
        } else if (ev.k === "steal") this.end(0, "Picked off", false);
        else if (ev.k === "foul") this.end(0.7, "Fouled");
        return;
      case "slide":
      case "rim":
        return this.stop(ev, me);
      case "box":
        if (ev.k === "reb") this.end(ev.e === me.i ? 1 : this.sim.ents[ev.e]?.side === 1 ? 0.45 : 0, ev.e === me.i ? "Yours" : this.sim.ents[ev.e]?.side === 1 ? "Your team's, at least" : "He got inside you", ev.e === me.i);
        else if (ev.k === "make") {
          // It went in: nobody's fault, run it again.
          if (this.tries++ < 6) this.wait = 30;
          else this.end(0.5, "It went in");
        }
        return;
    }
  }
  private far = 0;
  private kindOf = "";
  /** One on one with the ball. */
  private alone(ev: Ev, me: Ent) {
    if (ev.k === "steal") return this.end(0, "Stripped", false);
    if (ev.k === "foul" && ev.on === me.i) return this.end(this.kind === "pull" ? 0.75 : 0.9, "Through the contact");
    if (ev.k !== "make" && ev.k !== "miss" && ev.k !== "block") return;
    const made = ev.k === "make";
    if (this.kind === "pull") {
      if (this.kindOf === "three" || this.far > 23) return this.end(made ? 0.35 : 0.1, "Step inside the line first", false);
      if (this.far < 6) return this.end(made ? 0.5 : 0.15, "Pull up before you get there", false);
      return this.end((made ? 0.5 : 0) + this.look * 0.25 + this.timed * 0.25, made ? "Money" : this.look > 0.6 ? "Good look" : "He was still there", made || this.look > 0.6);
    }
    const close = this.far <= (this.kind === "post" ? 11 : 7);
    if (!close) return this.end(made ? 0.4 : 0.1, "Closer than that", false);
    this.end(made ? 0.85 + this.timed * 0.15 : ev.k === "block" ? 0 : this.timed * 0.3, made ? (this.kindOf === "dunk" ? "On his head" : "Finished") : ev.k === "block" ? "Sent back" : "Left it short", made);
  }
  /** One on one without it. */
  private stop(ev: Ev, me: Ent) {
    if (ev.k === "steal") return this.end(1, "Clean pick");
    if (ev.k === "block") return this.end(1, "Get that out");
    if (ev.k === "clock") return this.end(1, "Shot clock");
    if (ev.k === "foul") return this.end(0.15, "Foul", false);
    if (ev.k === "release") {
      const d = Math.hypot(me.x - this.sim.ents[ev.e]!.x, me.y - this.sim.ents[ev.e]!.y);
      this.look = clamp01(1 - (d - 2.4) / 4.5) * 0.6 + (me.jump > 0 ? 0.4 : 0);
      return;
    }
    if (ev.k === "miss") this.end(0.38 + this.look * 0.62, this.look > 0.6 ? "You bothered that one" : "He let you off", true);
    else if (ev.k === "make") this.end(this.look * 0.4, this.look > 0.6 ? "Good defense, better shot" : "Too easy", false);
  }
}
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
