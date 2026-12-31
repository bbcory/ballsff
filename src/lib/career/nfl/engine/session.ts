/**
 * Career · Football · one whole game as one player. The league's own game engine (rebuild/sim.ts `Game`) keeps the
 * game: clock, downs, score, the box score, every other player's stats. It stops and asks before each snap; when
 * the career player is on the field for that snap and the mode says he plays it, the down is played by hand
 * (down.ts) and handed back as the result of that snap. Everything else the engine plays itself, which is the
 * fast-forward. So the score, the stats and the play list always agree, and a Sim game and a played game are the
 * same kind of game.
 *
 *   Full game: every snap of every drive he is on the field for.
 *   Moments:   four to six picked situations (a third down, the red zone, the two-minute drill, a close fourth
 *              quarter), up to three snaps each. The rest is simulated with him in the lineup.
 *
 * Pure and seeded. No drawing.
 */
import { defStyle, type DefStyle, offStyle, type OffStyle } from "@/lib/rebuild/play/style";
import { GRIP, type Wet } from "@/lib/rebuild/play/weather";
import { bumpsOn, CAREER_NFL } from "@/lib/injuries-more";
import { theTeams } from "@/lib/rebuild/called";
import { boxGrade, GRADES } from "../../fair";
import { BIG, bigDay, cutsOn } from "./cuts";
import { DUELS, type Stance } from "@/lib/rebuild/play/duel";
import { Rotation, WHY, type Why } from "./rotation";
import { WalkOff, type OffFor } from "./walkoff";
import { makeRng, mixSeed, type Rng } from "@/lib/games/rng";
import type { Lineup } from "@/lib/rebuild/depth";
import { getsOut, onTheClock } from "@/lib/rebuild/play/clock-coach";
import { pickOffPlay, quickChecks, suggestPlays, type Pick } from "@/lib/rebuild/play/ai";
import { DEF_LOOKS, type DefLook, type Play, type Slot } from "@/lib/rebuild/play/design";
import { type PlayResult, botStep, PlaySim } from "@/lib/rebuild/play/sim";
import { encodeOff, encodePlayed, Game, type PlayLog, type Question } from "@/lib/rebuild/sim";
import type { Player, StatLine } from "@/lib/rebuild/types";
import { aimMet } from "../../aim";
import { footballBox } from "../../box";
import type { FootballPos, GameAsk, GameResult, GameStory, GrowthEvent } from "../../contract";
import { animsOf } from "./anims";
import { craft, RATED, STAR, star } from "@/lib/rebuild/play/rated";
import { keenOf, keepOf } from "./keen";
import { alwaysOn, badgeOfPerk, perksOf, perksOfReal, signatureOf, xpFrom } from "./badges";
import { gainOf, playQuality } from "./growth";
import { bookHeat, startOf, type Heat } from "@/lib/rebuild/play/arcade";
import { GOAL } from "@/lib/rebuild/play/goal";
import { type Kick, kickAfter, KICKS, kickoffLine, kicksAfter, small } from "./kicks";
import { fits, kindOf, SIM_IT, type KickAsk } from "./my-kick";
import type { KickKind } from "@/lib/rebuild/play/kick-prefs";
import { downsLeft, RULES, takeOf } from "@/lib/rebuild/play/takes";
import { CareerDown, jobOf, type DownReport, type Job } from "./down";
import { lineupOf, lineups, LEVELS, onScale, satDown, seriesOf, strictOf } from "./me";

/** A down waiting to be played by hand. */
/** What went on while he sat (rotation on): only plays the engine really ran, oldest first. */
export interface Sat {
  snaps: number;
  why: string;
  /** `good` = for his team (1), against it (−1), or neither. `his` = the man in for him had the ball. */
  lines: { q: number; left: number; text: string; us: number; them: number; good: 1 | 0 | -1; his: boolean }[];
  /** Him coming off and the other man going on, or null (he starts on the sideline, or it is a different personnel group). */
  walk: WalkOff | null;
  /** The man in for him, and what he did. */
  relief: { name: string; line: string } | null;
}
export interface Beat {
  q: Question;
  down: CareerDown;
  /** A quarterback with the coach's trust picks from these (the first is the coach's own call). One entry = no choice. */
  options: Pick[];
  /** Why this snap, in Moments ("Third and 6. Move the chains."). */
  why?: string | undefined;
  /** What happened since his last snap, one line each (the fast-forward). */
  since: string[];
  /** The kick that ended the series he was out there for (kicks.ts switched on). */
  kick?: Kick | undefined;
  /** Every kick since his last down, that one among them (kicks.ts `all`). */
  kicks?: Kick[];
  /** Rotation on: how many of his side's snaps he sat since his last one, and why, in the coach's words. */
  sat?: Sat | undefined;
  /** His signature ability is hot for this snap; and how full the meter is, 0…1. */
  hot: boolean;
  heat: number;
  /** Snaps of it left, this one included, and whether this is the first. */
  hotLeft: number;
  lit: boolean;
  /** Full and waiting for his tap (`takeOver`). Only with the arcade rules: without them it comes on by itself. */
  ready: boolean;
}

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
/**
 * The game engine's difficulty lean in a career game, as the career player's side sees it. Played downs gain more
 * than the league's own simulated snaps do, so a career game leans against him a little: his stat lines then sit
 * near what the league's book would have given the same player, and records mean something.
 */
export const TUNE = {
  ease: { qb: -1, skill: -1, def: 1 } as Record<Job, number>,
  /**
   * Extra seconds off the clock after each snap played by hand. A down in the game engine gains more than the
   * league's simulated snap does (open men catch the ball), so a played game is made shorter in snaps instead of
   * being made harder: about 45 snaps a side, not 65. His totals then sit near what the league's book gives the
   * same player, a game takes about ten minutes, and the two-minute drill is left alone.
   */
  clock: 20,
};
/**
 * The game grade from the average play score. An ordinary game by an ordinary thumb is a 70 at every position (the
 * engine is kinder to offense than to a defender, so each job has its own middle), about 0.6 a play better is an A.
 */
const PAR: Record<Job, number> = { qb: 0.55, skill: 0.6, def: 0.12 };
/**
 * What an ordinary thumb scores a play by hand at each position (scripts/career-nfl/audit.ts). It is higher than the
 * old middle where a position now has more to do: a tight end with a block to throw every run earns more than one who
 * used to stand there.
 */
const HAND: Record<FootballPos, number> = { QB: 0.6, RB: 0.88, WR: 0.76, TE: 0.95, EDGE: 0.2, LB: 0.17, CB: 0.18, S: 0.18 };
/** Below this share of the snaps he is a deep backup: in only when the game is decided (college.ts `shareAt`). */
export const DEEP = 0.2;
export const gradeOf = (pos: FootballPos, mean: number) => Math.round(clamp(70 + 24 * (mean - HAND[pos]), 0, 100));
/** The trust that opens each change at the line: a play called in at first, the whole line of scrimmage in the end. */
export type AtLine = "audible" | "flip" | "motion" | "hot" | "protect";
export const TRUST_AT: Record<AtLine, number> = { flip: 35, audible: 45, motion: 55, hot: 65, protect: 75 };
/** How much of the takeover meter one point of play score fills: two or three takeovers in a full game. */
export const HEAT_PER_POINT = 0.12;
/** A play that belongs to the ability's own slice, any other one, and what a bad mistake takes back. */
export const HEAT_OWN = 1.25;
export const HEAT_OTHER = 0.8;
const HEAT_LOSS = 0.1;
/** With the tap: this much of the last quarter left (seconds), and one he never used comes on by itself. */
const HEAT_LATE = 240;
/** A receiver sees few downs (against his corner, a dozen), and in some games none in the last four minutes. His whole last quarter, or it would be lost. */
const HEAT_LATE_DUEL = 900;
/** Receiver against corner: of a hundred snaps, how many look for him, usually and when it matters. */
const HIS = [10, 30] as const;
const LATE_IDLE = 5;
/** The back: his carries, and a route now and then. */
const HIS_BACK = [11, 28] as const;
/** A defender has fewer plays that are his to make, so each good one charges it more: about three times a game, like everyone else's. */
const HEAT_DEF = 2.6;
/** And a receiver who only plays the downs that look for him has as few. */
const HEAT_DUEL = 2.4;
const SCRIM = new Set(["run", "pass", "inc", "sack", "int", "fum"]);

/** The league's stat line in the contract's stat keys. */
export function statsOf(l: StatLine | undefined): Record<string, number> {
  const m: [keyof StatLine, string][] = [["pc", "cmp"], ["pa", "att"], ["py", "pyd"], ["ptd", "ptd"], ["int", "int"], ["sk", "sck"], ["ra", "car"], ["ry", "ryd"], ["rtd", "rtd"], ["fum", "fum"], ["tg", "tgt"], ["rc", "rec"], ["wy", "recyd"], ["wtd", "rectd"], ["tk", "tkl"], ["tfl", "tfl"], ["sks", "sack"], ["pd", "pd"], ["dint", "dint"], ["ff", "ff"], ["dtd", "dtd"]];
  const out: Record<string, number> = {};
  for (const [a, b] of m) if (l?.[a]) out[b] = l[a] as number;
  return out;
}

