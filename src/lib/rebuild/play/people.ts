/**
 * Modeled people playing each other, for the head-to-head skill test (scripts/gameday/arcade-duel.ts). Nothing in the app
 * uses this. The rules they live by: nobody acts on anything sooner than a person could, nobody knows anything the screen
 * doesn't show his side, and everybody makes mistakes. Their dice are their own, never the down's.
 */
import { makeRng, mixSeed, type Rng } from "../../games/rng";
import type { Lineup } from "../depth";
import { pickOffPlay, suggestLooks, suggestPlays, type Situation } from "./ai";
import { graceFor } from "./arcade";
import { ALL_LOOKS, ALL_PLAYS, callFor, type DefLook, type Play } from "./design";
import { applyDown, applyTryKick, arcadeOf, applyFourth, DEFAULT_RULES, downSeed, fieldGoal, newMatch, tryOptions, type MatchState } from "./match";
import { applyInput, botStep, PlaySim, type Ent, type Input, type PlayResult, type Ring } from "./sim";

/** `clicker` throws to the first man on the drawing about when he should, and mashes everything else. */
export type Kind = "good" | "average" | "masher" | "clicker" | "lazy";
interface Traits {
  /** Seconds from seeing to doing: middle, spread, and the least it can ever be. */
  react: readonly [number, number, number];
  /** How often he reads a cue right, and how far off his timed presses are (seconds). */
  read: number;
  sd: number;
  /** How often he forgets to press at all. */
  miss: number;
}
export const PEOPLE: Record<Kind, Traits> = {
  good: { react: [0.26, 0.025, 0.22], read: 0.86, sd: 0.06, miss: 0.06 },
  average: { react: [0.35, 0.04, 0.27], read: 0.5, sd: 0.12, miss: 0.18 },
  masher: { react: [0.3, 0.03, 0.22], read: 0, sd: 1, miss: 0 },
  clicker: { react: [0.3, 0.03, 0.22], read: 0, sd: 1, miss: 0 },
  lazy: { react: [0.3, 0.03, 0.22], read: 0, sd: 1, miss: 1 },
};
/** What his screen shows at one step. */
interface Seen {
  t: number;
  phase: PlaySim["phase"];
  rings: Record<string, Ring>;
  duel: { id: string; how: string; eta: number } | null;
  cue: "cut" | "power" | null;
  rusher: { id: string; eta: number } | null;
  eyes: string | null;
  air: { left: number; x: number; y: number; open: boolean } | null;
  locked: boolean;
  tell: number;
  jump: boolean;
}
const gap = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const ANSWER: Record<string, string> = { low: "hurdle", square: "juke", side: "truck", wrap: "truck" };

export class Person {
  private T: Traits;
  private film: Seen[] = [];
  private box: { at: number; seen: number; i: [string, ...(string | number)[]] }[] = [];
  private delay = 0;
  // offense
  private aim: { id: string; since: number; throwAt: number } | null = null;
  private faked = false;
  private wild = 0;
  private foe = "";
  private saw = "";
  private planned: { move: string; at: number } | null = null;
  private lastMove = -9;
  private catchAt = -1;
  private dodged = "";
  // defense
  private ballAt = -1;
  private jumped = false;
  private rushAt = 0;
  private act = "";
  private nextMash = 0;
  private switched = -9;
  private stick: [number, number] = [0, 1];

  /** What the other side has done to him lately, newest first: what anybody would remember. He never knows the play's name. */
  private film_: { run: boolean; air: number; yards: number; look: DefLook }[] = [];
  remember(result: PlayResult, run: boolean, look: DefLook) {
    const yards = ["run", "pass", "sack"].includes(result.kind) ? result.yards : 0;
    this.film_ = [{ run, air: result.air, yards, look }, ...this.film_].slice(0, 12);
  }

  /** `lag` = steps from his thumb to the host and as many back again, together. */
  constructor(readonly kind: Kind, private rng: Rng, private lag = 0) {
    this.T = PEOPLE[kind];
  }
  newDown() {
    const [m, s, lo] = this.T.react;
    Object.assign(this, { film: [], box: [], aim: null, faked: false, foe: "", saw: "", planned: null, lastMove: -9, catchAt: -1, dodged: "", ballAt: -1, jumped: false, rushAt: 0, act: "", nextMash: 0.2, switched: -9, wild: 0.6 + this.rng.next() * 2 });
    this.delay = Math.round(Math.max(lo, m + this.rng.normal() * s) * 60);
  }

