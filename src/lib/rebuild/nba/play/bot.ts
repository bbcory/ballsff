/**
 * Rebuild NBA · Gameday — scripted thumbs, for tests and balance runs (no screen). They press the same inputs a
 * person does, so what they measure is what a person gets.
 */
import type { Rng } from "@/lib/games/rng";
import { worthOf } from "@/lib/park/game/rules";
import { canGlass, lobLeft } from "./stunts";
import { cueFor, type Cue } from "./arcade";
import { CT, rimDist } from "./court";
import type { Ent, HoopSim } from "./sim";

/** Steer side's player to a spot, then stop. Gives up after `max` steps. */
export function walkTo(sim: HoopSim, side: 0 | 1, x: number, y: number, max = 600) {
  const e = sim.ents[sim.ctrl[side]]!;
  for (let k = 0; k < max; k++) {
    const dx = x - e.x;
    const dy = y - e.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.35 && Math.hypot(e.vx, e.vy) < 0.6) break;
    const m = Math.min(1, d / 3);
    sim.stick(side, (dx / (d || 1)) * m, (dy / (d || 1)) * m);
    sim.step();
  }
  sim.stick(side, 0, 0);
  for (let k = 0; k < 20; k++) sim.step();
}

/** Wait until side's player has the ball again. */
export function waitBall(sim: HoopSim, side: 0 | 1, max = 400) {
  for (let k = 0; k < max && !(sim.ball.state === "held" && sim.ball.holder === sim.ctrl[side]); k++) sim.step();
}

/**
 * Take one shot. `err` is how many steps off the top of the jump the thumb lets go (0 = perfect, negative = early);
 * "hold" never lets go.
 */
export function shoot(sim: HoopSim, side: 0 | 1, err: number | "hold") {
  const e = sim.ents[sim.ctrl[side]]!;
  sim.shootDown(side);
  const s = e.shot;
  if (!s) return;
  const at = err === "hold" ? 9999 : Math.max(1, s.ideal + Math.round(err));
  for (let k = 0; k < 400 && e.shot === s; k++) {
    if (s.rel < 0 && s.t >= at) sim.shootUp(side);
    sim.step();
  }
}

/** An ordinary thumb: off by a bell curve `sigma` steps wide. */
export const thumbErr = (rng: Rng, sigma: number) => rng.normal() * sigma;

// ── whole-game thumbs, both ends, any mode ──────────────────────────────────

/**
 * How a scripted thumb defends. "lazy" never touches the phone; "ordinary" sees about half of what he could do, is slow to it
 * and sometimes jumps at green; "sharp" is a good player's thumb (about a quarter second to react, some mistakes). Both know
 * only what the screen shows: a color and an arrow, from the moment they show. "wild" throws his thumbs at everything; the
 * others are one-trick thumbs that try to break the game: mashing a button, or always doing the same thing.
 */
export type DefStyle = "chaser" | "lazy" | "ordinary" | "sharp" | "mashSteal" | "mashContest" | "mashBoth" | "sagRim" | "wild" | "timer";
/** How it attacks: "ordinary" / "sharp" pick a good look ("slower" has the sharp one's habits and the ordinary one's release, "honest" is sharp and never fakes); the rest do one thing every trip. "still" holds the ball. */
export type OffStyle = "glass" | "ordinary" | "sharp" | "rim" | "threes" | "moves" | "lobs" | "still" | "wild" | "slower" | "honest";

/** What a person of each kind is like. Steps are sixtieths of a second. */
export const PERSON = {
  /** 260 ms to react (never under 220), acts on 92 of 100. Both agreed with the referee (Dec 25, 2026): change them together or not at all. */
  sharp: { react: 15.6, sd: 1.5, least: 13.2, sees: 0.92, jumpy: 0.05, wrong: 0.07, aim: 2.2 },
  /** 340 ms, acts on half, goes on green one time in ten. */
  ordinary: { react: 20.4, sd: 3.6, least: 15, sees: 0.5, jumpy: 0.1, wrong: 0.15, aim: 4 },
} as const;

/** What a thumb presses: the game itself, or a phone that sends it on (net.ts GuestLink). */
export type Buttons = Pick<HoopSim, "stick" | "steal" | "contest" | "swap" | "pass" | "dribble" | "shootDown" | "shootUp" | "call">;

