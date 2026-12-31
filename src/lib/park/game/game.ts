/**
 * Park · one game of the squad mode: a squad of three, any of them people, against one of the computer's teams.
 *
 * Pure and seeded, like the game underneath: the same setup and the same inputs give the same game step for step, on any
 * machine. People are SEATS: seat k plays one man of the squad for the whole game and nobody else; men without a seat
 * are the computer's. Every input names its seat. Nothing here knows about phones, networks or accounts.
 *
 * The game underneath (HoopSim) knows one person a team. So one seat at a time is the "lead": the man on the ball, or
 * guarding it, or whoever pressed last. He plays through the game's own one-player controls, with every wind-up to read.
 * The other seats' men are steered from their sticks, and a button makes its seat the lead for that press.
 */
import type { Habit } from "./stand";
import { CALL_FOR } from "@/lib/rebuild/nba/play/ai";
import { cueFor, type Cue } from "@/lib/rebuild/nba/play/arcade";
import { HoopSim, IN, MOVES, type Ent, type MoveKind, type PPlayer, type SimOptions } from "@/lib/rebuild/nba/play/sim";
import type { Brain } from "./brain";
import { parkWinner } from "./rules";
import { MATES, parkTeam, type ParkTeam } from "./teams";

export interface ParkSetup {
  seed: number;
  /** The three of the squad. */
  squad: PPlayer[];
  /** Which squad man each person plays: `[0]` one person, `[0, 1, 2]` three friends, `[]` to watch the computer play itself. */
  seats: number[];
  /** The computer team's id (teams.ts). */
  foe: string;
  /** Two or more phones that all play by the new passing rule (net/room.ts). */
  pass?: 1;
  to?: number;
  by?: number;
  ones?: boolean;
  /** One on one (rules.ts `run`): no checks; who has the ball after a basket. */
  run?: "loser" | "winner";
  /** One on one: the one thing the away man always does (stand.ts). */
  habit?: Habit;
  /** The rules from before Cory's court rules (rules.ts `court`): games with friends. */
  old?: boolean;
  /** The first game he ever plays here: a wide gold on his shot bar until he has made a basket (rules.ts). Only the door sets it. */
  wide?: boolean;
  /** One on one: after this many steps the next basket wins (rules.ts). */
  last?: number;
  /** Who has it first (left out: the seed decides). */
  first?: 0 | 1;
  /** How the squad's computer men think (left out: good teammates). */
  mates?: Brain;
  /** The arcade game's "knowing what is coming" rules for whoever defends in person. */
  read?: boolean;
  /** Park's button on B: the man on the ball slides with him and cuts him off (ahead.ts). Left out: as it always was. */
  ahead?: boolean;
  /**
   * People on the other team too: its three men, and which of them people play (seats 3, 4 and 5, in that order). Left out,
   * the other team is the computer's team `foe`. (With it, `foe` only names the look, and both teams' computer men think alike.)
   */
  away?: { squad: PPlayer[]; seats: number[] };
  /** How that team's computer men think (left out: as the squad's do). */
  awayBrain?: Brain;
  /** How many games in a row his team had won before this one (sim.park.wins: for the drawing only, no rule reads it). */
  wins?: number;
  /** The Old Gym: five on five on the whole floor against these five. (`squad` is then five, and `foe` only names the game.) */
  gym?: { them: PPlayer[] };
  /** A game carried on from a save (another phone has taken over running it). */
  from?: ParkSave;
}

/**
 * What a game is carried on from: plain data, a few hundred bytes. The score, who has the ball and which seats are people come
 * back exactly; the play itself starts again with a check at the top, from a seed of its own. (The game underneath can't be
 * written out whole yet, and a replay is only exact on the machine that played it.) Box scores, HEAT and what the teams have
 * learned about each other start again.
 */
export interface ParkSave {
  v: 1;
  /** Steps played when it was taken. */
  n: number;
  /** Steps played before that, if this game had itself been carried on (one on one: what `last` counts from). */
  ago?: number;
  score: [number, number];
  /** Who has the ball: 0 the squad, 1 the computer. */
  off: 0 | 1;
  /** How often each man has been given the ball at a check (man, times), so the people's turns go on where they were. Older saves have none. */
  tops?: [number, number][];
  /** Which seats are people right now. */
  on: boolean[];
  /** Passes by hand go to the man pointed at (arcade.ts `aim`). A game kept from before that has none and goes on without. */
  aim?: 1;
}