  // ------------------------------------------------ between downs
  callPlay(s: Situation): Play {
    const r = this.rng;
    if (this.kind === "good") return (suggestPlays(s, r, 4)[r.int(3)] ?? suggestPlays(s, r, 4)[0])?.play ?? pickOffPlay(s.down, s.togo, s.yl, r);
    return this.kind === "average" ? pickOffPlay(s.down, s.togo, s.yl, r) : r.pick(ALL_PLAYS);
  }
  callLook(s: { down: number; togo: number; yl: number; off: Situation["off"] }): DefLook {
    const r = this.rng;
    if (this.kind !== "good" && this.kind !== "average") return r.pick(ALL_LOOKS);
    const good = this.kind === "good";
    const mem = this.film_;
    const ideas = suggestLooks({ ...s, recent: mem.map((x) => ({ run: x.run, yards: x.yards })) }).map((x) => x.look);
    // The same kind of thing keeps hurting him: he answers it. A good one after two, an average one half the time after three.
    const near = mem.slice(0, 5);
    const hurt = (f: (x: (typeof mem)[number]) => boolean) => near.filter((x) => f(x) && x.yards >= 4).length >= (good ? 2 : 3) && r.next() < (good ? 0.85 : 0.45);
    if (s.yl < 85) {
      if (near.filter((x) => !x.run && x.air >= 16).length >= (good ? 2 : 3) && r.next() < (good ? 0.85 : 0.45)) ideas.unshift("deep", "cover2", "twoman");
      else if (hurt((x) => !x.run && x.air < 9)) ideas.unshift("man", "twoman", "cover2");
      else if (hurt((x) => !x.run)) ideas.unshift("cover2", "twoman", "zone");
      else if (hurt((x) => x.run)) ideas.unshift("box", "man");
    }
    // Among those, not the one that keeps getting beaten.
    const cost = (l: DefLook) => {
      const t = mem.filter((x) => x.look === l);
      return t.length ? t.reduce((a, x) => a + Math.min(25, x.yards), 0) / (t.length + 1) + 5.5 / (t.length + 1) : 5.5;
    };
    const top = [...new Set(ideas)].slice(0, 3);
    return (good ? top.map((l, i) => ({ l, v: cost(l) + i * 0.8 })).sort((a, b) => a.v - b.v)[0]?.l : top[r.int(top.length)]) ?? "zone";
  }
  /** After a touchdown (6 already on the board, `lead` points up): kick for 1, or go for 2? */
  goesForTwo(lead: number, late: boolean, how: "yes" | "never" | "always") {
    if (how === "always") return true;
    if (how === "never") return false;
    if (this.kind === "masher" || this.kind === "clicker") return this.rng.next() < 0.5;
    // Down one, or two, or up five or one late: two is worth more than one. A good player knows it, an average one half the time.
    const should = lead === -2 || lead === -5 || lead === -10 || (late && (lead === -1 || lead === 1 || lead === 5));
    return this.kind === "good" ? should || (lead === -1 && this.rng.next() < 0.5) : should && this.rng.next() < 0.5;
  }
  fires(down: number, yl: number) {
    return this.kind === "good" ? down >= 3 || yl >= 75 : this.kind !== "lazy";
  }

  // ------------------------------------------------ during it
  private do(sim: PlaySim, side: "o" | "d", ...i: [string, ...(string | number)[]]) {
    if (!this.lag) return applyInput(sim, [sim.tick, side, ...i] as unknown as Input);
    this.box.push({ at: sim.tick + Math.ceil(this.lag / 2), seen: sim.tick - Math.floor(this.lag / 2), i });
  }
  /** Call once a step, before the down is stepped. */
  play(sim: PlaySim, side: "o" | "d") {
    const air = sim.ball.air;
    this.film.push({
      t: sim.t, phase: sim.phase, rings: side === "o" ? { ...sim.rings } : {}, duel: sim.duel ? { ...sim.duel } : null, cue: side === "d" ? sim.cue : null,
      rusher: side === "o" ? sim.rusher : null, eyes: side === "d" ? sim.eyes : null, air: air ? { left: air.dur - air.t, x: air.x1, y: air.y1, open: side === "o" && sim.catchIsOpen } : null,
      locked: side === "d" && !!sim.lockedBy, tell: side === "d" ? sim.tellNow : 0, jump: side === "d" && sim.canJump,
    });
    for (const m of this.box.filter((x) => x.at <= sim.tick)) {
      sim.seen(m.seen);
      applyInput(sim, [sim.tick, side, ...m.i] as unknown as Input);
    }
    this.box = this.box.filter((x) => x.at > sim.tick);
    if (sim.result) return;
    // What he can act on: what was on his screen one reaction ago.
    const old = this.film[this.film.length - 1 - this.delay - Math.floor(this.lag / 2)];
    // What is in front of him now, for the timing of a thing he has already seen coming (and all he knows of the play's state).
    const now = this.film[this.film.length - 1 - Math.floor(this.lag / 2)];
    if (!now) return;
    if (this.kind === "masher" || this.kind === "clicker") return side === "o" ? this.mashOffense(sim, now) : this.mashDefense(sim, now);
    side === "o" ? this.offense(sim, old, now) : this.defense(sim, old, now);
  }
  private timing() {
    return Math.max(0.01, 0.11 + this.rng.normal() * this.T.sd);
  }

