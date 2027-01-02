/**
 * Career · Basketball engine — grading a played stretch on HIS job, possession by possession.
 *
 * The Grader watches a HoopSim while a person plays one player in it. It only ever scores things that player did
 * or was responsible for: his shots (by how good the look was, not only whether it fell), his passes, his ball
 * security, the man he guards, his help, his rebounds and fouls. A teammate throwing it away or missing an open
 * shot he created never costs him. Every scored thing is a `Note` (for the screen to flash) and most also carry
 * growth for a skill group, so what he grows is what he actually did.
 * Pure: it reads the game, never changes it.
 */
import type { GrowthEvent } from "../../contract";
import { CORNER_Y, rimDist } from "@/lib/rebuild/nba/play/court";
import { CALLS, HZ, type Ent, type Ev, type HoopSim } from "@/lib/rebuild/nba/play/sim";

export interface Note {
  /** Game step it happened on. */
  n: number;
  /** Grade points (about −3…3). */
  v: number;
  /** What to flash: "Assist", "Forced shot". */
  t: string;
}

/** What one kind of play is worth to the grade, and what it grows (group → amount; 1 = one ordinary good play). */
interface Worth {
  v: number;
  t: string;
  grow?: Record<string, number>;
}
export const WORTH = {
  goodShot: { v: 0.8, t: "Good shot", grow: { feel: 0.2 } },
  forced: { v: -1.6, t: "Forced shot" },
  perfect: { v: 0.3, t: "Perfect release", grow: { sht: 0.5 } },
  rimMake: { v: 0.6, t: "Finished at the rim", grow: { fin: 1 } },
  dunk: { v: 0.8, t: "Threw it down", grow: { fin: 1, phy: 0.2 } },
  postMake: { v: 0.8, t: "Scored in the post", grow: { post: 1.2 } },
  midMake: { v: 0.6, t: "Knocked it down", grow: { sht: 1 } },
  threeMake: { v: 0.8, t: "Three", grow: { sht: 1.1 } },
  rimTry: { v: 0, t: "", grow: { fin: 0.3 } },
  jumperTry: { v: 0, t: "", grow: { sht: 0.25 } },
  assist: { v: 2, t: "Assist", grow: { ply: 1.2, feel: 0.2 } },
  created: { v: 0.7, t: "Good look for a teammate", grow: { ply: 0.5 } },
  beatMan: { v: 0.7, t: "Beat your man", grow: { ply: 0.5, phy: 0.1 } },
  turnover: { v: -2.4, t: "Turnover" },
  shotClock: { v: -1.8, t: "Shot clock ran out on you" },
  screenAssist: { v: 1.2, t: "Screen led to a basket", grow: { feel: 0.3, phy: 0.2 } },
  cutCatch: { v: 0.6, t: "Good cut", grow: { feel: 0.2, fin: 0.2 } },
  steal: { v: 2.4, t: "Steal", grow: { def: 1.2 } },
  block: { v: 2.4, t: "Block", grow: { def: 1.2, phy: 0.2 } },
  // (Arcade: the arrow answered with his feet, and a finger on the ball.)
  wall: { v: 1.2, t: "Shut him down", grow: { def: 0.5 } },
  tip: { v: 0.6, t: "Tipped it", grow: { def: 0.3 } },
  forcedMiss: { v: 1.4, t: "Good defense", grow: { def: 0.8 } },
  helpMiss: { v: 1, t: "Good help", grow: { def: 0.6, feel: 0.2 } },
  contestedMake: { v: -0.3, t: "Scored over you", grow: { def: 0.2 } },
  openMake: { v: -1.6, t: "Your man scored, open" },
  blownBy: { v: -0.9, t: "Beaten off the dribble" },
  dReb: { v: 0.8, t: "Rebound", grow: { reb: 0.6 } },
  oReb: { v: 1.4, t: "Offensive rebound", grow: { reb: 0.9, phy: 0.1 } },
  foul: { v: -1.2, t: "Foul" },
  shootingFoul: { v: -1.8, t: "Shooting foul" },
  drewFoul: { v: 0.8, t: "Drew the foul", grow: { fin: 0.3, phy: 0.1 } },
  ftMake: { v: 0.25, t: "", grow: { ft: 0.35 } },
  ftMiss: { v: -0.3, t: "" },
  // (Results carry the grade, `rule` 2: a tough one that drops is no fault, and what a miss costs depends on whose shot it was to take.)
  toughMake: { v: 0.2, t: "Took a tough one. Made it." },
  miss: { v: -0.35, t: "" },
  reach: { v: -0.25, t: "" },
} satisfies Record<string, Worth>;