export class WholeThumb {
  private relAt = -1;
  private last = -99;
  /** What he has noticed and when he will act on it. */
  private due: { what: string; at: number } | null = null;
  private saw = "";
  /** Which way he is leaning on the stick, and until when. */
  private lean: { x: number; y: number; from: number; to: number } | null = null;
  constructor(
    readonly sim: HoopSim,
    readonly team: 0 | 1,
    readonly rng: Rng,
    readonly off: OffStyle = "ordinary",
    readonly def: DefStyle = "ordinary",
    readonly act: Buttons = sim,
  ) {}
  /** His own clock (on the far phone the game's jumps ahead with every picture). */
  private now = 0;
  private seenGold = "";
  private seenArrow = "";
  /** Keeps his thumb on the stick on defense, as most people do: he aims for between his man and the rim, from what he saw a moment ago. */
  steers = false;
  private film: { x: number; y: number; vx: number; vy: number }[] = [];
  private pump = false;
  /** When he last made a dribble move: he keeps his own rhythm. */
  private bounced = -99;
  /** He presses PASS or SHOOT once and watches what happens. */
  private busy = -99;
  /** (The far phone draws a man stumbling, but isn't told for how long.) */
  private beat(d: Ent) {
    return d.stun > 8 || (d.stun > 0 && this.act !== this.sim);
  }
  /** (Nor is it told how long until his next move. He goes by his own rhythm, as a person would.) */
  private ready(me: Ent) {
    return me.cd === 0 || this.act !== this.sim;
  }
  private whom = -1;
  /** Of his last few fakes, how many the man in front of him went up for; and the fake he is waiting on. */
  private bites: number[] = [];
  private faked = -99;
  /** Since when he has had the ball, by his own count. */
  private got = 0;
  private whose = -1;
  private blind = -99;
  /** `read`: never answers a move, but still blocks and jumps passes. If he does as well as somebody who answers, the questions are worth nothing. */
  silent = false;
  /** How often he puts a move on his man, against how often his kind does (0 = never). */
  moves = 1;
  /** Throws a lob whenever one is on. */
  lobs = false;
  private up = false;
  private lobAt = 0;
  private away = 0;
  /** The kind of move he is in. */
  private did = "";
  private aim: [number, number] = [0, 0];

  /** The player these buttons reach right now. */
  me() {
    const s = this.sim;
    const role = s.game ? (s.offTeam === this.team ? 0 : 1) : s.human[1] && !s.human[0] ? 1 : 0;
    return s.career ? s.me() : (s.ents[s.ctrl[role]] ?? null);
  }

  /** Call before every step. */
  press() {
    this.now++;
    const s = this.sim;
    const me = this.me();
    if (!me || s.phase === "final" || s.phase === "dead") return;
    if (me.side === 1) return this.defend(me);
    this.attack(me);
  }