  private offense(sim: PlaySim, old: Seen | undefined, now: Seen) {
    const r = this.rng;
    if (now.phase === "live") {
      if (sim.o.play.kind === "screen") return botStep(sim);
      if (!old) return;
      if (this.kind === "lazy") {
        if (sim.t > 1.6) this.do(sim, "o", "throwTo", (sim.targets.find((x) => x.role === sim.o.play.read) ?? sim.targets[0]!).id, 0.25, 0, 0, "touch");
        return;
      }
      // The free rusher: slip him, if he has seen him.
      if (old.rusher && this.dodged !== old.rusher.id) {
        this.dodged = old.rusher.id;
        if (r.next() > this.T.miss && r.next() < this.T.read + 0.1) this.planned = { move: "dodge", at: this.timing() };
      }
      if (this.planned?.move === "dodge" && now.rusher && now.rusher.eta <= this.planned.at) {
        this.do(sim, "o", "dodge");
        this.planned = null;
      }
      if (this.aim) {
        // Pulled back on a man: is he still worth it?
        const ring = old.rings[this.aim.id] ?? 0;
        if (sim.t >= this.aim.throwAt) {
          const e = sim.byId.get(this.aim.id)!;
          if (ring === 0 && this.kind === "good" && sim.t < 3) this.aim = null;
          else this.do(sim, "o", "throwTo", e.id, 0.3, 0, 0, e.y > 20 ? "lob" : e.y > 6 ? "touch" : "bullet");
        }
        return;
      }
      if (sim.t < (this.kind === "good" ? 0.7 : 0.95)) return;
      if (this.kind === "good" && !this.faked && r.next() < 0.004) {
        // Looks one man off first.
        this.faked = true;
        this.do(sim, "o", "look", r.pick(sim.targets).id);
      }
      const hot = !!old.rusher;
      const worth = (e: Ent) => {
        // (Sometimes he sees a ring wrong.)
        const ring = r.next() < (1 - this.T.read) * 0.25 ? r.int(3) : (old.rings[e.id] ?? 0);
        const late = sim.t > 2.5 || hot;
        if (ring === 0 || (ring === 1 && (e.y > 18 || (!late && this.kind === "good")))) return -1;
        return ring * 6 + Math.min(18, Math.max(0, e.y)) * (this.kind === "good" ? 0.6 : 0.2) + (e.role === sim.o.play.read ? (this.kind === "good" ? 1 : 5) : 0);
      };
      const best = sim.targets.map((e) => ({ e, v: worth(e) })).sort((a, b) => b.v - a.v)[0];
      if (best && best.v > 0 && (sim.tick % 6 === 0 || hot)) {
        this.aim = { id: best.e.id, since: sim.t, throwAt: sim.t + (this.kind === "good" ? 0.22 : 0.36) + Math.abs(r.normal()) * 0.06 };
        this.do(sim, "o", "look", best.e.id);
      } else if (sim.t > (this.kind === "good" ? 3.6 : 4.2)) this.do(sim, "o", "throwAway");
      return;
    }
    if (now.air) {
      if (this.kind === "lazy") return;
      if (this.catchAt < 0) this.catchAt = r.next() < this.T.miss ? 0 : this.timing();
      if (this.catchAt > 0 && now.air.left <= this.catchAt) {
        const right = now.air.open ? 2 : 1;
        this.do(sim, "o", "grab", r.next() < this.T.read ? right : 0);
        this.catchAt = 0;
      }
      return;
    }
    const c = sim.carrier();
    if (!c || sim.ball.held !== c.id) return void (sim.phase === "run" || sim.phase === "motion" ? 0 : 0);
    if (this.kind === "lazy") return;
    if (sim.tick % (this.kind === "good" ? 8 : 16) === 0) this.daylight(sim, c);
    if (!old) return;
    const d = old.duel;
    // A new man, or the same one showing something else: decide (again).
    if (d && (d.id !== this.foe || d.how !== this.saw)) {
      const fresh = d.id !== this.foe;
      [this.foe, this.saw] = [d.id, d.how];
      if (fresh || (this.kind === "good" && sim.t - this.lastMove > 0.12)) {
        if (r.next() > this.T.miss) this.planned = { move: r.next() < this.T.read ? ANSWER[d.how]! : r.pick(["juke", "spin", "truck", "hurdle"]), at: this.timing() };
        // Against a person he sometimes shows one thing early to get another.
        if (fresh && this.kind === "good" && d.id === sim.userDef && d.eta > 0.4 && r.next() < 0.18) this.move(sim, c, r.next() < 0.5 ? "juke" : "truck");
      }
    }
    if (this.planned && now.duel && now.duel.id === this.foe && now.duel.eta <= this.planned.at) {
      this.move(sim, c, this.planned.move);
      this.planned = null;
    }
  }
  private move(sim: PlaySim, c: Ent, m: string) {
    const e = sim.byId.get(this.foe);
    this.lastMove = sim.t;
    if (m === "juke") this.do(sim, "o", "juke", !e || c.x >= e.x ? 1 : -1);
    else if (m !== "dodge") this.do(sim, "o", m);
  }
  private daylight(sim: PlaySim, c: Ent) {
    const run = sim.o.play.run;
    if (run && c.y < run.aim[1] && sim.o.play.kind === "run") return;
    let near: Ent | null = null;
    let nd = this.kind === "good" ? 7 : 5;
    for (const e of sim.ents) if (e.side === "d" && !e.blk && e.stun <= 0 && e.y > c.y - 0.5 && gap(e, c) < nd) [near, nd] = [e, gap(e, c)];
    let x = near ? (c.x >= near.x ? 0.65 : -0.65) : 0;
    if ((c.x < 3 && x < 0) || (c.x > 37 && x > 0)) x = 0;
    const n = Math.hypot(x, 1);
    this.do(sim, "o", "steerDir", x / n, 1 / n);
  }

