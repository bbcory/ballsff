/**
 * Career · Basketball engine — one career game, Full or Moments.
 *
 * The game is always a whole game played by the league's own engine (`NGameSim`), with the created player in his
 * coach's rotation like anybody else. The person plays STRETCHES of it by hand: the engine carries the game to
 * the start of a stretch, the playable game (`HoopSim`) takes over with the same ten players, score, clock and
 * fouls and a person on one player, and what happened goes back into the engine's box score before it carries on.
 * So the final score and his stat line are a real game's, and nothing downstream can tell which minutes were played
 * by hand. (The same idea as a played franchise game: rebuild/nba/play/franchise.ts.)
 *
 * - **Full**: the end of each of his runs on the floor, about two and a half minutes a quarter and three to close.
 * - **Moments**: four to six short situations (his first trips, the end of the half, a swing in the third, winning time).
 * Minutes are the coach's: `ask.role` sets his share of the game and whether he starts, `ask.trust` whether he
 * closes. Inside a stretch the coach can still sit him (fouls, tired legs, a bad night from a player he doesn't
 * trust yet); the rest of that stretch goes back to the engine, which is the bench fast-forwarding.
 *
 * Pure and seeded: the same ask and the same thumbs give the same game.
 */
import { called } from "@/lib/rebuild/called";
import { sitFirst } from "../tale/floor";
import type { GameAsk, GameResult, Level } from "../../contract";
import { mixSeed } from "@/lib/games/rng";
import { usualPro, type Usual } from "@/lib/rebuild/nba/play/keyed";
import { NGameSim, type SideInput } from "@/lib/rebuild/nba/engine";
import { autoPlan, buildSide, type RotationPlan } from "@/lib/rebuild/nba/rotation";
import { ballAfter, endOf, feedBig, isPost, setTrip, tooLate, tripOver, tripsFor, tripState, tripWords, type Trip, type TripKind, type TripState } from "./trips";
import { BX, type NPlayer } from "@/lib/rebuild/nba/types";
import { clamp } from "@/lib/rebuild/nba/play/court";
import { STRETCH_CLOCK } from "@/lib/rebuild/nba/play/arcade";
import { applyPlayed, into, plain, putStand, takeStand, type Stand } from "@/lib/rebuild/nba/play/stretch";
import { HoopSim, HZ, type PPlayer, type PStat } from "@/lib/rebuild/nba/play/sim";
import { asLeague, meId, mePlayer, onScale, overall } from "../world/ratings";
import { LEVELS, schoolRules } from "../world/sim";
import { setAutoBadges } from "@/lib/rebuild/nba/play/career";
import { badgesOfPlayer } from "./badges";
import { finish } from "./result";
import { Told } from "./told";
import { Ball, BALL, benchOf, clockText, Coach, type Bench, type Out } from "./shifts";
import { gradeOf, ORDINARY, spreadOf, Grader } from "./grade";
import { Arc } from "@/lib/rebuild/nba/play/arcade";
import { Lately } from "@/lib/rebuild/nba/play/plays";
import { Stops } from "@/lib/rebuild/nba/play/stops";
import { read, write, type Snap } from "./snapshot";
import { Guarding } from "@/lib/park/game/onball";
import { Memory } from "@/lib/park/game/brain";
import { Park } from "@/lib/park/game/rules";

/** Minutes in a game at each level (the world's own table: quarters of 8, 10 and 12 minutes). */
export const LEVEL_MINUTES: Record<Level, number> = { hs: LEVELS.hs.mins, college: LEVELS.college.mins, pro: LEVELS.pro.mins };

export interface Stretch {
  /** Period (0-based) and the seconds left in it when the stretch starts and ends. */
  per: number;
  from: number;
  to: number;
  /** "run" (the end of one of his runs), or a moment's key. */
  k: string;
  /** One trip, and whether it follows straight on the one before (trips.ts). */
  trip?: TripKind;
  on?: boolean;
  title: string;
  note: string;
}

export interface GameTune {
  /** Free throws by hand go by the man's free-throw rating (rebuild/nba/play/sim.ts `byFt`). */
  byFt?: boolean;
  /**
   * Set with a new game in the new look: the late-game coaching, passes to the man pointed at, the harder defense and whole minutes. A kept game
   * without it plays on as it was begun.
   */
  sharp?: boolean;
  /** Set with a new game since gold free throws by hand always go in (rebuild/nba/play/ft-line.ts). A kept game without it finishes by the old ones. */
  gold?: boolean;
  /** Set with a new game since results carry the grade (grade.ts `rule`). A kept game without it ends by the rule it began with. */
  marks?: 2;
  /** Steps added to his timing windows (difficulty), and make chance given to the other team. */
  ease?: number;
  cpu?: number;
  /** The arcade game (rebuild/nba/play/arcade.ts). */
  arcade?: boolean;
  /** Full means every shift the coach gives him, from check-in to the moment he is taken out (shifts.ts). Left out: the end of each run. */
  shifts?: boolean;
  /** How fast the game clock runs in the arcade game (STRETCH_CLOCK). */
  clock?: number;
  /** With it: the game never stops (flow.ts). */
  flow?: boolean;
  /** With it: ankle breakers and posters that put a man down (plays.ts). */
  plays?: boolean;
  /** With it: chase-downs, lobs finished in the air, off the glass, dives (stunts.ts). */
  stunts?: boolean;
  /** With it: Park's defense for his own man, and a gold that shrinks with a man on him (`ArcadeRules.guard`). */
  guard?: boolean;
  /** With it: "knowing what is coming" (arcade.ts `read`). */
  read?: boolean;
  /** With it: the man he guards is kept away from his hands (`ArcadeRules.thief`). */
  thief?: 1 | 2;
  /** Just the moments is played a trip at a time (trips.ts). */
  trips?: boolean;
}

const ADD: [number, keyof PStat][] = [
  [BX.pts, "pts"], [BX.fgm, "fgm"], [BX.fga, "fga"], [BX.tpm, "tpm"], [BX.tpa, "tpa"], [BX.ftm, "ftm"], [BX.fta, "fta"],
  [BX.orb, "orb"], [BX.drb, "drb"], [BX.ast, "ast"], [BX.stl, "stl"], [BX.blk, "blk"], [BX.tov, "tov"], [BX.pm, "pm"],
];

/**
 * The engine's numbers are centered on pros; school rosters are moved together by the level so free throws and
 * shot creation look like that level's. The same adjustment the world's Sim makes (world/sim.ts `atLevel`), so a
 * played game and a simmed one are the same game underneath.
 */
function atLevel<T extends { a: NPlayer["a"]; td: NPlayer["td"] }>(p: T, level: Level): T {
  const lv = LEVELS[level];
  if (level === "pro") return p;
  return { ...p, a: { ...p.a, ft: clamp(p.a.ft + lv.ft, 25, 95) }, td: { ...p.td, us: clamp(p.td.us + lv.us, 15, 95), fd: clamp(p.td.fd + lv.fd, 8, 99), t3: clamp(p.td.t3 + (p.td.t3 > 12 ? lv.t3 : 0), 0, 82) } };
}

/** His coach's rotation with him in it: his share of the minutes, starting or not. */
export function planWith(avail: NPlayer[], id: string, share: number, starter: boolean): RotationPlan {
  const plan = autoPlan(avail);
  const ids = [...plan.ids];
  const at = ids.indexOf(id);
  const me = avail.find((p) => p.id === id)!;
  const swap = (a: number, b: number) => ([ids[a], ids[b]] = [ids[b]!, ids[a]!]);
  if (starter && at >= 5) {
    // He takes the place of the starter most like him in size.
    let pick = 0;
    for (let k = 1; k < 5; k++) if (Math.abs(avail.find((p) => p.id === ids[k])!.ht - me.ht) < Math.abs(avail.find((p) => p.id === ids[pick])!.ht - me.ht)) pick = k;
    swap(pick, at);
  } else if (!starter && at >= 0 && at < 5 && ids.length > 5) swap(at, 5);
  const mine = Math.round(clamp(share, 0, 0.84) * 48 * 2) / 2;
  const min: Record<string, number> = {};
  const others = ids.filter((x) => x !== id);
  const want = others.map((x) => plan.min[x] ?? 0);
  // The player whose spot he took keeps that player's minutes' worth spread over everyone else.
  let scale = (240 - mine) / (want.reduce((a, b) => a + b, 0) || 1);
  for (let pass = 0; pass < 4; pass++) {
    const sum = want.reduce((a, b) => a + Math.min(38.5, b * scale), 0);
    if (Math.abs(sum - (240 - mine)) < 0.5) break;
    scale *= (240 - mine) / (sum || 1);
  }
  others.forEach((x, k) => (min[x] = Math.round(Math.min(38.5, want[k]! * scale) * 2) / 2));
  min[id] = mine;
  return { ids, min };
}

