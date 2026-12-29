/**
 * Rebuild NBA · Gameday online — what two phones say to each other.
 *
 * One phone (the host, home team) runs the game. Fifteen times a second it sends the floor (a Snap). The other
 * phone (away team) holds a copy of the same game that never steps on its own: it is written over by each snap,
 * eased in between, and its thumbs go back as NetInputs. Phones are not assumed to agree on floating-point math,
 * which is why only one of them runs the game; the host's recorded inputs (its own and the guest's) still replay
 * to the same game, so a finished game can be checked.
 *
 * Fair timing: a release is judged on the step of the shot the shooter SAW, which the guest sends with it, so a
 * slow connection never turns a perfect release into a late one. The host believes it only within a third of a
 * second (up to half a second from a phone on a slow line, whose release it also waits for until he would land),
 * and only for the guest's own team.
 */
import { ARC, cueFor, READ, type Cue } from "./arcade";
import { flowing } from "./flow";
import { lobLeft, stunting } from "./stunts";
import { CT } from "./court";
import { FEET, FOOT_STEPS, IDEAL, LIFT, SHOT } from "./shot";
import { COVERS, HZ, IN, MOVES, PLAYS, type MoveKind, type Ent, type Ev, type HoopSim, type ShotKind } from "./sim";

/** `flow`: added to a stick that was pointing while the away team had the ball. */
const TURNED = 1000;
const PHASES = ["live", "dead", "ft", "final"] as const;
const BALL = ["held", "shot", "pass", "loose", "net"] as const;
const KINDS: ShotKind[] = ["jumper", "layup", "dunk", "ft"];
/** Numbers sent per player. */
const PER = 13;
/** Steps between snaps (60 a second ÷ 4 = 15 a second). */
export const SNAP_EVERY = 4;

/** One thumb action from the phone that isn't running the game: [code, a, b] (the codes are sim.ts IN). */
export type NetInput = [number, number, number];
const ALLOWED = new Set<number>(Object.values(IN));

export interface Snap {
  /** The host's step count: an older snap than the last one applied is dropped. */
  k: number;
  ph: number;
  /** Who has the ball, period, steps left in it, shot clock, score, team fouls. */
  off: 0 | 1;
  q: number;
  gc: number;
  sc: number;
  s: [number, number];
  fo: [number, number];
  /** Offense's play and (for the defending phone only) the coverage. */
  pl: number;
  cv?: number | undefined;
  /** Ten players × PER numbers, in the game's own order. */
  e: number[];
  /** Ball: state, x, y, height (×20), holder, pass target, shooter of a shot in the air. */
  /** (The last one only for a lob: how many steps it still has.) */
  b: [number, number, number, number, number, number, number, number?];
  /** Each role's player, rebound up for grabs, free throws left. */
  c: [number, number];
  rb: 0 | 1;
  ft: number;
  /** What happened since the last snap (sounds, words on screen). */
  ev: Ev[];
  /** Arcade: the guest's cue (it can't work one out from a picture), both HEAT bars, steps each fire has left, and how long each shot in his hands takes. */
  a?: { q: Cue | null; h: [number, number]; f: [number, number]; i: number[] };
}

/** The host: turns the game into snaps and takes the guest's thumbs. */
export class HostLink {
  private sent = 0;
  constructor(
    readonly sim: HoopSim,
    /** The team the far phone plays. */
    readonly guest: 0 | 1 = 1,
    /** Steps between snaps. Over a realtime channel keep this at 7 or more (under ten messages a second). */
    readonly every = SNAP_EVERY,
  ) {}