/** Growth just for being out there: legs and reads, per possession he plays. */
const PER_PLAY = { phy: 0.07, feel: 0.06 };

export class Grader {
  /** Marks further apart (`spreadOf`): what a possession is worth on an ordinary night at his level. 0 = the marks as they were. */
  wide = 0;
  readonly notes: Note[] = [];
  readonly grow: Record<string, number> = {};
  /** Possessions he was on the floor for, with a person at the controls. */
  plays = 0;
  total = 0;
  /**
   * How he answered what was asked of him (career/form.ts): [sum of 0…1 each, weighed; the weights]. His timing and the shot he picked count twice,
   * then the man he passed to, the shot his man took on him and the ball he gave away. Not what came of it (a good shot that rims out counts in full),
   * and nothing that only ever adds, like a rebound. The grade is not made of these.
   */
  readonly hand: [number, number] = [0, 0];
  private did1(v: number, w = 1) {
    this.hand[0] += w * Math.max(0, Math.min(1, v));
    this.hand[1] += w;
  }
  /** Counts for the badge progress and the moments list. */
  readonly did: Record<string, number> = {};
  private seen = 0;
  private sim: HoopSim | null = null;
  /** A shot in the air that he answers for on defense: his man's (contested or not) or one he helped on. */
  private guard: { shooter: number; kind: "man" | "help"; contested: boolean } | null = null;
  /**
   * Which rule marks his shots. 0 = as games begun before were: a poor look costs when it leaves his hand, made or not. 2 = the shot is marked by what came of it
   * (`night` below then lets the line speak for the whole game).
   */
  rule = 0;
  /** He starts: the shot at the end of a bad trip is his to take. */
  star = false;
  /** His last shots, 1 = it fell: the hot hand. */
  private recent: number[] = [];
  /** His own shot in the air. */
  private mine: { three: boolean; kind: string; post: boolean; chance: number; tags: string[]; forced?: boolean } | null = null;
  private breakUntil = -1;
  private orbAt = -999;
  private madeAt = -999;
  /** His last pass: to whom, and when. */
  private pass: { to: number; n: number } | null = null;
  private pickAt = -999;
  private guardPost = false;
  private beaten = false;
  private cut = false;

  /** Start watching a stretch (a new HoopSim). */
  attach(sim: HoopSim) {
    this.sim = sim;
    this.seen = sim.events.length;
    this.guard = this.mine = this.pass = null;
    this.beaten = false;
  }

  private add(w: Worth, n: number, scale = 1) {
    this.total += w.v * scale;
    if (w.t && w.v !== 0) this.notes.push({ n, v: w.v * scale, t: w.t });
    for (const [g, a] of Object.entries(w.grow ?? {})) this.grow[g] = (this.grow[g] ?? 0) + a * scale;
  }
  private count(k: string, by = 1) {
    this.did[k] = (this.did[k] ?? 0) + by;
  }

  private shot(made: boolean) {
    this.recent.push(made ? 1 : 0);
    if (this.recent.length > 5) this.recent.shift();
  }
  /** How much of a forced miss is his fault: little for a starter with a hot hand, more for a bench man who hogs while cold. */
  private blame(): number {
    const made = this.recent.reduce((a, v) => a + v, 0), n = this.recent.length;
    const heat = n >= 3 && made / n >= 0.6 ? 0.4 : n >= 3 && made / n <= 0.25 ? 1.35 : 1;
    return (this.star ? 0.5 : 0.9) * heat;
  }