/** A few seconds to look at while the ball is dead. */
export type Scene =
  | { k: "timeout"; /** His team called it. */ ours: boolean; text: string; /** Timeouts left, his team's first. */ left: [number, number] }
  | { k: "out" | "in"; /** The man he changes places with. */ id: string; name: string; text: string };
/** Timeouts a team has in a game at each level, and the most of them he is shown in one night. */
export const TIMEOUTS: Record<Level, number> = { hs: 5, college: 4, pro: 7 };
export const SEEN_TIMEOUTS = 3;
/** What each look costs him while a defense keys on him, every shift being his (make chance). */
const KEYED: Record<Level, number> = { hs: 0.2, college: 0.18, pro: 0.18 };
const last = (n: string) => called(n, (x) => x.split(" ").slice(1).join(" ") || x);
/** The plan has others finish it: he is told so, never that he is resting. */
const NIGHT: Out = { k: "rest", text: "That's your night. Others finish this one. Earn more minutes and it's you." };

/** A button or the stick, at the how-many-eth step of a run of them: [step, side, code, a, b] (sim.ts `Input`). */
export type Pressed = [number, 0 | 1, number, number, number];
/**
 * Everything asked of a night, in order: carry, settle, the shift or the rest simmed, and runs of steps with what was
 * pressed in them. The game is deterministic, so the same asks bring a reopened night to exactly where it was.
 */
export type NightLog = (["carry" | "settle" | "shift" | "rest"] | ["steps", number, Pressed[]] | ["stand", CareerStand] | ["snap", Snap])[];
/** The night in numbers, for when the presses no longer make the same game (the rules changed): score, clock, box, his grade. */
export interface CareerStand {
  eng: Stand;
  mine: Record<string, unknown>;
  grade: Record<string, unknown>;
  coach: Record<string, unknown> | null;
}
/** Every class a written-down game may hold. */
const CLASSES = [HoopSim, NGameSim, Arc, Lately, Guarding, Park, Memory, Stops, Grader, Ball, Coach, Told] as const;
/** The game is written down again after this many steps at the next stop in play, and after twice as many without one. */
const MARK = 2400;
/** Not written with it: what a fresh game has by itself, and the list of what was asked. */
const FRESH = ["ask", "tune", "players", "log", "inside"];
/** What of this class a night carries from one stretch to the next. */
const CARRIED = ["byHand", "big", "next", "tripAt", "opened", "trips", "stretches", "holdUntil", "seenTo", "lastTo", "outWhy", "skip", "cameOn", "rode", "sat", "satPlain", "handed", "tap", "wary"] as const;

/** Harder defense on his player (155), new look only. */
export const HARDER = { on: true, /** How much harder by level. */ level: { hs: 0, college: 0.1, pro: -0.17 }, /** How many of the teams' points apart it takes to move it the whole way: bigger = opponents differ less. */ span: { hs: 16, college: 16, pro: 40 } };
/**
 * How hard the other team works him, 0.2…1: by the two teams, not by how good he is (a strong team works him hard whoever he is),
 * set by level so a star's points come out right (`HARDER.level`).
 */
/** A guard against a team about as good as his or better gets their best defender (rebuild/nba/play/stopper.ts). His own team's number counts him, so "as good" is a little under it. */
export const STRONG = -2;
const stopped = (ask: GameAsk): boolean => ask.player.pos !== "C" && ask.player.pos !== "PF" && ask.them.ovr - ask.us.ovr >= STRONG;
const toughness = (ask: GameAsk): number => clamp(0.55 + (ask.them.ovr - ask.us.ovr) / HARDER.span[ask.level] + HARDER.level[ask.level], 0.2, 1);

export class CareerGame {
  readonly log: NightLog = [];
  /** More than 0 inside one of the asks, which may make others: only the outside one is written down. */
  private inside = 0;
  /** So many of the stretch's inputs are dealt with: what comes after them was pressed by the person. */
  private taken = 0;
  private asked<T>(what: "carry" | "settle" | "shift" | "rest", run: () => T): T {
    if (!this.inside) this.log.push([what]);
    this.inside++;
    try {
      return run();
    } finally {
      this.inside--;
      this.taken = this.hoop?.inputs.length ?? 0;
      // (The end of a stretch is a break: what comes after starts from here.)
      if (!this.inside && what === "settle" && this.since >= MARK / 4) this.mark_();
    }
  }

  /** Steps played since the game was last written down. */
  private since = 0;
  /** Write the game down as it stands: what was asked before this is not needed again. */
  private mark_() {
    this.since = 0;
    try {
      const all = Object.fromEntries(Object.entries(this).filter(([k]) => !FRESH.includes(k)));
      const snap = write(all, CLASSES, new Map([...this.players].map(([id, p]) => [p as object, id])));
      this.log.length = 0;
      this.log.push(["snap", snap]);
    } catch (e) {
      // (The presses are still all there: only the reopen is slower.)
      console.warn("career game not written down", e);
    }
  }
  /** Become the game that was written down (on a fresh one: the same ask and tune). */
  private wake(snap: Snap) {
    Object.assign(this, read(snap, CLASSES, this.players) as object);
    this.log.length = 0;
    this.log.push(["snap", snap]);
  }

  /** Do again what was done (a fresh game, the same ask and tune). Yields the steps done, now and then, so a slow phone can draw. */
  *replaying(log: NightLog): Generator<number> {
    let done = 0;
    for (const e of log) {
      if (e[0] === "carry") this.carry();
      else if (e[0] === "settle") this.settle();
      else if (e[0] === "shift") this.simShift();
      else if (e[0] === "rest") this.simRest();
      else if (e[0] === "stand") this.from9(e[1]);
      else if (e[0] === "snap") this.wake(e[1]);
      else {
        const [, steps, pressed] = e as ["steps", number, Pressed[]];
        for (let i = 0, k = 0; i < steps && this.hoop; i++) {
          while (k < pressed.length && pressed[k]![0] === i) {
            const [, side, code, a, b] = pressed[k++]!;
            const inp: Pressed = [this.hoop.n, side, code, a, b];
            this.hoop.inputs.push(inp);
            this.hoop.apply(inp);
          }
          this.tick();
          if (++done % 60 === 0) yield done;
        }
      }
    }
    this.scene = null;
  }
  again(log: NightLog) {
    for (const _ of this.replaying(log));
  }

  /** The night as it stands, a stretch in progress counted in (and left in progress). */
  stand(): CareerStand {
    const e = this.eng;
    const h = this.hoop;
    const from = this.from;
    const self = this as unknown as Record<string, unknown>;
    const mine = plain(Object.fromEntries(CARRIED.map((k) => [k, self[k]])));
    let eng = takeStand(e);
    if (h && from && h.gclock > HZ / 2) {
      const left = h.gclock / HZ;
      const rows = ([0, 1] as const).map((t) => {
        const total = h.box[t].reduce((a, b) => a + b.sec, 0) || 1;
        return h.box[t].map((b, k) => [...ADD.map(([, key]) => b[key] as number), b.pf - from.pf[t][k]!, (b.sec / total) * Math.max(0, from.left - left) * 5]);
      }) as [number[][], number[][]];
      applyPlayed(e, { map: this.map, rows, made: [h.score[0] - from.score[0], h.score[1] - from.score[1]], tf: [h.fouls[0], h.fouls[1]], left, ball: h.offTeam, trips: h.trips, log: [] });
      const after = takeStand(e);
      putStand(e, eng);
      eng = after;
      const by = mine["byHand"] as Record<string, number>;
      h.box[this.side].forEach((b, k) => {
        if (this.map[this.side][k] !== this.idx) return;
        for (const [, key] of ADD) by[key]! += b[key] as number;
        by["pf"]! += b.pf - from.pf[this.side][k]!;
        by["sec"]! += rows[this.side]![k]![ADD.length + 1]!;
      });
      // (The stretch in progress is opened again from here, not passed by.)
      if (this.now && !this.coach) this.trips ? (mine["tripAt"] = this.tripAt - 1) : (mine["next"] = this.next - 1);
    }
    return { eng, mine, grade: plain({ total: this.grader.total, plays: this.grader.plays, notes: this.grader.notes, ...(this.grader.rule ? { recent: (this.grader as unknown as { recent: number[] }).recent } : {}) }), coach: this.coach ? plain(this.coach, ["e"]) : null };
  }