  private defense(sim: PlaySim, old: Seen | undefined, now: Seen) {
    const me = sim.userDef ? sim.byId.get(sim.userDef) : undefined;
    if (!me || !old || this.kind === "lazy") return;
    const r = this.rng;
    if (old.locked && sim.t >= this.rushAt) {
      this.rushAt = sim.t + 0.5 + r.next() * 0.25;
      this.do(sim, "d", "rushMove", r.next() < this.T.read ? old.tell : r.int(3));
    }
    const go = (x: number, y: number) => {
      const n = Math.hypot(x - me.x, y - me.y) || 1;
      this.do(sim, "d", "moveDef", (x - me.x) / n, (y - me.y) / n);
    };
    if (now.phase === "live") {
      if (sim.rushes(me)) {
        if (!old.locked && sim.tick % 8 === 0) go(sim.qb.x, sim.qb.y);
        return;
      }
      // He jumps what the passer is pulling toward, when it's his to jump.
      const to = old.eyes ? sim.byId.get(old.eyes) : undefined;
      if (to && !this.jumped && old.jump && (me.man ? me.man === to.id : gap(to, me) < 9)) {
        this.jumped = true;
        if (r.next() < this.T.read * 0.75) this.do(sim, "d", "jumpRoute");
      }
      return;
    }
    if (now.air) {
      const land = { x: now.air.x, y: now.air.y };
      if (this.ballAt < 0) {
        const mate = Math.min(...sim.ents.filter((e) => e.side === "d" && e !== me && e.stun <= 0 && !e.role.startsWith("DL")).map((e) => gap(e, land)));
        if (old.air && gap(me, land) > 4 && mate < gap(me, land) - 2 && sim.t - this.switched > 0.4 && r.next() < 0.5 * this.T.read) {
          this.switched = sim.t;
          this.do(sim, "d", "switchDef");
        }
        if (sim.tick % 8 === 0) this.do(sim, "d", "moveDef", 0, 0);
        if (old.air) this.ballAt = r.next() < this.T.miss ? 0 : this.timing();
        return;
      }
      if (this.ballAt > 0 && now.air.left <= this.ballAt) {
        this.ballAt = 0;
        if (gap(me, land) < 3) this.do(sim, "d", "playBall", r.next() < (this.kind === "good" && gap(me, land) < 1.2 ? 0.4 : 0.15) ? 1 : 0);
      }
      return;
    }
    const c = sim.carrier();
    if (!c) return;
    const d = gap(me, c);
    if (sim.tick % 8 === 0) {
      const lead = Math.min(1, d / 9);
      go(c.x + c.vx * lead, c.y + c.vy * lead);
      const mate = Math.min(...sim.ents.filter((e) => e.side === "d" && e !== me && e.stun <= 0 && !e.blk && !e.role.startsWith("DL")).map((e) => gap(e, c)));
      if ((d > 6 || me.stun > 0.3) && mate < d - 3 && sim.t - this.switched > 0.5 && r.next() < 0.5 * this.T.read) {
        this.switched = sim.t;
        this.act = "";
        this.do(sim, "d", "switchDef");
      }
    }
    if (sim.ball.held !== c.id) return;
    const w = now.duel && now.duel.id === me.id ? now.duel : null;
    if (!w) {
      if (d > 4) this.act = "";
      return;
    }
    const cue = old.duel?.id === me.id ? old.cue : null;
    if (cue && this.act !== `read:${cue}` && !this.act.startsWith("sent")) {
      this.act = `read:${cue}`;
      const right = cue === "cut" ? "wrap" : "lunge";
      if (r.next() > this.T.miss) this.do(sim, "d", r.next() < this.T.read ? right : right === "wrap" ? "lunge" : "wrap");
      this.act = "sent";
    } else if (!this.act && w.eta <= 0.3 + this.rng.normal() * this.T.sd) {
      // Nothing shown yet and he's about to be there: a guess, mostly the safe one, and now and then a lie.
      this.act = "guess";
      if (r.next() < this.T.miss) return;
      const x = r.next();
      if (this.kind === "good" && x < 0.12) (this.do(sim, "d", "lunge"), (this.act = "lie"));
      else this.do(sim, "d", x < (this.kind === "good" ? 0.72 : 0.55) ? "wrap" : "lunge");
    } else if (this.act === "lie" && w.eta < 0.2) {
      this.act = "sent";
      this.do(sim, "d", "wrap");
    }
  }