/** Roughly what a stat line is worth in play scores, and over how many plays: grades the snaps nobody watched. */
export function lineScore(job: Job, pos: FootballPos, s: Record<string, number>): { sum: number; n: number } {
  const g = (k: string) => s[k] ?? 0;
  if (job === "qb") {
    const n = g("att") + g("sck") + g("car");
    return { sum: g("cmp") * 0.75 - (g("att") - g("cmp")) * 0.15 + g("pyd") / 45 + g("ptd") * 1 - g("int") * 2.2 - g("sck") * 0.3 + g("ryd") / 12 + g("rtd"), n };
  }
  if (job === "skill") {
    const n = g("car") + g("tgt");
    return { sum: (g("ryd") - 3.5 * g("car")) / 4.5 + g("rtd") + g("rec") * 1 + g("recyd") / 40 + g("rectd") - (g("tgt") - g("rec")) * 0.1 - g("fum") * 2.5, n: pos === "RB" ? n : n };
  }
  const n = g("tkl") + g("sack") + g("pd") + g("dint") + g("ff");
  return { sum: g("tkl") * 0.55 + g("tfl") * 0.5 + g("sack") * 2.2 + g("pd") * 1.5 + g("dint") * 3 + g("ff") * 2.4 + g("dtd"), n: Math.max(n, 1) + 2 };
}

/** What a stat line grows when the snaps weren't played by hand. Smaller than playing them (Sim is about 70%). */
export function lineGrowth(job: Job, s: Record<string, number>, snaps: number): GrowthEvent[] {
  const g = (k: string) => s[k] ?? 0;
  const out: GrowthEvent[] = [{ group: "phy", amount: snaps * 0.085 }, { group: "men", amount: snaps * 0.06 }];
  const add = (group: string, amount: number) => amount > 0 && out.push({ group, amount });
  if (job === "qb") {
    add("pass", g("cmp") * 0.6);
    add("arm", g("pyd") / 60 + g("ptd") * 0.4);
    add("run", g("ryd") / 14);
  } else if (job === "skill") {
    add("run", g("car") * 0.35 + g("ryd") / 14 + g("recyd") / 40);
    add("rec", g("rec") * 0.8 + (g("tgt") - g("rec")) * 0.15);
    add("blk", snaps * 0.03);
  } else {
    add("rund", g("tkl") * 0.55 + g("tfl") * 0.3 + g("ff"));
    add("rush", g("sack") * 1.4);
    add("ball", g("pd") * 0.9 + g("dint") * 1.5);
    add("cov", snaps * 0.035 + g("pd") * 0.4);
  }
  return out;
}

const sum = (a: Partial<Record<string, number>>, b: Partial<Record<string, number>>) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, (a[k] ?? 0) + (b[k] ?? 0)]));

/** What the engine calls a down with twenty-two men in it (not a kick). */
const SNAPS = new Set(["run", "pass", "inc", "int", "sack", "fum", "kneel", "spike", "scr"]);
/** What a down leaves behind: all the session takes from it, so it can be booked again after a reload. */
export interface KeptDown {
  r: DownReport;
  /** The play that was run (a quarterback may have changed it). */
  pid: string;
  /** Receiver against corner: how he stood and which way he broke. */
  oo: { stance: Stance; breaks: (-1 | 1)[] } | null;
  /** He turned his takeover on for it. */
  take: boolean;
  /** The one moment his takeover waits for came on it (rebuild/play/takes/rule.ts `moment`). */
  came?: boolean;
  /** What he called before it was snapped: a timeout, a spike. */
  pre?: Press[];
}
export type Press = "timeout" | "spike" | "one" | "two";

export class CareerSession {
  readonly downs: KeptDown[] = [];
  private took = false;
  readonly ask: GameAsk;
  readonly me: Player;
  readonly pos: FootballPos;
  readonly job: Job;
  /** 0 = his team is home. */
  readonly side: 0 | 1;
  readonly game: Game;
  private mine: { inn: Lineup; out: Lineup };
  /** His team once a man who only starts has had his series (me.ts `seriesOf`). */
  private later: { inn: Lineup; out: Lineup; after: number } | null = null;
  private them: Lineup;
  private rng: Rng;
  private lastOff: 0 | 1 | null = null;
  private drive = 0;
  /** The drive his last pass play was in, whether a ball came to him in it, and how many before it went by without one. */
  private fedIn = { drive: 0, got: false, without: 0 };
  /** A quarterback, arcade: whom he threw to, for the story. Read-only on the game. */
  private threw = new Map<string, { id: string; name: string; passes: number; caught: number; yds: number; td: number }>();
  private inDrive = true;
  private unitDrives = 0;
  private played = false;
  private snapNo = 0;
  /** Moments: how many he gets, how many are used, and how many snaps are left in the one he's in. */
  private budget: number;
  private used = 0;
  private left = 0;
  private why = "";
  private opened = false;
  /** Snaps he was on the field for and didn't play by hand. */
  private simSnaps = 0;
  private from = 0;
  private called: string[] = [];
  readonly reports: DownReport[] = [];
  /** Badge effects for everyone who can be on the field: his own equipped badges, and real players' best five. */
  private perks: Record<string, Partial<Record<string, number>>> = {};
  /** His signature ability: how full the meter is (0…1) and how many snaps of heat are left. */
  /** His one or two takeovers. One meter, one button: they take turns, the first one first. */
  private readonly sigs: NonNullable<ReturnType<typeof signatureOf>>[];
  private turn = 0;
  /** The one that is on, or that fills now. */
  get sig(): NonNullable<ReturnType<typeof signatureOf>> | null {
    return this.sigs[this.turn % Math.max(1, this.sigs.length)] ?? null;
  }
  heat = 0;
  hotLeft = 0;
  /** Downs it has been on since he tapped it, and whether the one moment it is for has come. */
  private litFor = 0;
  private came = false;
  /** Its usual downs are over and it is still on, for that one moment. */
  get waitsOn(): boolean {
    return this.hotLeft > 0 && this.litFor >= this.lasts;
  }
  private beat: Beat | null = null;
  /** Route help (the person's setting): let go of the stick and he runs the called route by himself. */
  help = false;
  /** The arcade way to play: both teams' meters (his team first), or null for the game as it always was. */
  arcade: Heat | null = null;
  /** Who has the ball, his team (0) or theirs (1). */
  private get ball(): 0 | 1 {
    return this.job === "def" ? 1 : 0;
  }
  /** What today's calls for the ball have done to the quarterback's trust, on top of the chemistry they came in with. */
  private ear = 0;

  /** Who is on the field, snap by snap (rotation.ts), and what he has sat out since his last down. */
  private rota: Rotation | null = null;
  private out: { n: number; why: Partial<Record<Why, number>>; first?: OffFor } = { n: 0, why: {} };

  /** How strictly his short throws are judged (me.ts WINDOWS). */
  private readonly strict: number;
  /** `rotate`: he comes and goes by the snap, for football reasons. Left out he is in or out for whole drives, as it always was. */
  constructor(raw: GameAsk, private readonly opts: { rotate?: boolean; /** The coach kicks on fourth down (kicks.ts), when that is switched on. */ kicks?: boolean; /** The coaches know the clock (rebuild/coach-clock.ts). */ wise?: boolean; /** Every team plays its own way (rebuild/play/style.ts). */ styles?: boolean; /** The lane a back is shown is an honest guess (rebuild/play/sight.ts LANE). */ guess?: boolean; /** Fourth down as a coach weighs it (rebuild/fourths.ts). */ fourths?: boolean; /** Two-point tries by the coach's card, and a passer's own choice (rebuild/coach-clock.ts TWO_TRIES). */ tries?: boolean; /** Rain or snow in this game (rebuild/play/weather.ts). */ wet?: Wet | undefined; /** Shared tackles count, and the vote reads his own games fairly (down.ts SHARED, rebuild/awards.ts). */ shared?: boolean; /** He takes his team's kicks himself (my-kick.ts). `shots`: what came of the ones already kicked, in order. */ hand?: boolean; /** Kicks can be blocked (rebuild/kick-block.ts). */ blocks?: boolean; shots?: readonly string[]; /** A passer finds each level harder (me.ts LEVELS). */ steps?: boolean; /** The newer rules of a strict passer, a linebacker and a college receiver (me.ts). */ sharp?: boolean } = {}) {
    const { ask, me } = onScale(raw, !!opts.steps && LEVELS.on, !!opts.sharp);
    this.ask = ask;
    this.pos = ask.player.pos as FootballPos;
    this.job = jobOf(this.pos);
    this.me = me;
    this.strict = opts.steps && opts.sharp ? strictOf(ask.player) : 0;
    this.side = ask.home ? 0 : 1;
    this.mine = lineups(ask.us, this.me);
    const series = seriesOf(ask.us.roster as Player[]);
    if (series) this.later = { ...lineups({ ...ask.us, roster: satDown(ask.us.roster as Player[]) }, this.me), after: series };
    this.them = lineupOf(ask.them);
    theTeams((ask.us.roster as Player[]).map((x) => x.n), (ask.them.roster as Player[]).map((x) => x.n));
    this.rng = makeRng(mixSeed(ask.seed, "career-coach"));
    for (const p of [...(ask.us.roster as Player[]), ...(ask.them.roster as Player[])]) if (ask.level === "pro" && p.id !== this.me.id && p.ovr >= 74) this.perks[p.id] = perksOfReal(p);
    this.perks[this.me.id] = perksOf(ask.player);
    this.sigs = [signatureOf(ask.player), signatureOf(ask.player, "also")].filter((x): x is NonNullable<typeof x> => !!x);
    this.budget = 4 + (mixSeed(ask.seed, "moments") % 3);
    if (opts.rotate) this.rota = new Rotation(this.pos, clamp(ask.role.share, 0, 1), mixSeed(ask.seed, "rotation"), ask.trust);
    const [home, away] = this.side === 0 ? [this.mine.inn, this.them] : [this.them, this.mine.inn];
    this.game = new Game(home, away, makeRng(mixSeed(ask.seed, "career-game")), { keepPlays: true, ...(opts.wise ? { wise: true, ...(this.pos === "QB" ? { calls: this.side } : {}) } : {}), ...(opts.fourths ? { fourths: true } : {}), ...(opts.tries ? { card: true, ...(this.pos === "QB" ? { tries: this.side } : {}) } : {}), hand: !!opts.hand && KICKS.honest && !!opts.kicks, ...(opts.blocks ? { blocks: mixSeed(ask.seed, "blocks") } : {}), noTie: ask.level !== "pro" || !!ask.big, ask: (q) => this.asked(q) });
    this.game.advance();
  }