  /** Call after every game step while a person is playing him. */
  step() {
    const sim = this.sim;
    if (!sim) return;
    const me = sim.me();
    if (sim.events.length > this.seen) {
      for (let i = this.seen; i < sim.events.length; i++) this.read(sim, me, sim.events[i]!);
      this.seen = sim.events.length;
    }
    if (!me || sim.phase !== "live") return;
    // On defense, guarding the ball: has he let him get to the rim?
    if (me.side === 1 && sim.n % 6 === 0 && !this.beaten) {
      const h = sim.handler();
      if (h && h.man === me.i && h.act === "idle") {
        const hr = rimDist(h.x, h.y);
        const toward = (h.vx * (25 - h.x) + h.vy * (5.25 - h.y)) / (hr || 1);
        if (hr < 9 && hr > 2.5 && toward > 5 && rimDist(me.x, me.y) > hr + 2.2 && me.stun <= 0) {
          this.beaten = true;
          this.add(WORTH.blownBy, sim.n);
          this.did1(0);
          this.count("blownBy");
        }
      }
    }
    // A cut that ends with him catching it going to the rim.
    if (me.side === 0 && me.cut > 0) this.cut = true;
  }

  private read(sim: HoopSim, me: Ent | null, ev: Ev) {
    const n = ev.n;
    const i = me ? me.i : -1;
    switch (ev.k) {
      case "trip":
        if (me) {
          this.plays++;
          if (me.side === 1) this.count("defPlays");
          for (const [g, a] of Object.entries(PER_PLAY)) this.grow[g] = (this.grow[g] ?? 0) + a;
        }
        this.guard = this.mine = null;
        this.beaten = false;
        this.cut = false;
        break;
      case "call":
        if (ev.e === i && ev.what === CALLS.pick) this.pickAt = n;
        break;
      case "pass":
        if (ev.e === i) {
          this.pass = { to: ev.to, n };
          const to = sim.ents[ev.to];
          if (to) {
            const free = sim.openness(to);
            this.did1(free > 0.1 ? 1 : free > -0.15 ? 0.6 : 0.15);
          }
        }
        break;
      case "catch":
        if (ev.e === i && this.cut && me && rimDist(me.x, me.y) < 12) {
          this.add(WORTH.cutCatch, n);
          this.count("cut");
        }
        break;
      case "move":
        if (ev.e === i) this.did1(ev.timed && ev.beat >= 12 ? 1 : 0.35);
        if (ev.e === i && ev.timed && ev.beat >= 12) {
          this.add(WORTH.beatMan, n);
          this.count("beat");
          if (ev.beat >= 24) this.count("ankles");
        }
        break;
      case "release": {
        const sh = sim.ents[ev.e]!;
        // (The gold is much narrower than the windows the grade was set by: the same hands keep the same grade.)
        const touch = ev.touch ?? ev.grade;
        if (ev.e === i && !ev.auto) this.did1(touch === "perfect" ? 1 : touch === "good" ? 0.75 : 0.2, 2);
        if (ev.kind === "ft") break;
        if (ev.e === i && me) {
          const post = ev.kind !== "dunk" && ev.dist < 13 && sim.openness(me) < -0.25 && Math.hypot(me.vx, me.vy) < 3.5;
          // What kind of shot it was, for badge progress (the same tests the badges themselves use).
          const sp = me.shot?.sp ?? 0;
          const open = sim.openness(me);
          const tags: string[] = [];
          if (ev.kind === "jumper" && !post) {
            if (open < -0.1) tags.push("toughJ");
            if (me.caught < 110 && sp < 4) tags.push("catchMake");
            if (ev.three && me.y <= CORNER_Y) tags.push("cornerMake");
            if (ev.three && ev.dist > 26.5) tags.push("deepMake");
            if (sp >= 4) tags.push("pullMake");
          }
          if (ev.kind === "layup" && open < 0.1) tags.push("toughLay");
          if (ev.kind !== "dunk" && ev.dist >= 5 && ev.dist <= 11 && sp > 4) tags.push("floater");
          if (ev.dist < 6 && n < this.breakUntil) tags.push("breakMake");
          if (ev.dist < 6 && n - this.orbAt < 170) tags.push("putback");
          if (sim.game && sim.q >= 4 && sim.gclock < 120 * HZ && Math.abs(sim.score[0] - sim.score[1]) <= 5) tags.push("clutchMake");
          this.mine = { three: ev.three, kind: ev.kind, post, chance: ev.chance, tags };
          const worth = ev.chance * (ev.three ? 3 : 2);
          if (!ev.auto) {
            this.did1(worth >= 1.04 ? 1 : worth < 0.72 && sim.clock > 5 * HZ ? 0 : 0.6, 2);
            if (worth >= 1.04) this.add(WORTH.goodShot, n);
            else if (worth < 0.72 && sim.clock > 5 * HZ) {
              if (this.rule === 2) this.mine.forced = true;
              else this.add(WORTH.forced, n);
              this.count("forced");
            }
            if (touch === "perfect" && ev.grade !== "early" && ev.grade !== "late" && ev.kind === "jumper") {
              this.add(WORTH.perfect, n);
              this.count("perfect");
            }
          }
          this.add(ev.kind === "jumper" && !post ? WORTH.jumperTry : WORTH.rimTry, n);
          this.count(ev.three ? "tpa" : "fga2");
          break;
        }
        if (!me || sh.side === me.side) {
          // A teammate's shot off his pass.
          if (this.pass && this.pass.to === ev.e && n - this.pass.n < 170 && ev.chance * (ev.three ? 3 : 2) >= 1) this.count("look");
          break;
        }
        // The other team's shot: is it his to answer for?
        const far = Math.hypot(sh.x - me.x, sh.y - me.y);
        const up = me.jump > 0 || me.hands > 0;
        this.guardPost = ev.kind !== "dunk" && ev.dist < 13 && Math.hypot(sh.vx, sh.vy) < 3.5;
        if (sh.man === me.i && sim.cover !== "zone") {
          this.guard = { shooter: sh.i, kind: "man", contested: far < 5.2 && (up || far < 3.6) };
          // (Up with it in time is his thumb's; only standing near it is half.)
          this.did1(up && far < 5.2 ? 1 : far < 3.6 ? 0.45 : 0);
        } else if (far < 4.6 && up) {
          this.guard = { shooter: sh.i, kind: "help", contested: true };
        }
        break;
      }
      case "make": {
        if (ev.e === i) {
          const m = this.mine;
          if (this.rule === 2) {
            if (m?.forced) this.add(WORTH.toughMake, n);
            this.shot(true);
          }
          this.add(ev.kind === "dunk" ? WORTH.dunk : m?.post ? WORTH.postMake : ev.pts === 3 ? WORTH.threeMake : ev.kind === "jumper" ? WORTH.midMake : WORTH.rimMake, n);
          this.count(ev.kind === "dunk" ? "dunk" : m?.post ? "post" : ev.pts === 3 ? "three" : ev.kind === "jumper" ? "mid" : "layup");
          if (ev.over !== undefined) this.count("poster");
          if (ev.oop) this.count("oop");
          if (m && m.chance < 0.4) this.count("tough");
          for (const t of m?.tags ?? []) this.count(t);
          this.madeAt = n;
          this.count("pts", ev.pts);
        } else if (me && sim.ents[ev.e]!.side === me.side) {
          const sh = sim.ents[ev.e]!;
          if (sh.from === i && sh.caught < 125) {
            this.add(WORTH.assist, n);
            this.count("ast");
            if (ev.oop) this.count("lob");
          }
          if (n - this.pickAt < 220) {
            this.add(WORTH.screenAssist, n);
            this.count("screen");
            this.pickAt = -999;
          }
        } else if (this.guard && this.guard.shooter === ev.e) {
          if (this.guard.kind === "man") {
            this.add(this.guard.contested ? WORTH.contestedMake : WORTH.openMake, n);
            this.count(this.guard.contested ? "scoredOn" : "lostMan");
          }
        }
        this.guard = this.mine = null;
        break;
      }
      case "miss": {
        if (this.rule === 2 && ev.e === i && this.mine) {
          if (this.mine.forced) this.add(WORTH.forced, n, this.blame());
          else this.add(WORTH.miss, n);
          this.shot(false);
        }
        if (ev.e !== i && me && sim.ents[ev.e]!.side === me.side && this.pass && this.pass.to === ev.e && n - this.pass.n < 260 && (this.did["look"] ?? 0) > (this.did["lookPaid"] ?? 0)) {
          // He made the right pass; the miss is the shooter's.
          this.add(WORTH.created, n);
          this.count("lookPaid");
        }
        if (this.guard && this.guard.shooter === ev.e && this.guard.contested) {
          this.add(this.guard.kind === "man" ? WORTH.forcedMiss : WORTH.helpMiss, n);
          this.count(this.guard.kind === "man" ? "stop" : "help");
          if (this.guardPost) this.count("postStop");
        }
        this.guard = this.mine = null;
        break;
      }
      case "block":
        if (ev.by === i) {
          this.add(WORTH.block, n);
          this.count("blk");
          if (me && rimDist(me.x, me.y) > 0 && Math.hypot(me.vx, me.vy) > 9) this.count("chase");
        }
        this.guard = this.mine = null;
        break;
      case "steal":
        if (ev.by === i) {
          this.add(WORTH.steal, n);
          this.count("stl");
          if (ev.how === "pass") this.count("pick");
        } else if (ev.e === i) {
          this.add(WORTH.turnover, n);
          this.did1(0);
          this.count("tov");
        }
        break;
      case "wall":
        if (ev.by === i) {
          this.add(WORTH.wall, n);
          this.count("wall");
        }
        break;
      case "tip":
        if (ev.by === i) {
          this.add(WORTH.tip, n);
          this.count("tip");
        }
        break;
      case "clock": {
        const h = sim.handler();
        if (h && h.i === i) {
          this.add(WORTH.shotClock, n);
          this.did1(0);
          this.count("tov");
        }
        break;
      }
      case "reb":
        if (ev.e === i) {
          this.add(ev.off ? WORTH.oReb : WORTH.dReb, n);
          this.count(ev.off ? "orb" : "drb");
          if (ev.off) this.orbAt = n;
        }
        break;
      case "foul":
        if (ev.by === i) {
          this.add(ev.shots > 0 ? WORTH.shootingFoul : WORTH.foul, n);
          this.count("pf");
        } else if (ev.on === i && ev.shots > 0) {
          this.add(WORTH.drewFoul, n);
          this.count("drew");
          if (ev.shots === 1 && n - this.madeAt < 30) this.count("and1");
        }
        break;
      case "ft":
        if (ev.e === i) {
          this.add(ev.made ? WORTH.ftMake : WORTH.ftMiss, n);
          this.count(ev.made ? "ftm" : "ftx");
        }
        break;
      case "reach":
        if (ev.e === i && !ev.ok) this.add(WORTH.reach, n);
        break;
      case "flip":
        if (ev.live) this.breakUntil = n + 300;
        break;
      case "hot":
        if (ev.e === i && ev.on) this.count("hot");
        break;
      case "badge":
        if (ev.e === i) this.count(`badge:${ev.id}`);
        break;
      default:
        break;
    }
  }

