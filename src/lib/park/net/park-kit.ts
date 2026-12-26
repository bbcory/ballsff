/**
 * Park online: the squad game (lib/park/game: three friends against one of the computer's teams) as the link sees it.
 * The game knows nothing about phones; this file is the only place the two meet.
 *
 * The picture is today's far-phone picture of the game underneath (net.ts), plus what only the park has: each seat's
 * own light and whether the ball has been taken back. A save is the park game's own: the score, who has the ball and
 * which seats are people. Loading it costs the possession, never the score.
 */
import type { Cue } from "@/lib/rebuild/nba/play/arcade";
import { GuestLink, HostLink, type Snap } from "@/lib/rebuild/nba/play/net";
import { IN, topOf, type Ent, type Ev, type HoopSim } from "@/lib/rebuild/nba/play/sim";
import { AWAY, ParkGame, type ParkSave, type ParkSetup } from "@/lib/park/game/game";
import type { LinkCopy, LinkGame, LinkKit, Press } from "./types";

export interface SquadPicture {
  s: Snap;
  /** Each seat's light. */
  q: (Cue | null)[];
  /** The ball has been taken back past the arc. */
  c: boolean;
  /** Who won, once it is over. */
  w: -1 | 0 | 1;
  /** The ball is being checked at the top (after a basket): nobody's buttons or sticks play until it is live. */
  k?: 1;
  /** Who is calling for the ball, one bit a seat. Left out when nobody is. */
  a?: number;
  /**
   * Only once the game is over: each seat's numbers for the card after it (points, rebounds, assists, steals, blocks,
   * threes), null where nobody sat. They count from when this phone began running the game: the small save a new
   * host starts from carries the score, not who scored it.
   */
  x?: (number[] | null)[];
}
interface SquadSave {
  p: ParkSave;
  over: boolean;
  w: -1 | 0 | 1;
}

/** How far ahead a phone draws its own man: never more than `most` seconds of running, and `part` of his top speed. */
export const LEAD = { most: 0.25, part: 0.85 };

const BUTTONS = new Set<number>([
  IN.shootDown,
  IN.shootUp,
  IN.pass,
  IN.move,
  IN.contest,
  IN.steal,
  IN.swap,
  IN.call,
]);

export class SquadGame implements LinkGame {
  readonly g: ParkGame;
  private readonly link: HostLink;
  private readonly eye: HostLink;
  private readonly done: SquadSave | null;
  private phase = "";
  private checked = false;
  private asked = 0;
  private off = -1;
  private lit = "";
  private at = -99;

  constructor(
    readonly setup: ParkSetup,
    save: SquadSave | null,
  ) {
    this.g = save ? ParkGame.load(setup, save.p) : new ParkGame(setup);
    this.link = new HostLink(this.g.sim, 0, 7);
    this.eye = new HostLink(this.g.sim, 0, 7);
    this.done = save?.over ? save : null;
  }
  get n() {
    return this.g.sim.n;
  }
  get events(): readonly Ev[] {
    return this.g.sim.events;
  }
  over() {
    return this.done !== null || this.g.over;
  }
  score(): [number, number] {
    return this.done ? this.done.p.score : [this.g.sim.score[0], this.g.sim.score[1]];
  }
  step() {
    if (!this.over()) this.g.step();
  }
  stick(seat: number, dx: number, dy: number) {
    if (!this.over()) this.g.stick(seat, dx, dy);
  }
  press(seat: number, p: Press, late: number) {
    if (this.over() || !BUTTONS.has(p[0]) || !Number.isInteger(p[1]) || !Number.isInteger(p[2]))
      return;
    this.g.press(seat, p, late);
  }
  seat(seat: number, person: boolean) {
    if (!this.over()) this.g.seat(seat, person);
  }
  /** How many seats there are to light: the squad's, and with people on both teams the other team's (seats 3 to 5) too. */
  private get seats(): number {
    const away = this.setup.away?.seats.length ?? 0;
    return away ? AWAY + away : this.setup.seats.length;
  }
  private lights(): (Cue | null)[] {
    return Array.from({ length: this.seats }, (_, k) => this.g.cue(k));
  }
  urgent() {
    const sim = this.g.sim;
    const lit = this.lights()
      .map((c) => (c?.act ? `${c.id}${c.steal}${c.big}` : ""))
      .join("|");
    // (A check starting or ending is told at once: it is when the buttons change.)
    const go =
      this.g.checking !== this.checked ||
      // (A call for the ball is told at once too: the passer has a moment to see it.)
      (this.asks() & ~this.asked) !== 0 ||
      sim.phase !== this.phase ||
      sim.offTeam !== this.off ||
      (lit.length > this.seats - 1 && lit !== this.lit && sim.n - this.at >= 3);
    if (go) this.lit = lit;
    return go;
  }
  calm() {
    return this.g.sim.phase !== "live";
  }
  /** Each seat's numbers, as the card after the game shows them. */
  stats(): (number[] | null)[] {
    return Array.from({ length: this.seats }, (_, k) => {
      const m = this.g.manOf(k);
      return m ? [m.st.pts, m.st.orb + m.st.drb, m.st.ast, m.st.stl, m.st.blk, m.st.tpm] : null;
    });
  }
  private asks(): number {
    return this.g.calling().reduce((b, k) => b | (1 << k), 0);
  }
  private extra() {
    return {
      q: this.lights(),
      c: this.g.cleared,
      w: this.done ? this.done.w : this.g.winner,
      ...(this.g.checking ? { k: 1 as const } : {}),
      ...(this.asks() ? { a: this.asks() } : {}),
      ...(this.over() ? { x: this.stats() } : {}),
    };
  }
  picture(): SquadPicture {
    const sim = this.g.sim;
    this.checked = this.g.checking;
    this.asked = this.asks();
    this.phase = sim.phase;
    this.off = sim.offTeam;
    this.at = sim.n;
    return { s: { ...this.link.snap(), ev: [] }, ...this.extra() };
  }
  look(): SquadPicture {
    return { s: { ...this.eye.snap(), ev: [] }, ...this.extra() };
  }
  save(): SquadSave {
    return this.done ?? { p: this.g.save(), over: this.g.over, w: this.g.winner };
  }
}