  /** Begun with each level harder for a passer (me.ts LEVELS). */
  get steps(): boolean {
    return !!this.opts.steps;
  }
  /** Begun with the newer rules (me.ts WINDOWS, CATCHERS, BACKERS). */
  get sharp(): boolean {
    return !!this.opts.sharp;
  }
  /** This game is played with the coach's kicks. */
  get kicks(): boolean {
    return KICKS.honest && !!this.opts.kicks;
  }
  /** What came of each of his team's kicks so far, in order ("" = the kicker did it). Kept with the game (night.ts). */
  readonly shots: string[] = [];
  /** Which ones he takes himself, as he has set it. The rest are the kicker's without a word. */
  wants: (kind: KickKind) => boolean = () => true;
  /** The ones he kicked himself, by their place in the game's list. */
  private readonly byFoot = new Set<number>();
  /** The coach has said what it is on this fourth down. */
  private coach: "fg" | "punt" | null = null;
  /** Begun with kicks that can be blocked. */
  get shared(): boolean {
    return !!this.opts.shared;
  }
  get wet(): Wet | undefined {
    return this.opts.wet;
  }
  get fourths(): boolean {
    return !!this.opts.fourths;
  }
  get guess(): boolean {
    return !!this.opts.guess;
  }
  get styles(): boolean {
    return !!this.opts.styles;
  }
  /** His team's way and theirs: a team in the career has no staff, so it plays what its men fit. */
  private ways: { us: [OffStyle, DefStyle]; them: [OffStyle, DefStyle] } | null = null;
  private way(q: Question): { off: OffStyle; def: DefStyle } | null {
    if (!this.styles) return null;
    this.ways ??= { us: [offStyle(this.mine.out), defStyle(this.mine.out)], them: [offStyle(this.them), defStyle(this.them)] };
    const [o, d] = q.off === this.side ? [this.ways.us, this.ways.them] : [this.ways.them, this.ways.us];
    return { off: o[0], def: d[1] };
  }
  get tries(): boolean {
    return !!this.opts.tries;
  }
  /** One point or two is his to say: how many points more (or fewer) his team has with the six up, the quarter, seconds left in it. */
  get asksTwo(): { lead: number; q: number; left: number } | null {
    const q = this.game.waiting;
    return q?.kind === "two" ? { lead: q.score[this.side] - q.score[this.side === 0 ? 1 : 0], q: q.q, left: q.clock } : null;
  }
  get wise(): boolean {
    return !!this.opts.wise;
  }
  get blocks(): boolean {
    return !!this.opts.blocks;
  }
  /** His kicks are his in this game. */
  get hand(): boolean {
    return !!this.opts.hand && this.kicks;
  }
  /** A kick of his team's that waits for him. (Nobody takes it, and next() leaves it to the kicker.) */
  get myKick(): KickAsk | null {
    const q = this.game.waiting, kind = q && this.hand ? kindOf(q.kind, this.coach) : null;
    if (!q || !kind) return null;
    const block = kind === "kickoff" ? null : this.game.blockOf(kind);
    const L = this.game.L[this.side], man = kind === "punt" ? L.P : L.K, [us, them] = [q.score[this.side], q.score[1 - this.side as 0 | 1]], by = us - them, late = q.q >= 4 && q.clock <= 120;
    return {
      kind, far: kind === "xp" ? 33 : Math.round(117 - q.yl), toGoal: kind === "xp" ? 15 : kind === "kickoff" ? 65 : 100 - q.yl, name: man.n, kpw: man.a["kpw"] ?? man.ovr, kac: man.a["kac"] ?? man.ovr, q: q.q, left: q.clock, score: [us, them],
      togo: q.kind === "fourth" ? q.togo : 0, forWhat: !late || (kind !== "fg" && kind !== "xp") || by > 0 || by < (kind === "fg" ? -3 : -1) ? null : by === (kind === "fg" ? -3 : -1) ? "tie" : "win", onside: kind === "kickoff" && q.q >= 4 && by < 0,
      ...(block ? { blocked: block.by } : {}),
    };
  }
  /** The ones he leaves to the kicker are kicked. */
  settle() {
    for (let k = this.myKick; k && !this.wants(k.kind); k = this.myKick) this.kicked();
  }
  /** It is kicked: the word that came of it, or none for the kicker. The game goes on to whatever is next. */
  kicked(word: string = SIM_IT) {
    const kick = this.myKick;
    if (!kick) return;
    const own = fits(word, kick.kind), i = this.game.plays.length;
    this.shots.push(own ? word : SIM_IT);
    this.game.answer(own ? word : this.game.waiting!.kind === "fourth" ? this.coach : null);
    this.game.advance();
    if (own) this.mark(i);
    this.pay();
  }
  private owed = false;
  private pay() {
    if (!this.owed || this.myKick) return;
    this.owed = false;
    if (!this.game.over && this.game.waiting && this.game.halfLeft > 150 && this.game.clock > TUNE.clock + 20) this.game.clock -= TUNE.clock;
  }
  /** The next kick written down from there on is one of his. */
  private mark(i: number) {
    const at = this.game.plays.findIndex((p, k) => k >= i && ["punt", "fg", "fgx", "xp", "xpx", "ko"].includes(p.k));
    if (at >= 0) this.byFoot.add(at);
  }
  /** A question of the engine's that is one of his kicks: undefined, it waits for him. */
  private foot(q: Question): string | null | undefined {
    const kind = kindOf(q.kind, this.coach);
    if (!kind || q.side !== this.side) return null;
    const kicker = q.kind === "fourth" ? this.coach : null, had = this.opts.shots?.[this.shots.length];
    if (had === undefined && this.wants(kind)) return undefined;
    const own = had !== undefined && fits(had, kind);
    this.shots.push(own ? had : SIM_IT);
    if (own) this.again.push(this.game.plays.length);
    return own ? had : kicker;
  }
  private readonly again: number[] = [];
  /** The kicks up to now that he hasn't been shown: before one of his own, and before his next down. */
  get kicksNow(): Kick[] {
    return this.kicks && (this.reports.length || KICKS.kickoffs) ? this.kicksSince() : [];
  }
  /** The game is over, and a kick right after his last down was the end of it. */
  get lastKick(): Kick | null {
    return this.over && this.kicks && this.reports.length ? kickAfter(this.game.plays, this.from, this.side) : null;
  }
  /** The kicks are seen. (Also in a game begun before the coach's kicks: looking changes nothing. There his own fourth downs stay his.) */
  private get seesKicks(): boolean {
    return this.kicks || (KICKS.all && !!this.arcade);
  }
  /** The game is over: every kick there was after his last down. */
  get lastKicks(): Kick[] {
    return this.over && this.seesKicks && this.reports.length ? this.kicksSince() : [];
  }
  private kicksSince(): Kick[] {
    for (const i of this.again.splice(0)) this.mark(i);
    if (KICKS.all) return kicksAfter(this.game.plays, this.from, this.side, this.byFoot);
    const one = kickAfter(this.game.plays, this.from, this.side);
    return one ? [one] : [];
  }
  get over() {
    return this.game.over;
  }
  /** The last word on it: somebody else had his place on that down (it wasn't his drive, or he was having a rest). */
  private sat = false;
  /** It is over, and he was out there for the last down of it: his own last one ("now"), or one that was counted for him, a knee say ("later"). Null: he saw it from the side. */
  get outThere(): "now" | "later" | null {
    if (!this.over || !this.reports.length) return null;
    const rest = this.game.plays.slice(this.from).filter((p) => p.k !== "end" && p.k !== "pen" && p.k !== "turnover");
    if (!rest.length) return "now";
    const last = rest[rest.length - 1]!;
    return !this.sat && last.o === (this.job === "def" ? 1 - this.side : this.side) && SNAPS.has(last.k) ? "later" : null;
  }
  /** Who scored last for his team, if that was late: the one they run to. */
  get lateScorer(): string | null {
    return [...this.game.plays].reverse().find((p) => p.td && p.q >= 4 && p.o === this.side)?.w ?? null;
  }
  /** The two teams lined up as they will be for his first down, only to be looked at: the field is built with it before kick-off (field-ahead.tsx). Its own dice. */
  lineUp(): PlaySim {
    const d = this.job === "def", rng = makeRng(mixSeed(this.ask.seed, "line-up"));
    return new PlaySim({ off: d ? this.them : this.mine.inn, def: d ? this.mine.inn : this.them, play: pickOffPlay(1, 10, 35, rng), look: "zone", los: 35, rng, ...(this.arcade ? { arcade: { o: 0, d: 0 } } : {}) });
  }
  /** After his last kick the game went on without him: how much was left, and whether anybody scored again. Null: it ended with it, or there was no kick. */
  get afterKick(): { left: number; more: boolean } | null {
    const k = this.lastKick;
    if (!k || k.left < 10) return null;
    const plays = this.game.plays, at = plays.findIndex((x, i) => i >= this.from && x.k !== "pen");
    return { left: k.left, more: plays.slice(at + 1).some((x) => !!x.s) };
  }
  /** "later": that last down as it stood at the whistle. Only to be looked at. */
  lastDown(): PlaySim | null {
    const at = [...this.game.plays].reverse().find((p) => SNAPS.has(p.k)), d = this.job === "def";
    for (let k = 0; k < 12; k++) {
      const rng = makeRng(mixSeed(this.ask.seed, `last:${k}`)), los = clamp(at?.yl ?? 40, 8, 84);
      const s = new PlaySim({ off: d ? this.them : this.mine.inn, def: d ? this.mine.inn : this.them, play: pickOffPlay(2, 8, los, rng), look: "zone", los, rng, ...(this.arcade ? { arcade: { o: 0, d: 0 } } : {}) });
      if (!s.byId.has(this.me.id) || s.o.play.kind !== "pass") continue;
      s.snap();
      for (let i = 0; i < 66 && !s.result && s.phase === "live"; i++) botStep(s), s.step();
      if (s.result || s.phase !== "live") continue;
      s.result = { kind: "run", yards: 0, air: 0, td: false, note: "" };
      s.phase = "done";
      s.events.length = 0;
      return s;
    }
    return null;
  }
  /** [his team, the other team]. */
  get score(): [number, number] {
    const s = this.game.score;
    return this.side === 0 ? [s[0], s[1]] : [s[1], s[0]];
  }

