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
import type { Rng } from "@/lib/games/rng";
import type { Lineup } from "@/lib/rebuild/depth";
import type { DefLook, Play } from "@/lib/rebuild/play/design";
import { botRun, botStep, cpuCarry, PlaySim, type Ent, type PlayResult } from "@/lib/rebuild/play/sim";
import type { Ability } from "@/lib/rebuild/play/stars";
import type { FootballPos, GrowthEvent } from "../../contract";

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
  /** Plays his side has already called, newest first (the defense remembers). */
  seen?: readonly string[] | undefined;
  /** Badge effects by player id (badges.ts), and the career player's signature ability while it's hot. */
  perks?: Record<string, Partial<Record<string, number>>> | undefined;
  hot?: Ability | null | undefined;
  /** The engine's difficulty lean for this down (+ helps the offense, − the defense). See session.ts TUNE.ease. */
  ease?: number | undefined;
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
  /** His badges that mattered on this down, by perk key (badges.ts turns them into badge ids). */
  perks: string[];
}

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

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

  constructor(s: DownSetup) {
    this.s = s;
    this.job = jobOf(s.pos);
    this.sim = new PlaySim({ off: s.off, def: s.def, play: s.play, look: s.look, los: s.los, rng: s.rng, seen: s.seen, ...(s.ease ? { ease: s.ease } : {}), ...(s.perks ? { perks: s.perks } : {}), ...(s.hot !== undefined ? { abilities: { [s.me]: s.hot } } : {}) });
    const me = this.sim.byId.get(s.me);
    if (!me) throw new Error("career: he is not on the field for this down");
    this.me = me;
    if (this.job === "skill") this.sim.takeOff(me.id);
    else if (this.job === "def") this.sim.control(me.id);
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
    if (this.job === "qb") return play.kind === "run" ? "Hand it off." : play.read ? `First read: ${sim.ents.find((e) => e.role === play.read)?.p.n.split(" ").slice(-1)[0] ?? "your first man"}.` : "Find the open man.";
    if (this.job === "skill") {
      const route = (sim.routes as Record<string, { name: string } | undefined>)[me.role];
      if (play.kind === "run") return play.run?.carrier === me.role ? "The ball is yours. Follow your blocks." : "Run play. Block the man over you.";
      if (route) return play.read === me.role ? `${route.name}. You're the first read.` : `${route.name}. Get open.`;
      return "Stay in and pick up the rusher who comes free.";
    }
    const man = me.man ? sim.byId.get(me.man) : undefined;
    if (me.role.startsWith("DL")) return "Beat your blocker.";
    if (sim.rushes(me)) return "You're blitzing. Get to the quarterback.";
    if (man) return `Man coverage on ${man.p.n.split(" ").slice(-1)[0]}.`;
    const z = sim.zoneOf(me);
    return z ? (z[2] ? "Deep zone. Keep everything in front of you." : "Short zone. Break on the throw.") : "Help over the top.";
  }

  private bump(k: string, n = 1) {
    this.feats[k] = (this.feats[k] ?? 0) + n;
  }

  /** One tick: move everybody who isn't him, step the down, watch. Call this in place of `sim.step()`. */
  step() {
    const { sim, me } = this;
    if (sim.result) return;
    // The men the computer plays.
    this.sawThrow();
    const caught = sim.phase === "run" && sim.o.play.kind !== "run" && !sim.scramble && sim.ball.held !== sim.qb.id;
    if (caught && !this.mine) cpuCarry(sim);
    else if (this.job === "def") botStep(sim);
    else if (sim.phase === "live" && this.job === "skill") cpuQuarterback(sim, me, this.s.chem, this.s.fed ?? 0);
    else if (sim.phase === "run" && !this.mine) {
      if (sim.o.play.kind !== "pass") botStep(sim);
      else botRun(sim);
    }
    const phase = sim.phase;
    const n0 = sim.events.length;
    if (phase === "live" && this.manAtSnap === null) this.manAtSnap = me.man ?? "";
    sim.step();
    this.watch(phase, sim.events.slice(n0));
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
  }

  private watch(was: string, events: string[]) {
    const { sim, me } = this;
    const dt = 1 / 60;
    if (was === "live" && this.job === "skill") {
      const ring = sim.rings[me.id] ?? 0;
      this.bestRing = Math.max(this.bestRing, ring);
      if (ring === 2) this.greenFor += dt;
    }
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
      else if (e === "broken" && this.mine) this.brokeFree++;
      else if ((e === "juke" || e === "spin" || e === "truck") && this.mine) this.bump(`move.${e}`);
      else if (e === "ankles" && this.mine) this.bump("move.ankles");
      else if (e.startsWith("shook:") && e.split(":")[1] === me.id) this.bump("shook");
      else if (e.startsWith("jumped:") && e.split(":")[2] === me.id) this.bump("jumped.route");
      else if (e.startsWith("shook:") && e.split(":")[2] === me.id) this.bump("got.shook");
      else if (e.startsWith("jam:") && me.man === e.split(":")[1]) this.bump("jam");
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
    const last = (id: string | undefined) => (id ? (sim.byId.get(id)?.p.n.split(" ").slice(-1)[0] ?? "") : "");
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
        grow("run", clamp(r.yards / 8, 0, 1.2));
        if (r.yards >= 8) this.bump("qb.scramble");
      } else if (this.thrownTo) {
        const done = r.kind === "pass";
        const read = ring === 2 ? 0.7 : ring === 1 ? 0.1 : -0.8;
        score = read + (done ? 0.5 + clamp(r.air / 30, 0, 0.7) + clamp((r.yards - r.air) / 40, 0, 0.3) : ring === 2 ? -0.2 : -0.1) + (r.td ? 1 : 0);
        line = done ? (ring === 2 ? `Hit ${last(r.target)} open for ${r.yards}.` : `Fit it in to ${last(r.target)} for ${r.yards}.`) : ring === 0 ? `Forced it to ${last(r.target)} in coverage.` : `Incomplete to ${last(r.target)}.`;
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
          line = stuffed ? "Met in the backfield. Nowhere to go." : gain >= 10 ? `Broke it for ${gain}.` : gain >= 4 ? `${gain} yards. Good run.` : gain > 0 ? `${gain} yards.` : "Stopped for no gain.";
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
          line = tough ? `Tough catch for ${r.yards}.` : yac >= 8 ? `Caught it and ran for ${r.yards}.` : `Caught it for ${r.yards}.`;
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
          line = "Picked off. Not your throw to make.";
        } else if (r.note === "Dropped" && this.ringAtThrow === 2) {
          score = -1.6;
          extra["drop"] = 1;
          line = "Dropped it. That one was yours.";
        } else {
          score = this.ringAtThrow >= 1 ? 0.1 + cuts : -0.2;
          line = r.by ? `Broken up by ${last(r.by)}.` : r.note === "Dropped" ? "Couldn't hold on in traffic." : "Off target. Nothing you could do.";
          if (this.ringAtThrow >= 1) grow("rec", 0.3 + cuts);
        }
      } else if (route && play.kind !== "run") {
        // The ball went somewhere else (or nowhere). Did he do his part?
        const open = this.greenFor >= 0.3 ? 0.5 : this.bestRing >= 1 ? 0.15 : -0.25;
        score = open + cuts;
        line = this.greenFor >= 0.3 ? "You were open. The ball went elsewhere." : this.bestRing >= 1 ? "Covered close. Keep working." : "Blanketed. Sharper cut next time.";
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
          score = this.blocks > 0 ? 0.6 + clamp(this.blockTime / 3, 0, 0.5) + (r.yards >= 8 ? 0.3 : 0) : beat ? -0.9 : 0;
          line = this.blocks > 0 ? (r.yards >= 8 ? "Your block sprung it." : "Held your block.") : beat ? "Your man made the tackle." : "No one to block.";
          if (this.blocks > 0) {
            grow("blk", 0.9);
            this.bump("blk.run");
          }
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
        const got = this.closeAtThrow || (r.kind === "sack" && !!me.free) ? 0.8 : me.free ? 0.3 : 0;
        score = got;
        line = got >= 0.8 ? "In his face. You hurried the throw." : got ? "Beat your blocker, a step late." : "Stood up at the line.";
        if (got) grow("rush", got);
        if (got >= 0.8) {
          extra["prs"] = 1;
          this.bump("def.pressure");
        }
      } else {
        score = r.kind === "run" && r.yards >= 12 ? -0.3 : 0.1;
        line = r.kind === "run" ? (r.yards >= 12 ? "A long run. Get to the ball." : "In position.") : "Did your job.";
        if (score > 0) grow("men", 0.2);
      }
      void tgt;
      if (this.feats["jumped.route"]) this.bump("def.jumped", this.feats["jumped.route"]);
      if (this.feats["jam"]) this.bump("def.jam", this.feats["jam"]);
    }
    this.bump("snap");
    if (extra["touch"] || (r.target === me.id && r.kind === "pass")) this.bump("touch");
    if (score >= 2) this.bump("great");
    else if (score >= 1) this.bump("good");
    if (!line) line = r.note || (r.kind === "run" || r.kind === "pass" ? `${r.yards} yards.` : "Play over.");
    return { result: r, score: Math.round(clamp(score, -3, 3) * 100) / 100, line, growth, feats: this.feats, extra, hits, perks: this.perksFired };
  }
}

