/**
 * The City, friends walking one town: the smallest test of "send a leg, not a place". Scripts only; nothing in the app
 * uses this file. (Park online, Dec 26, 2026. The idea is in the shared notes, city-friends-link.md.)
 *
 * Nobody runs the town. Each phone owns its own walker and tells the others a LEG: where he was, which way he is
 * going, at which pace, and when (his own clock). The others walk him along that leg themselves.
 */
import type { Wire } from "../../src/lib/park/net/types";

/** (The counting script's own knobs; in the app there is no `process`.) */
const env = (k: string): string | undefined => (globalThis as { process?: { env?: Record<string, string> } }).process?.env?.[k];

export const LEGS = {
  /** Paces in metres a second: standing, walking, running. */
  pace: [0, 1.6, 5.2],
  /** Flat out on the board (m/s). */
  board: 9.1,
  /** A new leg when he really moves this much faster or slower than the leg says (m/s): a wall he slides along. */
  speed: 0.6,
  /** A new leg when the thumb has turned this far from the leg last sent (degrees). */
  turn: 20,
  /** ...or when he is this far (metres) from where that leg says he is (a slow curve adds up). */
  drift: 0.35,
  /**
   * How many legs: one is earned every `gap` ms and up to `saved` are kept, so a quick double turn can be said at
   * once and the long run still is two a second at most. Never closer together than `least`. A stop and a door go
   * at once.
   */
  gap: 500,
  saved: Number(env("SAVED") ?? 3),
  least: 120,
  /** A moving leg is said again every second. One that is older than this (ms) means messages were lost: he is
   * held where the leg had him then, not walked on into a wall. */
  hold: Number(env("HOLD") ?? 1300),
  /** A leg that changed something is said once more this much later (ms; 0: never): one in twenty is lost. */
  echo: Number(env("ECHO") ?? 250),
  echoes: Number(env("ECHOES") ?? 1),
  /** The leg is said again after this long with nothing new (ms): moving, standing. Mends a lost one. */
  again: [1000, 4000],
  /** The one who watches moves him toward where the leg says, at most this much faster than a run. */
  catchUp: 1.5,
  /** Further off than this (metres) he is put there at once (counted: it should never happen). */
  jump: 12,
  /** A correction this large on a new leg counts as a dash (metres): two or more messages in a row were lost, and
   * he is seen sprinting to where he belongs for about a second. */
  dash: 4,
  /** A correction this large on a new leg counts as a pull (metres). */
  pull: 0.5,
} as const;

/**
 * who, x and z in tenths of a metre, the way he really moves in 256ths of a turn, how fast he really moves in tenths
 * of a metre a second (not the thumb: against a wall he slides, slower and another way), his clock in ms, door.
 */
export type Leg = { y: "L"; w: number; x: number; z: number; h: number; p: number; t: number; d?: number; /** Which way he faces (256ths), and on his board. */ f?: number; b?: 1; /** Which other street: 1 Hoops, 2 Gym, 3 football (left out: Coral Street). */ q?: number };

export interface Truth {
  x: number;
  z: number;
  /** The way he really moves (radians) and how fast (m/s), as the walking code knows it after walls. */
  h: number;
  p: number;
  /** Inside a door (not in the street): its id, else -1. */
  door: number;
  /** Which way he faces, turned as `h` is (left out: the way he moves), and whether he is on his board. */
  face?: number;
  board?: boolean;
  /** Which other street (`Leg.q`; left out or 0: Coral Street). */
  street?: number;
}

const q = (m: number) => Math.round(m * 10);
const turnOf = (h: number) => ((Math.round((h / (2 * Math.PI)) * 256) % 256) + 256) % 256;
const rad = (t: number) => (t / 256) * 2 * Math.PI;
const where = (l: Leg, t: number): [number, number] => {
  const s = (l.p / 10) * Math.max(0, Math.min(t - l.t, LEGS.hold)) * 0.001;
  return [l.x / 10 + Math.cos(rad(l.h)) * s, l.z / 10 + Math.sin(rad(l.h)) * s];
};

/** One phone: says its own walker's legs, and walks the others along theirs. */
export class LegPhone {
  sent = 0;
  private last: Leg | null = null;
  private lastAt = -1e9;
  private echoAt = 1e18;
  private echoes = 0;
  private have = 1;
  private earned = 0;
  /** The others, by their number. */
  readonly seen = new Map<
    number,
    { leg: Leg; off: number; x: number; z: number; in: number; pulls: number; dashes: number; jumps: number }
  >();

  constructor(
    readonly who: number,
    private readonly wire: Wire,
    readonly channel: string,
    /** This phone's clock is this far from the others' (ms): nobody's clocks agree. */
    private readonly skew: number,
    /** The time as a message comes in. Left out (the pretend street): the last step's. A real page must say the real time: a
     * stutter between two pictures would otherwise set his clock wrong for good (only the smallest gap is kept). */
    private readonly heardAt?: () => number,
  ) {
    wire.join(channel, (m) => this.hear(m as Leg));
  }
  private clock(now: number) {
    return Math.round(now + this.skew);
  }