/** A new game has the newer rules; a carried-on one has what it was begun with. */
const aims = (s: ParkSetup): boolean => !s.from || s.from.aim === 1;

/** One recorded input: [step, seat, code, a, b]. Codes are the game's own (`IN`), and 20 = a seat is handed to the computer (a = 0) or back (1). */
export type ParkInput = [number, number, number, number, number];
export const SIT = 20;
/** 21 = how they guard from here on: `a` 1 = B, 0 = A (`ParkSetup.ahead`). */
export const GUARD = 21;
/** The first seat of the other team. */
export const AWAY = 3;

/**
 * The Old Gym's game underneath: five on five on the whole floor, the arcade game that never stops, to 21. `squad` is the five
 * (the person's man among them) and `gym.them` the five they play.
 */
export function gymOptions(s: ParkSetup): SimOptions {
  const ids = s.seats.map((k) => s.squad[k]!.id);
  const from = s.from;
  return {
    seed: from ? (s.seed ^ from.n) >>> 0 : s.seed,
    // (Carried on, gym-kept.ts: the score and the ball.)
    ...(from ? { start: { q: 1, left: 36000, score: [from.score[0], from.score[1]] as [number, number], fouls: [0, 0] as [number, number], off: from.off, pf: [[], []] as [number[], number[]], energy: [[], []] as [number[], number[]] } } : {}),
    off: [],
    teams: [s.squad.slice(0, 5), s.gym!.them.slice(0, 5)],
    mode: "game",
    quarter: 600,
    human: [ids.length > 0, false],
    ...(s.pass ? { passAim: true } : {}),
    arcade: { flow: true, plays: true, stunts: true, ...(s.read ? { read: true } : {}), ...(aims(s) && ids.length === 1 ? { aim: true } : {}) },
    ...(ids.length ? { career: { team: 0 as const, id: ids[0]!, chem: 75, trust: 40, key: 0, par: 6 } } : {}),
    park: { full: true, to: s.to ?? 21, by: s.by ?? 2, ...(s.ones ? { ones: true } : {}), brains: [s.mates ?? MATES, s.mates ?? MATES], persons: ids, ...(s.wins && s.wins > 0 ? { wins: s.wins } : {}) },
  };
}

/** The options of the game underneath. */
export function parkOptions(s: ParkSetup): SimOptions {
  const foe = parkTeam(s.foe);
  const ids = s.seats.map((k) => s.squad[k]!.id);
  const ids1 = s.away ? s.away.seats.map((k) => s.away!.squad[k]!.id) : [];
  const from = s.from;
  return {
    seed: from ? (s.seed ^ from.n) >>> 0 : s.seed,
    // (Carried on: the score and the ball. "left" is the clock that never runs out here.)
    ...(from ? { start: { q: 1, left: 36000, score: [from.score[0], from.score[1]] as [number, number], fouls: [0, 0] as [number, number], off: from.off, pf: [[], []] as [number[], number[]], energy: [[], []] as [number[], number[]] } } : {}),
    off: [],
    teams: [s.squad.slice(0, 3), s.away ? s.away.squad.slice(0, 3) : foe.players],
    mode: "game",
    // (No clock: a "quarter" long enough that it never ends, and that nobody's legs go.)
    quarter: 600,
    human: [ids.length > 0, ids1.length > 0],
    ...(s.pass ? { passAim: true } : {}),
    arcade: { plays: true, stunts: true, ...(s.read ? { read: true } : {}), ...(s.ahead ? { ahead: true } : {}), ...(aims(s) && ids.length === 1 && !ids1.length ? { aim: true } : {}) },
    ...(ids.length || ids1.length ? { career: { team: 0 as const, id: ids[0] ?? s.squad[0]!.id, chem: 75, trust: 40, key: 0, par: Math.max(0, 6 * (1 - foe.brain.adapt * 1.1)) } } : {}),
    park: { to: s.to ?? 21, by: s.by ?? 2, ...(s.ones ? { ones: true } : {}), ...(s.run ? { run: s.run } : {}), ...(s.habit ? { habit: s.habit } : {}), ...(s.wide ? { wide: true } : {}), ...(s.old ? {} : { court: true }), ...(s.last ? { last: s.last, ago: from ? from.n + (from.ago ?? 0) : 0 } : {}), first: from ? from.off : (s.first ?? ((s.seed & 1) as 0 | 1)), ...(from?.tops ? { tops: from.tops } : {}), brains: [s.mates ?? MATES, s.away ? (s.awayBrain ?? s.mates ?? MATES) : foe.brain], persons: ids, ...(ids1.length ? { persons1: ids1 } : {}), ...(s.wins && s.wins > 0 ? { wins: s.wins } : {}) },
  };
}