  private at = -99;
  private lit = "";
  private phase = "";
  private off = -1;
  /** A snap is due every SNAP_EVERY steps, and at once when the ball changes hands or the whistle blows (call after stepping). */
  due(): boolean {
    if (this.sim.arc) {
      // Arcade: a light that comes on or changes goes out at once, and the next picture is counted from there, so there are no
      // more messages than before.
      const d = this.sim.offTeam !== this.guest ? this.sim.ents[this.sim.ctrl[1]] : undefined;
      const c = d ? cueFor(this.sim, d) : null;
      const lit = c?.act ? `${c.id}${c.steal}${c.big}` : "";
      const gap = this.sim.n - this.at;
      const go = gap >= this.every || this.sim.phase !== this.phase || this.sim.offTeam !== this.off || (lit !== "" && lit !== this.lit && gap >= 3);
      if (go) this.lit = lit;
      return go;
    }
    return this.sim.n % this.every === 0 || this.sim.phase !== this.phase || this.sim.offTeam !== this.off;
  }

  snap(): Snap {
    const sim = this.sim;
    const b = sim.ball;
    const e: number[] = [];
    for (const p of sim.ents) {
      const s = p.shot;
      e.push(
        Math.round(p.x * 20),
        Math.round(p.y * 20),
        Math.round(p.z * 20),
        Math.round(p.dir * 100),
        Math.round(p.vx * 10),
        Math.round(p.vy * 10),
        // (Eight moves need three bits: two at 7, the third at 13, past the ones already spoken for.)
        (p.jump > 0 ? 1 : 0) | (p.stun > 0 ? 2 : 0) | (s ? 4 : 0) | (s && s.auto ? 8 : 0) | (p.side ? 16 : 0) | (p.hands > 0 ? 32 : 0) | (p.mv > 0 ? 64 : 0) | ((p.mk & 3) << 7) | ((p.mk & 4) << 11) | (p.hot ? 512 : 0) | (p.cut > 0 ? 1024 : 0) | ((s?.foot ? FEET.indexOf(s.foot) + 1 : 0) << 11) | (p.down ? 16384 : 0),
        s ? s.t : 0,
        s ? s.rel : 0,
        s ? KINDS.indexOf(s.kind) * 100 + Math.round(s.pw * 10) : 0,
        p.ri,
        Math.min(99, p.since),
        p.man,
      );
    }
    this.at = sim.n;
    this.phase = sim.phase;
    this.off = sim.offTeam;
    const ev = sim.events.slice(this.sent);
    this.sent = sim.events.length;
    // The offense is never told the coverage.
    const guestDefends = sim.offTeam !== this.guest;
    return {
      k: sim.n,
      ph: PHASES.indexOf(sim.phase),
      off: sim.offTeam,
      q: sim.q,
      gc: sim.gclock,
      sc: sim.clock,
      s: [sim.score[0], sim.score[1]],
      fo: [sim.fouls[0], sim.fouls[1]],
      pl: PLAYS.indexOf(sim.play),
      cv: guestDefends ? COVERS.indexOf(sim.cover) : undefined,
      e,
      b: [BALL.indexOf(b.state), Math.round(b.x * 20), Math.round(b.y * 20), Math.round(b.z * 20), b.holder, b.to, b.fl ? b.fl.shooter : -1, ...((stunting(sim) && b.state === "pass" && b.lob ? [lobLeft(sim)] : []) as [number?])],
      c: [sim.ctrl[0], sim.ctrl[1]],
      rb: sim.reb ? 1 : 0,
      ft: sim.ft ? sim.ft.left : 0,
      ...(sim.arc
        ? {
            a: {
              q: guestDefends && sim.ents[sim.ctrl[1]] ? cueFor(sim, sim.ents[sim.ctrl[1]]!) : null,
              h: [Math.round(sim.arc.heat[0]), Math.round(sim.arc.heat[1])] as [number, number],
              f: [Math.max(0, sim.arc.fire[0] - sim.n), Math.max(0, sim.arc.fire[1] - sim.n)] as [number, number],
              i: sim.ents.map((p) => p.shot?.ideal ?? 0),
            },
          }
        : {}),
      ev: guestDefends ? ev.filter((x) => x.k !== "play") : ev.filter((x) => x.k !== "cover"),
    };
  }