  /** Called every frame with where this phone's own walker really is. */
  say(now: number, me: Truth) {
    const l = this.last;
    const t = this.clock(now);
    let due = false;
    let urgent = false;
    if (!l) due = urgent = true;
    else if ((l.d ?? -1) !== me.door) due = urgent = true;
    else if (me.door >= 0) due = now - this.lastAt >= LEGS.again[1];
    else if (!!l.b !== !!me.board || (l.q ?? 0) !== (me.street ?? 0) || (me.p < 0.05 && me.face !== undefined && Math.abs(((turnOf(me.face) - (l.f ?? l.h) + 384) % 256) - 128) * (360 / 256) > LEGS.turn)) due = true;
    else if ((l.p === 0) !== (me.p < 0.05)) {
      due = true;
      urgent = me.p < 0.05;
    } else {
      const [x, z] = where(l, t);
      const turned = Math.abs(((turnOf(me.h) - l.h + 384) % 256) - 128) * (360 / 256);
      due =
        (me.p > 0.05 && turned > LEGS.turn) ||
        Math.abs(l.p / 10 - me.p) > LEGS.speed ||
        Math.hypot(x - me.x, z - me.z) > LEGS.drift ||
        now - this.lastAt >= LEGS.again[me.p > 0.05 ? 0 : 1];
    }
    this.have = Math.min(LEGS.saved, this.have + (now - this.earned) / LEGS.gap);
    this.earned = now;
    const echo = !due && now >= this.echoAt;
    if (!echo && (!due || (!urgent && (this.have < 1 || now - this.lastAt < LEGS.least)))) return;
    this.have = Math.max(0, this.have - 1);
    // (A plain "still here" needs no echo; a change does.)
    const news = due && !!l && now - this.lastAt < LEGS.again[me.door < 0 && me.p > 0.05 ? 0 : 1];
    // Said once more a moment later, and (ECHO2) a second time after that: two lost in a row happens about twice
    // in ten minutes, three in a row about once in three hours.
    if ((news || !l) && LEGS.echo > 0) {
      this.echoAt = now + LEGS.echo;
      this.echoes = LEGS.echoes - 1;
    } else if (echo && this.echoes > 0) {
      this.echoes--;
      this.echoAt = now + LEGS.echo * 2;
    } else this.echoAt = 1e18;
    const leg: Leg = {
      y: "L",
      w: this.who,
      x: q(me.x),
      z: q(me.z),
      h: turnOf(me.h),
      // (Through a door he stands at it: the others walk him there and no further.)
      p: me.door >= 0 || me.p < 0.05 ? 0 : Math.round(me.p * 10),
      t,
      ...(me.door >= 0 ? { d: me.door } : {}),
      ...(me.face === undefined ? {} : { f: turnOf(me.face) }),
      ...(me.board ? { b: 1 as const } : {}),
      ...(me.street ? { q: me.street } : {}),
    };
    this.last = leg;
    this.lastAt = now;
    this.sent++;
    this.wire.send(this.channel, leg);
  }

  private nowLocal = 0;
  private hear(l: Leg) {
    if (!l || l.y !== "L" || l.w === this.who) return;
    // (Off a wire anybody could shout on: numbers or nothing.)
    if (![l.w, l.x, l.z, l.h, l.p, l.t].every(Number.isFinite)) return;
    // (Heard before this phone has walked once: it has no time to set his clock against. The next one will do.)
    if (!this.nowLocal) return;
    const s = this.seen.get(l.w);
    // His clock against mine: the smallest gap ever seen is the nearest to the truth (a message can only be late).
    const off = Math.min(s?.off ?? 1e18, this.clock(this.heardAt?.() ?? this.nowLocal) - l.t);
    if (!s) {
      this.seen.set(l.w, { leg: l, off, x: l.x / 10, z: l.z / 10, in: l.d ?? -1, pulls: 0, dashes: 0, jumps: 0 });
      return;
    }
    if (l.t < s.leg.t) return; // an older one that came late
    s.off = off;
    const [x, z] = where(l, this.clock(this.nowLocal) - off);
    const far = (l.d ?? -1) < 0 && s.in < 0 ? Math.hypot(x - s.x, z - s.z) : 0;
    if (far > LEGS.dash) s.dashes++;
    else if (far > LEGS.pull) s.pulls++;
    // (Onto the other street: they are simply there.)
    if ((l.q ?? 0) !== (s.leg.q ?? 0)) [s.x, s.z] = where(l, this.clock(this.nowLocal) - off);
    s.leg = l;
  }

  /** Called every frame: move everybody a little further along. */
  walk(now: number, dt: number) {
    this.nowLocal = now;
    for (const s of this.seen.values()) {
      const door = s.leg.d ?? -1;
      const [x, z] = where(s.leg, this.clock(now) - s.off);
      const [dx, dz] = [x - s.x, z - s.z];
      const far = Math.hypot(dx, dz);
      if (s.in >= 0 && door < 0) {
        // He comes out of a door: he is simply there.
        s.in = -1;
        [s.x, s.z] = [x, z];
        continue;
      }
      if (far > LEGS.jump) {
        s.jumps++;
        [s.x, s.z] = [x, z];
      } else if (far > 1e-6) {
        const step = Math.min(far, (s.leg.b ? LEGS.board : LEGS.pace[2]) * LEGS.catchUp * dt + far * Math.min(1, dt * 6));
        s.x += (dx / far) * step;
        s.z += (dz / far) * step;
      }
      // Through the door once he has reached it.
      if (door >= 0 && far < 0.3) s.in = door;
    }
  }
}
