/**
 * Career · Football · one down played as one player. Wraps the game engine's own down (rebuild/play PlaySim): it puts
 * the person on his player, runs everybody the person is NOT (the computer quarterback when he's a receiver or a
 * back, the whole offense when he's a defender, the ball carrier when it isn't him), watches what he does, and
 * grades the play ON HIS OWN JOB. A sack because the line got beat is not on the quarterback; a pass that never came
 * is not on the receiver who was open.
 *
 * Pure: no drawing, no clock. The screen calls `step()` where it would have called `sim.step()`; tests and the
 * simulated-careers script drive it with `auto.ts`.
 */
import { called } from "@/lib/rebuild/called";
import { CATCH_CAP } from "@/lib/rebuild/play/takes/rec";
import type { Take } from "@/lib/rebuild/play/takes";
import type { Stance } from "@/lib/rebuild/play/duel";
import type { Rng } from "@/lib/games/rng";
import { ratedAt } from "@/lib/rebuild/play/rated";
import type { Lineup } from "@/lib/rebuild/depth";
import type { DefLook, Play } from "@/lib/rebuild/play/design";
import { RULES } from "@/lib/rebuild/play/takes";
import { CALL_LASTS, RING_TIGHT, botRun, botStep, cpuCarry, PlaySim, type Ent, type PlayResult } from "@/lib/rebuild/play/sim";
import type { ArcadeStart } from "@/lib/rebuild/play/arcade";
import type { Ability } from "@/lib/rebuild/play/stars";
import type { FootballPos, GrowthEvent } from "../../contract";
import { Hands } from "./hands";

/** "Jr." is not a name to call him by: the word before it is. */
const surnameAlone = (n: string) => n.replace(/ (Jr\.?|Sr\.?|II|III|IV|V)$/, "").split(" ").slice(-1)[0] ?? "";
const surnameOf = (n: string) => called(n, surnameAlone);
/** "1 yard", "-2 yards". */
/** "for 12", "for no gain", "and lost 2": never "for -2". (As it was in the old look.) */
const gained = (n: number, now: boolean) => (n > 0 || !now ? `for ${n}` : n < 0 ? `and lost ${-n}` : "for no gain");
const yds = (n: number) => `${n} ${Math.abs(n) === 1 ? "yard" : "yards"}`;

export type Job = "qb" | "skill" | "def";
export const jobOf = (pos: FootballPos): Job => (pos === "QB" ? "qb" : pos === "RB" || pos === "WR" || pos === "TE" ? "skill" : "def");

export interface DownSetup {
  off: Lineup;
  def: Lineup;
  play: Play;
  look: DefLook;
  /** Yards from the offense's goal line. */
  los: number;
  togo: number;
  rng: Rng;
  /** The career player's id and position. */
  me: string;
  pos: FootballPos;
  /** 0…100: how much the quarterback looks for him (receivers and backs). */
  chem: number;
  /** How well fed he is already today, 1 = his fair share of the throws (session.ts `fed`). */
  fed?: number | undefined;
  /** Past so many times his fair share, a raised arm alone doesn't bring the ball (session.ts `most`). */
  most?: number | undefined;
  /** Plays his side has already called, newest first (the defense remembers). */
  seen?: readonly string[] | undefined;
  /** Badge effects by player id (badges.ts), and the career player's signature ability while it's hot. */
  perks?: Record<string, Partial<Record<string, number>>> | undefined;
  hot?: Ability | null | undefined;
  /** A quarterback's deep takeover, while it is on (rebuild/play/take.ts). Arcade only. */
  take?: Take | undefined;
  /** Tackled short of the goal line is short (rebuild/play/goal.ts). */
  goal?: boolean | undefined;
  /** How often what he takes away, or the passer he gets to, is his (keen.ts `keepOf`). Arcade only. */
  keep?: number | undefined;
  /** How much the defense minds him for what he has done lately (keen.ts). Arcade only. */
  keen?: number | undefined;
  /** Route help: let go of the stick and he runs the called route by himself. Off, his feet are all yours. */
  help?: boolean | undefined;
  /** The defense has had enough of him and doubles him this down. */
  double?: boolean | undefined;
  /** His own cuts are worth something (cuts.ts). */
  ownCuts?: boolean | undefined;
  /** The engine's difficulty lean for this down (+ helps the offense, − the defense). See session.ts TUNE.ease. */
  /** The defense is dug in: a down for two points. */
  dug?: number;
  /** A tackle he shares in is counted (session.ts SHARED). */
  shared?: boolean;
  /** The lane he is shown is an honest guess (rebuild/play/sight.ts LANE). */
  guess?: true;
  /** Rain or snow: how sharply anybody can still turn (rebuild/play/weather.ts). */
  grip?: number;
  /** Their offense needs the clock stopped (rebuild/play/clock-coach.ts). */
  out?: boolean;
  /** A passer who is nearly finished (rebuild/play/sim.ts STRICT), 0 to 1. */
  strict?: number;
  ease?: number | undefined;
  /** Receiver against corner (rebuild/play/duel.ts): which way his last breaks went. Arcade only. */
  /** Arcade, a back: the run that is his is he against the man in the hole. */
  hole?: boolean | undefined;
  duel?: { seen: readonly (-1 | 1)[]; guard?: boolean; stood?: readonly Stance[] } | undefined;
  /** The arcade way to play (rebuild/play/arcade.ts), with both meters as they stand. */
  arcade?: ArcadeStart | undefined;
}

/** What one down was worth. `score` runs about −3 (a disaster that was his) to +3 (a great play that was his). */
export interface DownReport {
  result: PlayResult;
  score: number;
  /** One line on his own job ("Open on the slant. The ball went elsewhere."). */
  line: string;
  growth: GrowthEvent[];
  /** Things he did, counted, by key. Badges are earned from these (badges.ts). */
  feats: Record<string, number>;
  /** His stat line for this down in the contract's stat keys. Only what the league's own book doesn't keep (see session.ts). */
  extra: Record<string, number>;
  /** Hits he took or gave: wear comes from these. */
  hits: number;
  /** What this down did to his quarterback's trust in him (receivers and backs): catches build it, drops and calling for it covered wear it down. */
  ear: number;
  /** His badges that mattered on this down, by perk key (badges.ts turns them into badge ids). */
  perks: string[];
  /** Arcade: how he answered what was asked of him, 0…1 (hands.ts). Missing: nothing was. */
  hand?: number;
}

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