  /** Go on from a saved stand instead of from the start: `carry` then opens a stretch with that score, clock and box. */
  from9(s: CareerStand) {
    putStand(this.eng, s.eng);
    into(this, s.mine);
    into(this.grader, s.grade);
    if (this.coach && s.coach) into(this.coach, s.coach);
    this.hoop = null;
    this.now = null;
    this.from = null;
    this.log.length = 0;
    this.log.push(["stand", s]);
  }

  readonly eng: NGameSim;
  /** 0 = his team is home. */
  readonly side: 0 | 1;
  /** His place in his side's dressed players. */
  readonly idx: number;
  /** His id on the rosters, and seconds in a quarter at this level. */
  readonly id: string;
  readonly plen: number;
  /** Everyone in the game as the playable engine wants them (looks, finer ratings), by id. */
  private readonly players = new Map<string, PPlayer>();
  readonly grader = new Grader();
  readonly stretches: Stretch[];
  /** One trip at a time (trips.ts): tonight's, which is next, and how the one being played goes. */
  private readonly trips: Trip[] | null = null;
  private trip: TripState | null = null;
  private tripAt = 0;
  /** The stretch being played, or null while the engine has the game. */
  hoop: HoopSim | null = null;
  now: Stretch | null = null;
  /** What the engine did since the last stretch. */
  carried: { per: number; left: number; from: [number, number]; to: [number, number] } | null = null;
  /** Playing every shift: the coach's plan, and what went on since he last had the ball in his hands (null = he never sat). */
  readonly coach: Coach | null = null;
  bench: Bench | null = null;
  /** The coach just left him in past his usual time (the screen says so). */
  word: { n: number; text: string } | null = null;
  /** Something to be seen while the ball is dead: a timeout, or him and his man changing places. The screen shows it and takes it away. */
  scene: Scene | null = null;
  /** He is coming out at the next whistle: who for, and why. */
  leaving: { why: Out; name: string; id: string; since: number } | null = null;
  /** Timeouts seen tonight, and the game second of the last one. */
  private seenTo = 0;
  private lastTo = -999;
  private runs: [number, number] = [0, 0];
  private board: [number, number] = [0, 0];
  private outWhy: Out | null = null;
  private skip = false;
  /** Who came on for him (his place in the engine's list), or -1. */
  private cameOn = -1;
  private rode = false;
  private mark = { total: 0, plays: 0, notes: 0, left: 0, legs: 1 };
  /** Why the coach sat him in the stretch just played (shown on the next card), if he did. */
  sat: string | null = null;
  /** He simply sat when his turn was over (nothing he did): the grade card has no reason to give. */
  satPlain = false;
  /** The one man who plays when he doesn't (the one the card before the game names), by his place in the engine's list; -1: nobody is. */
  private readonly backup: number;
  /** His own line in the stretches played by hand. */
  readonly byHand: PStat = { fga: 0, fgm: 0, tpa: 0, tpm: 0, pts: 0, ast: 0, tov: 0, stl: 0, blk: 0, orb: 0, drb: 0, fta: 0, ftm: 0, pf: 0, sec: 0, pm: 0, started: false };
  /** Moments worth a headline, as they happen. */
  readonly big: { k: string; text: string }[] = [];
  private map: [number[], number[]] = [[], []];
  private from: { score: [number, number]; pf: [number[], number[]]; left: number } | null = null;
  private next = 0;
  private holdUntil = -1;
  private wantOut = false;
  private seenEv = 0;
  /** Arcade: what tonight can tell the story (told.ts). Read-only on the game. */
  readonly told = new Told();
  private noteSaid = false;
  private stopperSaid = false;
  /** Arcade: how careful the other team has become around his hands. */
  private wary = 0;
  /** Arcade: his takeover meter and what was left of a lit one when he last sat. It waits for him on the bench. */
  private tap = { heat: 0, left: 0 };

  constructor(
    readonly ask: GameAsk,
    readonly tune: GameTune = {},
  ) {
    this.side = ask.home ? 0 : 1;
    // Everybody else in the game gets the badges his ratings earn.
    setAutoBadges(badgesOfPlayer);
    // The game is set up exactly as the world's Sim sets it up (world/sim.ts `boxOf`): same rosters at the same
    // level, the same lift for a star among schoolboys, the same seed. Only the minutes he plays by hand differ.
    const lv = LEVELS[ask.level];
    const id = meId(ask.player);
    const roster = ask.us.roster as PPlayer[];
    const rest = roster.filter((p) => p.id !== id).map((p) => asLeague(p).ovr).sort((x, y) => y - x).slice(0, 5);
    const gap = overall(ask.player) - rest.reduce((a, v) => a + v, 0) / Math.max(1, rest.length);
    const star = ask.level === "pro" ? 0 : clamp(gap * (ask.level === "hs" ? 3 : 1.6), -8, 40);
    const lift = (ask.trust - 50) * 0.1 + (ask.chem - 50) * 0.06 + star;
    const me = mePlayer(ask.player, lift);
    const us = roster.some((p) => p.id === id) ? roster.map((p) => (p.id === id ? me : p)) : [me, ...roster];
    const them = ask.them.roster as PPlayer[];
    const five = (r: PPlayer[]) => [...r].sort((x, y) => asLeague(y).ovr - asLeague(x).ovr).slice(0, 5);
    const start = [...five(us.filter((p) => p.id !== id)), ...five(them)];
    for (const p of onScale([...us, ...them], start, ask.level)) this.players.set(p.id, ask.level === "pro" ? p : { ...p, td: atLevel(p, ask.level).td });
    const usL = us.map((p) => atLevel(asLeague(p), ask.level));
    const themL = them.map((p) => atLevel(asLeague(p), ask.level));
    const all = [...usL, ...themL];
    const edge = ask.level === "pro" ? 0 : clamp((ask.us.ovr - ask.them.ovr) * 0.0026, -0.045, 0.045);
    const usSide: SideInput = buildSide(this.side, usL, (p) => all.indexOf(p), planWith(usL, id, ask.role.share, ask.role.starter), { offB: lv.off + (ask.chem - 50) * 0.00006 + edge });
    sitFirst(ask, usSide, usSide.pl.findIndex((p) => p.id === id));
    const themSide: SideInput = buildSide(1 - this.side, themL, (p) => all.indexOf(p), null, { offB: lv.off - edge });
    this.idx = usSide.pl.findIndex((p) => p.id === id);
    this.id = id;
    const mine = usSide.pl[this.idx]!;
    this.backup = ask.role.rival ? usSide.pl.findIndex((p, i) => i !== this.idx && p.n === ask.role.rival!.name) : -1;
    // Closing time: a coach who trusts him has him out there; one who doesn't yet, doesn't.
    const closes = usSide.close.includes(this.idx);
    if (ask.trust >= 55 && ask.role.share >= 0.45 && !closes) {
      let pick = 0;
      for (let k = 1; k < 5; k++) if (Math.abs(usSide.pl[usSide.close[k]!]!.ht - mine.ht) < Math.abs(usSide.pl[usSide.close[pick]!]!.ht - mine.ht)) pick = k;
      usSide.close[pick] = this.idx;
    } else if (ask.trust < 30 && closes) {
      const sub = usSide.order.find((i) => !usSide.close.includes(i));
      if (sub !== undefined) usSide.close[usSide.close.indexOf(this.idx)] = sub;
    }
    const home = this.side === 0 ? usSide : themSide;
    const away = this.side === 0 ? themSide : usSide;
    home.slow = lv.slow;
    this.plen = (lv.mins / 4) * 60;
    const shifts = !!tune.shifts && ask.mode === "full";
    this.eng = new NGameSim(home, away, ask.seed, { mins: lv.mins, ...schoolRules(ask), ...(shifts ? { log: true } : {}), ...(tune.arcade && tune.sharp ? { whole: true } : {}) });
    // How fast a man of his rating scores among these (the same line the coach's targets come from), and a third more.
    // (In college, and for a center, his man is up on him sooner.)
    const tight = ask.level === "college" || ask.player.pos === "C";
    this.par = Math.round(clamp(((9 + (overall(ask.player) - 60) * 0.55 + star * 0.12) / 32) * (tight ? 0.35 : 0.6), tight ? 0.08 : 0.15, 0.95) * 1000) / 1000;
    this.grader.wide = tune.arcade && ask.player.open ? ORDINARY[ask.level] : 0;
    this.grader.rule = tune.marks ?? 0;
    this.grader.star = ask.role.starter;
    this.usual = ask.level === "pro" ? usualPro(overall(ask.player)) : { pts: ask.level === "hs" ? 0.6 : 0.56, shot: ask.level === "hs" ? 1.25 : 1.1, grip: 1 };
    this.ball = new Ball(ask.level === "pro" ? overall(ask.player) : clamp(68 + gap * 1.4, 60, 92), tight);
    if (shifts) {
      this.coach = new Coach(this.eng, this.side, this.idx, this.plen, ask.trust);
      for (const s of this.eng.sides) s.to = TIMEOUTS[ask.level];
    }
    if (tune.trips && tune.arcade && ask.mode === "moments") this.trips = tripsFor(usSide.grid, this.idx, this.plen);
    this.stretches = shifts || this.trips ? [] : ask.mode === "moments" ? momentsFor(usSide.grid, this.idx, closes || ask.trust >= 55, this.plen) : runsFor(usSide.grid, this.idx, this.plen);
  }

