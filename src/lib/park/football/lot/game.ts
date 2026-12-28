/**
 * Park football · the game somebody plays: five on five in the Lot, he is ONE man all game, against one of the computer's eight teams
 * (docs/park-football.md, "the smallest version worth playing"). Pure: the screen (components/park/football) draws it and passes thumbs on.
 *
 * It is the measured game (brain/game.ts) with the modeled person taken out and a real one put in his place. Between plays he picks one of
 * four plays and says who throws. With the ball in his hand he is the passer; when a teammate throws he is a receiver who gets open and
 * calls for it (the pitch is always his); on defense he is the free man: guard the middle, jump a throw, and after the count go and get him.
 * The computer's team thinks with its own head (brain/), the same before every game and never by the score.
 */
import { makeRng, mixSeed, type Rng } from "@/lib/games/rng";
import { DUELS } from "@/lib/rebuild/play/duel";
import { botRun, botStep, cpuCarry, type PlayResult } from "@/lib/rebuild/play/sim";
import type { Player } from "@/lib/rebuild/types";
import { FootFree } from "../brain/free";
import { CORNERS, footballCrew, footballLineup } from "../brain/men";
import { HABITS } from "@/lib/rebuild/play/duel-field";
import { CORNER_SAYS, cornerLine, receiverLine } from "./against";
import { deuceThrows } from "./deuce";
import { passerOf, type PasserId } from "@/lib/park/football/lot-looks";
import { Follower } from "./follow";
import { callLook, FootBrain, matters, mindOf } from "../brain/mind";
import { FootPasser } from "../brain/passer";
import { lineupOf, MEN, ParkDown, type ParkLook } from "../down";
import { crew } from "../people";
import { PARK_PLAYS, playOf, type ParkPlay } from "../plays";
import { airOf, applyFoot, chooseTry, FOOT_RULES, LOT, newFoot, sitsOn, toGo, type FootGame, type FootRules } from "../rules";
import { footballTeam, type FootballTeam } from "../teams";
import { standIn } from "@/lib/park/stand-in";

/** What he is this down. (The field screen's own three: components/rebuild/gameday/play-field `career.job`.) */
/** How often one of his receivers wins his cut when he throws (duel-field.ts `base`): set so that about one window opens a down. */
const CUTS = 1.5;
/** Free football: the man on him follows like a man (lot/follow.ts) instead of the engine's cover. Only on downs he goes out for a ball. */
export const LOT_FOLLOW = true;
export type LotJob = "qb" | "skill" | "def";
export interface LotCall {
  play: ParkPlay["id"];
  /** He throws it himself; false, the teammate who throws does and he goes out for it. */
  mine: boolean;
}
export interface LotDown {
  down: ParkDown;
  job: LotJob;
  /** Their ball. */
  theirs: boolean;
  play: ParkPlay;
  look: ParkLook;
  /** In a line, what he is there to do. */
  task: string;
  /** The same for the second person. */
  task1?: string | undefined;
  /** The man he is against this down: the one covering him, or the one he covers. Left out when he throws or guards the middle. */
  against?: LotAgainst | undefined;
  against1?: LotAgainst | undefined;
  /** A second person is in this down, one of the other five (`LotGame.other`): what he is in it. Left out, the computer's own five. */
  job1?: LotJob | undefined;
  /** The corner on him, when that man follows by lot/follow.ts. */
  follow?: Follower | undefined;
}
export interface LotAgainst {
  id: string;
  n: string;
  j: string;
  /** What he is, in a few words, from what he really has (lot/against.ts). */
  line: string;
}
export interface LotLine {
  /** What happened, short. */
  text: string;
  good: boolean;
}
/** How well the teammate who throws knows him: he is looked for first, and calling for it gets it (career's quarterback, chem). */
const KNOWN = 85;
const TASK: Record<ParkPlay["id"], string> = {
  cross: "Cut across the middle and call for it.",
  deep: "Go deep. Call for it when you have a step.",
  flood: "Get to the sideline and call for it.",
  pitch: "The pitch is yours. Get outside.",
};