/**
 * THE SWITCH (Dec 31, 2026). By hand only the one man who made a tackle had it, the league's own numbers have the shared ones in them: a finished linebacker had 90 a season beside the best ones' 165. In on it: this near
 * (yards) when the man goes down, on his feet and with nobody blocking him. Counted: about 125 a season for a finished linebacker, 105 for a safety.
 */
export const SHARED = { on: true, near: 2 };

export class CareerDown {
  readonly sim: PlaySim;
  readonly me: Ent;
  readonly job: Job;
  /** What he is asked to do this down, in plain words, for the card before the snap. */
  get task(): string {
    // A quarterback's first read changes when he changes the play at the line.
    if (this.job === "qb" && this.sim.phase === "pre") this.said = this.taskText();
    return this.said;
  }
  private said = "";
  private s: DownSetup;
  private feats: Record<string, number> = {};
  // What was seen while the down ran.
  private greenFor = 0;
  private bestRing = 0;
  private ringAtThrow = -1;
  private targetRingAtThrow = -1;
  private thrownTo: string | null = null;
  private throwAt = -1;
  private pressureAtThrow = 0;
  private landing: [number, number] | null = null;
  private carried = false;
  private carryFrom = 0;
  private brokeFree = 0;
  private blocks = 0;
  private blockTime = 0;
  private looseNear = 0;
  private manAtSnap: string | null = null;
  private manRingAtThrow = -1;
  private tookBall = 0;
  private movingAtThrow = false;
  private closeAtThrow = false;
  private perksFired: string[] = [];
  // Calling for it: how often, and how often he was covered when he did.
  private calls = 0;
  private badCalls = 0;
  private calledOpen = false;
  private callSeen = -9;
  private sold = false;
  private fit = 0;
  private flat = 0;
  private freeBy = 0;
  private wonRush = 0;
  private read = 0;
  private jumped = 0;
  private burnt = false;
  private zoneRing = -1;
  private hands: Hands | null = null;

  constructor(s: DownSetup) {
    this.s = s;
    this.job = jobOf(s.pos);
    this.sim = new PlaySim({ off: s.off, def: s.def, play: s.play, look: s.look, los: s.los, rng: s.rng, seen: s.seen, ...(s.ease ? { ease: s.ease } : {}), ...(s.out ? { out: true } : {}), ...(s.dug ? { dug: s.dug } : {}), ...(s.grip ? { grip: s.grip } : {}), ...(s.guess ? { guess: true as const } : {}), ...(s.strict && this.job === "qb" ? { strict: s.strict } : {}), ...(s.double ? { double: true } : {}), ...(s.ownCuts && this.job === "skill" ? { ownCuts: true } : {}), ...(s.hole && s.play.kind === "run" ? { hole: { me: s.me } } : {}), ...(s.goal ? { goal: true } : {}), ...(s.perks ? { perks: s.perks } : {}), ...(s.hot !== undefined ? { abilities: { [s.me]: s.hot } } : {}), ...(s.take ? { take: { by: s.me, what: s.take }, togo: s.togo } : {}), ...(s.arcade && s.duel ? { oneOnOne: { me: s.me, seen: s.duel.seen, ...(s.duel.guard ? { guard: true } : { both: true }), ...(s.duel.stood ? { stood: s.duel.stood } : {}) } } : {}), ...(s.arcade ? { arcade: s.arcade, ...(CATCH_CAP.on ? { covered: true } : {}), ...(s.keep !== undefined && s.keep < 1 ? { keep: { id: s.me, odds: s.keep } } : {}), ...(ratedAt(s.pos, [s.def.CB, s.def.LB, s.def.S].flat().find((p) => p?.id === s.me)) ? { rated: s.me, ...(s.keen ? { keen: s.keen } : {}) } : {}) } : {}) });
    const me = this.sim.byId.get(s.me);
    if (!me) throw new Error("career: he is not on the field for this down");
    this.me = me;
    if (this.job === "skill") this.sim.takeOff(me.id, s.help ? 0 : 1);
    else {
      if (this.job === "def") this.sim.control(me.id);
      this.sim.own(me.id);
    }
    if (s.arcade) this.hands = new Hands(this.sim, me, this.job, !!s.help);
    this.said = this.taskText();
  }

  /** Is the ball his to run with right now? */
  get mine(): boolean {
    return this.sim.carrier()?.id === this.me.id && this.sim.ball.held === this.me.id;
  }
  /** Is the pass in the air for him? */
  get toMe(): boolean {
    return this.sim.ball.air?.to === this.me.id;
  }

  private taskText(): string {
    const { sim, me } = this;
    const play = sim.o.play;
    if (this.job === "qb") return play.kind === "run" ? (play.run?.carrier === "QB" ? "Your run. Follow your blocks." : "Run play. If the end crashes down, keep it.") : play.read ? `First read: ${surnameOf(sim.ents.find((e) => e.role === play.read)?.p.n ?? "") || "your first man"}.` : "Find the open man.";
    if (this.job === "skill") {
      const route = (sim.routes as Record<string, { name: string } | undefined>)[me.role];
      if (play.kind === "run") return play.run?.carrier === me.role ? (this.sim.gap ? "The ball is yours. One man is waiting in the hole." : "The ball is yours. Follow your blocks.") : "Run play. Get to your man and throw the block.";
      if (route && this.s.double) return `${route.name}. They're doubling you. Pull them away or beat both.`;
      if (route) return play.read === me.role ? `${route.name}. You're the first read.` : `${route.name}. Get open.`;
      return "Stay in and pick up the rusher who comes free.";
    }
    const man = me.man ? sim.byId.get(me.man) : undefined;
    if (sim.oo?.guard && man) return `${surnameOf(man.p.n)} is yours, all the way.`;
    if (me.role.startsWith("DL")) return "Beat your blocker.";
    if (sim.rushes(me)) return "You're blitzing. Get to the quarterback.";
    if (man) return `Man coverage on ${surnameOf(man.p.n)}.`;
    const z = sim.zoneOf(me);
    return z ? (z[2] ? "Deep zone. Keep everything in front of you." : "Short zone. Break on the throw.") : "Help over the top.";
  }