  get over(): boolean {
    return this.eng.done;
  }
  get score(): [number, number] {
    const s = this.eng.sides;
    return [s[this.side].score, s[1 - this.side]!.score];
  }
  /** His line so far in the whole game: [minutes, points, rebounds, assists]. */
  lineSoFar(): { min: number; pts: number; reb: number; ast: number; pf: number } {
    const r = this.eng.sides[this.side].st[this.idx]!;
    return { min: Math.round(r[BX.min]! / 60), pts: r[BX.pts]!, reb: r[BX.orb]! + r[BX.drb]!, ast: r[BX.ast]!, pf: r[BX.pf]! };
  }

  /** The scoreboard and his line this moment, a stretch in progress counted in; `midway` = some of it has been played. */
  nowShows(): { score: [number, number]; line: ReturnType<CareerGame["lineSoFar"]>; midway: boolean; clock: number } {
    const h = this.hoop;
    const line = this.lineSoFar();
    const midway = !!h && this.log[this.log.length - 1]?.[0] === "steps";
    if (!h || !midway) return { score: this.score, line, midway, clock: this.eng.left };
    // (The box counts floor time in its own units: his share of the time off the clock, as `settle` books it.)
    const all = h.box[this.side].reduce((a, b) => a + b.sec, 0) || 1;
    const off = Math.max(0, this.from!.left - Math.max(0, h.gclock) / HZ);
    h.box[this.side].forEach((b, k) => {
      if (this.map[this.side][k] !== this.idx) return;
      line.pts += b.pts;
      line.reb += b.orb + b.drb;
      line.ast += b.ast;
      line.pf += b.pf - this.from!.pf[this.side][k]!;
      line.min = Math.round((this.eng.sides[this.side].st[this.idx]![BX.min]! + (b.sec / all) * off * 5) / 60);
    });
    return { score: [h.score[this.side], h.score[1 - this.side]!], line, midway, clock: h.gclock / HZ };
  }

  /** Let the engine play up to his next stretch. False = the game ended on the way there. */
  carry(): boolean {
    return this.asked("carry", () => this.carryOn());
  }
  private carryOn(): boolean {
    if (this.coach) return this.carryShift(this.coach);
    const e = this.eng;
    const was: [number, number] = [e.sides[0].score, e.sides[1].score];
    const perWas = e.per;
    const leftWas = e.left;
    let guard = 0;
    while (!e.done && guard++ < 4000) {
      if (this.holdUntil >= 0 && e.n >= this.holdUntil) {
        this.holdUntil = -1;
        e.act(this.side, { k: "auto" });
      }
      const w = this.due();
      if (w && this.open(w)) {
        this.carried = { per: perWas, left: leftWas, from: was, to: [e.sides[0].score, e.sides[1].score] };
        return true;
      }
      e.step();
    }
    this.carried = { per: perWas, left: leftWas, from: was, to: [e.sides[0].score, e.sides[1].score] };
    return false;
  }

  /** Every shift: the engine only ever plays the time he sits (or a shift he asked to have played for him). */
  private carryShift(c: Coach): boolean {
    const e = this.eng;
    const s = e.sides[this.side];
    const from = { per: e.per, left: e.left };
    const was: [number, number] = [e.sides[0].score, e.sides[1].score];
    const start = e.log!.length;
    const five = [...s.on];
    let relief: { i: number; was: number[] } | null = null;
    let sat = false;
    let opened = false;
    let guard = 0;
    // He goes in on a whistle too: until one comes he waits at the table (nobody waits more than a minute: then his coach stops it).
    let whistle = e.left === this.plen || e.per >= 4 && e.left === (e.ot ?? 300);
    let waited = -1;
    let seen = start;
    let out = -1;
    while (!e.done && guard++ < 4000) {
      for (; seen < e.log!.length; seen++) {
        const v = e.log![seen]!;
        if (v.k === "foul" || v.k === "per" || (v.k === "tov" && v.p2 === undefined)) whistle = true;
      }
      const was2 = [...s.on];
      let due = !s.on.includes(this.idx) && c.wants(e);
      if (!due && waited >= e.left && !s.on.includes(this.idx) && !c.decided) {
        c.keep(e);
        due = c.wants(e);
      }
      if (due && waited < 0) waited = e.left;
      if (due && !whistle && waited - e.left > 60 && s.to > 0) (s.to--, (whistle = true));
      c.hold = due && !whistle;
      if (!due) waited = -1;
      c.send();
      whistle = false;
      const on = s.on.includes(this.idx);
      if (on && !was2.includes(this.idx)) {
        out = this.manFor(s, was2);
        // He goes back in for the man who was in for him, if that man is still out there.
        if (relief && out >= 0 && out !== relief.i && s.on.includes(relief.i)) (e.trade(this.side, relief.i, out), (out = relief.i));
        else if (relief && was2.includes(relief.i) && !s.on.includes(relief.i)) out = relief.i;
      }
      if (!on) {
        this.skip = false;
        sat = true;
        if (!relief) {
          const me = s.inp.pl[this.idx]!;
          let i = this.cameOn >= 0 && s.on.includes(this.cameOn) ? this.cameOn : s.on.filter((x) => !five.includes(this.idx) || !five.includes(x)).sort((a, b) => Math.abs(s.inp.pl[a]!.ht - me.ht) - Math.abs(s.inp.pl[b]!.ht - me.ht) || a - b)[0];
          // One man is in for him: the one he saw get up, or the one behind him. If the plan sent somebody else, those two change places.
          const one = this.cameOn >= 0 ? this.cameOn : this.backup;
          if (i !== undefined && one >= 0 && one !== i && !s.on.includes(one) && s.st[one]![BX.pf]! < this.foulOut) (e.trade(this.side, i, one), (i = one));
          if (i !== undefined) relief = { i, was: [...s.st[i]!] };
        }
      } else if (!this.skip && e.left > 4) {
        const first = e.per === 0 && e.left === this.plen;
        const ends = c.ends(e);
        const [k, title] = first ? ["tip", "You're starting"] : e.per >= 4 ? ["ot", "Overtime"] : sat || this.rode ? ["in", "You're in"] : ["on", "You're staying in"];
        // (Not his turn by the plan: somebody else is in foul trouble.)
        const until = ends.left >= e.left ? "Somebody's in foul trouble. Coach needs you out there." : ends.left > 0 ? `Out there until about ${clockText(ends.left)}, if it goes to plan.` : e.per === 3 ? "You're closing this one." : "You play to the end of the quarter.";
        opened = this.open({ per: e.per, from: e.left, to: 0, k, title, note: until });
        if (opened) break;
      } else this.rode = true;
      e.step();
    }
    this.carried = { per: from.per, left: from.left, from: was, to: [e.sides[0].score, e.sides[1].score] };
    const mine = (x: [number, number]): [number, number] => [x[this.side], x[1 - this.side]!];
    // (The plan has others finish it: he is told so, not that he is resting.)
    if (!opened && this.outWhy?.k === "rest") this.outWhy = NIGHT;
    this.bench = sat || this.rode ? benchOf(e, e.log!.slice(start), this.side, this.idx, relief, { why: this.outWhy, from, to: opened ? { per: e.per, left: e.left } : null, before: mine(was) }) : null;
    this.outWhy = null;
    this.rode = false;
    this.cameOn = -1;
    if (opened && sat && out >= 0) this.scene = { k: "in", id: s.inp.pl[out]!.id, name: s.inp.pl[out]!.n, text: `You're in for ${last(s.inp.pl[out]!.n)}` };
    return opened;
  }