/** A game between downs, as it is saved or handed to another phone. */
export interface LotKept {
  team: string;
  seed: number;
  g: FootGame;
  /** What the computer's team remembers of his calls and its own. */
  o: [string, [number, number]][];
  d: [string, [number, number]][];
  choosing: boolean;
  choosing1?: boolean;
  rush?: [boolean, boolean];
  seen?: [(-1 | 1)[], (-1 | 1)[]];
  last: LotLine | null;
  opened?: [boolean, boolean];
}

/** Yards past the usual start that each team's first drive of a game begins. */
export const FIRST_OUT = 6;

export class LotGame {
  readonly g: FootGame;
  readonly team: FootballTeam;
  readonly brain: FootBrain;
  /** His four teammates: who throws when he doesn't, who snaps, and two more. */
  readonly mates: Player[];
  /** Which of the four throws when a teammate does (deuce.ts HANDS). One phone's choice: a game with two people is always Deuce. */
  private arm: PasserId = "calm";
  throwsIt(id: PasserId) {
    if (this.other) return;
    const p = passerOf(id);
    this.arm = p.id;
    this.mates[0] = { ...this.mates[0]!, n: p.n, j: p.j };
  }
  now: LotDown | null = null;
  /** The last down in words. */
  last: LotLine | null = null;
  /** The same line as the second person reads it (never kept: it is only shown right after the play). */
  last1: LotLine | null = null;
  /** A touchdown of his team's: 1 or 2 is still to be chosen (`tryFor`). */
  choosing = false;
  /** Without the ball each seat covers a man he can see; true, he guards the middle and rushes after the count instead. */
  readonly rush: [boolean, boolean] = [false, false];
  /** Which way each seat's last breaks went as a receiver, newest first: the corner on him has seen them (rebuild/play/duel.ts). */
  private seen: [(-1 | 1)[], (-1 | 1)[]] = [[], []];
  /** The same for the second person, after the other team's touchdown. */
  choosing1 = false;
  /** The second person is there for the next down (the door says so). Only read at the top of a down. */
  seat1 = false;
  /** The other team's four when the second person is their fifth: who throws, who snaps, a receiver and the runner. */
  private readonly mates1: Player[];
  /** The game's own seed (the one given, mixed with the team). */
  readonly seed: number;
  private readonly raw: number;
  /** The computer team's dice, started again at the top of every down (and so the same on a phone that picks the game up there). */
  private dice: Rng;
  /** The game as the down being played began, for a save asked for in the middle of it. */
  private top: LotKept | null = null;
  /** Which teams have had their first drive from their own end. */
  private opened: [boolean, boolean] = [false, false];
  private passer: FootPasser | null = null;
  private free: FootFree | null = null;

  /** `me`: his own football player, or left out a stand-in. `first`: who has the ball first (0: he does). */
  constructor(teamId: string, seed: number, readonly me: Player = stand(), first: 0 | 1 = 0, rules: FootRules = FOOT_RULES, /** A second person's man, on the other team. */ readonly other?: Player) {
    this.team = footballTeam(teamId);
    this.raw = seed;
    this.seed = mixSeed(seed, `lot:${teamId}`);
    this.g = newFoot(first, rules);
    this.open();
    this.dice = makeRng(mixSeed(this.seed, "brain0"));
    // (The head keeps one set of dice for the game; these hand it the down's own.)
    this.brain = new FootBrain(this.team, new Proxy({} as Rng, { get: (_, k) => this.dice[k as keyof Rng] }));
    this.mates = crew("Mate", 5).slice(0, 4).map((p, i) => ({ ...p, n: MATES[i]![0], j: MATES[i]![1] }));
    // (The second receiver sits down for him.)
    const five = footballCrew(this.team, 5);
    this.mates1 = [five[0]!, five[1]!, five[2]!, five[4]!];
  }