  private duelWin(e: string) {
    const [, what, a, , grade] = e.split(":"), oo = this.sim.oo!;
    if (oo.me === this.me.id && !oo.guard) {
      if (what === "break" && a === "open" && Number(grade) > 0) (this.bump(grade === "2" ? "cut:perfect" : "cut:good", 0.6), grade === "2" && this.bump("shook", 0.15));
      else if (what === "line" && a === "by") this.bump("shook", grade === "2" ? 0.1 : 0.05);
    } else if (oo.guard && oo.foe === this.me.id && what === "d") {
      if (a === "read") this.bump("jumped.route", grade === "2" ? 0.3 : 0.2);
      else if (a === "held") this.bump("jam", grade === "2" ? 0.15 : 0.1);
    }
  }
  private bump(k: string, n = 1) {
    this.feats[k] = (this.feats[k] ?? 0) + n;
  }

  /** Arcade: nothing he does matters any more this down (the ball has left him and is going away), so it can be hurried along. */
  get idle(): boolean {
    const { sim, me } = this;
    if (sim.result || sim.phase === "pre" || sim.phase === "motion") return false;
    if (this.job === "qb") return (sim.phase === "run" && !this.mine && !sim.canKeep) || sim.phase === "air" || sim.phase === "ret";
    const air = sim.ball.air;
    if (air) return this.job === "skill" ? air.to !== me.id : Math.hypot(air.x1 - me.x, air.y1 - me.y) > 14;
    const c = sim.carrier();
    return !!c && !this.mine && Math.hypot(c.x - me.x, c.y - me.y) > 12;
  }

  /** One tick: move everybody who isn't him, step the down, watch. Call this in place of `sim.step()`. */
  step() {
    const { sim, me } = this;
    if (sim.result) return;
    // The men the computer plays.
    this.sawThrow();
    const caught = sim.phase === "run" && sim.o.play.kind !== "run" && !sim.scramble && sim.ball.held !== sim.qb.id;
    // A handoff: the back runs it himself, and a thumb left on the stick must not steer him (it used to send him backwards).
    // (After a catch the computer's man steers with that same stick: cpuCarry.)
    if (this.job === "qb" && sim.o.play.kind === "run" && sim.phase === "run" && !this.mine && sim.steering) sim.steerDir(0, 0);
    if (caught && !this.mine) cpuCarry(sim);
    // (Receiver against corner, he the corner: the passer looks at the man he has, and tries him.)
    else if (this.job === "def" && sim.oo?.guard && sim.phase === "live") cpuQuarterback(sim, sim.byId.get(sim.oo.me)!, 70);
    else if (this.job === "def") botStep(sim);
    else if (sim.phase === "live" && this.job === "skill") cpuQuarterback(sim, me, this.s.chem, this.s.fed ?? 0, this.s.most);
    else if (sim.phase === "run" && !this.mine) {
      if (sim.o.play.kind !== "pass") botStep(sim);
      else botRun(sim);
    }
    const phase = sim.phase;
    const pressed = sim.pressed.splice(0);
    const n0 = sim.events.length;
    if (phase === "live" && this.manAtSnap === null) this.manAtSnap = me.man ?? "";
    sim.step();
    const seen = [...pressed, ...sim.events.slice(n0)];
    this.watch(phase, seen);
    this.hands?.watch(seen);
  }

  /** The ball has just left his hand (the person's throw lands between steps, the computer's inside one): note how things stood. */
  private sawThrow() {
    const { sim, me } = this;
    const air = sim.ball.air;
    if (!air || this.thrownTo !== null) return;
    this.thrownTo = air.to;
    this.throwAt = sim.t;
    this.landing = [air.x1, air.y1];
    this.pressureAtThrow = sim.pressure;
    this.movingAtThrow = Math.hypot(sim.qb.vx, sim.qb.vy) > 2;
    this.closeAtThrow = !!me.free && Math.hypot(me.x - sim.qb.x, me.y - sim.qb.y) < 4.5;
    this.ringAtThrow = sim.rings[me.id] ?? 0;
    this.targetRingAtThrow = sim.rings[air.to] ?? 0;
    if (this.job === "def" && me.man) this.manRingAtThrow = sim.rings[me.man] ?? 0;
    const z = this.job === "def" && !me.man && !sim.rushes(me) ? sim.zoneOf(me) : undefined;
    if (z) {
      const mine = sim.targets.filter((r) => Math.abs(r.x - z[0]) < 8 && (z[2] ? r.y > 9 : r.y < 13 && r.y > 0));
      this.zoneRing = mine.length ? Math.max(...mine.map((r) => sim.rings[r.id] ?? 0)) : 0;
    }
  }

