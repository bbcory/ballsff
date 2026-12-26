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
import { CALL_FOR } from "@/lib/rebuild/nba/play/ai";
import { cueFor, type Cue } from "@/lib/rebuild/nba/play/arcade";
import { HoopSim, IN, MOVES, type Ent, type MoveKind, type PPlayer, type SimOptions } from "@/lib/rebuild/nba/play/sim";
import type { Brain } from "./brain";
import { MATES, parkTeam, type ParkTeam } from "./teams";

export interface ParkSetup {
  seed: number;
  /** The three of the squad. */
  squad: PPlayer[];
  /** Which squad man each person plays: `[0]` one person, `[0, 1, 2]` three friends, `[]` to watch the computer play itself. */
  seats: number[];
  /** The computer team's id (teams.ts). */
  foe: string;
  to?: number;
  by?: number;
  ones?: boolean;
  /** Who has it first (left out: the seed decides). */
  first?: 0 | 1;
  /** How the squad's computer men think (left out: good teammates). */
  mates?: Brain;
  /** The arcade game's "knowing what is coming" rules for whoever defends in person. */
  read?: boolean;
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
  score: [number, number];
  /** Who has the ball: 0 the squad, 1 the computer. */
  off: 0 | 1;
  /** Which seats are people right now. */
  on: boolean[];
}

/** One recorded input: [step, seat, code, a, b]. Codes are the game's own (`IN`), and 20 = a seat is handed to the computer (a = 0) or back (1). */
export type ParkInput = [number, number, number, number, number];
export const SIT = 20;

/** The options of the game underneath. */
export function parkOptions(s: ParkSetup): SimOptions {
  const foe = parkTeam(s.foe);
  const ids = s.seats.map((k) => s.squad[k]!.id);
  const from = s.from;
  return {
    seed: from ? (s.seed ^ from.n) >>> 0 : s.seed,
    // (Carried on: the score and the ball. "left" is the clock that never runs out here.)
    ...(from ? { start: { q: 1, left: 36000, score: [from.score[0], from.score[1]] as [number, number], fouls: [0, 0] as [number, number], off: from.off, pf: [[], []] as [number[], number[]], energy: [[], []] as [number[], number[]] } } : {}),
    off: [],
    teams: [s.squad.slice(0, 3), foe.players],
    mode: "game",
    // (No clock: a "quarter" long enough that it never ends, and that nobody's legs go.)
    quarter: 600,
    human: [ids.length > 0, false],
    arcade: { plays: true, stunts: true, ...(s.read ? { read: true } : {}) },
    ...(ids.length ? { career: { team: 0 as const, id: ids[0]!, chem: 75, trust: 40, key: 0, par: Math.max(0, 6 * (1 - foe.brain.adapt * 1.1)) } } : {}),
    park: { to: s.to ?? 21, by: s.by ?? 2, ...(s.ones ? { ones: true } : {}), first: from ? from.off : (s.first ?? ((s.seed & 1) as 0 | 1)), brains: [s.mates ?? MATES, foe.brain], persons: ids },
  };
}

export class ParkGame {
  readonly sim: HoopSim;
  readonly foe: ParkTeam;
  readonly inputs: ParkInput[] = [];
  /** Each seat: the man it plays, whether a person is on it, and where its stick points. */
  private readonly seats: { id: string; on: boolean; x: number; y: number; called: number }[];
  private lead = 0;

  constructor(readonly setup: ParkSetup) {
    this.foe = parkTeam(setup.foe);
    this.sim = new HoopSim(parkOptions(setup));
    this.seats = setup.seats.map((k) => ({ id: setup.squad[k]!.id, on: true, x: 0, y: 0, called: -999 }));
    // Carried on from a save: the seats nobody was on are still the computer's. (Not inputs: they are part of the setup.)
    setup.from?.on.forEach((on, k) => {
      const s = this.seats[k];
      const me = this.manOf(k);
      if (on || !s || !me) return;
      s.on = false;
      this.sim.park!.people.delete(me.i);
    });
    if (this.seats.length && !this.seats.some((s) => s.on)) this.sim.seat(0, false);
    else if (this.seats.length && !this.seats[0]!.on) this.route1();
  }