export class ParkGame {
  readonly sim: HoopSim;
  readonly foe: ParkTeam;
  readonly inputs: ParkInput[] = [];
  /** Each seat: its team and the man it plays, whether a person is on it, and where its stick points. Seats 0 to 2 are the squad's, 3 to 5 the other team's; a seat nobody has is null. */
  private readonly seats: ({ team: 0 | 1; id: string; on: boolean; x: number; y: number; called: number } | null)[];
  /** The seat that has each team's buttons. */
  private readonly lead: [number, number] = [0, AWAY];

  constructor(readonly setup: ParkSetup) {
    this.foe = parkTeam(setup.foe);
    this.sim = new HoopSim(setup.gym ? gymOptions(setup) : parkOptions(setup));
    // Carried on from a save of a game that was already won: it is still won, with that score. (A new host taking over right
    // on the last basket used to play on until somebody scored again.)
    const won = setup.from ? parkWinner(setup.from.score, this.sim.park!.rules) : -1;
    if (won >= 0) {
      this.sim.park!.winner = won;
      this.sim.phase = "final";
      this.sim.events.push({ k: "final", n: this.sim.n });
    }
    this.seats = setup.seats.map((k) => ({ team: 0 as const, id: setup.squad[k]!.id, on: true, x: 0, y: 0, called: -999 }));
    if (setup.away?.seats.length) {
      while (this.seats.length < AWAY) this.seats.push(null);
      for (const k of setup.away.seats) this.seats.push({ team: 1, id: setup.away.squad[k]!.id, on: true, x: 0, y: 0, called: -999 });
      this.sim.park!.lead1 = this.seats[AWAY]!.id;
    }
    // Carried on from a save: the seats nobody was on are still the computer's. (Not inputs: they are part of the setup.)
    setup.from?.on.forEach((on, k) => {
      const s = this.seats[k];
      const me = this.manOf(k);
      if (on || !s || !me) return;
      s.on = false;
      this.sim.park!.people.delete(me.i);
    });
    for (const t of [0, 1] as const) {
      const mine = this.of(t);
      if (!mine.length) continue;
      if (!mine.some((k) => this.seats[k]!.on)) this.sim.seat(t, false);
      else if (!this.seats[mine[0]!]!.on) this.route1(t);
    }
  }
  /** The seats of one team. */
  private of(team: 0 | 1): number[] {
    const ks: number[] = [];
    this.seats.forEach((s, k) => {
      if (s && s.team === team) ks.push(k);
    });
    return ks;
  }

  /** The seats calling for the ball right now: a person off the ball whose team has it, who asked a moment ago. For the others' screens. */
  calling(): number[] {
    const sim = this.sim;
    const h = sim.handler();
    if (!h || sim.phase !== "live") return [];
    return this.seats.flatMap((s, k) => {
      if (!s?.on || sim.n - s.called >= CALL_FOR) return [];
      const me = this.manOf(k);
      return me && me.team === h.team && me !== h ? [k] : [];
    });
  }

  /** What a new host needs to carry this game on (`new ParkGame({ ...setup, from: save })`). Plain data, cheap, any time. */
  save(): ParkSave {
    const ago = this.sim.park!.rules.ago;
    return { v: 1, n: this.sim.n, ...(ago ? { ago } : {}), score: [this.sim.score[0], this.sim.score[1]], off: this.sim.offTeam, tops: [...this.sim.park!.tops], on: this.seats.map((s) => !!s && s.on), ...(aims(this.setup) ? { aim: 1 as const } : {}) };
  }
  /** A game carried on from a save, on any machine. */
  static load(setup: ParkSetup, save: ParkSave): ParkGame {
    return new ParkGame({ ...setup, from: save });
  }
  /** The first seat of this team somebody is on gets its buttons. */
  private route1(team: 0 | 1) {
    const k = this.of(team).find((x) => this.seats[x]!.on);
    if (k !== undefined) this.lead0(k);
  }