  private watch(was: string, events: string[]) {
    const { sim, me } = this;
    const dt = 1 / 60;
    if (was === "live" && this.job === "skill") {
      const ring = sim.rings[me.id] ?? 0;
      this.bestRing = Math.max(this.bestRing, ring);
      if (ring === 2) this.greenFor += dt;
      if (sim.callAt > this.callSeen) {
        this.callSeen = sim.callAt;
        this.calls++;
        if (ring === 0) this.badCalls++;
        else this.calledOpen = true;
      }
    }
    if (was === "live" && this.job === "def" && me.free && this.freeBy === 0) this.freeBy = sim.t;
    this.sawThrow();
    if (this.mine && !this.carried) {
      this.carried = true;
      this.carryFrom = me.y;
    }
    // A blocker's work: time locked on, and a loose rusher he stood near and did nothing about.
    if (this.job === "skill" && me.eng) this.blockTime += dt;
    if (this.job === "skill" && was === "live" && sim.o.play.kind === "pass" && !(sim.routes as Record<string, unknown>)[me.role] && !me.eng) {
      for (const d of sim.ents) if (d.side === "d" && d.free && !d.blk && d.stun <= 0 && Math.hypot(d.x - me.x, d.y - me.y) < 3 && Math.hypot(d.x - sim.qb.x, d.y - sim.qb.y) < 4) this.looseNear += dt;
    }
    for (const e of events) {
      if (e.startsWith("perk:")) {
        const [, k = "", id] = e.split(":");
        if (id === me.id) this.perksFired.push(k);
      } else if (e.startsWith("cut:")) this.bump(e);
      else if (e.startsWith("myblock:")) this.blocks++;
      else if (e.startsWith("fit:")) this.fit = Math.max(this.fit, Number(e.slice(4)));
      else if (e.startsWith("pancake:") || e.startsWith("chop:")) this.flat++;
      else if (e.startsWith("sold:")) this.sold = true;
      else if (e.startsWith("won:")) (this.wonRush++, this.bump("rush.move"));
      else if (e.startsWith("read:")) this.read = e === "read:right" ? 1 : -1;
      else if (e.startsWith("jumpgo:")) this.jumped++;
      else if (e.startsWith("burned:")) this.burnt = true;
      else if (e === "broken" && this.mine) this.brokeFree++;
      else if (e.startsWith("beat:") && e.split(":")[2] === me.id) (e.startsWith("beat:dodge") || this.brokeFree++, this.bump(`move.${e.split(":")[1]}`));
      else if (e.startsWith("bighit:") && e.split(":")[1] === me.id) this.bump("def.bighit");
      else if ((e === "juke" || e === "spin" || e === "truck") && this.mine) this.bump(`move.${e}`);
      else if (e === "ankles" && this.mine) this.bump("move.ankles");
      else if (e.startsWith("shook:") && e.split(":")[1] === me.id) this.bump("shook");
      else if (e.startsWith("jumped:") && e.split(":")[2] === me.id) this.bump("jumped.route");
      else if (e.startsWith("shook:") && e.split(":")[2] === me.id) this.bump("got.shook");
      // Receiver against corner: what he wins there, in parts of the old ones, since it happens on nearly every down and those once or twice a game.
      else if (e.startsWith("oo:") && sim.oo) this.duelWin(e);
      else if (e.startsWith("hole:through") && this.mine) this.bump("move.juke", 0.4);
      else if (e.startsWith("jam:") && !sim.oo && me.man === e.split(":")[1]) this.bump("jam");
      else if (e.startsWith("catch:") && e.split(":")[2] === me.id) this.bump(`catch.${e.split(":")[1]}`);
      else if (e.startsWith("snag:") && this.thrownTo === me.id) this.bump(e.replace(":", "."));
      else if (e.startsWith("placed:") && this.job === "qb") this.bump(`placed.${e.split(":")[1]}`);
      else if (e === "pick" && sim.ball.held === me.id) this.tookBall = 1;
      else if (e === "perfect" && this.job === "def") this.bump("playball.perfect");
    }
  }