  /** Anybody in the game as the floor draws him, by id. */
  playerOf(id: string): PPlayer | undefined {
    return this.players.get(id);
  }

  /** Who came off for him: the man nearest his size who isn't out there any more. */
  private manFor(s: NGameSim["sides"][0], was: number[]): number {
    const me = s.inp.pl[this.idx]!;
    return was.filter((x) => !s.on.includes(x)).sort((a, b) => Math.abs(s.inp.pl[a]!.ht - me.ht) - Math.abs(s.inp.pl[b]!.ht - me.ht) || a - b)[0] ?? -1;
  }

  /** Every shift: have the rest of this one played for him, up to the next time he checks in. */
  simShift() {
    this.asked("shift", () => this.shiftNow());
  }
  private shiftNow() {
    if (!this.coach) return;
    this.settle();
    this.skip = true;
  }

  /** His shift so far: what it is graded, and on how many plays. */
  private shiftGrade(): { shift: number; plays: number } {
    const g = this.grader;
    return { shift: g.wide ? spreadOf(g.wide, g.total - this.mark.total, g.plays - this.mark.plays, g.notes.length - this.mark.notes) : gradeOf(g.total - this.mark.total, g.plays - this.mark.plays, g.notes.length - this.mark.notes), plays: g.plays - this.mark.plays };
  }

  /** Every shift: the coach makes up his mind before each trip. */
  private coachLooks(c: Coach, h: HoopSim, pf: number, legs: number) {
    this.mark.legs = legs;
    const left = h.gclock / HZ;
    let said = c.sit({ per: this.eng.per, left, lead: h.score[this.side] - h.score[1 - this.side]!, pf, legs, on: this.mark.left - left, ...this.shiftGrade() });
    if (!said) return;
    // (His turn is over and the plan has no other for him tonight: one reason, the true one.)
    if (said.k === "rest" && !c.next({ per: this.eng.per, left })) said = NIGHT;
    if (said.k === "more") {
      this.word = { n: h.n, text: said.text };
      return;
    }
    this.wantOut = true;
    this.sat = said.text;
    this.satPlain = said.k === "rest";
    this.outWhy = said;
    h.coach(this.side, false);
    // His man is up off the bench and at the table. They change places at the next whistle.
    const roster = h.rosters[this.side];
    const on = new Set(h.ents.filter((e) => e.team === this.side).map((e) => e.ri));
    const me = roster.find((p) => p.id === this.id)!;
    let pick = -1;
    let top = -1e9;
    roster.forEach((p, k) => {
      if (on.has(k) || h.box[this.side][k]!.pf >= this.foulOut) return;
      const sc = h.energy[this.side][k]! * 30 - Math.abs(p.ht - me.ht) * 2;
      if (sc > top) [top, pick] = [sc, k];
    });
    // The man the coach's plan sends on for him, if he is free to come: the same one the bench then talks about.
    const e = this.eng;
    const near = (i: number) => Math.abs(e.sides[this.side].inp.pl[i]!.ht - me.ht);
    const sent = e
      .planned(this.side, left, h.score[this.side] - h.score[1 - this.side]!, { i: this.idx, n: pf })
      .on.filter((i) => i !== this.idx)
      .sort((a, b) => near(a) - near(b) || a - b)
      .map((i) => this.map[this.side].indexOf(i))
      .find((k) => k >= 0 && !on.has(k) && h.box[this.side][k]!.pf < this.foulOut);
    if (sent !== undefined) pick = sent;
    // The man behind him first, whenever he is free to come.
    const mine = this.backup >= 0 ? this.map[this.side].indexOf(this.backup) : -1;
    if (mine >= 0 && !on.has(mine) && h.box[this.side][mine]!.pf < this.foulOut) pick = mine;
    if (h.stops) [h.stops.since, h.stops.relief] = [h.n, pick];
    if (pick >= 0) {
      this.leaving = { why: said, name: roster[pick]!.n, id: roster[pick]!.id, since: left };
      this.word = { n: h.n, text: `${last(roster[pick]!.n)} is checking in for you at the next whistle` };
    }
  }

  /** Every shift: does anybody stop the game here? Two or three a night that he sees, and only while a team has one left. */
  private stopIt(h: HoopSim) {
    const s = h.stops;
    if (!s || s.asked !== null || this.seenTo >= SEEN_TIMEOUTS) return;
    const left = h.gclock / HZ;
    const at = this.eng.per * this.plen + this.plen - left;
    const them = (1 - this.side) as 0 | 1;
    for (const t of [0, 1] as const) {
      const made = h.score[t] - this.board[t]!;
      if (made > 0) (this.runs[t] += made), (this.runs[(1 - t) as 0 | 1] = 0);
      this.board[t] = h.score[t];
    }
    const has = (t: 0 | 1) => this.eng.sides[t].to > 0;
    const call = (t: 0 | 1, why: string) => {
      s.asked = t;
      this.toWhy = why;
      this.runs = [0, 0];
    };
    const l = this.leaving;
    if (l && has(this.side)) {
      // He needs to come out and nobody has blown a whistle.
      const wait = l.why.k === "tired" || l.why.k === "fouls" || l.why.k === "fouledOut" || l.why.k === "bad" ? 24 : 55;
      if (l.since - left > wait) return call(this.side, l.why.k === "tired" ? "Coach wants you off your feet." : l.why.k === "fouls" ? "Coach is getting you out before you pick up another." : "Coach wants to make a change.");
      return;
    }
    const gap = h.score[this.side] - h.score[them];
    if (this.eng.per >= 3 && left <= 28 && left >= 5 && Math.abs(gap) <= 3 && gap <= 0 && h.offTeam === this.side && has(this.side)) return call(this.side, gap === 0 ? "Tied. Coach is drawing up the last shot." : `Down ${-gap}. Coach is drawing up the last shot.`);
    if (at - this.lastTo < 150 || (left < 60 && this.eng.per < 3)) return;
    if (this.runs[them] >= 8 && has(this.side)) return call(this.side, `They've scored ${this.runs[them]} straight. Coach has seen enough.`);
    if (this.runs[this.side] >= 9 && has(them)) return call(them, `You've scored ${this.runs[this.side]} straight. They need to stop it.`);
  }
  private toWhy = "";
  /** How much of the ball his team gives him tonight. */
  readonly ball: Ball;
  /** A center in the arcade game: his calls are never thrown away (he had far the fewest touches, and it read as calling being random). */
  private get fedAlways(): boolean {
    return !!this.tune.arcade && this.ask.player.pos === "C";
  }
  private hisTrip = false;
  /** (Said once a shift.) */
  private toldBall = false;
  /** What he has taken off them this game, and that their staying away from him has been said. */
  private took = 0;
  private toldThief = false;
  private lastOff = false;
  /** How well they looked for him before they had enough (it comes back). */
  private warm: number | null = null;
  private readonly par: number;
  /** What an ordinary thumb puts up at his rating (keyed.ts): what a defense expects of him. */
  private readonly usual: Usual;