  /** The newest moment his phone has said it was showing, and how far behind his last few presses were. */
  private newest = 0;
  private readonly behind: number[] = [];
  /**
   * How late a press really is, from the moment he says he was looking at. A phone can't go back to an older picture than one it
   * has already answered, can't be ahead of the game, and can't suddenly be far further behind than it has just been: a claim like
   * that is cut down to what is possible, so the press still counts, for now and not for then.
   */
  private believe(k: number): number {
    const n = this.sim.n;
    const at = Math.min(n, Math.max(Math.round(k), this.newest));
    this.newest = at;
    const usual = this.behind.length ? Math.min(...this.behind) : ARC.late;
    const late = Math.min(n - at, usual + this.every + 10, ARC.late);
    this.behind.push(n - at);
    if (this.behind.length > 12) this.behind.shift();
    return late;
  }

  /** A thumb from the far phone. Anything that isn't a known action is dropped; it only ever moves its own team. */
  take(inp: NetInput): boolean {
    const [code, a, b] = inp;
    if (!ALLOWED.has(code) || !Number.isFinite(a) || !Number.isFinite(b)) return false;
    const sim = this.sim;
    const g = this.guest;
    if (code === IN.stick) {
      // `flow`: his thumb was pointing on the floor as his phone had it, and it may have turned round since (or not yet).
      const his = a > 500 ? 1 : 0;
      const k = flowing(sim) && his !== sim.offTeam ? -1 : 1;
      sim.stick(g, k * Math.max(-1, Math.min(1, (a - his * TURNED) / 127)), k * Math.max(-1, Math.min(1, b / 127)));
    }
    else if (code === IN.shootDown) sim.shootDown(g);
    else if (code === IN.shootUp) sim.shootUp(g, Math.max(0, Math.round(a)));
    else if (code === IN.pass) {
      // He may only throw to his own teammates.
      const t = sim.ents[Math.round(a)];
      sim.pass(g, t && t.team === g ? t.i : -1);
    } else if (code === IN.move) sim.dribble(g, MOVES[Math.round(a) - 1], Math.sign(b));
    else if (code === IN.play && PLAYS[a]) sim.callPlay(g, PLAYS[a]!);
    // What he was looking at when he pressed, by this phone's count (believed only so far back).
    else if (code === IN.seen) sim.seen(g, this.believe(a));
    else if (code === IN.contest) sim.contest(g);
    else if (code === IN.steal) sim.steal(g);
    else if (code === IN.swap) sim.swap(g);
    else if (code === IN.take) sim.take(g, Math.round(a));
    else if (code === IN.cover && COVERS[a]) sim.callCover(g, COVERS[a]!);
    // Only this phone decides who sits in a seat.
    else if (code === IN.seat) return false;
    else return false;
    return true;
  }
}

/**
 * The guest: a game object that never steps, written over by snaps. The screen draws it like any other game and
 * sends its thumbs through `out`.
 */
/** A pass's speed for its first picture, feet a second; and the longest a ball goes on by itself, in steps. */
const PASSING = 40;
const STALE = 10;

export class GuestLink {
  private last = -1;
  /** Where each player is going (from the latest snap); positions ease toward it between snaps. */
  private goal: number[] = [];
  private fresh: Ev[] = [];
  /** Thumbs waiting to be sent. */
  readonly out: NetInput[] = [];
  constructor(
    readonly sim: HoopSim,
    readonly me: 0 | 1 = 1,
    /** The ball in the air goes on between pictures. Only friends' games in the Park and unranked arcade ones: ranked stays as it was. */
    readonly glide = false,
  ) {}