  private defend(me: Ent) {
    const s = this.sim;
    const t = this.team;
    const k = this.def;
    if (k === "lazy" || s.phase !== "live") return;
    if (k === "wild") return this.flail(false);
    if (k === "chaser") {
      // BLOCK, over and over, at anybody on his way to the basket.
      if (this.now % 7 === 0 && s.ents.some((x) => x.side === 0 && x.shot && x.shot.rel < 0 && Math.hypot(x.x - me.x, x.y - me.y) < 12)) this.act.contest(t);
      return this.act.stick(t, 0, 0);
    }
    if (k === "timer") {
      // Never reads a color: up on the same beat after anybody near him goes to shoot.
      const o = s.ents.find((x) => x.side === 0 && x.shot && x.shot.rel < 0 && Math.hypot(x.x - me.x, x.y - me.y) < 10);
      if (o && this.whom !== o.i) (this.whom = o.i), (this.due = { what: "contest", at: this.now + 14 });
      if (!o) this.whom = -1;
      if (this.due && this.now >= this.due.at) (this.due = null), this.act.contest(t);
      return this.act.stick(t, 0, 0);
    }
    if (k === "mashSteal" || k === "mashBoth") if (this.now % 5 === 0) this.act.steal(t);
    if (k === "mashContest" || k === "mashBoth") if (this.now % 5 === 2) this.act.contest(t);
    if (k === "sagRim") {
      // Camps under the rim and goes up with everything.
      const d = rimDist(me.x, me.y);
      this.act.stick(t, d > 3 ? (CT.rimX - me.x) / d : 0, d > 3 ? (CT.rimY + 2 - me.y) / d : 0.01);
      if (this.now % 6 === 0 && s.ents.some((o) => o.side === 0 && o.shot && o.shot.rel < 0 && o.shot.t > 8 && Math.hypot(o.x - me.x, o.y - me.y) < 7)) this.act.contest(t);
      return;
    }
    if (k !== "ordinary" && k !== "sharp") return;
    const sharp = k === "sharp";
    const near = (x: number, y: number) => Math.hypot(x - me.x, y - me.y);
    const arc = s.arcade;
    const say = (id: string, what: string, wait: number, odds: number) => {
      if (this.saw === id) return;
      this.saw = id;
      if (this.rng.next() < odds) this.due = { what, at: this.now + Math.max(0, Math.round(wait + this.rng.normal() * (sharp ? 2.5 : 6))) };
    };
    const see = sharp ? 0.92 : 0.5;
    if (arc) {
      const who = PERSON[k];
      const wait = () => Math.round(Math.max(who.least, who.react + this.rng.normal() * who.sd));
      const c = cueFor(s, me);
      const light = c.act === "steal" ? c.steal : c.big;
      if (s.arc?.rules.read && c.ask && this.silent) return this.act2(me, k);
      if (s.arc?.rules.read && c.ask) {
        this.answer(me, c, who, wait);
        return this.act2(me, k);
      }
      if (c.act && this.saw !== c.id) {
        this.saw = c.id;
        if (this.rng.next() < who.jumpy) this.due = { what: c.act, at: this.now + wait() };
      }
      // An arrow: he answers with his feet, and with his hands as well when it turns gold.
      if (c.go && this.seenArrow !== c.id) {
        this.seenArrow = c.id;
        if (this.rng.next() < who.sees) {
          const way = this.rng.next() < who.wrong ? -1 : 1;
          this.lean = { x: c.go[2] * way, y: c.go[3] * way, from: this.now + wait(), to: this.now + 60 };
        }
      }
      if (this.lean && !c.go && this.now > this.lean.from) this.lean.to = Math.min(this.lean.to, this.now + 6);
      if (light === 2 && this.seenGold !== c.id) {
        this.seenGold = c.id;
        if (this.rng.next() < who.sees) this.due = { what: c.act, at: this.now + wait() };
      }
    } else {
      // Today's game. A shot going up near him: be at the top as it leaves.
      const sh = s.ents.find((o) => o.side === 0 && o.shot && o.shot.rel < 0 && near(o.x, o.y) < 6.5);
      if (sh?.shot) say(`s${sh.i}:${this.now - sh.shot.t}`, "contest", Math.max(11, sh.shot.ideal - 14) - sh.shot.t, see);
      else {
        const h = s.handler();
        if (h && h.man === me.i && h.mv > 10) say(`m${this.now >> 4}`, "steal", 10, see * 0.5);
      }
      if (s.loose() && near(s.ball.x, s.ball.y) < 3 && s.ball.z < 12 && me.jump === 0) this.act.contest(t);
    }
    this.act2(me, k);
  }
  /** `read`: one decision for each question, made once it can't be a lie any more: the right answer, or the wrong one if he misreads it. */
  private answer(me: Ent, c: Cue, who: (typeof PERSON)[keyof typeof PERSON], wait: () => number) {
    const real = c.lit === 2;
    if (this.saw !== c.id) {
      this.saw = c.id;
      // Jumpy: he goes at the first flicker of it.
      if (this.rng.next() < who.jumpy) this.due = { what: "steal", at: this.now + wait() };
    }
    if (!real || this.seenGold === c.id) return;
    this.seenGold = c.id;
    // (What he hasn't noticed he can't follow either: he goes on toward where he last saw his man until it is over.)
    if (this.rng.next() >= who.sees) return void (this.blind = this.now + 28);
    const wrong = this.rng.next() < who.wrong;
    const at = this.now + wait();
    if (c.ask === "stay") return void (wrong && (this.due = { what: "steal", at }));
    if ((c.ask === "hands") !== wrong) this.due = { what: "steal", at };
    else {
      const way = c.go ? [c.go[2], c.go[3]] : [this.rng.next() - 0.5, this.rng.next() - 0.5];
      this.lean = { x: way[0]!, y: way[1]!, from: at, to: at + 26 };
    }
  }
  private act2(me: Ent, k: "sharp" | "ordinary") {
    const s = this.sim;
    const t = this.team;
    const arc = s.arcade;
    const due = this.due;
    const l = this.lean;
    if (l && this.now > l.to) this.lean = null;
    if (l && this.now >= l.from && this.now <= l.to) this.act.stick(t, l.x, l.y);
    else if (arc && this.steers) this.stay(me, PERSON[k].react);
    else this.act.stick(t, 0, 0);
    if (!due || this.now < due.at) return;
    this.due = null;
    if (due.what === "contest") this.act.contest(t);
    else if (due.what === "steal") this.act.steal(t);
  }