  /** Grade the finished down on his own job. */
  report(): DownReport {
    const { sim, me } = this;
    const r = sim.result;
    if (!r) throw new Error("career: the down is not over");
    const growth: GrowthEvent[] = [];
    const grow = (group: string, amount: number) => amount > 0 && growth.push({ group, amount: Math.round(amount * 100) / 100 });
    const extra: Record<string, number> = { snaps: 1 };
    let score = 0;
    let line = "";
    let hits = 0;
    const play = sim.o.play;
    const last = (id: string | undefined) => (id ? surnameOf(sim.byId.get(id)?.p.n ?? "") : "");
    // Everybody ran and thought on every snap.
    grow("phy", 0.12);
    grow("men", 0.08);
    // And did his job's work whether or not the ball found him: reps count, plays count for more.
    const passing = play.kind !== "run";
    if (this.job === "qb") {
      if (passing) (grow("pass", 0.08), grow("arm", 0.06), grow("run", 0.04));
    } else if (this.job === "skill") {
      const routed = !!(sim.routes as Record<string, unknown>)[me.role];
      if (passing && routed) grow("rec", 0.08);
      else grow("blk", 0.12);
      if (s_pos(this.s) === "RB") grow("run", 0.05);
    } else if (me.role.startsWith("DL") || sim.rushes(me)) {
      grow(passing ? "rush" : "rund", 0.16);
      grow("rund", 0.04);
    } else {
      grow(passing ? "cov" : "rund", 0.13);
      grow("ball", 0.03);
      grow("rund", 0.03);
      if (s_pos(this.s) === "LB" || s_pos(this.s) === "S") grow("rush", 0.02);
    }

    if (this.job === "qb") {
      const ring = this.targetRingAtThrow;
      if (play.kind === "run" && !sim.scramble) {
        line = "Handed it off.";
        if (this.read) {
          score = this.read > 0 ? 0.6 + clamp(r.yards / 20, 0, 0.5) : -0.6;
          line = this.read > 0 ? "Right read. He stayed home and you gave it." : "Wrong read. The end crashed: keep that one.";
          if (this.read > 0) (grow("men", 0.5), this.bump("qb.read"));
        }
      } else if (r.kind === "sack") {
        hits++;
        // Held it too long, or no time at all?
        if (sim.t > 3.6) {
          score = -1;
          line = "Sacked. You held it too long.";
        } else line = "Sacked. No time to throw: that one is on the protection.";
      } else if (r.kind === "away") {
        score = this.pressureAtThrow > 0.6 || sim.pressure > 0.6 ? 0.4 : -0.2;
        line = score > 0 ? "Threw it away under pressure. Smart." : "Threw it away.";
        if (score > 0) grow("men", 0.5);
      } else if (r.kind === "int") {
        score = ring === 0 ? -3 : ring === 1 ? -2.2 : -1.5;
        line = ring === 0 ? "Intercepted. He was covered." : "Intercepted on a contested throw.";
      } else if (r.kind === "fum") {
        score = -2;
        hits++;
        line = "Fumbled.";
      } else if (sim.scramble && r.kind === "run") {
        score = clamp((r.yards - 2) / 5, -0.5, 1.8) + (r.td ? 1 : 0);
        hits++;
        line = r.yards >= 5 ? `Took off for ${r.yards}.` : "Scrambled.";
        if (this.read) {
          score = clamp(score + this.read * 0.4, -1, 2.8);
          line = this.read > 0 ? `Right read. You kept it ${gained(r.yards, !!this.s.arcade)}.` : `The end was waiting for you. ${yds(r.yards)}.`;
          if (this.read > 0) (grow("men", 0.5), this.bump("qb.read"));
        }
        grow("run", clamp(r.yards / 8, 0, 1.2));
        if (r.yards >= 8) this.bump("qb.scramble");
      } else if (this.thrownTo) {
        const done = r.kind === "pass";
        const read = ring === 2 ? 0.7 : ring === 1 ? 0.1 : -0.8;
        score = read + (done ? 0.5 + clamp(r.air / 30, 0, 0.7) + clamp((r.yards - r.air) / 40, 0, 0.3) : ring === 2 ? -0.2 : -0.1) + (r.td ? 1 : 0);
        line = done ? `${ring === 2 ? `Hit ${last(r.target)} open` : `Fit it in to ${last(r.target)}`}${r.yards > 0 || !this.s.arcade ? ` for ${r.yards}` : r.yards ? `, and he lost ${-r.yards}` : ", but he got nowhere"}.` : ring === 0 ? `Forced it to ${last(r.target)} in coverage.` : `Incomplete to ${last(r.target)}.`;
        if (done) {
          grow("pass", 0.8 + (ring === 1 ? 0.3 : 0));
          grow("arm", Math.min(1.2, Math.max(0, r.air) / 22) + (this.movingAtThrow ? 0.4 : 0));
          if (this.pressureAtThrow > 0.5) grow("run", 0.4);
          if (ring === 2) grow("men", 0.4);
          this.bump(r.air >= 20 ? "pass.deep" : r.air >= 10 ? "pass.mid" : "pass.short");
          if (this.pressureAtThrow > 0.55) this.bump("pass.pressure");
          if (this.movingAtThrow) this.bump("pass.move");
          if (ring <= 1) this.bump("pass.tight");
          if (r.td) this.bump("pass.td");
        }
      }
    } else if (this.job === "skill") {
      const route = (sim.routes as Record<string, { name: string } | undefined>)[me.role];
      const cuts = (this.feats["cut:perfect"] ?? 0) * 0.35 + (this.feats["cut:good"] ?? 0) * 0.15;
      const targeted = r.target === me.id && this.thrownTo === me.id;
      const ranIt = this.carried && play.kind !== "pass" && play.run?.carrier === me.role;
      if (ranIt) {
        const gain = r.yards;
        hits++;
        extra["touch"] = 1;
        if (r.kind === "fum") {
          score = -2.5;
          line = "Fumbled it away.";
        } else {
          // Hit in the backfield before he could do anything: that one is on the blocking.
          const stuffed = gain <= 0 && sim.t < 1.9 && this.brokeFree === 0;
          score = stuffed ? 0 : clamp((gain - 3.5) / 4.5, -0.8, 2.2) + this.brokeFree * 0.4 + (r.td ? 1 : 0);
          line = stuffed ? "Met in the backfield. Nowhere to go." : gain >= 10 ? `Broke it for ${gain}.` : gain >= 4 ? `${yds(gain)}. Good run.` : gain > 0 ? (this.s.arcade ? `Brought down after ${gain}.` : `${yds(gain)}.`) : "Stopped for no gain.";
          grow("run", clamp(0.3 + gain / 8, 0.2, 1.8) + this.brokeFree * 0.3);
          if (this.brokeFree) grow("phy", 0.3 * this.brokeFree);
          if (this.brokeFree) this.bump("run.broken", this.brokeFree);
          if (gain >= 10) this.bump("run.long");
          if (gain >= 20) this.bump("run.breakaway");
          if (r.td) this.bump("run.td");
          if (s_short(this.s) && gain >= this.s.togo) this.bump("run.short");
        }
      } else if (targeted) {
        hits += r.kind === "pass" ? 1 : 0;
        extra["tgt"] = 1;
        if (r.kind === "pass") {
          const yac = r.yards - r.air;
          const tough = Object.keys(this.feats).some((k) => /^catch\.(jump|traffic|dive|onehand|toe)$/.test(k));
          score = 0.9 + (tough ? 0.6 : 0) + clamp(yac / 12, 0, 0.9) + clamp(r.air / 40, 0, 0.5) + cuts + (r.td ? 1 : 0);
          line = tough ? `Tough catch ${gained(r.yards, !!this.s.arcade)}.` : yac >= 8 ? `Caught it and ran ${gained(r.yards, !!this.s.arcade)}.` : `Caught it ${gained(r.yards, !!this.s.arcade)}.`;
          grow("rec", 1 + (tough ? 0.5 : 0) + cuts);
          if (yac >= 5) grow("run", clamp(yac / 12, 0, 1));
          this.bump("rec.catch");
          if (tough) this.bump("rec.tough");
          if (r.air >= 20) this.bump("rec.deep");
          if (yac >= 8) this.bump("rec.yac");
          if (r.td) this.bump("rec.td");
          if (this.brokeFree) this.bump("run.broken", this.brokeFree);
        } else if (r.kind === "fum") {
          score = -2.5;
          line = "Caught it and lost the ball.";
        } else if (r.kind === "int") {
          // Was he open when it left? Then it was the throw.
          score = this.ringAtThrow === 0 ? -0.3 : 0;
          line = this.badCalls > 0 ? "Picked off. You called for it with a man on you." : "Picked off. Not your throw to make.";
        } else if (r.note === "Dropped" && this.ringAtThrow === 2) {
          score = -1.6;
          extra["drop"] = 1;
          line = "Dropped it. That one was yours.";
        } else {
          score = this.ringAtThrow >= 1 ? 0.1 + cuts : -0.2;
          line = r.by ? `Broken up by ${last(r.by)}.` : r.note === "Too early" ? "Too early." : r.note === "Dropped" ? "Couldn't hold on in traffic." : "Off target. Nothing you could do.";
          if (this.ringAtThrow >= 1) grow("rec", 0.3 + cuts);
        }
      } else if (route && play.kind !== "run") {
        // The ball went somewhere else (or nowhere). Did he do his part?
        const open = this.greenFor >= 0.3 ? 0.5 : this.bestRing >= 1 ? 0.15 : -0.25;
        score = open + cuts;
        line = this.greenFor >= 0.3 ? (this.calledOpen ? "You were open and calling. He missed you." : "You were open. Call for it.") : this.bestRing >= 1 ? (this.s.arcade && r.kind === "pass" ? "Your man stayed with you. That left room for somebody else." : "Covered close. Set him up before you cut.") : "Blanketed. Sell one way, then cut the other.";
        if (this.s.double) (score += 0.25, (line = "They doubled you. That's one less man on everybody else."));
        if (this.badCalls >= 2) (score -= 0.2, (line = "You called for it covered. He'll stop looking."));
        if (this.blocks > 0 && r.kind === "pass") {
          score += 0.5 + this.flat * 0.4;
          line = this.flat ? "Put your man on the ground for him." : "Threw a block downfield for him.";
          grow("blk", 0.6);
          this.bump("blk.run");
        }
        if (open > 0) grow("rec", 0.35 + cuts);
        if (this.greenFor >= 0.3) this.bump("rec.open");
      } else if (play.kind !== "pass" || this.carried === false) {
        if (!route && play.kind === "pass") {
          // Pass protection.
          const gaveUp = r.kind === "sack" && this.looseNear > 0.25 && this.blocks === 0;
          score = this.blocks > 0 ? 0.7 + clamp(this.blockTime / 3, 0, 0.5) : gaveUp ? -1.4 : 0.1;
          line = this.blocks > 0 ? "Picked up the rusher." : gaveUp ? "Your man got home. Step up and take him." : "Nobody came free. Clean pocket.";
          if (this.blocks > 0) {
            grow("blk", 1);
            this.bump("blk.pass");
          }
        } else {
          // Run blocking.
          const beat = r.by && sim.byId.get(r.by)?.man === me.id && r.yards < 4;
          // (A block he ran into by accident isn't worth what one he threw is.)
          const worth = this.fit === 2 ? 0.8 : this.fit === 1 ? 0.5 : 0.2;
          score = this.blocks > 0 ? (beat ? -0.2 : worth + clamp(this.blockTime / 3, 0, 0.6)) + this.flat * 0.5 + (r.yards >= 8 ? 0.4 : 0) : this.sold ? (beat ? -0.3 : 0.4) : beat ? -0.9 : -0.15;
          line = this.flat ? (r.yards >= 8 ? `Flattened him and sprung it for ${r.yards}.` : "Put your man on the ground.") : this.blocks > 0 ? (beat ? "Your man got off and made the tackle." : r.yards >= 8 ? `Your block sprung it for ${r.yards}.` : this.fit === 2 ? "Locked him up." : "Got in his way.") : beat ? "Your man made the tackle." : this.sold ? "Ran your man right out of the play." : "You never got to a block.";
          if (this.blocks > 0) {
            grow("blk", 0.6 + worth * 0.5);
            this.bump("blk.run");
            if (this.flat) this.bump("blk.flat", this.flat);
          } else if (this.sold) grow("blk", 0.4);
        }
      }
      if ((this.feats["cut:perfect"] ?? 0) > 0) this.bump("rec.cut", this.feats["cut:perfect"]);
      if ((this.feats["shook"] ?? 0) > 0) this.bump("rec.shook", this.feats["shook"]);
    } else {
      // Defense.
      const by = r.by === me.id;
      const tgt = r.target ? sim.byId.get(r.target) : undefined;
      const passed = this.thrownTo !== null;
      const myMan = !!this.thrownTo && this.manAtSnap === this.thrownTo;
      const nearCatch = this.landing ? Math.hypot(me.x - this.landing[0], me.y - this.landing[1]) < 3.2 : false;
      const onMe = passed && (myMan || (!this.manAtSnap && nearCatch));
      const rusher = me.role.startsWith("DL") || sim.rushes(me);
      if (r.kind === "int" && (this.tookBall || by)) {
        score = 3;
        line = "Picked it off.";
        grow("ball", 2);
        grow("cov", 1);
        this.bump("def.int");
        extra["dint"] = 0;
      } else if (r.kind === "sack" && by) {
        score = 2.4;
        hits++;
        line = "Sack.";
        grow("rush", 2);
        this.bump("def.sack");
      } else if (r.kind === "fum" && by) {
        score = 2.6;
        hits++;
        line = "Knocked the ball out.";
        grow("rund", 1.5);
        this.bump("def.ff");
      } else if (r.kind === "inc" && by) {
        score = 1.6;
        line = "Broke it up.";
        grow("ball", 1.2);
        grow("cov", 0.6);
        this.bump("def.pd");
      } else if (r.kind === "pass" && onMe) {
        extra["allow"] = 1;
        const stop = by ? 0.5 : 0;
        score = (r.td ? -2.6 : -0.5 - clamp(r.yards / 14, 0, 1.6)) + stop;
        line = r.td ? `Beaten by ${last(r.target)} for the score.` : by ? `Gave up ${r.yards} to ${last(r.target)}, made the tackle.` : `Gave up ${r.yards} to ${last(r.target)}.`;
        if (by) {
          hits++;
          grow("rund", 0.5);
        }
      } else if (by && (r.kind === "run" || r.kind === "pass")) {
        hits++;
        const short = r.yards <= 2;
        score = short ? 1.2 : r.yards <= 6 ? 0.6 : 0.3;
        line = r.yards <= 0 ? "Tackle for no gain." : `Tackle after ${r.yards}.`;
        grow("rund", short ? 1.2 : 0.7);
        this.bump("def.tackle");
        if (r.yards <= 0) this.bump("def.tfl");
      } else if (passed && this.manAtSnap && !myMan) {
        // Thrown away from him: was his man covered?
        score = this.manRingAtThrow <= 0 ? 0.6 : this.manRingAtThrow === 1 ? 0.3 : -0.3;
        line = this.manRingAtThrow <= 0 ? "Blanket coverage. They looked the other way." : this.manRingAtThrow === 1 ? "Tight coverage." : "Your man was open. They missed him.";
        if (score > 0) grow("cov", 0.4 + score);
        if (this.manRingAtThrow <= 0) this.bump("def.blanket");
      } else if (passed && r.kind === "inc" && onMe) {
        score = 0.8;
        line = "Incomplete your way.";
        grow("cov", 0.8);
      } else if (rusher && r.kind !== "run") {
        // Free and in the quarterback's face when it left (or when he went down): that's a pressure.
        const got = this.closeAtThrow || (r.kind === "sack" && !!me.free) ? 0.9 : me.free ? 0.35 : 0;
        score = got || (this.wonRush ? 0.1 : -0.15);
        line = got >= 0.8 ? "In his face. You hurried the throw." : got ? "Beat your blocker, a step late." : this.wonRush ? "You had him going. The ball came out quick." : "Stood up at the line. Read how he's set.";
        if (got) grow("rush", got);
        if (got >= 0.8) {
          extra["prs"] = 1;
          this.bump("def.pressure");
        }
      } else if (passed && this.zoneRing >= 0) {
        // A zone: was anybody open in his grass when it left?
        score = this.zoneRing === 0 ? 0.45 : this.zoneRing === 1 ? 0.15 : -0.25;
        line = this.zoneRing === 0 ? "Nothing open in your zone." : this.zoneRing === 1 ? "Tight windows in your zone." : "Somebody was loose in your zone. They missed him.";
        if (score > 0) grow("cov", 0.3 + score);
        if (this.zoneRing === 0) this.bump("def.blanket");
      } else {
        // Somebody else made the play. Was he on his way to it?
        const away = Math.hypot(me.x - sim.ball.x, me.y - sim.ball.y);
        const ran = r.kind === "run" || r.kind === "pass";
        score = r.kind === "run" && r.yards >= 12 ? (away < 4 ? -0.1 : -0.4) : ran ? (away < 3 ? 0.35 : away < 7 ? 0.1 : -0.1) : 0.1;
        line = r.kind === "run" && r.yards >= 12 ? "A long run. Get to the ball." : ran ? (away < 3 ? "Right there at the ball." : away < 7 ? "In position." : "Away from the play. Run to the ball.") : "Did your job.";
        if (score > 0) grow("men", 0.2);
      }
      void tgt;
      // Somebody else brought him down, and he was in on it: his too, as the league counts them. Nothing for his grade.
      if (this.s.shared && !by && (r.kind === "run" || r.kind === "pass") && !r.td && r.note !== "Out of bounds" && !me.blk && me.stun <= 0) {
        const c = r.target ? sim.byId.get(r.target) : undefined;
        if (c && Math.hypot(me.x - c.x, me.y - c.y) < SHARED.near) {
          extra["shared"] = 1;
          if (line === "Right there at the ball.") line = "Shared tackle.";
        }
      }
      if (this.burnt && passed && !onMe) (score = Math.min(score, -0.3), (line = "You jumped it and he ran by you. They didn't see him."));
      if (this.jumped && r.target && (r.kind === "int" || r.kind === "inc") && by) (score = Math.min(3, score + 0.5), this.bump("def.jumped"));
      if (this.feats["jumped.route"]) this.bump("def.jumped", this.feats["jumped.route"]);
      if (this.feats["jam"]) this.bump("def.jam", this.feats["jam"]);
    }
    this.bump("snap");
    if (extra["touch"] || (r.target === me.id && r.kind === "pass")) this.bump("touch");
    if (score >= 2) this.bump("great");
    else if (score >= 1) this.bump("good");
    if (!line) line = r.note || (r.kind === "run" || r.kind === "pass" ? `${yds(r.yards)}.` : "Play over.");
    const ear = this.job !== "skill" ? 0 : (extra["tgt"] && r.kind === "pass" ? 3 + (r.td ? 3 : 0) : 0) - (extra["drop"] ? 6 : 0) - this.badCalls * 2.5 + (this.calledOpen && this.badCalls === 0 ? 1 : 0) + (this.flat ? 1.5 : 0);
    const hand = this.hands?.done() ?? null;
    return { ...(hand === null ? {} : { hand }), ear, result: r, score: Math.round(clamp(score, -3, 3) * 100) / 100, line, growth, feats: this.feats, extra, hits, perks: this.perksFired };
  }
}