  /** What a new host needs to carry this game on (`new ParkGame({ ...setup, from: save })`). Plain data, cheap, any time. */
  save(): ParkSave {
    return { v: 1, n: this.sim.n, score: [this.sim.score[0], this.sim.score[1]], off: this.sim.offTeam, on: this.seats.map((s) => s.on) };
  }
  /** A game carried on from a save, on any machine. */
  static load(setup: ParkSetup, save: ParkSave): ParkGame {
    return new ParkGame({ ...setup, from: save });
  }
  /** The first seat somebody is on gets the game's one-player controls. */
  private route1() {
    const k = this.seats.findIndex((s) => s.on);
    if (k >= 0) this.lead0(k);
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
    return s ? (this.sim.ents.find((e) => e.team === 0 && e.pl.id === s.id) ?? null) : null;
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
    if (code === SIT) {
      s.on = a === 1;
      const me = this.manOf(seat);
      if (me) (s.on ? p.people.add(me.i) : (p.people.delete(me.i), p.sticks.delete(me.i)));
      const any = this.seats.some((x) => x.on);
      sim.seat(0, any);
      if (any && !this.seats[this.lead]?.on) this.lead = -1;
      this.route();
      return;
    }
    if (!s.on) return;
    // The ball is being checked: any button is "get on with it" and nothing else. (The stick is kept, for when it is live.)
    if (p.check && code !== IN.stick) {
      if (code !== IN.seen && code !== IN.shootUp) p.check.skip = true;
      return;
    }
    if (code === IN.stick) {
      [s.x, s.y] = [a / 127, b / 127];
      if (seat === this.lead) sim.stick(0, s.x, s.y);
      else {
        const me = this.manOf(seat);
        if (me) p.sticks.set(me.i, [s.x, s.y]);
      }
      return;
    }
    // A button: his seat has the game's one-player controls for it.
    if (code === IN.call && a === 0) s.called = sim.n;
    this.lead0(seat);
    if (code === IN.shootDown) sim.shootDown(0);
    else if (code === IN.shootUp) sim.shootUp(0, a);
    else if (code === IN.pass) sim.pass(0, a);
    else if (code === IN.move) sim.dribble(0, MOVES[a - 1], b);
    else if (code === IN.contest) sim.contest(0);
    else if (code === IN.steal) sim.steal(0);
    else if (code === IN.swap) sim.swap(0);
    else if (code === IN.call) sim.call(0, a);
    else if (code === IN.seen) sim.seen(0, a);
  }

  /** One step of the game. */
  step() {
    this.route();
    this.sim.step();
  }

  /** Who is the lead right now: the seat on the ball, or guarding it, or who called for it; otherwise whoever it was. */
  private route() {
    const sim = this.sim;
    if (this.seats.length < 2) return;
    const h = sim.handler();
    let want = -1;
    this.seats.forEach((s, k) => {
      if (!s.on || want >= 0) return;
      const me = this.manOf(k);
      if (me && h && (h === me || h.man === me.i)) want = k;
    });
    if (want < 0 && h && h.side === 0) {
      // A teammate has it: whoever asked for it last is the one it is looking for.
      let at = sim.n - CALL_FOR;
      this.seats.forEach((s, k) => {
        if (s.on && s.called > at) [at, want] = [s.called, k];
      });
    }
    if (want < 0) want = this.seats[this.lead]?.on ? this.lead : this.seats.findIndex((s) => s.on);
    if (want >= 0) this.lead0(want);
  }
  /** The finished (or unfinished) game's box score, as plain data. */
  final() {
    return this.sim.final();
  }

  /** Hand the game's one-player controls to this seat. */
  private lead0(seat: number) {
    const sim = this.sim;
    const s = this.seats[seat];
    if (!s || !s.on || !sim.career || (seat === this.lead && sim.career.id === s.id)) return;
    const p = sim.park!;
    const old = this.seats[this.lead];
    const was = old ? this.manOf(this.lead) : null;
    if (old && was && old.on) p.sticks.set(was.i, [old.x, old.y]);
    this.lead = seat;
    sim.career.id = s.id;
    const me = this.manOf(seat);
    if (me) p.sticks.delete(me.i);
    // (What the last lead asked his teammates for was his, not this man's.)
    if (sim.n - s.called >= CALL_FOR) sim.asked.ball = -999;
    sim.asked.screen = sim.asked.pick = -999;
    sim.stick(0, s.x, s.y);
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