  private stay(me: Ent, react: number) {
    const m = this.sim.ents[me.man];
    if (!m) return this.act.stick(this.team, 0, 0);
    // The ball has gone to somebody else's man: he takes the one with the ball, as soon as he has seen it. (Only one who plays by reading it.)
    const h = this.sim.handler();
    if (this.sim.arc?.rules.read && !this.sim.career && h && h.side === 0 && h.man !== me.i && !this.sim.loose() && !this.sim.arc.out) {
      if (++this.away > react + 6) {
        this.away = 0;
        this.film.length = 0;
        return this.act.swap(this.team);
      }
    } else this.away = 0;
    if (this.now < this.blind) return;
    this.film.push({ x: m.x, y: m.y, vx: m.vx, vy: m.vy });
    if (this.film.length > 40) this.film.shift();
    if (this.now % 6 !== 0) return;
    // Where he was a reaction ago, carried on the way he was going.
    const f = this.film[Math.max(0, this.film.length - 1 - Math.round(react))]!;
    const [hx, hy] = [f.x + (f.vx * react) / 60, f.y + (f.vy * react) / 60];
    const l = rimDist(hx, hy) || 1;
    const off = Math.min(3.4, l * 0.5);
    const [dx, dy] = [hx + ((CT.rimX - hx) / l) * off - me.x, hy + ((CT.rimY - hy) / l) * off - me.y];
    const d = Math.hypot(dx, dy);
    this.act.stick(this.team, d < 0.6 ? 0 : dx / Math.max(d, 2), d < 0.6 ? 0 : dy / Math.max(d, 2));
  }

  /** Thumbs everywhere: a new way on the stick every half second or so, and some button ten times a second. */
  private flail(ball: boolean) {
    const s = this.sim;
    const t = this.team;
    if (this.now % 28 === 0) this.aim = [this.rng.next() * 2 - 1, this.rng.next() * 2 - (ball ? 1.5 : 1)];
    this.act.stick(t, this.aim[0], this.aim[1]);
    if (this.now % 6 !== 0) return;
    const x = this.rng.next();
    if (!ball) return x < 0.45 ? this.act.steal(t) : x < 0.9 ? this.act.contest(t) : this.act.swap(t);
    if (x < 0.4) this.act.dribble(t);
    else if (x < 0.65) this.act.shootDown(t);
    else if (x < 0.8) this.act.pass(t);
  }

  private throwIt(to: number) {
    this.busy = this.now + 26;
    this.act.pass(this.team, to);
  }