  /** The engine is about to snap it: is this one his to play? */
  /** Receiver against corner: every down he plays is his business, so the others are counted, not played. Which way he broke lately, newest first. */
  /** The back at the hole (rebuild/play/hole.ts): the downs he plays are his runs, and a few routes. */
  private get carries(): boolean {
    return DUELS.on && !!this.arcade && this.pos === "RB";
  }
  /** He plays a dozen or so downs that are his; the rest are counted. */
  private get few(): boolean {
    return this.duels || this.carries;
  }
  private get duels(): boolean {
    return DUELS.on && !!this.arcade && (this.pos === "WR" || this.pos === "TE" || this.pos === "CB");
  }
  /** The same, and how far along he is (0 to 1). */
  private get grown(): number | undefined {
    return (this.me as Player & { grown?: number }).grown;
  }
  /** Of the builder in which every build goes from 60 to 95. */
  private get made(): boolean {
    return (this.me as Player & { worth?: number }).worth !== undefined;
  }
  private lateIdle = 0;
  private broke: (-1 | 1)[] = [];
  /** How the corners stood on him, newest first. */
  private stood: Stance[] = [];
  /** Fourth down, and they are kicking it: the defense isn't asked either. */
  private kicking = false;
  private asked(q: Question): string | null | undefined {
    // (One point or two, and the down for two: a passer's, while he is in the game. The coach's otherwise.)
    if (q.kind === "two" || q.two) return this.pos === "QB" && this.inDrive && !this.sat ? undefined : null;
    // (The coach is asked before he is: a punt or a field goal is nobody's snap.)
    if (q.kind === "fourth" && this.kicks) {
      const call = this.game.fourthDown();
      this.kicking = call !== "go";
      this.coach = call === "go" ? null : call;
      return this.coach && this.hand && q.side === this.side ? this.foot(q) : call;
    }
    if (q.kind === "xp" || q.kind === "kick" || q.kind === "fg") return this.hand ? this.foot(q) : null;
    if (this.kicking && q.down === 4) return null;
    this.kicking = false;
    if (q.kind !== "off" && q.kind !== "def") return null;
    if (q.off !== this.lastOff) {
      this.lastOff = q.off;
      this.drive++;
      this.left = 0;
      const myUnit = this.job === "def" ? q.off !== this.side : q.off === this.side;
      if (myUnit) {
        // Does he play this drive? A starter plays them all; a backup gets his share of them.
        const share = clamp(this.ask.role.share, 0, 1);
        // (Dressed is dressed: a man with any role at all gets a drive by his unit's second time out.)
        this.unitDrives++;
        if (this.later && this.unitDrives > this.later.after) this.mine = this.later;
        // The first man off the bench has a series planned for him. Anyone deeper only gets in once the game is decided
        // (three scores either way after half-time): a fifth-stringer doesn't wander on in the second quarter.
        const margin = q.score[this.side] - q.score[this.side === 0 ? 1 : 0];
        const decided = q.q >= 3 && Math.abs(margin) >= 17;
        const roll = (mixSeed(this.ask.seed, `drive:${this.drive}`) % 1000) / 1000 < share;
        this.inDrive = share >= 0.95 || (share >= DEEP ? roll || (this.unitDrives === 2 && !this.played) : share > 0 && decided);
        if (this.inDrive) this.played = true;
        this.game.L[this.side] = this.inDrive ? this.mine.inn : this.mine.out;
      }
    }
    if (q.side !== this.side || (this.job === "def") !== (q.kind === "def")) return null;
    if (this.rota) {
      const why = this.rota.next({ drive: this.drive, q: q.q, clock: q.clock, down: q.down, togo: q.togo, yl: q.yl, margin: q.score[this.side] - q.score[this.side === 0 ? 1 : 0] });
      this.game.L[this.side] = why ? this.mine.out : this.mine.inn;
      this.sat = !!why;
      if (why) {
        const d = this.job === "def";
        if (!this.out.n) this.out.first = { side: d ? "d" : "o", off: d ? this.them : this.mine.out, def: d ? this.mine.out : this.them, los: q.yl, down: q.down, togo: q.togo, seed: mixSeed(this.ask.seed, `off:${this.snapNo}`) };
        this.out.n++;
        this.out.why[why] = (this.out.why[why] ?? 0) + 1;
        return null;
      }
    } else if ((this.sat = !this.inDrive)) return null;
    // (Most of his offense's snaps are runs, or go to somebody else: over in no time, and nothing of his happens on them. The ones he plays are the ones
    // that look for him: about a dozen a game, more of them when it matters.)
    if (this.few && this.ask.mode === "full") {
      const matters = (q.down >= 3 && q.togo > 2) || (q.q >= 4 && q.clock < 180);
      const counted = mixSeed(this.ask.seed, `his:${q.off}:${q.q}:${q.clock}:${q.down}:${q.yl}`) % 100 >= (this.pos === "RB" ? HIS_BACK : HIS)[matters ? 1 : 0] && !(q.q >= 4 && this.lateIdle >= LATE_IDLE);
      // (Never a last quarter without him: a few snaps there with nothing for him, and the next one is his.)
      if (q.q >= 4) this.lateIdle = counted ? this.lateIdle + 1 : 0;
      this.game.L[this.side] = counted ? this.mine.out : this.mine.inn;
      if (counted) {
        this.simSnaps++;
        return null;
      }
    }
    if (this.ask.mode !== "full" && !this.moment(q)) {
      this.simSnaps++;
      return null;
    }
    return undefined;
  }

  /** Moments: is this snap part of one? */
  private moment(q: Question): boolean {
    if (this.left > 0) {
      this.left--;
      // (The line was about the first snap: it read "Third and 10" over a 2nd and 2, "Red zone" from midfield.)
      this.why = "";
      return true;
    }
    if (this.used >= this.budget) return false;
    const margin = q.score[this.side] - q.score[this.side === 0 ? 1 : 0];
    const mine = this.job === "def" ? -1 : 1;
    const done = clamp(((Math.min(q.q, 4) - 1) * 900 + (900 - q.clock)) / 3600, 0, 1);
    // Spread over the game: never all of them in the first quarter, and never left unused at the end.
    const pace = this.used < Math.ceil(this.budget * (done + 0.3));
    const owed = this.budget - this.used >= Math.ceil((1 - done) * 5);
    const offWord = this.job !== "def";
    let why = "";
    if (!this.opened) why = offWord ? "Opening drive. Set the tone." : "First series. Set the tone.";
    else if (q.q >= 4 && Math.abs(margin) <= 8 && q.clock <= 300) why = margin === 0 && offWord ? "Tied late. Go and win it." : margin * mine >= 0 ? (offWord ? "Late and close. Put it away." : "Late and close. Get a stop.") : offWord ? "Late and behind. You need points." : "Late. Get the ball back.";
    else if ((q.q === 2 || q.q >= 4) && q.clock <= 120) why = q.q >= 4 && margin > 8 ? (offWord ? "Run the clock out." : "Two minutes. Keep them off the board.") : offWord ? "Two-minute drill." : "Two minutes left. Hold them.";
    else if (q.down === 3 && q.togo >= 2 && q.togo <= 10) why = offWord ? `Third and ${q.togo}. Move the chains.` : `Third and ${q.togo}. Get off the field.`;
    else if (q.yl >= 80 && q.down <= 2) why = offWord ? "Red zone. Finish the drive." : "Backed up in the red zone. Hold them to three.";
    else if (owed && q.down === 1) why = offWord ? "New set of downs." : "They have it. Make a play.";
    if (!why || (!pace && !owed)) return false;
    this.opened = true;
    this.used++;
    this.left = 2;
    this.why = why;
    return true;
  }

  private slot(): Slot | null {
    const l = this.mine.inn;
    if (this.pos === "RB") return l.RB[0]?.id === this.me.id ? "RB" : null;
    if (this.pos === "TE") return l.TE[0]?.id === this.me.id ? "TE" : null;
    if (this.pos === "WR") return (["WR1", "WR2", "SLOT"] as Slot[])[l.WR.findIndex((p) => p.id === this.me.id)] ?? null;
    return null;
  }