  /** His gold is still wide: he hasn't made a basket yet. */
  get wide(): boolean {
    return this.sim.park!.wide > 0;
  }
  /** One on one: it has gone on long enough, and the next basket wins. (The event `sudden` is there once, as it begins.) */
  get sudden(): boolean {
    return this.sim.park!.sudden;
  }
  get over(): boolean {
    return this.sim.phase === "final";
  }
  /** 0 = the squad won, 1 = the computer, −1 = still playing. */
  get winner(): -1 | 0 | 1 {
    return this.sim.park!.winner;
  }
  /** The man a seat plays. */
  manOf(seat: number): Ent | null {
    const s = this.seats[seat];
    return s ? (this.sim.ents.find((e) => e.team === s.team && e.pl.id === s.id) ?? null) : null;
  }
  /** What his two defense buttons should show right now. */
  cue(seat: number): Cue | null {
    const me = this.manOf(seat);
    return me ? cueFor(this.sim, me) : null;
  }
  /** Has this seat's man the ball, and may his team score yet? */
  has(seat: number): boolean {
    const me = this.manOf(seat);
    return !!me && this.sim.ball.state === "held" && this.sim.ball.holder === me.i;
  }
  get cleared(): boolean {
    return this.sim.park!.clear;
  }
  /** The ball is being checked at the top after a basket: nothing to press but "get on with it". */
  get checking(): boolean {
    return this.sim.park!.check !== null;
  }

  // ── inputs, by seat ───────────────────────────────────────────────────────

  stick(seat: number, dx: number, dy: number) {
    const m = Math.hypot(dx, dy);
    const k = m > 1 ? 1 / m : 1;
    const [a, b] = [Math.round(dx * k * 127), Math.round(dy * k * 127)];
    const s = this.seats[seat];
    if (!s || (Math.round(s.x * 127) === a && Math.round(s.y * 127) === b)) return;
    this.apply([this.sim.n, seat, IN.stick, a, b]);
  }
  shootDown(seat: number) {
    this.apply([this.sim.n, seat, IN.shootDown, 0, 0]);
  }
  shootUp(seat: number, at = 0) {
    this.apply([this.sim.n, seat, IN.shootUp, at, 0]);
  }
  pass(seat: number, to = -1) {
    this.apply([this.sim.n, seat, IN.pass, to, 0]);
  }
  dribble(seat: number, kind?: MoveKind, lr = 0) {
    this.apply([this.sim.n, seat, IN.move, kind ? MOVES.indexOf(kind) + 1 : 0, Math.sign(lr)]);
  }
  contest(seat: number) {
    this.apply([this.sim.n, seat, IN.contest, 0, 0]);
  }
  steal(seat: number) {
    this.apply([this.sim.n, seat, IN.steal, 0, 0]);
  }
  /** Leave his man and take the one with the ball. */
  swap(seat: number) {
    this.apply([this.sim.n, seat, IN.swap, 0, 0]);
  }
  /** Off the ball: 0 call for it, 1 ask for a screen, 2 go and set one, 3 cut. */
  call(seat: number, what: number) {
    this.apply([this.sim.n, seat, IN.call, what, 0]);
  }
  /** The presses that follow on this step were made this many steps ago, on what that phone was showing. */
  seen(seat: number, late: number) {
    if (late > 0) this.apply([this.sim.n, seat, IN.seen, Math.round(late), 0]);
  }
  /** A person leaves his seat (the computer plays his man) or comes back. */
  sit(seat: number, person: boolean) {
    const s = this.seats[seat];
    if (s && s.on !== person) this.apply([this.sim.n, seat, SIT, person ? 1 : 0, 0]);
  }

  /** The button in the corner: how they guard, A (false) or B (true). For both teams, from the next step on, and part of the recording. */
  guard(ahead: boolean) {
    if (!!this.sim.arc?.rules.ahead !== ahead) this.apply([this.sim.n, this.setup.seats.length ? 0 : -1, GUARD, ahead ? 1 : 0, 0]);
  }

  /** One button as it comes off the wire: `[code, a, b]` (the game's own codes), seen `late` steps ago on that phone. */
  press(seat: number, [code, a, b]: readonly [number, number, number], late = 0) {
    this.seen(seat, late);
    this.apply([this.sim.n, seat, code, a, b]);
  }
  /** The same as `sit`, under the name the link uses. */
  seat(seat: number, person: boolean) {
    this.sit(seat, person);
  }