  // ------------------------------------------------ throws around buttons
  private mashOffense(sim: PlaySim, now: Seen) {
    const r = this.rng;
    const c = sim.carrier();
    if (sim.phase === "live") {
      const first = this.kind === "clicker" ? sim.targets.find((e) => e.role === sim.o.play.read) : undefined;
      if (sim.t >= (first ? Math.max(1.2, this.wild) : this.wild)) {
        const to = first ?? r.pick(sim.targets.length ? sim.targets : sim.skill);
        this.wild = 99;
        this.do(sim, "o", "look", to.id);
        this.do(sim, "o", "throwTo", to.id, 0, 0, 0, first ? (to.y > 20 ? "lob" : "touch") : r.pick(["bullet", "touch", "lob"]));
      }
    }
    if (c && sim.ball.held === c.id && sim.tick % 20 === 0) {
      const a = (r.next() - 0.5) * 2;
      this.do(sim, "o", "steerDir", Math.sin(a), Math.cos(a));
    }
    if (now.t < this.nextMash) return;
    this.nextMash = now.t + 0.09 + r.next() * 0.1;
    if (sim.phase === "live") return void (now.rusher && this.do(sim, "o", "dodge"));
    if (now.air) return this.do(sim, "o", "grab", r.int(3));
    if (!c || sim.ball.held !== c.id) return;
    const m = r.pick(["juke", "spin", "truck", "hurdle"]);
    this.do(sim, "o", m, ...(m === "juke" ? [r.next() < 0.5 ? -1 : 1] : []));
  }
  private mashDefense(sim: PlaySim, now: Seen) {
    const r = this.rng;
    const me = sim.userDef ? sim.byId.get(sim.userDef) : undefined;
    if (!me) return;
    const c = sim.carrier();
    if (sim.tick % 14 === 0) {
      const to = c ?? (sim.phase === "live" ? sim.qb : sim.ball.air ? { x: sim.ball.air.x1, y: sim.ball.air.y1 } : sim.qb);
      const n = gap(me, to) || 1;
      this.stick = [(to.x - me.x) / n + (r.next() - 0.5) * 0.8, (to.y - me.y) / n + (r.next() - 0.5) * 0.8];
      this.do(sim, "d", "moveDef", ...this.stick);
    }
    if (now.t < this.nextMash) return;
    this.nextMash = now.t + 0.09 + r.next() * 0.1;
    if (now.locked) this.do(sim, "d", "rushMove", r.int(3));
    else if (sim.phase === "live") now.jump && r.next() < 0.3 && this.do(sim, "d", "jumpRoute");
    else if (now.air) this.do(sim, "d", "playBall", r.int(2));
    else if (c) this.do(sim, "d", r.next() < 0.15 ? "switchDef" : r.next() < 0.6 ? "lunge" : "wrap");
  }
}

