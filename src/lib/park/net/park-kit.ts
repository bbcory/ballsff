/**
 * Park online: the squad game (lib/park/game: three friends against one of the computer's teams) as the link sees it.
 * The game knows nothing about phones; this file is the only place the two meet.
 *
 * The picture is today's far-phone picture of the game underneath (net.ts), plus what only the park has: each seat's
 * own light and whether the ball has been taken back. A save is the park game's own: the score, who has the ball and
 * which seats are people. Loading it costs the possession, never the score.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import { READ, type Cue } from "@/lib/rebuild/nba/play/arcade";
import { IDEAL, LIFT, perfectHalf, SHOT, shotRating } from "@/lib/rebuild/nba/play/shot";
import { GuestLink, HostLink, type Snap } from "@/lib/rebuild/nba/play/net";
import { IN, MOVES, topOf, type Ent, type Ev, type HoopSim, type MoveKind, type ShotState } from "@/lib/rebuild/nba/play/sim";
import { AWAY, ParkGame, type ParkSave, type ParkSetup } from "@/lib/park/game/game";
import { BUTTONS_EARLY, EarlyButtons } from "./early";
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

/**
 * A phone's own jump shot begins on its own screen in the picture of the press (`SquadCopy.early`; two real phones have not judged it yet).
 * Only a jump shot from `far` feet and more: there this phone's picture knows what the game will make of the press 99
 * times in 100. Nearer the rim it can't tell a lay-up from a dunk from a jump shot (one in eight wrong), and a dunk that
 * turns into a jump shot is worse than a shot that starts late. `wait`: seconds past the usual way there and back
 * before a shot the game never spoke of is taken back.
 *
 * His pass too: the arm and the sound begin in the picture of the press, the ball leaves his hands when the game's word
 * comes (its flight is the game's). Only while the way there and back is under `arm` seconds: on a slower line the arm
 * would be done before the ball goes, and not before this phone has measured that way once. A pass the game never
 * makes (two in a hundred, counted) is an arm that swung with the ball still in his hands, a fake.
 */
export const EARLY = { far: 12, wait: 0.2, arm: 0.25 };

/**
 * No press is thrown away, for a friend too. On the phone that runs the game the screen keeps a swipe made in the middle
 * of a dribble move and does it as soon as the game takes it (thumb.ts `canMove`, half a second). A far phone can't do
 * that: its picture is a moment old, so its second swipe got to the game in the middle of the first move and was dropped
 * (three in four of them, counted), or came so early after it that the game counts it as mashing and may knock the ball
 * loose. So the game's phone keeps a far seat's move the same way: `steps` it waits for the man to be free.
 * (Not with people on both teams: there a second move in the middle of the first is the fake, and goes as it is made.)
 */
export const KEPT = { steps: 30 };
/**
 * The rules every phone builds a friends' game with, the one that runs it and the ones that watch it, so they can't disagree. In three on
 * three the man on the ball cuts you off, for both teams (Cory, Dec 29). One on one and the gym stay as they are.
 */
const house = (s: ParkSetup): ParkSetup => ({ ...s, old: s.old ?? true, ...(s.ones || s.gym ? {} : { ahead: true }) });