  /** The next stretch, if the clock has reached it. Stretches the game has already gone past are dropped. */
  private due(): Stretch | null {
    const e = this.eng;
    if (this.trips) return this.dueTrip(this.trips);
    while (this.next < this.stretches.length) {
      const w = this.stretches[this.next]!;
      // Overtime stretches are added when overtime happens.
      if (e.per > w.per || (e.per === w.per && e.left < w.to + 12)) {
        this.next++;
        continue;
      }
      if (e.per === w.per && e.left <= w.from + 0.01) {
        this.next++;
        return w;
      }
      return null;
    }
    // Overtime: the last minute and a half is his if he is out there.
    if (e.per >= 4 && e.left <= 90 && e.left > 20 && !this.stretches.some((w) => w.per === e.per)) {
      const w: Stretch = { per: e.per, from: 90, to: 0, k: "ot", title: "Overtime", note: "Ninety seconds. Somebody has to win it." };
      this.stretches.push(w);
      this.next = this.stretches.length;
      return w;
    }
    return null;
  }

  /** The next trip: at its time, once the side it is about has the ball. */
  private dueTrip(trips: Trip[]): Stretch | null {
    const e = this.eng;
    // (Overtime: a stop and a shot of his own.)
    if (e.per >= 4 && !this.skip && !trips.some((t) => t.per === e.per)) trips.push({ per: e.per, from: 75, k: "def", first: true }, { per: e.per, from: 40, k: "off", first: false });
    while (this.tripAt < trips.length) {
      const t = trips[this.tripAt]!;
      if (e.per > t.per || (e.per === t.per && tooLate(e.left))) {
        this.tripAt++;
        continue;
      }
      if (e.per < t.per || e.left > t.from + 0.01) return null;
      const lead = this.score[0] - this.score[1];
      if (t.first) endOf(trips, this.tripAt, lead);
      if ((t.k === "def") === (e.ball === this.side)) return null;
      // (The first of a pair the clock ran past: the other one opens it.)
      const on = !t.first && trips[this.tripAt - 1]?.per === t.per && this.opened === this.tripAt - 1;
      this.tripAt++;
      const big = this.ask.player.pos === "C" || this.ask.player.pos === "PF";
      return { per: e.per, from: e.left, to: 0, k: t.k, trip: t.k, ...(on ? { on: true } : {}), ...tripWords({ per: e.per, from: e.left, k: t.k }, lead, big, isPost(this.tripAt - 1)) };
    }
    return null;
  }
  /** Which of tonight's trips was the last to be played. */
  private opened = -1;

  private open(w: Stretch): boolean {
    const e = this.eng;
    const s = e.sides[this.side];
    if (!s.on.includes(this.idx)) {
      // The plan has him out there now. If the engine sat him for fouls it knows better; otherwise put him in.
      const pf = s.st[this.idx]![BX.pf]!;
      if (pf >= this.foulOut - 1 || this.holdUntil >= 0) return false;
      const me = s.inp.pl[this.idx]!;
      const out = [...s.on].sort((a, b) => Math.abs(s.inp.pl[a]!.ht - me.ht) - Math.abs(s.inp.pl[b]!.ht - me.ht))[0]!;
      if (!e.act(this.side, { k: "sub", out, in: this.idx })) return false;
      e.act(this.side, { k: "auto" });
      if (!s.on.includes(this.idx)) return false;
    }
    const rosters = ([0, 1] as const).map((t) => {
      const sd = e.sides[t];
      const ok = (i: number) => sd.st[i]![BX.pf]! < this.foulOut;
      const five: number[] = [];
      for (const i of [...sd.on, ...sd.inp.order]) if (five.length < 5 && ok(i) && !five.includes(i)) five.push(i);
      // Smallest to biggest, the way the engine matches people up; the best handler of the three smallest brings it up.
      five.sort((a, b) => sd.inp.pl[a]!.ht - sd.inp.pl[b]!.ht || sd.inp.pl[b]!.a.hnd - sd.inp.pl[a]!.a.hnd);
      const pg = [...five.slice(0, 3)].sort((a, b) => sd.inp.pl[b]!.a.hnd + sd.inp.pl[b]!.a.pas - sd.inp.pl[a]!.a.hnd - sd.inp.pl[a]!.a.pas)[0]!;
      five.splice(five.indexOf(pg), 1);
      five.unshift(pg);
      return [...five, ...sd.inp.order.filter((i) => !five.includes(i) && ok(i)).slice(0, 5)];
    }) as [number[], number[]];
    this.map = rosters;
    const pl = ([0, 1] as const).map((t) => rosters[t].map((i) => this.players.get(e.sides[t].inp.pl[i]!.id)!)) as [PPlayer[], PPlayer[]];
    const pf = ([0, 1] as const).map((t) => rosters[t].map((i) => e.sides[t].st[i]![BX.pf]!)) as [number[], number[]];
    const energy = ([0, 1] as const).map((t) => rosters[t].map((i) => (e.sides[t].on.includes(i) ? clamp(1 - e.sides[t].stint[i]! / 1500, 0.45, 1) : 1))) as [number[], number[]];
    const score: [number, number] = [e.sides[0].score, e.sides[1].score];
    this.from = { score, pf, left: e.left };
    this.now = w;
    this.sat = null;
    this.satPlain = false;
    this.word = null;
    this.warm = null;
    this.scene = null;
    this.leaving = null;
    this.runs = [0, 0];
    this.board = [...score];
    this.wantOut = false;
    this.seenEv = 0;
    this.mark = { total: this.grader.total, plays: this.grader.plays, notes: this.grader.notes.length, left: e.left, legs: 1 };
    const cpu = this.tune.cpu ?? 0;
    const sharp = !!this.tune.arcade && !!this.tune.sharp;
    this.hoop = new HoopSim({
      seed: mixSeed(mixSeed(this.ask.seed, "career-stretch"), e.n),
      off: [],
      teams: pl,
      mode: "game",
      quarter: this.plen / 60,
      human: this.side === 0 ? [true, false] : [false, true],
      ease: this.tune.ease ?? 0,
      ...(this.tune.byFt ? { byFt: true } : {}),
      lift: this.side === 0 ? [0, cpu] : [cpu, 0],
      start: { q: e.per + 1, left: e.left, score, fouls: [Math.min(4, e.sides[0].tf), Math.min(4, e.sides[1].tf)], off: e.ball, pf, energy },
      ...(sharp ? { lateWise: true } : {}),
      ...(this.tune.arcade ? { arcade: { clock: this.tune.clock ?? STRETCH_CLOCK, ...(sharp ? { aim: true, ...(this.tune.gold ? {} : { ftOld: true }) } : {}), wary: this.wary, ...(this.tune.read ? { read: true } : {}), ...(this.tune.flow ? { flow: true } : {}), ...(this.tune.plays ? { plays: true } : {}), ...(this.tune.stunts ? { stunts: true } : {}), ...(this.tune.guard ? { guard: true } : {}), ...(this.tune.thief ? { thief: this.tune.thief } : {}) } } : {}),
      career: { team: this.side, id: this.id, ...(HARDER.on && sharp ? { tough: toughness(this.ask), post: this.ask.player.pos === "C" || this.ask.player.pos === "PF", stopper: stopped(this.ask) } : {}), ...(this.eng.foulOut ? { foulOut: this.eng.foulOut } : {}), level: this.ask.level, chem: this.ask.chem, trust: this.ask.trust, hot: [this.byHand.pts, this.byHand.sec, this.byHand.fga + this.byHand.fta * 0.44], boards: this.byHand.orb + this.byHand.drb, ...(this.tune.arcade && this.ask.player.open ? { usual: this.usual } : {}), ...(this.tune.arcade ? { tap: { ...this.tap } } : {}), ...(this.coach ? { stops: true, par: this.par, key: KEYED[this.ask.level] } : {}) },
    });
    this.grader.attach(this.hoop);
    if (w.trip) {
      this.opened = this.tripAt - 1;
      setTrip(this.hoop, w.trip, isPost(this.tripAt - 1));
      this.trip = tripState(this.hoop, w.trip);
      if (w.on) this.word = { n: -this.tripAt, text: w.note };
    }
    // (He sees who has him: a short word over the floor, once a night.)
    const me = this.hoop.me(), on = me && this.hoop.ents[me.man];
    if (!this.word && !this.stopperSaid && HARDER.on && sharp && on && stopped(this.ask)) (this.stopperSaid = true), (this.word = { n: -1e6, text: `${on.pl.n}, their best defender, has you` });
    // (The story's own line, "Sunny is in the corner": once, on the first stretch that has nothing else to say.)
    if (!this.word && !this.noteSaid && this.tune.arcade && this.ask.note) (this.noteSaid = true), (this.word = { n: -1e6, text: this.ask.note });
    return true;
  }