export class SquadCopy implements LinkCopy {
  /** A game of the same setup that never steps: its floor is written over by pictures. */
  readonly view: ParkGame;
  readonly sim: HoopSim;
  link: GuestLink;
  winner: -1 | 0 | 1 = -1;
  /** The ball is being checked at the top. */
  checking = false;
  private asking = 0;
  /** Each seat's numbers once the game is over (from the phone that ran it); empty before. */
  stats: (number[] | null)[] = [];
  /**
   * This phone's own man is drawn ahead of the host's picture by where its own stick is taking him, so he answers
   * the thumb at once. `lead` 0 turns it off (he then waits for the picture like everybody else).
   */
  lead = LEAD.most;
  private want: [number, number] = [0, 0];
  private off: [number, number] = [0, 0];
  private ball: [number, number] = [0, 0];
  private trip = 0.2;

  constructor(
    readonly setup: ParkSetup,
    readonly seat: number,
  ) {
    this.view = new ParkGame(setup);
    this.sim = this.view.sim;
    // On this phone the game's one player is always this seat's own man.
    // (A seat of the other team, 3 to 5, is found by its own man in `apply`: the game's one player is a squad man.)
    const mine = seat < AWAY ? setup.squad[setup.seats[seat] ?? -1] : undefined;
    if (this.sim.career && mine) this.sim.career.id = mine.id;
    this.link = new GuestLink(this.sim, 0);
  }
  /** This seat's man. */
  man(): Ent | null {
    return this.view.manOf(this.seat);
  }
  apply(picture: unknown) {
    const p = picture as SquadPicture;
    if (this.link.apply(p.s)) this.ball = [0, 0];
    // On this phone "the man in hand" is always this seat's own, whoever the host's game has in hand.
    const me = this.man();
    if (me) this.sim.ctrl[0] = this.sim.ctrl[1] = me.i;
    if (this.sim.arc) this.sim.arc.remote = p.q[this.seat] ?? null;
    if (this.sim.park) this.sim.park.clear = p.c;
    this.winner = p.w;
    this.checking = p.k === 1;
    this.asking = typeof p.a === "number" ? p.a : 0;
    if (Array.isArray(p.x)) this.stats = p.x;
    // The game's own note of who called (rules.ts `calls`), kept the same here: what the game screen lights a caller from.
    const calls = this.sim.park?.calls;
    // (The step is the one this phone first saw him calling at, so the screen's short sound comes once a call, not
    // once a picture.)
    if (calls) {
      const was = new Map(calls);
      calls.clear();
      for (const k of this.calling()) {
        const m = this.view.manOf(k);
        if (m) calls.set(m.i, was.get(m.i) ?? this.sim.n);
      }
    }
  }
  /** The seats calling for the ball right now (as the host's game says). */
  calling(): number[] {
    return [0, 1, 2, 3, 4, 5].filter((k) => this.asking & (1 << k));
  }
  steer(dx: number, dy: number) {
    this.want = [dx, dy];
  }
  lag(ms: number) {
    this.trip = Math.max(0.05, Math.min(0.5, ms / 1000));
  }
  ease(dt: number) {
    const sim = this.sim;
    const me = this.man();
    if (me) [me.x, me.y] = [me.x - this.off[0], me.y - this.off[1]];
    this.link.ease(dt);
    if (!me) return;
    // Only while he is free to run: not in a shot, a move, the air, on the floor, or at a dead ball.
    const free =
      sim.phase === "live" &&
      !this.checking &&
      me.act === "idle" &&
      !me.shot &&
      me.jump <= 0 &&
      me.stun <= 0 &&
      !me.down &&
      me.mv <= 0;
    const has = sim.ball.state === "held" && sim.ball.holder === me.i;
    const reach = free ? topOf(me.pl, has) * LEAD.part * Math.min(this.lead, this.trip) : 0;
    const [gx, gy] = [this.want[0] * reach, this.want[1] * reach];
    // It grows and shrinks no faster than he runs, which is how fast the host's picture catches up with it.
    const [dx, dy] = [gx - this.off[0], gy - this.off[1]];
    const d = Math.hypot(dx, dy);
    const step = topOf(me.pl, has) * LEAD.part * dt * (free ? 1.5 : 4);
    const k = d > step ? step / d : 1;
    this.off = [this.off[0] + dx * k, this.off[1] + dy * k];
    [me.x, me.y] = [me.x + this.off[0], me.y + this.off[1]];
    // The ball in his hands goes with him.
    if (has) {
      sim.ball.x += this.off[0] - this.ball[0];
      sim.ball.y += this.off[1] - this.ball[1];
      this.ball = [this.off[0], this.off[1]];
    } else this.ball = [0, 0];
  }
  happened(event: unknown) {
    this.sim.events.push(event as Ev);
  }
  reset() {
    this.off = [0, 0];
    this.ball = [0, 0];
    this.link = new GuestLink(this.sim, 0);
  }
}

/** One phone's game and copy for a squad game. `seat` is this phone's place among `setup.seats`. */
export function squadKit(setup: ParkSetup, seat: number): LinkKit {
  return {
    game: (save) => new SquadGame(setup, (save as SquadSave | null) ?? null),
    copy: () => new SquadCopy(setup, seat),
  };
}