  /** Take a snap from the host. Returns false for one that arrived out of order. */
  apply(s: Snap): boolean {
    if (s.k <= this.last) return false;
    const sim = this.sim;
    const gap = this.last < 0 ? 0 : (s.k - this.last) / HZ;
    const turned = sim.offTeam !== s.off;
    this.last = s.k;
    this.since = 0;
    sim.n = s.k;
    sim.phase = PHASES[s.ph] ?? "live";
    sim.offTeam = s.off;
    sim.q = s.q;
    sim.gclock = s.gc;
    sim.clock = s.sc;
    sim.score[0] = s.s[0];
    sim.score[1] = s.s[1];
    sim.fouls[0] = s.fo[0];
    sim.fouls[1] = s.fo[1];
    sim.play = PLAYS[s.pl] ?? "motion";
    if (s.cv !== undefined) sim.cover = COVERS[s.cv] ?? "man";
    sim.human[0] = s.off === this.me;
    sim.human[1] = s.off !== this.me;
    sim.ctrl[0] = s.c[0];
    sim.ctrl[1] = s.c[1];
    sim.reb = s.rb === 1;
    sim.ft = s.ft ? { e: s.c[0], left: s.ft, wait: 0 } : null;
    this.goal = s.e;
    const arc = sim.arc;
    if (arc && s.a) {
      arc.remote = s.a.q;
      for (const t of [0, 1] as const) {
        arc.heat[t] = s.a.h[t];
        arc.fire[t] = s.k + s.a.f[t];
      }
    }
    for (let i = 0; i < sim.ents.length; i++) {
      const p = sim.ents[i]!;
      const o = i * PER;
      const f = s.e[o + 6]!;
      p.side = f & 16 ? 1 : 0;
      // A substitution: the same body on the floor, another player in it.
      const ri = s.e[o + 10]!;
      if (ri !== p.ri && sim.rosters[p.team][ri]) {
        p.ri = ri;
        p.pl = sim.rosters[p.team][ri]!;
        p.st = sim.box[p.team][ri]!;
      }
      const far = Math.hypot(s.e[o]! / 20 - p.x, s.e[o + 1]! / 20 - p.y) > 9;
      if (turned || far) {
        // The floor turned end for end (or he was moved at a whistle): no easing across the court.
        p.x = s.e[o]! / 20;
        p.y = s.e[o + 1]! / 20;
      }
      p.z = s.e[o + 2]! / 20;
      p.dir = s.e[o + 3]! / 100;
      p.vx = s.e[o + 4]! / 10;
      p.vy = s.e[o + 5]! / 10;
      p.jump = f & 1 ? Math.max(p.jump, 1) : 0;
      p.stun = f & 2 ? Math.max(p.stun, 1) : 0;
      if (sim.arc) p.down = f & 16384 ? 1 : 0;
      p.hands = f & 32 ? 1 : 0;
      p.mv = f & 64 ? Math.max(p.mv, 1) : 0;
      p.mk = ((f >> 7) & 3) | ((f >> 11) & 4);
      p.hot = (f & 512) > 0;
      p.cut = f & 1024 ? 1 : 0;
      p.since = s.e[o + 11]!;
      p.man = s.e[o + 12]!;
      p.tx = p.x;
      p.ty = p.y;
      if (f & 4) {
        const kind = KINDS[Math.floor(s.e[o + 9]! / 100)] ?? "jumper";
        const pw = (s.e[o + 9]! % 100) / 10;
        const t = s.e[o + 7]!;
        const foot = FEET[((f >> 11) & 3) - 1];
        const more = foot ? FOOT_STEPS : 0;
        // Keep the shot's own clock running forward on this phone; never wind it back to an older snap.
        if (!p.shot || p.shot.kind !== kind || s.e[o + 8]! !== p.shot.rel) {
          p.shot = { kind, t, ideal: s.a?.i[i] || IDEAL[kind] + more, lift: LIFT[kind] + more + (sim.arc?.rules.read && kind === "jumper" ? READ.feet : 0), rel: s.e[o + 8]!, read: { spot: 1, three: false, dist: 0, kind, base: 0 }, pw, gw: pw + SHOT.goodPad, auto: (f & 8) > 0, open: 0, gx: p.x, gy: p.y, ...(foot ? { foot } : {}) };
        } else p.shot.t = Math.max(p.shot.t, t);
        p.act = "shoot";
      } else {
        p.shot = null;
        p.act = "idle";
      }
    }
    const b = sim.ball;
    const state = BALL[s.b[0]] ?? "held";
    // The same pass or shot as the last picture's: how fast it is going is known from the two of them.
    const same = this.glide && state !== "held" && this.ball !== null && b.state === state && b.to === s.b[5] && gap > 0 && gap < 0.5;
    const at: [number, number, number] = [s.b[1] / 20, s.b[2] / 20, s.b[3] / 20];
    let v: [number, number, number] = [0, 0, 0];
    if (same) v = [(at[0] - this.ball![0]) / gap, (at[1] - this.ball![1]) / gap, (at[2] - this.ball![2]) / gap];
    else if (this.glide && state === "pass") {
      // Its first picture: on its way to the man it is for.
      const t = sim.ents[s.b[5]];
      const d = t ? Math.hypot(t.x - at[0], t.y - at[1]) : 0;
      if (t && d > 1) v = [((t.x - at[0]) / d) * PASSING, ((t.y - at[1]) / d) * PASSING, 0];
    }
    // Drawn where it was, the difference closed over the next few frames: no snap back and forth.
    this.err = same ? [b.x - at[0], b.y - at[1], b.z - at[2]] : [0, 0, 0];
    this.ball = !this.glide || state === "held" ? null : at;
    this.ballV = v;
    b.state = state;
    b.x = at[0] + this.err[0];
    b.y = at[1] + this.err[1];
    b.z = at[2] + this.err[2];
    b.holder = s.b[4];
    b.to = s.b[5];
    if (stunting(sim)) {
      // (A lob on its way: how many steps it still has, for the light on SHOOT.)
      const left = s.b[7] ?? -1;
      b.lob = s.b[7] !== undefined;
      if (b.lob) (b.pt = 0), (b.pT = Math.max(0, left));
    }
    // The screen only asks a shot in the air who shot it and how long ago.
    b.fl = s.b[6] >= 0 ? (b.fl && b.fl.shooter === s.b[6] ? b.fl : ({ shooter: s.b[6], t: 0 } as NonNullable<typeof b.fl>)) : null;
    for (const ev of s.ev) {
      sim.events.push(ev);
      this.fresh.push(ev);
    }
    return true;
  }