  /** 0…100 on his own job. 62 is an ordinary night; it takes a lot of good with little bad to get past 90. */
  grade(): number {
    return this.wide ? spreadOf(this.wide, this.total, this.plays, this.notes.length) : gradeOf(this.total, this.plays, this.notes.length);
  }

  /** What he grew from what he did, as events for the shared core. */
  growth(scale = 1): GrowthEvent[] {
    return Object.entries(this.grow)
      .filter(([, a]) => a > 0)
      .map(([group, a]) => ({ group, amount: Math.round(a * scale * 100) / 100 }));
  }
}

/**
 * The grade is the average worth of the things he was graded on, not how many there were: a center who touches
 * the ball six times and a guard who has it all night are both judged on what they did with their chances.
 * A few plays count as if a handful of ordinary ones (+0.35 each) had been played beside them, so one good
 * minute isn't a 100. 0.35 a play is a 62; 1.0 is about 90; below zero is under 45.
 */
/** What each good play was worth on average, a few ordinary ones in with it so that a short night isn't judged on two of them. */
const meanOf = (total: number, graded: number) => (total + 5 * 0.35) / (graded + 5);
/**
 * A player from the open builder, arcade: the same marks, further apart. What a good thumb does with a possession is worth twice what a poor one's is,
 * and that came out as 68 against 61. A true beginner's night stays about where it was.
 */