  /** The game between downs, small and plain: the score and the spot, and what the computer's team remembers of what was called. */
  keep(): LotKept {
    return this.top ?? { team: this.team.id, seed: this.raw, g: structuredClone(this.g), o: [...this.brain.o], d: [...this.brain.d], opened: [...this.opened], rush: [...this.rush], seen: [[...this.seen[0]], [...this.seen[1]]], choosing: this.choosing, choosing1: this.choosing1, last: this.last };
  }
  /** A kept game, picked up at the top of the down it was kept at. */
  static from(k: LotKept, me?: Player, other?: Player): LotGame {
    const game = new LotGame(k.team, k.seed, me, k.g.poss, k.g.rules, other);
    Object.assign(game.g, structuredClone(k.g));
    // (A save from before the number for the ball in the air has none in its rules: it is 0, and the game says so from here on.)
    game.g.rules = { ...game.g.rules, air: airOf(k.g.rules) };
    for (const [key, v] of k.o) game.brain.o.set(key, [v[0], v[1]]);
    for (const [key, v] of k.d) game.brain.d.set(key, [v[0], v[1]]);
    [game.choosing, game.last, game.choosing1] = [k.choosing, k.last, !!k.choosing1];
    if (k.rush) [game.rush[0], game.rush[1]] = k.rush;
    if (k.seen) game.seen = [[...k.seen[0]], [...k.seen[1]]];
    game.opened = [!!k.opened?.[0], !!k.opened?.[1]];
    return game;
  }

  /** The first time a team starts from its own 6 in a game it starts six yards further out (the 12): a sack on the very first snap is not a safety. */
  private open() {
    const { g } = this;
    if (g.won !== null || g.tryFor || this.opened[g.poss] || g.yl !== LOT.start || g.down !== 1) return;
    this.opened[g.poss] = true;
    g.yl = LOT.start + FIRST_OUT;
  }

  get ours(): boolean {
    return this.g.poss === 0;
  }
  /** Yards to the line that matters now. */
  get need(): number {
    return toGo(this.g);
  }
  get over(): boolean {
    return this.g.won !== null;
  }
  /** The plays he may pick from (four big buttons, never a book). */
  get plays(): readonly ParkPlay[] {
    return PARK_PLAYS;
  }