  private attack(me: Ent) {
    const s = this.sim;
    const t = this.team;
    const slow = this.off === "slower";
    const straight = this.off === "honest";
    const o = slow || straight ? "sharp" : this.off;
    if (me.shot && me.shot.rel < 0 && !me.shot.auto) {
      if (this.relAt < 0 && this.pump) this.relAt = 5;
      this.pump = false;
      if (this.relAt < 0) this.relAt = Math.max(2, me.shot.ideal + Math.round((me.shot.gold?.mid ?? 0) + this.rng.normal() * (s.arcade ? (o === "sharp" && !slow ? PERSON.sharp.aim : o === "wild" ? 9 : PERSON.ordinary.aim) : o === "sharp" ? 1.8 : 3.5)));
      if (me.shot.t >= this.relAt) {
        this.act.shootUp(t);
        this.relAt = -1;
      }
      return;
    }
    this.relAt = -1;
    const has = s.ball.state === "held" && s.ball.holder === me.i;
    if (!has) this.whose = -1;
    else if (this.whose !== me.i) (this.whose = me.i), (this.got = this.now);
    if (s.phase === "ft") {
      if (has && s.ft && s.ft.wait === 0 && me.act === "idle") this.act.shootDown(t);
      return;
    }
    if (s.phase !== "live" || o === "still") return;
    if (o === "wild") return this.flail(true);
    if (s.loose()) {
      if (Math.hypot(s.ball.x - me.x, s.ball.y - me.y) < 3 && s.ball.z < 12 && me.jump === 0) this.act.shootDown(t);
      return;
    }
    if (has && s.arc?.rules.stunts && (o === "glass" || o === "sharp") && this.now % 8 === 0 && canGlass(s, me) && this.rng.next() < (o === "glass" ? 1 : 0.03)) return this.act.dribble(t);
    if (this.now - this.last < 6) return;
    this.last = this.now;
    // (`read`: he has started a move and sees what comes of it before he does anything else, unless he turns it into another.)
    const mid = s.arc?.rules.read && has && s.arc.tell?.k === "move" && s.arc.tell.e === me.i && !(o === "sharp" && this.now - this.bounced < 9);
    if (mid && !(me.since2 > 40)) return;
    // (Good at everything, and he throws every lob the moment it is there: the referee's.)
    if (this.lobs && has && me.act === "idle") {
      const l = s.side(0).find((m) => m !== me && s.canLob(me, m));
      if (l) return this.throwIt(l.i);
    }
    if (s.arcade && this.now < this.busy) return;
    const rim = rimDist(me.x, me.y);
    const ux = (CT.rimX - me.x) / (rim || 1);
    const uy = (CT.rimY - me.y) / (rim || 1);
    // (It is being taken out: he runs up the floor by himself until he has it.)
    if (s.arc?.out) return this.act.stick(t, 0, 0);
    if (!has && s.arc?.rules.stunts && s.ball.state === "pass" && s.ball.lob && s.ball.to === me.i) {
      // It is on its way up to him: SHOOT as it gets there. (Somebody slower is off by more, or misses it altogether.)
      const k = o === "sharp" && !slow ? 1 : 2;
      // (The same lob, however often the far phone hears about it.)
      const id = [...s.events].reverse().find((x) => (x.k === "pass" && x.lob) || x.k === "glass")?.n ?? 0;
      if (this.whom !== id) (this.whom = id), (this.lobAt = Math.round(11 + this.rng.normal() * (k === 1 ? 4 : 8))), (this.up = this.rng.next() < (k === 1 ? 0.92 : 0.6));
      if (this.up && lobLeft(s) <= this.lobAt) (this.up = false), this.act.shootDown(t);
      return;
    }
    if (!has) {
      if (!s.career) return;
      const d = Math.hypot(me.tx - me.x, me.ty - me.y);
      this.act.stick(t, d > 1.2 ? (me.tx - me.x) / d : 0, d > 1.2 ? (me.ty - me.y) / d : 0);
      if (rim < 27 && s.openness(me) > 0 && this.rng.next() < 0.2) this.act.call(t, 0);
      return;
    }
    const d = s.ents[me.man];
    const left = s.hurry();
    const read = s.peek(me);
    const worth = read.base * worthOf(s, read.three);
    const open = s.openness(me);
    const jumpy = this.bites.reduce((x, y) => x + y, 0) >= 2;
    const shoot = () => {
      if (o === "sharp" && s.arcade && jumpy && !this.pump && left > 3 && read.kind !== "dunk" && d && d.jump <= 0 && d.stun <= 0 && this.now - this.faked > 60) this.pump = true;
      if (this.pump) this.faked = this.now;
      this.busy = this.now + 30;
      this.act.stick(t, 0, 0);
      this.act.shootDown(t);
    };
    const blocked = !!d && Math.hypot(d.x - me.x, d.y - me.y) < 4.4 && (d.x - me.x) * ux + (d.y - me.y) * uy > 0;
    const side = d && (d.x - me.x) * uy - (d.y - me.y) * ux > 0 ? 1 : -1;
    const run = (bend: number) => this.act.stick(t, ux * Math.cos(bend) - uy * Math.sin(bend), ux * Math.sin(bend) + uy * Math.cos(bend));
    // A good player turns one move into another when he feels like it, and shows a shot to a man who is up on him.
    if (s.arcade && o === "sharp") {
      if (!straight && this.now - this.bounced >= (s.arc?.rules.read ? 4 : 9) && this.now - this.bounced < (s.arc?.rules.read ? 9 : 20) && this.rng.next() < 0.12) {
        this.act.stick(t, uy * side, -ux * side);
        // (`read`: into the other kind of question, or there is nothing to get wrong.)
        const drove = s.arc?.rules.read && ["burst", "inout", "spin"].includes(this.did);
        const next = s.arc?.rules.read ? (drove ? "cross" : "burst") : "behind";
        this.did = next;
        return this.act.dribble(t, next, this.rng.next() < 0.5 ? 1 : -1);
      }
      // (His man is on the floor: take what is there before he is up again.)
      if (d?.down && d.down < 90 && rim > 5 && rim < 27 && worth >= 1.02) return shoot();
      if (d && this.beat(d) && rim > 5 && rim < 26) {
        if (rim > 14 && read.three && open > 0) return shoot();
        return run(blocked ? 0.9 * side : 0);
      }
    }
    if (s.arcade && o === "sharp" && this.faked > 0 && this.now - this.faked > 16) {
      // Did he bite? A man who keeps doing it gets a fake before every shot, and the shot while he is on his way down.
      const up = !!d && d.jump > 0;
      if (this.now - this.faked < 34 && !up) {
        /* still watching */
      } else {
        this.bites = [...this.bites, up ? 1 : 0].slice(-4);
        this.faked = -99;
        if (up && rim < 27 && (read.three || rim < 14)) return shoot();
      }
    }
    if (left < 1.3) return shoot();
    if (o === "threes") {
      if (read.three && rim < 27 && (open > -0.3 || left < 5)) return shoot();
      return rim > 26 ? run(0) : void this.act.stick(t, 0, 0);
    }
    if (o === "rim" || o === "glass" || o === "moves" || o === "lobs") {
      if (o === "lobs") {
        const l = s.side(0).find((m) => m !== me && s.canLob(me, m));
        if (l) return this.throwIt(l.i);
        const c = s.side(0).find((m) => m !== me && m.cut > 0 && s.beatHisMan(m));
        if (c) return this.throwIt(c.i);
      }
      if (rim < 5 || read.kind === "dunk") return shoot();
      if (o === "moves" && blocked && this.ready(me) && this.now - this.bounced > 48) {
        this.bounced = this.now;
        this.act.stick(t, -uy * side * 0.9 + ux * 0.4, ux * side * 0.9 + uy * 0.4);
        return this.act.dribble(t);
      }
      return run(blocked ? 0.9 * side : 0);
    }
    const sharp = o === "sharp";
    if (s.arcade && sharp && !straight && read.kind === "jumper" && left > 4 && d && d.stun <= 0 && open < 0.2 && rim < 27 && this.rng.next() < (s.arc?.rules.read && !this.bites.includes(1) ? 0.01 : 0.03)) {
      this.pump = true;
      return shoot();
    }
    if (read.kind === "dunk" || (rim < 4.8 && open > -0.7) || (worth >= (sharp ? 1.08 : 0.98) - (left < 5 ? 0.25 : 0) && open > -0.4 && rim < 29)) return shoot();
    let best = -1;
    let top = worth + 0.18;
    for (const m of s.side(0)) {
      if (m === me) continue;
      const r = s.readAt(m, s.openness(m), 0, 0);
      const w = r.base * worthOf(s, r.three) - s.passRisk(me, m).p * 1.5;
      if (w > top) [top, best] = [w, m.i];
    }
    if (best >= 0 && this.now - this.got > 30 && this.rng.next() < (sharp ? 0.45 : 0.3)) return this.throwIt(best);
    if (rim > 24 || left < 8 || this.rng.next() < 0.6) run(blocked ? 0.9 * side : 0);
    else this.act.stick(t, 0, 0);
    // A good player picks his moment: his man has just reached for it, or is sliding hard one way (then he goes the other).
    const picks = sharp && !slow && !!s.arc?.rules.plays && !!d;
    const slide = d ? d.vx * -uy + d.vy * ux : 0;
    const moment = picks && (d!.rcd > 14 || Math.abs(slide) > 5.5);
    const often = (picks ? (moment ? 0.8 : 0.1) : sharp ? 0.35 : 0.2) * this.moves;
    if (blocked && this.ready(me) && this.now - this.bounced > 48 && this.rng.next() < often) {
      this.bounced = this.now;
      const way = moment && Math.abs(slide) > 5.5 ? -Math.sign(slide) : side;
      // (`read`: half the time he drives and half the time he crosses over, so that neither can be sat on.)
      this.did = s.arc?.rules.read && this.rng.next() < 0.5 ? (["burst", "inout", "spin"] as const)[Math.floor(this.rng.next() * 3)]! : "cross";
      if (moment) this.act.stick(t, -uy * way * 0.9 + ux * 0.4, ux * way * 0.9 + uy * 0.4);
      if (this.did !== "cross") this.act.dribble(t, this.did as "burst", way);
      else this.act.dribble(t);
    }
  }
}