/** How far apart: a good thumb's pro night is about a 70, a poor one's a 54. */
const SPREAD = 3.5;
export const ORDINARY: Record<"hs" | "college" | "pro", number> = { hs: 0.44, college: 0.48, pro: 0.425 };
export function spreadOf(ordinary: number, total: number, plays: number, graded = plays): number {
  if (plays <= 0) return 60;
  const at = (m: number) => 38 * Math.tanh((m - ordinary) * SPREAD);
  const m = meanOf(total, graded);
  // (Below a poor night it falls off more gently: somebody's first game ever.)
  const low = ordinary - 0.12;
  return Math.round(clamp01(62 + (m >= low ? at(m) : at(low) + 23 * (Math.tanh((m - 0.35) * 1.25) - Math.tanh((low - 0.35) * 1.25)))));
}
const clamp01 = (v: number) => Math.max(0, Math.min(100, v));
export function gradeOf(total: number, plays: number, graded = plays): number {
  if (plays <= 0) return 60;
  const mean = (total + 5 * 0.35) / (graded + 5);
  return Math.round(Math.max(0, Math.min(100, 62 + 38 * Math.tanh((mean - 0.35) * 1.25))));
}

/**
 * `rule` 2, the whole game: the line he put up speaks. `over` is the points he scored above what his shots ought to have brought (1.05 a shot, free
 * throws at their usual weight): 42 on 22 shots is about +17, 15 points on 25 is about -12. An ordinary night (within `dead` of par) is left to the
 * play marks, where passing, defense and boards are. Beyond that a big night goes up (more for one with a lot of points), a poor one down a little.
 * A night well over par is never under a B, a huge one never under an A, and a poor one from many shots is never better than a C.
 * Fitted to ten nights and to 200 games by scripted thumbs, whose average stays where it was (`shift`).
 */