  /** Line up the next down. With his team's ball `call` is his choice; with theirs it is left out. */
  start(call?: LotCall, call1?: LotCall): LotDown {
    const { g, mates, me } = this;
    // The second person plays this down if he is there now; if not, the other team is its own five and its own head, as always.
    const him = this.seat1 ? this.other : undefined;
    this.top = null;
    this.top = this.keep();
    this.dice = makeRng(mixSeed(this.seed, `brain${g.snaps}`));
    const theirs = g.poss === 1;
    // Fresh at the top of every down, from the seed and the count of snaps: a phone that takes the game over there plays the same down.
    const [calls, eyes]: [Rng, Rng] = [makeRng(mixSeed(this.seed, `calls${g.snaps}`)), makeRng(mixSeed(this.seed, `eyes${g.snaps}`))];
    const [thrower, snapper, a, b] = mates as [Player, Player, Player, Player];
    const play = theirs ? (him ? playOf(call1?.play ?? "cross") : this.brain.call(g)) : playOf(call?.play ?? "cross");
    // A pitch goes to the last man of the five, and that is always him: with a pitch nobody "throws".
    // Two people: whoever has the ball is always the receiver and the other one covers exactly him, every down. Nobody throws to a computer.
    const two = !!him;
    const mine = !two && !theirs && play.id !== "pitch" && (call?.mine ?? true);
    let look = theirs ? callLook(g, calls) : this.brain.cover(g);
    // A person who covers a man has a man: no zone on a down where he does.
    const covers = two || (theirs && !this.rush[0]);
    if (covers && look === "zone") look = "man";
    if (look === "blitz") g.blitzed = true;
    // The down wants its men in order (down.ts `lineupOf`): who throws, who snaps (and rushes on defense), then three more, the runner last.
    // (On defense the second of the five rushes and the third has their first receiver.)
    // (The last of the five on defense has the last of the five on offense: with two people that is the pair.)
    const us = theirs ? (two ? [thrower, snapper, a, b, me] : this.rush[0] ? [thrower, me, snapper, a, b] : [thrower, snapper, me, a, b]) : mine ? [me, snapper, thrower, a, b] : [thrower, snapper, a, b, me];
    const [t1, s1, a1, b1] = this.mates1 as [Player, Player, Player, Player];
    const mine1 = false;
    const them = !him ? footballLineup(this.team, g.rules.men) : lineupOf([t1, s1, a1, b1, him]);
    const lineups = [lineupOf(us), them] as const;
    // A person who is the receiver on a pass has his man to beat, one on one. (Never the pitch: he is handed that.)
    const meets = play.id === "pitch" ? null : !theirs && !mine ? ([me, 0] as const) : theirs && him && !mine1 ? ([him, 1] as const) : null;
    // And a person who covers a man has that man to stop, one on one (the corner's side of the same thing).
    const holds = covers ? (theirs ? me : him) : undefined;
    // (Person against person: until the engine's one-on-one takes a person at both ends, the two play it as plain cover.)
    const duel = two || !DUELS.on ? undefined : meets ? { me: meets[0].id, seen: this.seen[meets[1]] } : holds && play.id !== "pitch" ? { me: holds.id, seen: [], guard: true } : undefined;
    const down = new ParkDown({ off: lineups[theirs ? 1 : 0], def: lineups[theirs ? 0 : 1], play, look, men: g.rules.men, count: g.rules.count, los: g.yl, rng: makeRng(mixSeed(this.seed, `d${g.snaps}`)), heat: { o: g.heat[g.poss], d: g.heat[theirs ? 0 : 1] }, sits: sitsOn(g), easy: g.tryFor === 1, duel });
    const { sim } = down;
    // He throws: every receiver's cut is a window he has to hit, and the free man goes with his eyes (rebuild/play/duel-field.ts).
    // (Their corners have a way of their own, the same all game: it is said before the snap.)
    const way = CORNERS[this.team.id];
    if (mine && DUELS.on) sim.readBreaks({ base: CUTS, ...(way ? { habits: Object.fromEntries(sim.ents.filter((e) => e.side === "d").map((e) => [e.id, HABITS[way]])) } : {}) });
    const job: LotJob = theirs ? "def" : mine ? "qb" : "skill";
    // Whoever defends has one man of the five: a person his own (a corner, or the free man if he chose that), the computer's head the free man.
    const guard = theirs ? me : him;
    sim.control(guard && covers ? guard.id : sim.at("d", MEN[g.rules.men].d[0]!).id);
    const facing = (p: Player | undefined, j: LotJob | undefined): LotAgainst | undefined => {
      if (!p || !j || j === "qb") return undefined;
      const mine = sim.byId.get(p.id);
      // (In a zone nobody has him: it is the man standing nearest across from him, never the one who rushes.)
      const near = () => sim.ents.filter((x) => x.side === "d" && x !== down.rusher && mine).sort((x, y) => Math.hypot(x.x - mine!.x, x.y - mine!.y) - Math.hypot(y.x - mine!.x, y.y - mine!.y))[0];
      const foe = sim.oo?.me === p.id ? sim.byId.get(sim.oo.foe) : undefined;
      const e = foe ?? (j === "def" ? sim.byId.get(mine?.man ?? "") : (sim.ents.find((x) => x.side === "d" && x.man === p.id) ?? near()));
      return e ? { id: e.id, n: e.p.n, j: String(e.p.j), line: j === "def" ? receiverLine(e.p) : cornerLine(e.p) } : undefined;
    };
    const job1: LotJob | undefined = !him ? undefined : !theirs ? "def" : mine1 ? "qb" : "skill";
    // One man a side may have his own moves on (the engine's `own`): the one who defends, when both are people.
    if (job === "skill") sim.takeOff(me.id, 0);
    else if (job === "def" || !him) sim.own(me.id);
    if (job1 === "skill") sim.takeOff(him!.id, 0);
    else if (job1 === "def") sim.own(him!.id);
    this.passer = theirs && !him ? new FootPasser(this.brain.mind, this.brain.style, eyes, toGo(g), matters(g)) : null;
    this.free = theirs || him ? null : new FootFree(this.brain.mind, eyes);
    const [against, against1] = [facing(me, job), facing(him, job1)];
    const versus = against ? `${against.n} ${against.j}. ${against.line}` : "";
    const task = theirs ? (against ? `You have ${versus}` : look === "blitz" ? "You're coming. Go and get him." : "Guard the middle. After two lights, go and get him.") : against ? `${TASK[play.id]} On you: ${versus}` : mine ? (way && DUELS.on ? CORNER_SAYS[way] : `${play.name}. Find the open man.`) : TASK[play.id];
    const v1 = against1 ? `${against1.n} ${against1.j}. ${against1.line}` : "";
    const task1 = !job1 ? undefined : job1 === "def" ? (v1 ? `You have ${v1}` : "Cover your man.") : v1 ? `${TASK[play.id]} On you: ${v1}` : job1 === "qb" ? `${play.name}. Find the open man.` : TASK[play.id];
    const on = LOT_FOLLOW && !DUELS.on && !two && job === "skill" && play.id !== "pitch" ? sim.ents.find((e) => e.side === "d" && e.man === me.id) : undefined;
    const follow = on ? new Follower(on.id, me.id, on.p) : undefined;
    return (this.now = { down, job, theirs, play, look, task, task1, job1, against, against1, follow });
  }