const s_short = (s: DownSetup) => s.togo <= 2;
const s_pos = (s: DownSetup) => s.pos;

/**
 * The computer's quarterback when the person is a receiver or a back. He reads one man at a time like the engine's
 * own average passer, but where the career player sits in that order depends on how much the two of them have
 * built (chem): a quarterback who trusts him looks his way first and gives him a chance on a contested ball.
 * Never uses the down's dice.
 */
export function cpuQuarterback(sim: PlaySim, me: Ent, chem: number, fed = 0) {
  const play = sim.o.play;
  if (play.kind !== "pass") return botStep(sim);
  const quick = play.cat === "short";
  const start = quick ? 1.0 : 1.5;
  if (sim.phase !== "live" || sim.t < start) return;
  const order = [...sim.targets].sort((a, b) => (a.role === play.read ? -1 : b.role === play.read ? 1 : 0));
  const i = order.findIndex((e) => e.id === me.id);
  // He has had more than his share today: the quarterback goes through the others first.
  if (i >= 0 && fed > 1.15) order.push(...order.splice(i, 1));
  else if (i >= 0) {
    // 85 and up: he's the first look. 55 to 85: second. Under 55: wherever the play has him.
    const want = chem >= 85 ? 0 : chem >= 55 ? Math.min(i, 1) : i;
    order.splice(want, 0, ...order.splice(i, 1));
  }
  const look = order[Math.floor((sim.t - start) / (quick ? 0.4 : 0.55)) % order.length];
  if (!look) return;
  const ring = sim.rings[look.id];
  const hot = sim.pressure > 0.7;
  const trustsHim = look.id === me.id && chem >= 70 && fed <= 1.15;
  if (ring === 2 || (ring === 1 && look.y < (trustsHim ? 30 : 18) && (sim.t > (quick ? 1.05 : trustsHim ? 1.3 : 1.55) || hot))) {
    sim.throwTo(look.id, look.y > 16 ? 0.5 : look.y > 8 ? 0.25 : 0.05);
  } else if (hot || sim.t > 3.2) {
    const safe = sim.targets.filter((r) => r.y < 12 && sim.rings[r.id] === 2).sort((a, b) => b.y - a.y)[0];
    if (safe) sim.throwTo(safe.id, safe.y > 8 ? 0.25 : 0.05);
    else if (sim.t > 5 || (sim.t > 3.6 && sim.pressure > 0.85)) sim.throwAway();
  }
}