/** Can he make this move now, or is he still in his last one? The game's own rule (HoopSim.doMove), as thumb.ts has it. */
function canMove(me: Ent, kind: MoveKind | undefined): boolean {
  const last = me.since2 < 75 ? MOVES[me.mk] : undefined;
  return me.mv <= 0 && (me.cd <= 0 || (me.cd <= 30 && (!kind || kind !== last) && me.combo < 3));
}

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
  /** A far seat's dribble move the game can't take yet, and the step it is dropped at (see KEPT). */
  private kept = new Map<number, { p: Press; until: number }>();

  constructor(
    readonly setup: ParkSetup,
    save: SquadSave | null,
  ) {
    this.g = save ? ParkGame.load(house(setup), save.p) : new ParkGame(house(setup));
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
    if (this.over()) return;
    for (const [seat, k] of this.kept) {
      const sim = this.g.sim;
      const me = this.g.manOf(seat);
      const has = !!me && sim.phase === "live" && sim.ball.state === "held" && sim.ball.holder === me.i && me.act === "idle";
      if (!has || sim.n > k.until) this.kept.delete(seat);
      else if (canMove(me, MOVES[k.p[1] - 1])) (this.kept.delete(seat), this.g.press(seat, k.p, 0));
    }
    this.g.step();
  }
  stick(seat: number, dx: number, dy: number) {
    if (!this.over()) this.g.stick(seat, dx, dy);
  }
  press(seat: number, p: Press, late: number) {
    if (this.over() || !BUTTONS.has(p[0]) || !Number.isInteger(p[1]) || !Number.isInteger(p[2]))
      return;
    // The ball is being checked, and there any button means "get on with it". Not one pressed before that phone had seen
    // the check begin: a hand put up against a dunk gets here a moment after it went in, and cut the dunk's moment short
    // for everybody (on a line of 100 ms each way, most of them: counted).
    const check = this.g.sim.park?.check;
    if (check && late > check.t) return;
    if (p[0] === IN.move) {
      // (This phone's own seat too: its screen has kept the swipe already, so for it this never holds anything.)
      const sim = this.g.sim;
      const me = this.g.manOf(seat);
      this.kept.delete(seat);
      if (me && !(sim.human[0] && sim.human[1]) && sim.phase === "live" && sim.ball.state === "held" && sim.ball.holder === me.i && me.act === "idle" && !canMove(me, MOVES[p[1] - 1])) {
        this.kept.set(seat, { p, until: sim.n + KEPT.steps });
        return;
      }
    }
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
  /** His own jump shot and his pass's arm begin at once on this phone (see EARLY). False: they wait for the game's word, as everything else does. */
  early = true;
  /** His jump at a shot, his hand at the ball and his dribble moves, begun here (early.ts). */
  readonly buttons: EarlyButtons;
  /** The pass whose arm this phone began by itself: who threw, to whom, and how long it still waits for the game's word. */
  private threw: { e: number; to: number; left: number } | null = null;
  /** The shot this phone began by itself and the host hasn't spoken of yet, and how long it still waits for that word. */
  private mine: { shot: ShotState; left: number } | null = null;
  /** Early shots: begun here, then what the host's word made of each (it stood, taken back, another kind), and release marks moved. */
  readonly earlyN = { begun: 0, stood: 0, back: 0, other: 0, moved: 0, why: [] as string[], arms: 0, armStood: 0, armBack: 0, armOther: 0 };
  private want: [number, number] = [0, 0];
  /** This phone's own stick as it goes to the game, on the phone that runs it too (there `want` stays still). */
  private thumb: [number, number] = [0, 0];
  private off: [number, number] = [0, 0];
  private ball: [number, number] = [0, 0];
  private trip = 0.2;
  /** The way there and back has been measured at least once (until then `trip` is a guess). */
  private timed = false;

  constructor(
    readonly setup: ParkSetup,
    readonly seat: number,
  ) {
    this.view = new ParkGame(house(setup));
    this.sim = this.view.sim;
    // On this phone the game's one player is always this seat's own man.
    // (A seat of the other team, 3 to 5, is found by its own man in `apply`: the game's one player is a squad man.)
    const mine = seat < AWAY ? setup.squad[setup.seats[seat] ?? -1] : undefined;
    if (this.sim.career && mine) this.sim.career.id = mine.id;
    this.link = new GuestLink(this.sim, 0, true);
    this.buttons = new EarlyButtons(this.sim);
    if (arcadeOn()) this.pickByStick();
  }
  /**
   * PASS goes to the man the passer's stick means, and this copy never gets a stick: asked here, `passTarget` named the best look, so the
   * ring (thumb-help.tsx) and the early arm were on one man while the game threw to another. Asked about this seat's own man, the copy is
   * lent his stick for the answer. Picture only: the copy never steps, and nothing more goes over the line.
   */
  private pickByStick() {
    const sim = this.sim;
    const pick = sim.passTarget.bind(sim);
    sim.passTarget = (e) => {
      if (e !== this.man()) return pick(e);
      const s = e.side;
      const was = [sim.sx[s], sim.sy[s], sim.human[s]] as const;
      [sim.sx[s], sim.sy[s], sim.human[s]] = [this.thumb[0], this.thumb[1], true];
      const to = pick(e);
      [sim.sx[s], sim.sy[s], sim.human[s]] = was;
      return to;
    };
  }
  point(dx: number, dy: number) {
    this.thumb = [dx, dy];
  }
  /** This seat's man. */
  man(): Ent | null {
    return this.view.manOf(this.seat);
  }
  apply(picture: unknown) {
    const p = picture as SquadPicture;
    // (A shot this phone began by itself is put aside for the picture: what the host says of it is taken whole, with
    // the host's own release mark and windows, and only its clock is kept.)
    const m = this.mine;
    const mine = m ? this.man() : null;
    if (mine) mine.shot = null;
    if (this.link.apply(p.s)) this.ball = [0, 0];
    else if (m && mine) (mine.shot = m.shot), (mine.act = "shoot");
    // On this phone "the man in hand" is always this seat's own, whoever the host's game has in hand.
    const me = this.man();
    if (m && me && me.shot !== m.shot) {
      const has = this.sim.ball.state === "held" && this.sim.ball.holder === me.i;
      if (me.shot) {
        // The host's word: he is shooting. The same kind goes on from where this phone has it; another kind starts as told.
        if (me.shot.kind !== m.shot.kind) this.earlyN.other++;
        else {
          this.earlyN.stood++;
          if (me.shot.ideal !== m.shot.ideal) this.earlyN.moved++;
          if (me.shot.rel < 0) me.shot.t = Math.max(me.shot.t, m.shot.t);
        }
        this.mine = null;
      } else if (!has || this.sim.phase !== "live" || p.k === 1 || m.left <= 0) {
        // The host says otherwise (the ball isn't his any more, the whistle), or never spoke of it: taken back.
        this.earlyN.back++;
        this.earlyN.why.push(!has ? "the ball wasn't his any more" : m.left <= 0 ? "the host never spoke of it" : "a whistle");
        this.mine = null;
      } else {
        // This picture is older than his press: the shot goes on.
        me.shot = m.shot;
        me.act = "shoot";
      }
    }
    if (me) this.sim.ctrl[0] = this.sim.ctrl[1] = me.i;
    if (this.sim.arc) this.sim.arc.remote = p.q[this.seat] ?? null;
    if (this.sim.park) this.sim.park.clear = p.c;
    this.winner = p.w;
    this.checking = p.k === 1;
    if (this.checking) this.buttons.reset();
    else this.buttons.over(me);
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
    this.timed = true;
    this.trip = Math.max(0.05, Math.min(0.5, ms / 1000));
  }
  pressed(p: Press) {
    if (this.early && p[0] === IN.pass) return this.arm(p);
    // (Not before the way there and back has been measured, nor on a line so slow that it would be over before the game answers.)
    if (this.early && this.timed && this.trip <= BUTTONS_EARLY.most && !this.checking && !this.mine && !this.threw) this.buttons.pressed(p, this.man(), this.trip, this.want);
    if (!this.early || p[0] !== IN.shootDown || this.mine) return;
    const sim = this.sim;
    const me = this.man();
    // What the game itself asks before a shot begins (sim.ts `gather`), on this phone's picture.
    if (!me || sim.phase !== "live" || this.checking || me.act !== "idle" || me.shot) return;
    // (In a move, off his feet or off balance the game may not take the press: he waits for its word as before.)
    if (me.mv > 0 || me.jump > 0 || me.stun > 0 || me.down) return;
    if (sim.ball.state !== "held" || sim.ball.holder !== me.i || (sim.park && !sim.park.clear)) return;
    const r = sim.peek(me);
    if (r.kind !== "jumper" || r.dist < EARLY.far) return;
    const read = !!sim.arc?.rules.read;
    // (The windows are this phone's guess for the moment before the host says them: his rating from there, nobody on him.)
    const pw = perfectHalf(shotRating(me.pl.a, r.spot, "jumper", me.pl.cx?.f), "jumper");
    const shot = { kind: "jumper", t: 0, ideal: IDEAL.jumper + (read ? READ.hang : 0), lift: LIFT.jumper + (read ? READ.feet : 0), rel: -1, read: r, pw, gw: pw + SHOT.goodPad, auto: false, open: 0, gx: me.x, gy: me.y } as ShotState;
    me.shot = shot;
    me.act = "shoot";
    this.mine = { shot, left: this.trip * 1.5 + EARLY.wait };
    this.earlyN.begun++;
  }
  /** His pass: the arm begins now. */
  private arm(p: Press) {
    const sim = this.sim;
    const me = this.man();
    if (this.threw || this.mine || !this.timed || this.trip > EARLY.arm) return;
    if (!me || sim.phase !== "live" || this.checking || me.act !== "idle" || me.shot || me.jump > 0 || me.stun > 0 || me.down) return;
    if (sim.ball.state !== "held" || sim.ball.holder !== me.i) return;
    // Who to: the man he tapped, or the one the game would pick from here.
    const asked = sim.ents[p[1]];
    const to = asked && asked.side === me.side && asked.i !== me.i ? asked : sim.passTarget(me);
    if (!to) return;
    sim.events.push({ k: "pass", n: sim.n, e: me.i, to: to.i });
    this.threw = { e: me.i, to: to.i, left: this.trip * 1.5 + EARLY.wait };
    this.earlyN.arms++;
  }
  ease(dt: number) {
    const sim = this.sim;
    const me = this.man();
    if (this.mine) this.mine.left -= dt;
    // (A pass the game never made: nothing more to wait for.)
    if (this.threw && (this.threw.left -= dt) <= 0) (this.earlyN.armBack++, (this.threw = null));
    if (me) [me.x, me.y] = [me.x - this.off[0], me.y - this.off[1]];
    this.link.ease(dt);
    this.buttons.ease(dt, me, this.trip);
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
      (me.mv <= 0 || this.buttons.moving);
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
    const ev = event as Ev;
    // (A jump shot let go on the very step: the ball in the air is told so, as on the phone that runs the game. Its trail goes by it.)
    const fl = this.sim.ball.fl;
    if (ev && ev.k === "release" && ev.perfect && fl && fl.shooter === ev.e) fl.perfect = true;
    // (The game's word for a pass whose arm has begun here already: the arm and the sound aren't done twice.)
    const th = this.threw;
    if (th && ev && ev.k === "pass" && ev.e === th.e) {
      this.earlyN[ev.to === th.to ? "armStood" : "armOther"]++;
      this.threw = null;
      return;
    }
    if (ev && this.buttons.heard(ev, this.man())) return;
    this.sim.events.push(ev);
  }
  reset() {
    this.buttons.reset();
    this.mine = null;
    this.threw = null;
    this.off = [0, 0];
    this.ball = [0, 0];
    this.link = new GuestLink(this.sim, 0, true);
  }
}

/** One phone's game and copy for a squad game. `seat` is this phone's place among `setup.seats`. */
export function squadKit(setup: ParkSetup, seat: number): LinkKit {
  return {
    game: (save) => new SquadGame(setup, (save as SquadSave | null) ?? null),
    copy: () => new SquadCopy(setup, seat),
  };
}