export interface DownSeen {
  sim: PlaySim;
  result: PlayResult;
  play: Play;
  /** The first person had the ball. */
  mine: boolean;
  m: MatchState;
}
/**
 * One whole match, the online rules with the arcade option on. `n` picks the match: 2k and 2k+1 are the same match with the
 * seats swapped. `lag` = the first person's delay there and back, in seconds.
 */
export function playMatch(a: Kind, b: Kind, n: number, teams: readonly [Lineup, Lineup], o: { two?: "yes" | "never" | "always"; lag?: number; /** The delay the near player is given as well, there and back (seconds). */ share?: number; salt?: string; onDown?: (d: DownSeen) => void; onFire?: () => void } = {}): { m: MatchState; seat: 0 | 1 } {
  const salt = o.salt ?? "";
  const seat = (n & 1) as 0 | 1;
  const m = newMatch(mixSeed(5, `m${n >> 1}${salt}`), { ...DEFAULT_RULES, arcade: true });
  const lag = Math.round((o.lag ?? 0) * 60);
  const who = [0, 1].map((s) => (s === seat ? new Person(a, makeRng(mixSeed(n, `a${salt}`)), lag) : new Person(b, makeRng(mixSeed(n, `b${salt}`)), Math.round((o.share ?? 0) * 60)))) as [Person, Person];
  const team = (s: 0 | 1) => (s === seat ? teams[0] : teams[1]);
  while (!m.over) {
    const off = m.poss;
    const def = off === 0 ? 1 : 0;
    if (m.tryFor && !who[off].goesForTwo(m.score[off] - m.score[def], m.drive >= m.drives * 2 - 2, o.two ?? "yes")) {
      applyTryKick(m);
      continue;
    }
    if (!m.tryFor && m.down === 4 && !(m.togo <= 1 && m.yl > 45)) {
      applyFourth(m, fieldGoal(m.yl).dist <= 52 ? "fg" : "punt");
      continue;
    }
    const [po, pd] = [who[off], who[def]];
    po.newDown();
    pd.newDown();
    const at = { down: m.down, togo: m.togo, yl: m.yl, off: team(off) };
    const play = po.callPlay({ ...at, history: m.recent[off], look: null, def: team(def) });
    const sim = new PlaySim({ off: team(off), def: team(def), play, call: callFor(play), look: pd.callLook(at), los: m.yl, rng: makeRng(downSeed(m)), seen: m.recent[off], ...tryOptions(m), arcade: { ...arcadeOf(m), ...(lag ? { grace: graceFor(o.lag ?? 0), ...(o.share ? {} : { far: off === seat ? ("o" as const) : ("d" as const) }) } : {}) } });
    sim.control(sim.at("d", "LB1").id);
    if (sim.heat.o >= 1 && po.fires(m.down, m.yl) && sim.igniteO()) o.onFire?.();
    if (sim.heat.d >= 1 && pd.fires(m.down, m.yl) && sim.igniteD()) o.onFire?.();
    sim.snap();
    for (let i = 0; i < 1500 && !sim.result; i++) {
      // (Whoever acts first in a step has no edge: they take turns.) `lag` is the round trip.
      if (i & 1) (po.play(sim, "o"), pd.play(sim, "d"));
      else (pd.play(sim, "d"), po.play(sim, "o"));
      sim.step();
    }
    const result: PlayResult = sim.result ?? { kind: "away", yards: 0, air: 0, td: false, note: "" };
    applyDown(m, result, play.id);
    pd.remember(result, play.kind === "run", sim.o.look);
    o.onDown?.({ sim, result, play, mine: off === seat, m });
  }
  return { m, seat };
}