  /** Late in a half both coaches know the clock and the score (new look; play/clock-coach.ts). Dice of its own: what is drawn after it doesn't move. */
  private byClock(play: Play, q: Question, seed: number, keep?: (p: Play) => boolean): Play {
    if (!this.wise) return play;
    return onTheClock(play, { ...q, margin: q.score[q.off] - q.score[q.off === 0 ? 1 : 0] }, makeRng(mixSeed(seed, "clock")), keep ? { keep } : {});
  }
  /**
   * Arcade, "Just the moments": a receiver or a tight end plays a dozen downs, and each of them has something in it for him, a route or the ball itself,
   * never a down of blocking. (A back's few blocking downs stay.) Its own dice, so nothing else in the game changes with it.
   */
  private coachPlay(q: Question): Play {
    const play = this.coachCalls(q), slot = this.slot();
    if (!this.arcade || this.ask.mode !== "moments" || !slot || slot === "RB") return play;
    const his = (p: Play) => (p.kind === "run" ? p.run?.carrier === slot : !!p.routes[slot]);
    const dice = makeRng(mixSeed(this.ask.seed, `his:${this.snapNo}`));
    let p = play;
    for (let i = 0; i < 40 && !his(p); i++) p = pickOffPlay(q.down, q.togo, q.yl, dice, false, this.way(q)?.off);
    return his(p) ? p : play;
  }
  /** The coach's call when he's a back or a receiver: the situation's play, leaning his way the more he's trusted. */
  private coachCalls(q: Question): Play {
    const slot = this.slot();
    const feature = clamp(0.1 + this.ask.chem / 400 + this.ask.trust / 600 + (this.ask.mode === "moments" ? 0.25 : 0), 0, 0.8);
    let play = pickOffPlay(q.down, q.togo, q.yl, this.rng, false, this.way(q)?.off);
    if (this.duels && slot) {
      // (Out wide with his man, not in a bunch with two of his own.)
      for (let i = 0; i < 40 && !(play.kind === "pass" && play.routes[slot] && (!play.form || play.form === "spread" || play.form === "empty" || (play.form === "trips" && slot === "WR1"))); i++) play = pickOffPlay(q.down, q.togo, q.yl, this.rng, false, this.way(q)?.off);
      return play;
    }
    if (this.carries && slot) {
      const run = this.rng.next() < (q.down >= 3 && q.togo > 5 ? 0.45 : 0.86);
      for (let i = 0; i < 40 && !(run ? play.kind === "run" && play.run?.carrier === slot : play.kind !== "run" && (play.kind === "screen" || !!play.routes[slot])); i++) play = pickOffPlay(q.down, q.togo, q.yl, this.rng, false, this.way(q)?.off);
      return play;
    }
    if (!slot || (this.rng.next() > feature && !this.forgotten)) return play;
    // (Arcade career: a receiver who has had his share already isn't fed screens and first reads on top of it. Another play, if this one was his.)
    if (this.arcade && this.pos !== "RB" && RATED.has(this.pos) && this.fed() > 1.1) {
      for (let i = 0; i < 4 && (play.read === slot || play.run?.carrier === slot); i++) play = pickOffPlay(q.down, q.togo, q.yl, this.rng, false, this.way(q)?.off);
      return play;
    }
    for (let i = 0; i < 5; i++) {
      const his = play.kind === "run" ? play.run?.carrier === slot : play.read === slot || (play.kind === "pass" && !!play.routes[slot] && i >= 3);
      if (his) break;
      play = pickOffPlay(q.down, q.togo, q.yl, this.rng, false, this.way(q)?.off);
    }
    return play;
  }

  /** What the other side's coach calls on defense, or his own. */
  private look(q: Question): DefLook {
    const long = q.down >= 2 && q.togo >= 8;
    // (Arcade career: a linebacker is sent more often the better he is at it.)
    const sent = this.arcade && this.job === "def" && this.pos === "LB" ? Math.max(0, (this.ask.player.now["bli"] ?? 0) - 60) * 1.2 : 0;
    const w: [DefLook, number][] = [["zone", 34], ["man", 30], ["deep", long ? 22 : 10], ["blitz", (q.down === 3 ? 26 : 16) + sent]];
    const way = this.way(q)?.def;
    if (way) for (const x of w) x[1] *= way[x[0] as keyof DefStyle] ?? 1;
    let r = this.rng.next() * w.reduce((t, x) => t + x[1], 0);
    for (const [l, n] of w) if ((r -= n) <= 0) return l;
    return DEF_LOOKS[1] as DefLook;
  }

  /** The version of each move he uses (animation sets), for the screen to hand to the field. */
  get anims(): Record<string, Record<string, string>> {
    return { [this.me.id]: animsOf(this.ask.player) };
  }

  /** The down he plays next, or null when the game is over. */
  next(): Beat | null {
    if (this.beat) return this.beat;
    // (A kick nobody has taken: the kicker's.)
    // (And one or two that nobody has said: the coach's.)
    while (this.myKick || this.asksTwo) {
      if (this.myKick) this.kicked();
      else this.game.answer(null), this.game.advance();
    }
    const q = this.game.waiting;
    if (this.game.over || !q) return null;
    const since = this.sideline(), kick = this.kicks && this.reports.length ? kickAfter(this.game.plays, this.from, this.side) : null, kicks = this.seesKicks && this.reports.length ? this.kicksSince() : [];
    const seed = mixSeed(this.ask.seed, `down:${this.snapNo}`);
    let options: Pick[] = [];
    let off: Lineup;
    let def: Lineup;
    let play: Play;
    const look = this.look(q);
    if (this.job === "def") {
      [off, def] = [this.them, this.mine.inn];
      const theirs = makeRng(mixSeed(seed, "their-play"));
      play = pickOffPlay(q.down, q.togo, q.yl, theirs, false, this.way(q)?.off);
      // (Corner against receiver: every down he plays is a pass he has a man on.)
      const his = (p: Play) => p.kind === "pass" && (!p.form || p.form === "spread" || p.form === "empty");
      for (let i = 0; this.duels && i < 40 && !his(play); i++) play = pickOffPlay(q.down, q.togo, q.yl, theirs, false, this.way(q)?.off);
      play = this.byClock(play, q, seed, this.duels ? his : undefined);
    } else {
      [off, def] = [this.mine.inn, this.them];
      if (this.job === "qb") {
        // Trust earns choices: one play sent in, then two, then three.
        const n = this.ask.trust >= 65 ? 3 : this.ask.trust >= 35 ? 2 : 1;
        const margin = this.score[0] - this.score[1];
        // The coach's own call keeps the offense balanced; the other choices are what the sheet likes for this down.
        const coach = this.byClock(pickOffPlay(q.down, q.togo, q.yl, this.rng, false, this.way(q)?.off), q, seed);
        const sheet = suggestPlays({ down: q.down, togo: q.togo, yl: q.yl, history: this.called, off, def, margin, secs: q.q === 2 || q.q >= 4 ? q.clock : undefined }, makeRng(mixSeed(seed, "sheet")), n + 1).filter((x) => x.play.id !== coach.id);
        options = [{ play: coach, why: "Coach's call." }, ...sheet].slice(0, n);
        play = coach;
      } else {
        const slot = this.slot(), called = this.coachPlay(q), part = (p: Play) => (p.kind === "run" ? p.run?.carrier === slot : !!p.routes[slot!]);
        // (He is in it as he was: a call that has nothing for him doesn't take the place of one that has. A receiver against his man only plays passes.)
        play = this.byClock(called, q, seed, slot && part(called) ? (p) => part(p) && (!this.duels || (p.kind === "pass" && (!p.form || p.form === "spread" || p.form === "empty"))) : undefined);
      }
    }
    // One he never used comes on by itself late in the game.
    if (this.waiting && q.q >= 4 && q.clock <= (this.few || this.pos === "WR" || this.pos === "TE" ? HEAT_LATE_DUEL : HEAT_LATE)) this.light();
    const down = this.make(q, off, def, play, look, seed);
    const most = Object.entries(this.out.why).sort((a, b) => b[1] - a[1])[0]?.[0] as Why | undefined;
    const sat = most ? this.satOut(this.out.n, WHY[most], this.out.first) : undefined;
    this.out = { n: 0, why: {} };
    this.beat = { q, down, options, ...(kick ? { kick } : {}), ...(kicks.length ? { kicks } : {}), ...(sat ? { sat } : {}), why: this.ask.mode === "moments" ? this.why : undefined, since, hot: this.hotLeft > 0, heat: this.hotLeft > 0 ? 1 : this.heat, hotLeft: this.hotLeft, lit: this.hotLeft > 0 && this.hotLeft === this.lasts, ready: this.waiting };
    return this.beat;
  }

  /** Full, and waiting for his tap. */
  private get waiting(): boolean {
    return !!this.arcade && !!this.sig && this.heat >= 1 && this.hotLeft <= 0;
  }
  /** How many of his downs it is on for. (Receiver against corner: he plays a dozen, and three of those are a moment.) */
  get lasts(): number {
    return this.sig ? (this.duels ? Math.min(3, this.sig.downs) : this.sig.downs) : 0;
  }
  private light() {
    if (this.sig) [this.hotLeft, this.heat, this.litFor, this.came] = [this.lasts, 0, 0, false];
  }