const s_short = (s: DownSetup) => s.togo <= 2;
const s_pos = (s: DownSetup) => s.pos;

/** Seconds after a call that the quarterback looks nowhere else. */
const CALL_HOLD = 1.1;
/** Worst odds he'll still throw on: when his man had a step as he called, and after waiting on one who was covered. */
const STEP = 0.02;
const LATE = 0.2;
/**
 * Receiver against corner, a person's receiver (rebuild/play/duel.ts): is this the moment the ball comes? A break he won, always: that is what it was
 * for. By him at the line is only the start; without a break it comes when he is running free up the field. One rule, for the career's passer and Park's.
 */
export function duelWon(sim: PlaySim): boolean {
  const oo = sim.oo, me = oo && sim.byId.get(oo.me), foe = oo && sim.byId.get(oo.foe);
  if (!oo || !me || sim.phase !== "live" || sim.t <= 0.9) return false;
  if (oo.last?.says === "open" && sim.t < oo.won && sim.t - oo.last.at > 0.16) return true;
  const free = oo.line?.says === "by" && !oo.last && sim.t > 1.75 && sim.t < 2.4 && (!foe || Math.hypot(foe.x - me.x, foe.y - me.y) > 2.3);
  return (free || sim.t < oo.won) && ((sim.open[me.id] ?? 0) >= 0.6 || sim.rings[me.id] === 2);
}