  /** His five at the line while he chooses, for the picture only: nothing in the game moves or is used up. */
  peek(mine = true): ParkDown {
    const { g, mates, me } = this;
    const [thrower, snapper, a, b] = mates as [Player, Player, Player, Player];
    const down = new ParkDown({ off: lineupOf(mine ? [me, snapper, thrower, a, b] : [thrower, snapper, a, b, me]), def: footballLineup(this.team, g.rules.men), play: playOf("cross"), look: "man", men: g.rules.men, count: g.rules.count, los: g.yl, rng: makeRng(mixSeed(this.seed, `peek${g.snaps}`)), heat: { o: 0, d: 0 }, sits: 0 });
    down.sim.control(down.sim.at("d", MEN[g.rules.men].d[0]!).id);
    down.sim.own(me.id);
    return down;
  }

  /** One step of the down, where the screen would have stepped it: everybody he is not, then the down. */
  step() {
    const d = this.now;
    if (!d) return;
    const { sim } = d.down;
    if (sim.result) return;
    // The side with the ball, when a person is one of its five: the four with him are the computer's.
    const who = d.theirs ? (d.job1 ? this.other! : null) : this.me;
    const job = d.theirs ? d.job1 : d.job;
    this.passer?.step(d.down);
    this.free?.step(sim);
    if (who) {
      const his = sim.carrier()?.id === who.id && sim.ball.held === who.id;
      const caught = sim.phase === "run" && sim.o.play.kind !== "run" && !sim.scramble && sim.ball.held !== sim.qb.id;
      if (caught && !his) cpuCarry(sim);
      else if (sim.phase === "live" && job === "skill") deuceThrows(sim, sim.byId.get(who.id)!, this.arm, !d.job1);
      else if (sim.phase === "run" && !his) (sim.o.play.kind !== "pass" ? botStep(sim) : botRun(sim));
    }
    d.follow?.step(sim);
    d.down.step();
  }