  /**
   * One step of the stretch being played. True = the stretch is over (the horn, its time is up at a whistle, or
   * the coach sat him): call `settle()` and then `carry()`.
   */
  tick(): boolean {
    const h = this.hoop;
    if (h) {
      let last = this.log[this.log.length - 1];
      if (last?.[0] !== "steps") this.log.push((last = ["steps", 0, []]));
      for (const x of h.inputs.slice(this.taken)) last[2].push([last[1], x[1], x[2], x[3], x[4]]);
      last[1]++;
    }
    try {
      const over = this.step1();
      if (h) this.since++;
      // (What the game itself pressed in this step is not the person's: it happens again by itself.)
      this.taken = h?.inputs.length ?? 0;
      if (!over && h && (this.since >= MARK * 2 || (this.since >= MARK && h.phase !== "live"))) this.mark_();
      return over;
    } finally {
      // (What the game itself pressed in this step, the coach taking him out, is not the person's: it happens again by itself.)
      this.taken = h?.inputs.length ?? 0;
    }
  }
  private step1(): boolean {
    const h = this.hoop;
    const w = this.now;
    if (!h || !w) return true;
    // They have been feeding him all night: from here they find him now and then.
    // (Not a center in the arcade game: he had far the fewest touches, and calls thrown away read as calling being random.)
    if (this.coach && this.ball.off && !this.fedAlways) {
      const me = h.me();
      if (me && me.side === 0) {
        if (this.warm === null) this.warm = h.cred;
        h.cred = BALL.cold;
        if ((mixSeed(this.ask.seed, `ball:${this.eng.n}:${h.trips}`) >>> 0) % 100 >= this.ball.anyway * 100) h.asked.ball = -999;
      }
    } else if (this.warm !== null) [h.cred, this.warm] = [this.warm, null];
    if (this.trip) feedBig(h, this.trip);
    h.step();
    this.grader.step();
    if (this.tune.arcade) this.told.step(h);
    if (h.events.length > this.seenEv) {
      for (let i = this.seenEv; i < h.events.length; i++) this.watch(h, i);
      this.seenEv = h.events.length;
    }
    if (h.phase === "final") return true;
    if (!h.me()) return true;
    if (this.trip) return tripOver(h, this.side, this.trip);
    if (this.coach) return false;
    // (`flow`: nothing stops after a basket, so it is over as the ball goes through.)
    return h.gclock <= w.to * HZ && ((h.phase === "dead" && !h.lining) || (!!h.arc?.out && !h.arc.out.taken));
  }

  private get foulOut(): number {
    return this.eng.foulOut ?? 6;
  }

  /** The coach, and the moments worth a headline. */
  private watch(h: HoopSim, i: number) {
    const ev = h.events[i]!;
    if (this.tune.arcade) this.told.event(h, ev, this.side);
    const me = h.me();
    if (this.coach) {
      // Whose trip was it? (One that begins while his team still has it is a second chance, not a new one.)
      if (me && ((ev.k === "release" && ev.e === me.i && me.side === 0) || (ev.k === "steal" && ev.e === me.i) || (ev.k === "foul" && ev.shots > 0 && ev.on === me.i))) this.hisTrip = true;
      if (ev.k === "trip") {
        const ours = h.offTeam === this.side;
        if (this.lastOff && !ours && me && this.ball.trip(this.hisTrip) && !this.fedAlways && !this.leaving && !this.toldBall) (this.toldBall = true), (this.word = { n: h.n, text: "You've had most of the shots. Get open, or set somebody up." });
        if (!ours || !this.lastOff) this.hisTrip = false;
        this.lastOff = ours;
        this.stopIt(h);
      }
    }
    // (The second time he takes it off them: from here on his man is given it less (`thief`), and he is told why.)
    if (this.tune.thief === 2 && me && (ev.k === "steal" || ev.k === "tip") && ev.by === me.i && ++this.took >= 2 && !this.toldThief) (this.toldThief = true), (this.word = { n: h.n, text: "They're staying away from you: your man sees it less." });
    if (ev.k === "stop" && ev.why === "timeout" && ev.team !== undefined) {
      this.eng.sides[ev.team].to--;
      this.seenTo++;
      this.lastTo = this.eng.per * this.plen + this.plen - h.gclock / HZ;
      this.scene = { k: "timeout", ours: ev.team === this.side, text: this.toWhy, left: [this.eng.sides[this.side].to, this.eng.sides[1 - this.side]!.to] };
    }
    if (ev.k === "sub" && ev.team === this.side && !me && this.coach && this.leaving) {
      const who = this.leaving.id;
      this.cameOn = this.eng.sides[this.side].inp.pl.findIndex((p) => p.id === who);
      // (Out of a timeout he is on the bench already.)
      const from = h.events.slice(0, i).reverse().find((x) => x.k === "stop" || x.k === "foul");
      if (from?.k !== "stop" || from.why !== "timeout") this.scene = { k: "out", id: this.leaving.id, name: this.leaving.name, text: this.leaving.why.text };
    }
    if (ev.k === "trip" && me && !this.wantOut && this.coach) this.coachLooks(this.coach, h, me.st.pf, h.energy[this.side][me.ri] ?? 1);
    else if (ev.k === "trip" && me && !this.wantOut) {
      const why = this.coachSits(h, me.st.pf, h.energy[this.side][me.ri] ?? 1);
      if (why) {
        this.wantOut = true;
        this.sat = why;
        h.coach(this.side, false);
      }
    }
    if (ev.k === "make" && me && ev.e === me.i && h.q >= 4 && h.gclock <= 24 * HZ) {
      const us = h.score[this.side];
      const them = h.score[this.side === 0 ? 1 : 0];
      // It put them ahead or tied it, late.
      if (us >= them && us - ev.pts < them + (us === them ? 0 : 1)) {
        const t = Math.max(0, Math.ceil(h.gclock / HZ));
        this.big.push({ k: "clutch", text: us > them ? `Hit the go-ahead ${ev.pts === 3 ? "three" : "shot"} with 0:${String(t).padStart(2, "0")} left` : `Tied it with 0:${String(t).padStart(2, "0")} left` });
      }
    }
    if (ev.k === "make" && me && ev.e === me.i && ev.over !== undefined) this.big.push({ k: "poster", text: `Dunked on ${h.ents[ev.over]!.pl.n}` });
  }

  /** Why the coach takes him out right now, or null. Fouls first, then legs, then a short leash for a player he doesn't trust yet. */
  private coachSits(h: HoopSim, pf: number, legs: number): string | null {
    const late = h.q >= 4 && h.gclock < 4 * 60 * HZ;
    const limit = h.q === 1 ? 2 : h.q === 2 ? 3 : h.q === 3 ? 4 : this.foulOut - 1;
    if (pf >= this.foulOut) return "Fouled out.";
    if (pf >= limit && !late) return `${pf} fouls. Coach is saving you.`;
    if (legs < 0.26) return "You're out of gas. Coach gave you a breather.";
    const g = this.grader;
    if (this.ask.trust < 45 && g.plays >= 8 && g.grade() < 34 && !late) return "Coach has seen enough for now.";
    return null;
  }