  /** One input, live or replayed. */
  apply(inp: ParkInput) {
    const [, seat, code, a, b] = inp;
    const s = this.seats[seat];
    const sim = this.sim;
    if (!s || sim.phase === "final") return;
    this.inputs.push(inp);
    const p = sim.park!;
    const t = s.team;
    if (code === GUARD) {
      sim.arc!.rules.ahead = a === 1;
      return;
    }
    if (code === SIT) {
      s.on = a === 1;
      const me = this.manOf(seat);
      if (me) (s.on ? p.people.add(me.i) : (p.people.delete(me.i), p.sticks.delete(me.i)));
      const any = this.of(t).some((k) => this.seats[k]!.on);
      sim.seat(t, any);
      if (any && !this.seats[this.lead[t]]?.on) this.lead[t] = -1;
      this.route();
      return;
    }
    if (!s.on) return;
    // The ball is being checked: any button is "get on with it" and nothing else. (The stick is kept, for when it is live.)
    if (p.check && code !== IN.stick) {
      if (code !== IN.seen && code !== IN.shootUp) (p.check.skip = true), (p.check.tapped ??= p.check.t);
      return;
    }
    if (code === IN.stick) {
      [s.x, s.y] = [a / 127, b / 127];
      if (seat === this.lead[t]) sim.stick(t, s.x, s.y);
      else {
        const me = this.manOf(seat);
        if (me) p.sticks.set(me.i, [s.x, s.y]);
      }
      return;
    }
    // A button: his seat has the game's one-player controls for it.
    if (code === IN.call && a === 0) s.called = sim.n;
    this.lead0(seat);
    if (code === IN.shootDown) sim.shootDown(t);
    else if (code === IN.shootUp) sim.shootUp(t, a);
    else if (code === IN.pass) sim.pass(t, a);
    else if (code === IN.move) sim.dribble(t, MOVES[a - 1], b);
    else if (code === IN.contest) sim.contest(t);
    else if (code === IN.steal) sim.steal(t);
    else if (code === IN.swap) sim.swap(t);
    else if (code === IN.call) sim.call(t, a);
    else if (code === IN.seen) sim.seen(t, a);
  }

  /** One step of the game. */
  step() {
    this.route();
    this.sim.step();
  }

  /** Who is each team's lead right now: the seat on the ball, or guarding it, or who called for it; otherwise whoever it was. */
  private route() {
    const sim = this.sim;
    const h = sim.handler();
    for (const t of [0, 1] as const) {
      const mine = this.of(t);
      if (mine.length < 2) continue;
      let want = -1;
      for (const k of mine) {
        if (!this.seats[k]!.on || want >= 0) continue;
        const me = this.manOf(k);
        if (me && h && (h === me || h.man === me.i)) want = k;
      }
      if (want < 0 && h && h.side === 0) {
        // A teammate has it: whoever asked for it last is the one it is looking for.
        let at = sim.n - CALL_FOR;
        for (const k of mine) {
          const s = this.seats[k]!;
          if (s.on && s.called > at) [at, want] = [s.called, k];
        }
      }
      if (want < 0) want = this.seats[this.lead[t]]?.on ? this.lead[t] : (mine.find((k) => this.seats[k]!.on) ?? -1);
      if (want >= 0) this.lead0(want);
    }
  }
  /** The finished (or unfinished) game's box score, as plain data. */
  final() {
    return this.sim.final();
  }

  /** Hand his team's buttons to this seat. */
  private lead0(seat: number) {
    const sim = this.sim;
    const s = this.seats[seat];
    if (!s || !s.on || !sim.career) return;
    const p = sim.park!;
    const t = s.team;
    if (seat === this.lead[t] && (t === 0 ? sim.career.id : p.lead1) === s.id) return;
    const old = this.seats[this.lead[t]];
    const was = old ? this.manOf(this.lead[t]) : null;
    if (old && was && old.on) p.sticks.set(was.i, [old.x, old.y]);
    this.lead[t] = seat;
    if (t === 0) sim.career.id = s.id;
    else p.lead1 = s.id;
    const me = this.manOf(seat);
    if (me) p.sticks.delete(me.i);
    // (What the last lead asked his teammates for was his, not this man's.)
    if (sim.n - s.called >= CALL_FOR) sim.asked.ball = -999;
    sim.asked.screen = sim.asked.pick = -999;
    sim.stick(t, s.x, s.y);
  }

  /** Play a recorded game again from the start: the same game, step for step. */
  static replay(setup: ParkSetup, inputs: readonly ParkInput[], steps: number): ParkGame {
    const g = new ParkGame(setup);
    let k = 0;
    for (let n = 0; n < steps; n++) {
      while (k < inputs.length && inputs[k]![0] === n) g.apply(inputs[k++]!);
      g.step();
    }
    return g;
  }
}