  /** The down is over: write it into the game. */
  finish(): LotLine {
    const d = this.now!;
    const { g } = this;
    const { sim } = d.down;
    const r: PlayResult = sim.result ?? { kind: "away", yards: 0, air: 0, td: false, note: "" };
    const [o, df] = [g.poss, d.theirs ? 0 : 1] as [0 | 1, 0 | 1];
    [g.heat[o], g.heat[df]] = [Math.min(1, sim.heat.o), Math.min(1, sim.heat.d)];
    const got = ["run", "pass", "sack"].includes(r.kind) ? Math.min(20, r.yards) : r.kind === "int" ? -10 : 0;
    this.brain.saw(d.theirs, d.play.id, d.look, got);
    const was = { score: [...g.score], poss: g.poss, down: g.down, over: g.over, tryFor: g.tryFor };
    const k = sim.oo?.me === this.me.id ? 0 : sim.oo && sim.oo.me === this.other?.id ? 1 : -1;
    if (k >= 0 && sim.oo) this.seen[k as 0 | 1] = [...sim.oo.breaks.slice(0, 4), ...this.seen[k as 0 | 1]].slice(0, 8) as (-1 | 1)[];
    const td = applyFoot(g, r, d.down.threw);
    if (td && d.theirs && !d.job1) chooseTry(g, this.brain.tryFor(g, g.score[1] - g.score[0]));
    this.choosing = td && !d.theirs;
    this.choosing1 = td && d.theirs && !!d.job1;
    this.now = null;
    this.top = null;
    this.open();
    this.last1 = d.job1 ? lineOf(r, !d.theirs, was, g, 1) : null;
    return (this.last = lineOf(r, d.theirs, was, g));
  }
  /** After his team's touchdown: one or two, from where the rules say (TRY). */
  tryFor(n: 1 | 2) {
    if (!this.choosing && !this.choosing1) return;
    this.choosing = this.choosing1 = false;
    chooseTry(this.g, n);
  }
  /** Where they are, for the board: "2nd down · 9 to the middle". */
  where(): string {
    const { g } = this;
    if (this.choosing) return "Touchdown";
    if (g.tryFor) return `Try for ${g.tryFor} · from the ${LOT.goal - g.yl}`;
    return `${["1st", "2nd", "3rd", "4th"][g.down - 1] ?? "4th"} down · ${toGo(g)} to ${g.over ? "score" : "the middle"}`;
  }
}

/** Four men who are always there. */
const MATES: [string, string][] = [["Deuce", "2"], ["Brick", "55"], ["Wheels", "11"], ["Mitts", "80"]];
/** Somebody to be when he has no football player of his own: a little of everything. */
export function stand(): Player {
  const p = crew("You", 5)[3]!;
  return { ...p, id: "you", n: "You", j: standIn.num, a: { ...p.a, ths: 84, thm: 82, thd: 80, thp: 84, tup: 80, tor: 80, cth: 84, tak: 80, prf: 80, bli: 80 } } as Player;
}

function lineOf(r: PlayResult, theirs: boolean, was: { score: number[]; poss: 0 | 1; down: number; over: boolean; tryFor: number }, g: FootGame, k: 0 | 1 = 0): LotLine {
  // (`k`: whose side reads it. `theirs` is then already his: the ball was the other team's.)
  const us = g.score[k] - was.score[k]!, them = g.score[1 - k]! - was.score[1 - k]!;
  const yd = (n: number) => `${Math.abs(Math.round(n))} ${Math.abs(Math.round(n)) === 1 ? "yard" : "yards"}`;
  if (was.tryFor) return us || them ? { text: `Good. ${us || them} more.`, good: us > 0 } : { text: "No good.", good: theirs };
  if (us >= 6) return { text: theirs ? "Run all the way back. Touchdown." : "Touchdown.", good: true };
  if (them >= 6) return { text: theirs ? "Touchdown for them." : "Picked off and run back. Touchdown for them.", good: false };
  if (us === 2 || them === 2) return { text: us > 0 ? "Tackled behind their goal line. Two points for you." : "Tackled behind your goal line. Two points for them.", good: us > 0 };
  if (r.kind === "int") return { text: theirs ? "Picked off. Your ball." : "Picked off. Their ball.", good: theirs };
  if (r.kind === "fum") return { text: theirs ? "They dropped it. Your ball." : "You dropped it. Their ball.", good: theirs };
  const turned = g.poss !== was.poss;
  const first = !turned && !was.over && g.over;
  const what = r.kind === "sack" ? `Sacked, ${yd(r.yards)} back` : r.kind === "inc" && r.note === "Too early" ? "Too early" : r.kind === "inc" && r.by ? "Knocked away" : r.kind === "inc" || r.kind === "away" ? "Incomplete" : r.yards >= 0 ? `${yd(r.yards)}` : `${yd(r.yards)} back`;
  const then = first ? " Past the middle: four downs to score." : turned ? (theirs ? " Stopped them. Your ball." : " Out of downs. Their ball.") : "";
  const good = theirs ? turned || r.yards <= 2 : first || (!turned && r.yards >= 4);
  return { text: `${what}.${then}`, good };
}