  /**
   * He taps his takeover: it is on for the down that is up and the ones after it. The down is set up again with it on, same play, same look, so
   * read the beat again. False = nothing to turn on, or the ball is already live.
   */
  takeOver(): boolean {
    const b = this.beat;
    if (!b || !this.waiting || b.down.sim.phase !== "pre") return false;
    this.light();
    this.took = true;
    const { play, look } = b.down.sim.o;
    const down = this.make(b.q, this.job === "def" ? this.them : this.mine.inn, this.job === "def" ? this.mine.inn : this.them, play, look, mixSeed(this.ask.seed, `down:${this.snapNo}`));
    this.beat = { ...b, down, hot: true, heat: 1, hotLeft: this.hotLeft, lit: true, ready: false };
    return true;
  }

  private make(q: Question, off: Lineup, def: Lineup, play: Play, look: DefLook, seed: number): CareerDown {
    const own = this.arcade && this.job === "skill" && cutsOn();
    const take = this.arcade && this.hotLeft > 0 ? takeOf(this.pos, this.sig?.id) : undefined, twice = !(take && RULES[take].instead);
    return new CareerDown({ off, def, play, look, los: q.yl, togo: q.togo, rng: makeRng(mixSeed(seed, play.id)), me: this.me.id, pos: this.pos, chem: this.forgotten ? Math.max(90, this.trustNow) : this.trustNow, fed: this.fed(), ...(this.wet ? { grip: GRIP[this.wet] } : {}), ...(this.guess ? { guess: true as const } : {}), ...(this.shared && this.job === "def" ? { shared: true } : {}), ...(q.two ? { dug: 1 } : {}), ...(this.strict ? { strict: this.strict } : {}), ...(this.wise && this.job === "def" && getsOut({ ...q, margin: q.score[q.off] - q.score[q.off === 0 ? 1 : 0] }) ? { out: true } : {}), ...(this.most ? { most: this.most } : {}), help: this.help, double: this.doubled(seed), ...(own ? { ownCuts: true } : {}), perks: twice && this.hotLeft > 0 && this.sig?.hot ? { ...this.perks, [this.me.id]: sum(this.perks[this.me.id] ?? {}, this.sig.hot) } : this.perks, hot: this.sig && this.hotLeft > 0 ? this.sig.ab : null, take, goal: !!this.arcade && GOAL.honest, hole: this.carries, duel: this.duels ? { seen: this.broke, ...(this.job === "def" ? { guard: true } : { stood: this.stood }) } : undefined, keen: this.arcade ? keenOf(this.pos, this.me.id, this.reports, this.me.ovr, this.made) : undefined, ...(this.arcade ? { keep: keepOf(this.pos, this.me.id, this.reports, this.grown), arcade: startOf(this.arcade, this.ball, 1, q.down, q.yl) } : {}), ease: this.pos === "EDGE" ? 0.15 : (this.job === "def" ? -1 : 1) * TUNE.ease[this.job], seen: this.job === "def" ? undefined : this.called });
  }

  /**
   * How well fed he is: his share of the team's throws so far against the share his quarterback's trust earns him
   * (1 = right on it). Past that the quarterback spreads the ball around, so a receiver's day stays believable.
   */
  private fed(): number {
    if (this.job !== "skill") return 0;
    const thrown = this.reports.filter((r) => r.result.kind !== "run" && r.result.kind !== "sack").length;
    const his = this.reports.reduce((t, r) => t + (r.extra["tgt"] ?? 0), 0);
    const due = this.due;
    return thrown < 5 || this.forgotten ? 0 : (his / thrown / due) * (1 + BIG.much * this.big);
  }

  /** How big his day in yards is already (cuts.ts BIG), nothing to 1. */
  private get big(): number {
    return this.arcade && this.job === "skill" && cutsOn() ? bigDay(this.pos, this.me.id, this.reports) : 0;
  }

  /** The share of the throws his quarterback's trust earns him. (Arcade career: a better man has a bigger share coming to him, and it counts for more: down.ts.) */
  private get due(): number {
    return (this.pos === "RB" ? 0.07 : this.pos === "TE" ? 0.11 : 0.15) + this.ask.chem * 0.001 + (this.arcade && RATED.has(this.pos) ? (this.me.ovr - 85) * 0.001 - (this.pos === "WR" ? 0.05 : this.pos === "TE" ? 0.045 : 0) + craft(this.me, "due") : 0);
  }

  /** Arcade career: nobody forgets the best receiver there is. A while without a ball, and the next play is drawn up for him and the passer looks at him first. */
  private get forgotten(): boolean {
    if (!this.arcade || this.job !== "skill" || !RATED.has(this.pos) || !star(this.me)) return false;
    // (Two drives without one: he is not to wait through a third.)
    // (A big day already, and his own cuts count: it takes the passer longer to come back to him.)
    const f = this.fedIn, big = this.big, dry = STAR.dry + Math.ceil(big * BIG.dry);
    if (!big && (f.drive === this.drive ? !f.got && f.without >= 2 : !f.got && f.without >= 1)) return true;
    const last = this.reports.filter((r) => r.result.kind !== "run" && r.result.kind !== "sack").slice(-dry);
    return last.length >= dry && !last.some((r) => r.extra["tgt"]);
  }

  /**
   * Arcade career, one of the best receivers: how many times his fair share he can have by asking for it. The more of his cuts he makes on time
   * today, the more: it is earned with the thumb, and it ends near the best season anybody ever had. Nobody else has such a limit.
   */
  private get most(): number | undefined {
    // (Of the new builder: by asking he gets to about this share of all the throws, whatever he is built like, and to more while he isn't finished.)
    if (this.arcade && this.pos === "WR" && this.grown !== undefined) return (STAR.share + (1 - clamp(this.grown, 0, 1)) * 0.4) / this.due;
    if (!this.arcade || this.job !== "skill" || !RATED.has(this.pos) || !star(this.me)) return undefined;
    const passes = this.reports.filter((r) => r.result.kind !== "run"), cuts = passes.filter((r) => (r.feats["rec.cut"] ?? 0) > 0).length;
    return clamp(STAR.most + ((cuts + STAR.cuts * 5) / (passes.length + 5) - STAR.cuts) * STAR.thumb, STAR.least, STAR.top) + (1 - star(this.me)) * STAR.fade;
  }

  /** How much the quarterback trusts him right now, 0…100: their chemistry, moved by what he does with his chances today. */
  get trustNow(): number {
    return clamp(this.ask.chem + this.ear, 0, 100);
  }
  /**
   * Feeding one man has a price: once he has had more than his share the defense puts a second man on him, more
   * often the hotter he is. That's when everybody else is open.
   */
  private doubled(seed: number): boolean {
    if (this.job !== "skill" || this.pos === "RB") return false;
    const got = this.reports.slice(-14).reduce((t, r) => t + (r.extra["tgt"] ? (r.result.kind === "pass" ? 1 + (r.result.yards >= 15 ? 0.6 : 0) + (r.result.td ? 0.8 : 0) : 0.3) : 0), 0);
    // (Arcade career: the more they mind him for what he has done, the more often he sees two.)
    const minds = this.arcade && RATED.has(this.pos) ? keenOf(this.pos, this.me.id, this.reports, this.me.ovr, this.made) : 0;
    return (mixSeed(seed, "double") % 1000) / 1000 < Math.max(clamp((got - 1.6) * 0.17, 0, 0.6), Math.min(0.92, minds * 0.35 + (minds || this.arcade && RATED.has(this.pos) ? Math.max(0, this.me.ovr - 84) * 0.03 : 0)));
  }

  /** Every play his offense has called, newest first. */
  get history(): readonly string[] {
    return this.called;
  }
  /** What a quarterback may change at the line: the coach's trust opens it (TRUST_AT). Nobody else may change a thing. */
  get tools(): AtLine[] {
    return this.job === "qb" ? (Object.keys(TRUST_AT) as AtLine[]).filter((t) => this.ask.trust >= TRUST_AT[t]) : [];
  }
  /** Plays to check to, for the coverage in front of him and the play that's called now. */
  checks(): Pick[] {
    const b = this.beat;
    if (!b || !this.tools.includes("audible")) return [];
    const { q } = b;
    return quickChecks({ down: q.down, togo: q.togo, yl: q.yl, history: this.called, look: b.down.sim.o.look, off: this.mine.inn, def: this.them, margin: this.score[0] - this.score[1], secs: q.q === 2 || q.q >= 4 ? q.clock : undefined }, b.down.sim.o.play, makeRng(mixSeed(this.ask.seed, `checks:${this.snapNo}`)));
  }

  /** A quarterback picks another of his options before the snap. */
  choose(i: number) {
    const b = this.beat;
    const pick = b?.options[i];
    if (!b || !pick || b.down.sim.phase !== "pre") return;
    b.down = this.make(b.q, this.mine.inn, this.them, pick.play, b.down.sim.o.look, mixSeed(this.ask.seed, `down:${this.snapNo}`));
  }