  /** Between snaps: players glide toward where the host last said they were, and a shot's clock keeps counting. */
  ease(dt: number) {
    const sim = this.sim;
    this.since = Math.min(10, this.since + dt * HZ);
    const k = 1 - Math.exp(-dt * 14);
    for (let i = 0; i < sim.ents.length; i++) {
      const p = sim.ents[i]!;
      const o = i * PER;
      if (this.goal.length < o + PER) continue;
      // Lead the target a little with his speed so he doesn't trail the real thing.
      const gx = this.goal[o]! / 20 + p.vx * 0.05;
      const gy = this.goal[o + 1]! / 20 + p.vy * 0.05;
      p.x += (gx - p.x) * k;
      p.y += (gy - p.y) * k;
      p.x = Math.max(1, Math.min(CT.w - 1, p.x));
      if (p.shot && p.shot.rel < 0) p.shot.t += dt * HZ;
    }
    // A ball in the air goes on between pictures (a picture is only one in seven frames), for as long as one is due.
    if (this.ball && sim.ball.state !== "held") {
      const b = sim.ball;
      const on = Math.min(this.since, STALE) / HZ;
      const fade = Math.exp(-dt * 18);
      this.err = [this.err[0] * fade, this.err[1] * fade, this.err[2] * fade];
      b.x = this.ball[0] + this.ballV[0] * on + this.err[0];
      b.y = this.ball[1] + this.ballV[1] * on + this.err[1];
      b.z = Math.max(0, this.ball[2] + this.ballV[2] * on + this.err[2]);
    }
    if (sim.ball.fl) sim.ball.fl.t += dt * HZ;
    if (stunting(sim) && sim.ball.state === "pass" && sim.ball.lob) sim.ball.pt = Math.min(sim.ball.pT, sim.ball.pt + dt * HZ);
  }