/**
 * The computer's quarterback when the person is a receiver or a back. He works through his reads, remembers the ones he
 * has already seen, and throws to the best thing he has found: how sure the catch is, what it gains against what they
 * need, and how much he trusts the man. The longer he holds it the less he asks for. Where the career player sits in
 * that order depends on what the two of them have built (chem), and calling for the ball puts him in it right away:
 * open and calling, he's getting it. Covered and calling, the quarterback looks, sees it, and moves on.
 * Never uses the down's dice.
 */
export function cpuQuarterback(sim: PlaySim, me: Ent, chem: number, fed = 0, most = 99) {
  const play = sim.o.play;
  if (play.kind !== "pass") return botStep(sim);
  const quick = play.cat === "short";
  const start = quick ? 0.95 : 1.35;
  if (sim.phase !== "live") return;
  const since = sim.t - sim.callAt;
  // Receiver against corner (duel.ts): he looks at him first and gives him time to win it. Won, it comes, at once.
  const oo = sim.oo?.me === me.id ? sim.oo : null;
  if (oo) {
    sim.eyes = me.id;
    if (duelWon(sim)) return void sim.throwTo(me.id, 0.2, [0, 0], me.y > 17 ? "lob" : me.y > 5 ? "touch" : "bullet");
    // (Never in the middle of a read: what the corner is being shown he gets to answer. Only a man about to be hit can't wait.)
    if (oo.guard && oo.lean && !oo.lean.answered && sim.pressure < 0.9) return;
    // (Against a person's corner he tries his man late even covered, now and then: it is his down.)
    if (oo.guard && sim.t > 2.5 && oo.stance.side + Math.round(oo.off.at * 100) % 3 !== 0) return void sim.throwTo(me.id, 0.2, [0, 0], me.y > 17 ? "lob" : "touch");
    if (sim.t < 3 && sim.pressure < 0.82) return;
  }
  // He sees the arm go up a beat after it does, sooner when they know each other.
  // (Pass Catcher, takes/rb.ts: at once, and he throws it to him covered too.)
  const answers = sim.o.take?.by === me.id && !!RULES[sim.o.take.what].answers;
  const heard = since >= (answers ? 0.1 : clamp(0.22 - chem * 0.0014, 0.1, 0.22)) && since < CALL_LASTS;
  if (sim.t < (heard ? Math.min(start, 0.75) : start)) return;
  const order = [...sim.targets].sort((a, b) => (a.role === play.read ? -1 : b.role === play.read ? 1 : 0));
  const i = order.findIndex((e) => e.id === me.id);
  // He has had more than his share today: the quarterback goes through the others first.
  // (Arcade career: with two men on him, or far more than his share already, he looks at the others first, and answers a call only if he is really open.)
  const two = (!!sim.o.double || fed > 1.5) && sim.o.rated === me.id && (sim.rings[me.id] ?? 0) < 2;
  if (i >= 0 && (fed > 1.3 || two)) order.push(...order.splice(i, 1));
  else if (i >= 0) {
    // 80 and up: he's the first look. 45 to 80: second. Under 45: wherever the play has him.
    const want = chem >= 80 ? 0 : chem >= 45 ? Math.min(i, 1) : i;
    order.splice(want, 0, ...order.splice(i, 1));
  }
  const n = Math.max(0, Math.floor((sim.t - start) / (quick ? 0.36 : 0.45)) + 1);
  const seen = order.slice(0, n);
  sim.eyes = (order[Math.min(n, order.length) - 1] ?? me).id;
  if (heard && i >= 0) {
    if (!seen.includes(me)) seen.push(me);
    sim.eyes = me.id;
  }
  // He asked for it. With a window he gets it (a tight one gets a beat to open up first). Blanketed, the quarterback
  // holds the ball for him a moment, and one who trusts him gives him a chance at it anyway.
  // (A back or a tight end is open underneath on nearly every snap: once he has had plenty he waits his turn.)
  const plenty = two || (sim.o.rated === me.id && fed > most) || (!/^(WR|SLOT)/.test(me.role) && fed > 1.5);
  if (since < CALL_LASTS && i >= 0 && !plenty && sim.pressure < 0.8) {
    const p = sim.open[me.id] ?? 0;
    // He had a step when the arm went up: the ball comes out, even if the gap is closing. Otherwise wait for one.
    const step = sim.callOdds >= RING_TIGHT && p > STEP;
    // Covered all the way: does he throw it up for him anyway? That's trust. (Off the moment of the call, not the dice,
    // so a recorded down plays back the same.)
    const roll = Math.abs(Math.sin(sim.callAt * 1234.5 + me.sx) * 43758.5) % 1;
    const dare = answers || roll < clamp(0.3 + chem * 0.006, 0.3, 0.9);
    if (heard && (step || p >= 0.62 || (p >= RING_TIGHT && since > 0.25) || (since > 0.55 && (p > LATE - chem * 0.0015 || dare)))) return sim.turning ? undefined : void sim.throwTo(me.id, me.y > 16 ? 0.4 : me.y > 8 ? 0.2 : 0.05);
    if (since < CALL_HOLD) return;
  }
  const hot = sim.pressure > 0.65;
  const late = clamp((sim.t - start) / 1.5, 0, 1);
  // What he wants from a throw right now: plenty early, anything by the end.
  const ask = hot ? 2.6 : 6.4 - late * 4.4;
  let best: Ent | null = null;
  let top = -99;
  for (const r of seen) {
    const ring = sim.rings[r.id] ?? 0;
    const mine = r.id === me.id;
    if (ring === 0 || (ring === 1 && r.y > (mine && chem >= 65 ? 30 : 18) && !hot && sim.t < 2.6)) continue;
    const p = sim.open[r.id] ?? 0.5;
    const need = play.cat === "deep" ? 22 : 13;
    const gain = clamp(r.y + 2, 0, need) + Math.max(0, r.y + 2 - need) * 0.3;
    let v = p * (5.5 + gain * 0.5) - (1 - p) * 9 - (r.y < 1 ? 1.6 : 0);
    if (mine) v += (chem - 50) * 0.035 + (heard ? 3.2 : 0) + (sim.t - sim.onTimeAt < 0.7 ? 1.4 : 0) - (sim.o.rated === me.id ? Math.max(0, fed - 1) * 30 : Math.max(0, fed - (heard ? 1.25 : 1.1)) * (heard ? 6 : 7));
    if (r.role === play.read) v += 0.8;
    if (v > top) [best, top] = [r, v];
  }
  if (best && top >= ask && best.id === me.id && sim.turning) return;
  if (best && top >= ask) return void sim.throwTo(best.id, best.y > 16 ? 0.5 : best.y > 8 ? 0.25 : 0.05);
  if (hot || sim.t > 3.3) {
    const safe = sim.targets.filter((r) => r.y < 12 && sim.rings[r.id] === 2 && !(sim.o.rated === me.id && r.id === me.id && fed > 1.3)).sort((a, b) => b.y - a.y)[0];
    if (safe) sim.throwTo(safe.id, safe.y > 8 ? 0.25 : 0.05);
    else if (sim.t > 5 || (sim.t > 3.6 && sim.pressure > 0.85)) sim.throwAway();
  }
}