  /** The down that is up, over, as it will be kept. */
  keptDown(report: DownReport): KeptDown | null {
    const s = this.beat?.down.sim;
    return s ? { r: report, pid: s.o.play.id, oo: s.oo && !s.oo.guard ? { stance: { ...s.oo.stance }, breaks: [...s.oo.breaks] } : null, take: this.took } : null;
  }
  /** After a reload: the next of the downs already played, booked again without playing it. */
  replay(d: KeptDown) {
    for (const p of d.pre ?? []) this.press(p);
    if (!this.next()) return;
    if (d.take) this.takeOver();
    this.done(d.r, d);
  }
  /** What he has called since the last down (kept with the next one, or by itself: night.ts). */
  pre: Press[] = [];
  /** A passer in the last two minutes: how many timeouts he can call (null: the clock stands), and whether he can spike it. */
  get twoMinute(): { left: number | null; spike: boolean } {
    const g = this.game, on = this.wise && this.pos === "QB" && !!this.beat && this.beat.down.sim.phase === "pre" && g.off === this.side && g.running;
    return { left: on ? g.timeouts[this.side] : null, spike: on && g.down < 4 };
  }
  /** He calls it. After a spike the down is gone: the next beat is another. */
  press(p: Press): boolean {
    if (p === "one" || p === "two") {
      if (!this.asksTwo) return false;
      this.pre.push(p);
      this.game.answer(p === "two" ? "go" : "kick");
      this.game.advance();
      return true;
    }
    this.next();
    const can = this.twoMinute;
    if (p === "timeout" ? !can.left || !this.game.callTimeout() : !can.spike) return false;
    this.pre.push(p);
    if (p === "spike") {
      this.beat = null;
      this.snapNo++;
      this.game.answer(encodeOff({ c: "inside", spike: true }));
      this.game.advance();
    }
    return true;
  }
  /** The scoreboard he left, if what was played again came out otherwise. */
  standAt(score: [number, number], q: number, clock: number) {
    this.game.score[this.side] = score[0];
    this.game.score[1 - this.side] = score[1];
    this.game.q = q;
    this.game.clock = clock;
  }

  private wordOf(r: PlayResult, pid: string): string {
    return encodePlayed({ k: r.kind, y: r.yards, air: r.air, who: r.kind === "sack" || r.kind === "away" ? undefined : r.target, by: r.by, td: r.td, oob: r.note === "Out of bounds", pid: pid, ret: r.kind === "int" ? (r.defTd ? 100 : (r.ret ?? 0)) : undefined });
  }
  /** The down is over: book it with the league's engine and play on to his next snap. */
  done(report: DownReport, as?: KeptDown) {
    const b = this.beat;
    const d = as ?? this.keptDown(report);
    if (!b || !d) return;
    const r: PlayResult = report.result;
    const down: KeptDown = { ...d, take: this.took, ...(this.pre.length ? { pre: this.pre } : {}) };
    this.pre = [];
    this.downs.push(down);
    this.took = false;
    if (b.q.two) {
      // (A down for two points is in nobody's yards, and in no grade.)
      this.from = this.game.plays.length;
      this.snapNo++;
      this.beat = null;
      this.game.answer(this.wordOf(r, d.pid));
      this.game.advance();
      return;
    }
    this.reports.push(report);
    if (this.arcade && this.pos === "QB" && (r.kind === "pass" || r.kind === "inc" || r.kind === "int") && r.target && r.target !== this.me.id) {
      const id = r.target;
      const row = this.threw.get(id) ?? { id, name: (this.ask.us.roster as Player[]).find((p) => p.id === id)?.n ?? "", passes: 0, caught: 0, yds: 0, td: 0 };
      row.passes++;
      if (r.kind === "pass") (row.caught++, (row.yds += r.yards), (row.td += r.td ? 1 : 0));
      this.threw.set(id, row);
    }
    if (r.kind !== "run") {
      const f = this.fedIn, ball = !!report.extra["tgt"];
      this.fedIn = f.drive === this.drive ? { ...f, got: f.got || ball } : { drive: this.drive, got: ball, without: f.drive && !f.got ? f.without + 1 : 0 };
    }
    const his = r.target === this.me.id;
    this.rota?.did({ drive: this.drive, carried: his && (r.kind === "run" || r.kind === "pass") ? r.yards - (r.kind === "pass" ? r.air : 0) : 0, lost: his && r.kind === "fum" });
    if (this.arcade) this.arcade = bookHeat(this.ball, r.heat, this.arcade);
    if (this.job === "skill") this.ear = clamp(this.ear * 0.97 + report.ear, -25, 25);
    // The signature ability charges from his good plays, burns for a few snaps, then starts again from empty.
    if (this.sig) {
      if (this.hotLeft > 0) {
        // It is over: the other one is next.
        // (One that waits for its moment stays on for it, takes/rule.ts.)
        const what = this.arcade ? takeOf(this.pos, this.sig.id) : undefined, waits = what && RULES[what].moment;
        this.litFor++;
        this.came ||= as ? !!as.came : !!waits?.(r, { sim: b.down.sim, me: b.down.me });
        if (this.came) down.came = true;
        this.hotLeft = downsLeft(this.hotLeft, this.litFor, this.lasts, !!waits, this.came);
        if (this.hotLeft === 0) this.turn++;
      }
      else {
        // A good play of his own kind (the slice the ability comes from) counts for more, any other for a little less.
        const mine = !this.sig.own || Object.keys(report.feats).some((k) => this.sig!.own!.has(k));
        this.heat = clamp(this.heat + Math.max(0, report.score) * HEAT_PER_POINT * (mine ? HEAT_OWN : HEAT_OTHER) * (this.job === "def" ? HEAT_DEF : 1) * (this.few ? HEAT_DUEL : 1) - (report.score < -1 && !this.waiting ? HEAT_LOSS : 0), 0, 1);
        if (this.heat >= 1 && !this.arcade) this.light();
      }
    }
    if (this.job !== "def") this.called.unshift(d.pid);
    this.from = this.game.plays.length;
    this.snapNo++;
    if (d.oo) this.stood = [{ ...d.oo.stance }, ...this.stood].slice(0, 3);
    if (d.oo?.breaks.length) this.broke = [...d.oo.breaks, ...this.broke].slice(0, 4);
    this.beat = null;
    if (report.extra["shared"]) this.game.stat(this.me, this.side, "tk");
    this.game.answer(this.wordOf(r, d.pid));
    this.game.advance();
    this.from++;
    // A played snap runs more clock than a simulated one (see TUNE.clock), except inside two minutes of a half.
    // (Taken off once the game stands at a down again: a kick of his in between must not change the clock.)
    this.owed = true;
    this.pay();
  }

  /** The time he sat, from the engine's own play list. */
  private satOut(snaps: number, why: string, first?: OffFor): Sat {
    const plays = this.game.plays;
    let [h, a] = [0, 0];
    for (const p of plays.slice(0, this.from)) if (p.s) [h, a] = p.s;
    const men = (l: Lineup) => new Map(Object.values(l).flatMap((x) => (Array.isArray(x) ? x : [x]) as Player[]).filter(Boolean).map((p) => [p.id, p]));
    const [inn, out] = [men(this.mine.inn), men(this.mine.out)];
    const walk = first ? WalkOff.of(first, this.me, this.mine.inn, this.arcade ? { o: 0, d: 0 } : undefined) : null;
    // (The man seen running on is the man named.)
    const sub = walk?.sub.p ?? [...out.values()].find((p) => !inn.has(p.id) && p.p === this.me.p) ?? null;
    let [car, yds, td] = [0, 0, 0];
    const lines: Sat["lines"] = [];
    for (const p of plays.slice(this.from)) {
      if (p.s) [h, a] = p.s;
      const his = !!sub && p.w === sub.id && p.o === this.side;
      if (his && (p.k === "run" || p.k === "pass")) (car++, (yds += p.y), (td += +!!p.td));
      const ours = p.o === this.side;
      const bad = p.k === "int" || p.k === "fum" || p.k === "sack" || p.k === "turnover" || p.k === "fgx";
      const big = p.td || p.k === "fg" || ((p.k === "run" || p.k === "pass") && p.y >= 12);
      const good = p.k === "int" || p.k === "fum" ? (ours ? -1 : 1) : big ? (ours ? 1 : -1) : bad ? (ours ? -1 : 1) : 0;
      lines.push({ q: p.q, left: p.t, text: p.txt, us: this.side === 0 ? h : a, them: this.side === 0 ? a : h, good, his });
    }
    const name = sub ? (sub.n.split(" ").slice(1).join(" ") || sub.n) : "";
    const line = !car ? "" : this.pos === "RB" ? `${car} ${car === 1 ? "touch" : "touches"}, ${yds} yards${td ? `, ${td === 1 ? "a touchdown" : `${td} touchdowns`}` : ""}` : `${car} ${car === 1 ? "catch" : "catches"}, ${yds} yards${td ? ", and a score" : ""}`;
    return { snaps, why, walk: this.reports.length ? walk : null, lines: lines.slice(-7), relief: sub ? { name, line: this.job === "def" || this.pos === "QB" ? "" : line } : null };
  }
  /** What happened while he wasn't playing, one line a drive or a kick. */
  private sideline(): string[] {
    const plays = this.game.plays.slice(this.from);
    const out: string[] = [];
    let run: { o: 0 | 1; n: number; y: number } | null = null;
    const flush = (end: string) => {
      if (run && run.n > 0) out.push(`${run.o === this.side ? this.ask.us.ab : this.ask.them.ab}: ${run.n} ${run.n === 1 ? "play" : "plays"}, ${run.y} ${Math.abs(run.y) === 1 ? "yard" : "yards"}. ${end}`);
      run = null;
    };
    for (const p of plays) {
      if (SCRIM.has(p.k)) {
        if (run && run.o !== p.o) flush("");
        run ??= { o: p.o, n: 0, y: 0 };
        run.n++;
        run.y += p.k === "run" || p.k === "pass" || p.k === "sack" ? p.y : 0;
        if (p.td) flush("Touchdown.");
        else if (p.k === "int" || p.k === "fum") flush(p.k === "int" ? "Intercepted." : "Fumble.");
      } else if (p.k === "ko" && this.seesKicks && KICKS.all && !(KICKS.kickoffs && this.reports.length)) flush(""), out.push(kickoffLine(small(p, this.side)));
      else if (p.k === "punt") flush("Punt.");
      else if (p.k === "fg") flush("Field goal.");
      else if (p.k === "fgx") flush("Missed field goal.");
      else if (p.k === "turnover") flush("Turned over on downs.");
    }
    flush("");
    return out.map((x) => x.trim()).slice(-4);
  }