  // ── the guest's thumbs ──────────────────────────────────────────────────

  private since = 0;
  /** The ball in the air: where the last picture had it, how fast it was going, and what is left of the difference from where it was drawn. */
  private ball: [number, number, number] | null = null;
  private ballV: [number, number, number] = [0, 0, 0];
  private err: [number, number, number] = [0, 0, 0];
  /** Arcade: say which moment of the game this press answers. What he sees is as old as the last picture (only a shot's own clock runs on here, and a release carries that). */
  private stamp(now = true) {
    if (this.sim.arc && now) this.urgent = true;
    if (this.sim.arc && this.last >= 0) this.out.push([IN.seen, this.last, 0]);
  }
  private lastStick = "";
  stick(dx: number, dy: number) {
    const m = Math.hypot(dx, dy);
    const k = m > 1 ? 1 / m : 1;
    const a = Math.round(dx * k * 127);
    const b = Math.round(dy * k * 127);
    const turned = flowing(this.sim) && this.sim.offTeam === 1 ? TURNED : 0;
    if (`${a + turned},${b}` === this.lastStick) return;
    this.lastStick = `${a + turned},${b}`;
    if (this.sim.arc && this.sim.offTeam !== this.me) this.stamp(false);
    this.out.push([IN.stick, a + turned, b]);
  }
  shootDown() {
    this.stamp();
    // (Plain rules too: how far behind this phone is, so the host waits long enough for the release. An older host ignores it.)
    if (!this.sim.arc && this.last >= 0) this.out.push([IN.seen, this.last, 0]);
    this.out.push([IN.shootDown, 0, 0]);
  }
  /** Let go: sends the step of the shot this phone was showing, which is what the release is judged on. */
  shootUp() {
    if (this.sim.arc) this.urgent = true;
    const me = this.mine();
    const t = me && me.shot && me.shot.rel < 0 ? Math.max(1, Math.round(me.shot.t)) : 0;
    this.out.push([IN.shootUp, t, 0]);
  }
  pass(to = -1) {
    this.stamp();
    this.out.push([IN.pass, to, 0]);
  }
  dribble(kind?: MoveKind, lr = 0) {
    if (this.sim.arc) this.urgent = true;
    this.out.push([IN.move, kind ? MOVES.indexOf(kind) + 1 : 0, Math.sign(lr)]);
  }
  callPlay(play: (typeof PLAYS)[number]) {
    this.out.push([IN.play, PLAYS.indexOf(play), 0]);
  }
  contest() {
    this.stamp();
    this.out.push([IN.contest, 0, 0]);
  }
  steal() {
    this.stamp();
    this.out.push([IN.steal, 0, 0]);
  }
  swap() {
    this.out.push([IN.swap, 0, 0]);
  }
  take(i: number) {
    this.out.push([IN.take, i, 0]);
  }
  callCover(cover: (typeof COVERS)[number]) {
    this.out.push([IN.cover, COVERS.indexOf(cover), 0]);
  }

  /** This phone's player right now. */
  mine(): Ent | null {
    const role = this.sim.offTeam === this.me ? 0 : 1;
    return this.sim.ents[this.sim.ctrl[role]] ?? null;
  }
  /** Events that arrived since the screen last asked. */
  takeEvents(): Ev[] {
    return this.fresh.splice(0);
  }
  /** A button is waiting (not only the stick). */
  private urgent = false;
  /**
   * Is it time to send, this many milliseconds after the last time? The stick waits its turn (under ten messages a second);
   * in the arcade game a button doesn't.
   */
  ready(since: number): boolean {
    return this.out.length > 0 && (since >= 130 || (this.urgent && since >= 45));
  }
  /** Thumbs to send now. */
  flush(): NetInput[] {
    this.urgent = false;
    return this.out.splice(0);
  }
}