export const NIGHT = { par: 1.05, dead: 5, per: 1.8, most: 30, neg: 0.6, least: -8, volFrom: 18, vol: 0.7, win: 1, shift: -1, floorOver: 8, floor: 69, hugeOver: 14, hugePts: 28, huge: 87, capOver: -9, capShots: 14, cap: 56 };
export function night(mark: number, line: { pts: number; fga: number; fta: number }, won: boolean): number {
  const over = line.pts - NIGHT.par * (line.fga + 0.44 * line.fta);
  const up = Math.min(NIGHT.most, NIGHT.per * Math.max(0, over - NIGHT.dead)) + (over >= 0 ? NIGHT.vol * Math.max(0, line.pts - NIGHT.volFrom) : 0);
  const down = Math.max(NIGHT.least, NIGHT.neg * Math.min(0, over + NIGHT.dead));
  let g = mark + up + down + (won ? NIGHT.win : -NIGHT.win) + NIGHT.shift;
  if (over >= NIGHT.floorOver) g = Math.max(g, NIGHT.floor);
  if (over >= NIGHT.hugeOver && line.pts >= NIGHT.hugePts) g = Math.max(g, NIGHT.huge);
  if (over <= NIGHT.capOver && line.fga >= NIGHT.capShots) g = Math.min(g, NIGHT.cap);
  return Math.round(clamp01(g));
}
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