  /** Leave the rest to the coaches (used when the person quits a moment early, and by tests). */
  finish() {
    this.beat = null;
    for (let i = 0; i < 400 && !this.game.over; i++) {
      if (this.myKick) {
        this.kicked();
        continue;
      }
      this.game.answer(null);
      this.game.advance();
    }
  }

  /** The game in the shape the career core takes. */
  result(): GameResult {
    const res = this.game.result();
    const stats = statsOf(res.players[this.me.id]);
    const extra: Record<string, number> = {};
    for (const r of this.reports) for (const [k, v] of Object.entries(r.extra)) extra[k] = (extra[k] ?? 0) + v;
    stats["snaps"] = (extra["snaps"] ?? 0) + this.simSnaps;
    for (const k of ["drop", "prs", "allow"]) if (extra[k]) stats[k] = extra[k] as number;
    // The grade: the snaps he played, plus the stat line for the ones he didn't.
    const hand = this.reports.reduce((t, r) => t + r.score, 0);
    const handStats: Record<string, number> = {};
    const share = this.reports.length / Math.max(1, this.reports.length + this.simSnaps);
    // (A shared tackle is a number in his season, not a better mark.)
    const graded = extra["shared"] ? { ...stats, tkl: (stats["tkl"] ?? 0) - extra["shared"] } : stats;
    const sim = lineScore(this.job, this.pos, graded);
    const simN = sim.n * (1 - share);
    void handStats;
    // (Snaps nobody played are scored on the old scale, so they are moved over to this one.)
    const mean = (hand + sim.sum * (1 - share) * 0.8 + simN * (HAND[this.pos] - PAR[this.job])) / Math.max(1, this.reports.length + simN);
    // (Dressed and never got in: nothing to grade him on, good or bad.)
    const plays = this.reports.length + this.simSnaps > 0 ? gradeOf(this.pos, mean) : 62;
    // (The new look, when it is switched on: half of it is his box score. Not for a man who came in for a series: his is small whatever he does.)
    const box = GRADES.honest && this.arcade ? boxGrade(this.pos, graded) : null, half = this.reports.length + this.simSnaps >= 30 ? 0.5 : 0;
    const grade = box === null ? plays : Math.round(plays * (1 - half) + box * half);
    // Growth: what he did by hand in full, what was simulated at the smaller rate.
    const by: Record<string, number> = {};
    for (const r of this.reports) for (const g of r.growth) by[g.group] = (by[g.group] ?? 0) + g.amount;
    const simStats = Object.fromEntries(Object.entries(graded).map(([k, v]) => [k, v * (1 - share)]));
    for (const g of lineGrowth(this.job, simStats, this.simSnaps)) by[g.group] = (by[g.group] ?? 0) + g.amount * 0.7;
    // How well he played scales what he takes from it (an A game the lot, an ordinary one 85%, a poor one 70%), then
    // each group is brought to the size the simulated-careers check asks for (growth.ts GAIN).
    const quality = playQuality(plays);
    const growth = Object.entries(by).map(([group, amount]) => ({ group, amount: Math.round(amount * quality * gainOf(this.pos, group, this.ask.player.age) * 100) / 100 })).filter((g) => g.amount > 0);
    const feats: Record<string, number> = {};
    for (const r of this.reports) for (const [k, v] of Object.entries(r.feats)) feats[k] = (feats[k] ?? 0) + v;
    const fired: Record<string, number> = {};
    const worn = this.ask.player.loadouts[this.ask.player.loadout] ?? [];
    const { from } = alwaysOn(this.ask.player);
    for (const r of this.reports) for (const k of r.perks) {
      // A badge he wears, or the always-on ability it came from (filed by its name).
      const b = badgeOfPerk(k, this.pos, worn);
      const id = b && worn.includes(b) ? b : (from[k] ?? (this.sigs.find((x) => x.hot?.[k])?.name ?? b));
      if (id) fired[id] = (fired[id] ?? 0) + 1;
    }
    // Wear: every snap costs a little, every hit more.
    const hits = this.reports.reduce((t, r) => t + r.hits, 0) + (1 - share) * ((stats["car"] ?? 0) + (stats["rec"] ?? 0) + (stats["sck"] ?? 0) + (stats["tkl"] ?? 0) * 0.5);
    const wear = Math.round(clamp(hits * 0.07 + (stats["snaps"] ?? 0) * 0.008, 0, 10) * 10) / 10;
    const [us, them] = this.score;
    const out: GameResult = { mode: this.ask.mode, won: us > them, score: [us, them], stats, grade, plays: this.reports.length + this.simSnaps, growth, badgeXp: xpFrom(this.pos, feats), fired, wear, moments: this.momentsOf(res.plays ?? []) };
    const asked = this.reports.flatMap((r) => (r.hand === undefined ? [] : [r.hand]));
    if (asked.length) out.hand = { v: asked.reduce((n, x) => n + x, 0) / asked.length, n: asked.length };
    (out as GameResult & { feats?: Record<string, number> }).feats = feats;
    if (this.shared && this.job === "def") {
      const his = this.reports.map((r) => r.result).filter((r) => r.by === this.me.id), mine = (k: PlayResult["kind"]) => his.filter((r) => r.kind === k).length, [picks, sacks] = [mine("int"), mine("sack")];
      out.own = { pd: mine("inc") + picks, dint: picks, sks: sacks, tfl: sacks + his.filter((r) => (r.kind === "run" || r.kind === "pass") && r.yards < 0).length, tk: his.filter((r) => r.kind === "sack" || ((r.kind === "run" || r.kind === "pass") && !r.td)).length + (extra["shared"] ?? 0) };
    }
    // The box score: the engine played every snap of this game, his included, so everyone's line is already true.
    const named = new Map([...(this.ask.us.roster as Player[]), ...(this.ask.them.roster as Player[]), this.me].map((p) => [p.id, { id: p.id, n: p.n, p: p.p, j: p.j }]));
    out.box = footballBox(res.players, { ...res.side, [this.me.id]: this.side }, this.side, (id) => named.get(id), this.me.id);
    const mine = out.box.us.find((l) => l.me);
    const kept = Object.fromEntries(Object.entries(stats).filter(([, x]) => x));
    if (mine) mine.stats = kept;
    else if (Object.keys(kept).length > 1) out.box.us.push({ id: this.me.id, name: this.me.n, pos: this.me.p, num: this.me.j, me: true, stats: kept });
    // A real injury is rare and comes from the hits he took, never from the story.
    const roll = makeRng(mixSeed(this.ask.seed, "career-hurt"));
    if (roll.next() < clamp(hits * 0.0016 * (1 + this.ask.player.wear / 60) * (bumpsOn(this.ask) ? CAREER_NFL : 1), 0, bumpsOn(this.ask) ? 0.09 : 0.06)) {
      const what = roll.pick(["Ankle sprain", "Hamstring strain", "Shoulder sprain", "Knee sprain", "Bruised ribs"]);
      out.injury = { what, weeks: 1 + roll.int(4) };
    }
    if (this.ask.goals?.length) out.goals = this.ask.goals.map((g) => (stats[g.k] ?? 0) >= g.v);
    if (this.arcade) {
      const story: GameStory = this.threw.size ? { threw: [...this.threw.values()].sort((a, b) => b.passes - a.passes) } : {};
      const met = this.ask.aim ? aimMet(this.ask.aim, stats, this.pos === "QB" && this.reports.length ? { threw: [], ...story } : undefined) : undefined;
      if (met !== undefined) story.aim = met;
      if (Object.keys(story).length) out.story = story;
    }
    return out;
  }

  /** Things worth a headline, biggest first. */
  private momentsOf(plays: PlayLog[]): GameResult["moments"] {
    const out: { k: string; text: string; w: number }[] = [];
    const name = this.me.n;
    for (const p of plays) {
      if (p.w !== this.me.id && !p.txt.includes(name.split(" ").slice(-1)[0] as string)) continue;
      const late = p.q >= 4 && p.t <= 180;
      const when = p.t <= 60 ? ` with 0:${String(p.t).padStart(2, "0")} left` : late ? " late in the fourth" : "";
      if (p.td && p.w === this.me.id) out.push({ k: late ? "game.big" : "td", text: `${p.y}-yard touchdown${when}`, w: (late ? 60 : 30) + p.y / 4 });
      else if (p.w === this.me.id && (p.k === "run" || p.k === "pass") && p.y >= 30) out.push({ k: "long", text: `${p.y}-yard ${p.k === "run" ? "run" : "catch"}${when}`, w: 20 + p.y / 4 });
    }
    for (const r of this.reports) {
      if (r.feats["def.int"]) out.push({ k: "game.big", text: "Interception", w: 45 });
      if (r.feats["def.sack"]) out.push({ k: "sack", text: "Sack", w: 22 });
      if (r.feats["def.ff"]) out.push({ k: "ff", text: "Forced fumble", w: 30 });
    }
    return out.sort((a, b) => b.w - a.w).slice(0, 5).map(({ k, text }) => ({ k, text }));
  }
}