  /** Put the stretch into the engine's box score and hand the game back to it. */
  settle() {
    this.asked("settle", () => this.settleNow());
  }
  private settleNow() {
    const h = this.hoop;
    const from = this.from;
    if (!h || !from) return;
    if (h.arc) this.wary = h.arc.wary[this.side === 0 ? 1 : 0] * 0.8;
    this.tap = { heat: h.sigHeat, left: h.sigLeft };
    const e = this.eng;
    const played = Math.max(0, from.left - Math.max(0, h.gclock) / HZ);
    for (const t of [0, 1] as const) {
      const s = e.sides[t];
      const total = h.box[t].reduce((a, b) => a + b.sec, 0) || 1;
      h.box[t].forEach((b, k) => {
        const row = s.st[this.map[t][k]!]!;
        for (const [i, key] of ADD) row[i]! += b[key] as number;
        row[BX.pf]! += b.pf - from.pf[t][k]!;
        const sec = (b.sec / total) * played * 5;
        row[BX.min]! += sec;
        s.stint[this.map[t][k]!] = sec > 0 ? s.stint[this.map[t][k]!]! + sec : 0;
        if (t === this.side && this.map[t][k] === this.idx) {
          for (const [, key] of ADD) (this.byHand[key] as number) += b[key] as number;
          this.byHand.pf += b.pf - from.pf[t][k]!;
          this.byHand.sec += sec;
        }
      });
      const made = h.score[t] - from.score[t];
      s.score += made;
      s.q[s.q.length - 1]! += made;
      s.tf = h.fouls[t];
      s.run = 0;
      s.slot = -1;
    }
    // (A "last shot" the engine saw before this stretch is not the last any more: what was watched here says so, or nothing does.)
    if (this.tune.arcade && h.q >= 4) delete e.lastShot;
    e.n += h.trips;
    e.left = Math.max(0, h.gclock / HZ);
    // (The engine plays on from here: whatever was the last shot so far is not the last.)
    if (e.left > 0.5) this.told.lost();
    e.ball = this.trip ? ballAfter(h) : ((1 - h.offTeam) as 0 | 1);
    this.trip = null;
    const benched = !h.me();
    const shift = this.shiftGrade();
    this.hoop = null;
    this.from = null;
    this.now = null;
    if (e.left <= 0.5) {
      e.closePeriod();
      // (Already called for when the horn went: he sits for the reason he was given.)
      if (this.coach && !benched && !this.wantOut && !e.done) {
        if (this.coach.overBreak(e.per, shift.shift, shift.plays, this.mark.legs)) this.outWhy = null;
        else this.outWhy = { k: "rest", text: "You rest to start the quarter, like most nights." };
      }
    } else if (this.coach) return;
    else if (benched && !e.done) {
      // The coach sat him: he stays sat for a while, then the rotation is the rotation again.
      const s = e.sides[this.side];
      if (s.on.includes(this.idx)) {
        const me = s.inp.pl[this.idx]!;
        const inn = s.inp.order.filter((i) => !s.on.includes(i) && s.st[i]![BX.pf]! < this.foulOut).sort((a, b) => Math.abs(s.inp.pl[a]!.ht - me.ht) - Math.abs(s.inp.pl[b]!.ht - me.ht))[0];
        if (inn !== undefined && e.act(this.side, { k: "sub", out: this.idx, in: inn })) this.holdUntil = e.n + 14;
      }
    }
  }

  /** His line when he had the rest played for him; null = he played it to its end. */
  handed: number[] | null = null;
  /** Stop playing by hand: what was played stands, the engine plays the rest with him in the rotation. */
  simRest() {
    this.asked("rest", () => this.restNow());
  }
  private restNow() {
    this.settle();
    // (His line as he handed it over: what comes after it is graded like any simmed game's, result.ts.)
    if (!this.eng.done) this.handed ??= [...this.eng.sides[this.side].st[this.idx]!];
    this.next = 999;
    this.tripAt = 999;
    this.skip = true;
    let guard = 0;
    while (!this.eng.done && guard++ < 4000) this.eng.step();
  }

  /** The finished game, in the shape every career game hands back. */
  result(): GameResult {
    return finish(this);
  }
}

/** His runs on the floor in one quarter from the coach's grid: [seconds left when it starts, seconds left when it ends]. */
function runsIn(grid: number[][], idx: number, q: number, QUARTER: number): [number, number][] {
  const slot = QUARTER / 6;
  const out: [number, number][] = [];
  let start = -1;
  for (let k = 0; k <= 6; k++) {
    const on = k < 6 && (grid[q * 6 + k] ?? []).includes(idx);
    if (on && start < 0) start = k;
    if (!on && start >= 0) {
      out.push([QUARTER - start * slot, QUARTER - k * slot]);
      start = -1;
    }
  }
  return out;
}

const Q_NAME = ["first", "second", "third", "fourth"];

/** Full game: the end of his last run in each quarter (150 seconds; 180 to finish the game). */
export function runsFor(grid: number[][], idx: number, QUARTER = 720): Stretch[] {
  const out: Stretch[] = [];
  for (let q = 0; q < 4; q++) {
    const runs = runsIn(grid, idx, q, QUARTER);
    const last = runs[runs.length - 1];
    if (!last) continue;
    const len = Math.min(last[0] - last[1], q === 3 ? 180 : 150);
    const from = last[1] + len;
    out.push({
      per: q,
      from,
      to: last[1],
      k: "run",
      title: last[1] === 0 ? `${clockText(from)} left in the ${Q_NAME[q]}` : `${Q_NAME[q]![0]!.toUpperCase()}${Q_NAME[q]!.slice(1)} quarter, ${clockText(from)} on the clock`,
      note: q === 3 && last[1] === 0 ? "Winning time. You're closing." : last[1] === 0 ? "You play to the end of the quarter." : "Your run, until coach comes for you.",
    });
  }
  return out;
}

/** Moments: four to six short situations, picked from where the coach has him on the floor. */
export function momentsFor(grid: number[][], idx: number, closes: boolean, QUARTER = 720): Stretch[] {
  const out: Stretch[] = [];
  const add = (per: number, from: number, len: number, k: string, title: string, note: string) => {
    const to = Math.max(0, from - len);
    if (out.some((w) => w.per === per && w.from > to - 20 && from > w.to - 20)) return;
    out.push({ per, from, to, k, title, note });
  };
  const all = [0, 1, 2, 3].map((q) => runsIn(grid, idx, q, QUARTER));
  const onAt = (q: number, left: number) => all[q]!.some(([a, b]) => left <= a && left > b - 0.01);
  // His first touches.
  for (let q = 0; q < 4; q++) {
    const first = all[q]![0];
    if (first) {
      add(q, first[0], 45, "first", first[0] === QUARTER && q === 0 ? "Opening tip" : "Checking in", first[0] === QUARTER && q === 0 ? "First trips of the night. Set the tone." : "First trips off the bench. Make coach notice.");
      break;
    }
  }
  if (onAt(1, 35)) add(1, 35, 35, "half", "0:35 before the half", "Last trips of the half. Go in with something.");
  const third = all[2]![0];
  const swing = Math.min(third?.[0] ?? 0, Math.round(QUARTER * 0.67));
  if (third) add(2, swing, 45, "swing", `Third quarter, ${clockText(swing)}`, "This is where games turn. Win these trips.");
  if (closes || onAt(3, 90)) add(3, 90, 90, "clutch", "1:30 left", "Winning time. It's on you.");
  else {
    const last = all[3]![all[3]!.length - 1];
    if (last) add(3, last[1] + 60, 60, "late", `Fourth quarter, ${clockText(last[1] + 75)}`, "Your last minute tonight. Leave coach something to think about.");
  }
  if (out.length < 4 && onAt(2, 35)) add(2, 35, 35, "third", "0:35 left in the third", "Last look of the quarter.");
  // Still short of four: the middle of whichever runs have nothing yet.
  for (let q = 0; q < 4 && out.length < 4; q++) {
    for (const [a, b] of all[q]!) {
      if (out.length >= 4) break;
      const mid = Math.round((a + b) / 2 / 10) * 10 + 25;
      add(q, Math.min(a, mid), 40, "mid", `${Q_NAME[q]![0]!.toUpperCase()}${Q_NAME[q]!.slice(1)} quarter, ${clockText(Math.min(a, mid))}`, "A minute of your run.");
    }
  }
  return out.sort((x, y) => x.per - y.per || y.from - x.from).slice(0, 6);
}
