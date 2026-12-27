/**
 * TWO ON TWO, the person covers (Cory: "defense, make it a skill thing"): the same quarterback, the same two receivers, and he is one of the two corners. Everything else is
 * two-on-two.ts's.
 *
 *  THE READ. The quarterback looks from one man to the other and throws to whoever is free. Right on his own man (`close`), the ball goes elsewhere or can be taken away; left alone,
 *  that one gets it. But his eyes and his wind-up say where it goes: whoever leaves his man in that moment, and not before, gets to the other one's ball.
 *  THE BALL. JUMP as it comes: a hand on it. Was he right on the man it is for as it was thrown, or is he there in time for the other one's, he can hold on to it.
 *  THE TACKLE. Whoever caught it makes for the end zone: get to him, or DIVE.
 *
 * He looks at the quarterback, the end zone he keeps them out of is behind him; the picture never turns.
 */
import { LEAP, type Man } from "./air";
import { YOU } from "./air-practice";
import { COVERS } from "./cover-one";
import { FIELD_W, type Play } from "./design";
import type { PlayOptions } from "./sim";
import { TwoOnTwo } from "./two-on-two";

export const KEEPS = {
  /** Right on his man: this near (yards). */
  close: 3,
  /** The other one's ball is his as well once he is this near to where it comes down. */
  joins: 4.5,
  /** He brings him down on his feet, in a dive, and not in the first moment after the catch. */
  near: 1.2, dive: 1.95, after: 0.15,
  /** The man with the ball goes round whoever comes at him: this near, for so long, not again for so long. */
  dodge: { near: 3.2, lasts: 0.28, rests: 1.3 },
} as const;

export class YouCover extends TwoOnTwo {
  /** The receiver he covers. */
  readonly his: Man;
  private hisLeg = 0;
  /** As it was thrown: was he right on the man it is for. Null: not thrown yet. */
  onHim: boolean | null = null;
  /** Where the man with the ball was brought down (for the picture: the two roll on a little). */
  fell: { x: number; y: number } | null = null;
  private dodged = -9;
  private dodgeTo: -1 | 0 | 1 = 0;

  constructor(o: Omit<PlayOptions, "play" | "look"> & { play: Play }, way: number, side: -1 | 1, level: number, far: number) {
    super(o, way, side, level, far);
    this.his = this.me;
    const me = this.cb1;
    (this as unknown as { me: Man }).me = me;
    delete me.plain;
    // (Until he is right on it he only knocks it away.)
    Object.assign(me, { slaps: { ...YOU.slaps, holds: -1 }, fights: YOU.fights });
    // (He looks at the passer: what is up in the picture is down the field.)
    this.heading = this.from = this.to = Math.PI;
  }
  // (The base asks for it before this one is through its own constructor.)
  protected override get first1(): Man {
    return this.his ?? this.me;
  }
  /** Right on his man, just now. */
  get close(): boolean {
    return Math.hypot(this.me.x - this.his.x, this.me.y - this.his.y) <= KEEPS.close;
  }
  override get feel() {
    return super.feel;
  }
  override set feel(f) {
    super.feel = f;
    const r = YOU.reach[f];
    Object.assign(this.me, { hands: r.hands, slaps: { ...YOU.slaps, deep: r.deep, holds: -1 } });
  }
  /** The person steers him, nobody else. */
  protected override covers(m: Man) {
    if (m === this.me) return;
    return super.covers(m);
  }
  protected override toss() {
    const out = super.toss(), m = this.wr, c = this.me;
    this.onHim = m === this.his && this.close;
    if (this.onHim) this.canHold();
    this.free.events.push(`read:${c.id}:${this.onHim ? "on" : m === this.his ? "lost" : "near"}`);
    return out;
  }
  private canHold() {
    Object.assign(this.me, { slaps: { ...this.me.slaps!, holds: COVERS.on.holds, deep: COVERS.on.deep }, hands: this.me.hands * COVERS.on.hands, fights: COVERS.on.fights });
  }
  protected override others(dt: number) {
    const w = this.free, m = this.his;
    // (Before the base: it moves the pair the ball isn't for.)
    if (this.gone < 0) this.hisLeg = this.goesWay(m, this.ways.you, this.hisLeg, this.me);
    super.others(dt);
    if (this.gone < 0) return;
    if (this.wr === m) {
      if (this.end) m.stick = this.carry && !this.carry.over ? this.homes(m) : [0, 0];
      else if (this.t - this.gone > 0.12) this.plays(m, 0);
    }
    // (The other one's: he has left his own for it, and is there in time.)
    const b = w.ball;
    if (this.wr !== m && !this.end && b && !w.men.includes(this.me) && Math.hypot(b.aim.x - this.me.x, b.aim.y - this.me.y) < KEEPS.joins) {
      w.men = [...w.men, this.me];
      w.stale = true;
      this.canHold();
    }
  }
  /** With the ball: for the end zone, and round whoever comes at him from the front. */
  private homes(m: Man): [number, number] {
    const D = KEEPS.dodge, c = [this.cb1, this.cb2].filter((x) => x.down <= 0 && x.y > m.y - 0.8).sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y))[0];
    if (c && Math.hypot(c.x - m.x, c.y - m.y) < D.near && this.t - this.dodged > D.rests) {
      this.dodged = this.t;
      const way = (this.dodgeTo = m.x < 6 ? 1 : m.x > FIELD_W - 6 ? -1 : c.x > m.x ? -1 : 1);
      // (For the pictures only: a juke, as everybody else's, already seen by the rules, or it would put the other corner on the ground. He goes up the field, so his right is +x.)
      this.sawMove = this.move = { kind: "juke", at: this.t, way, turn: Math.PI / 2, speed: Math.hypot(m.vx, m.vy), foe: c.id, won: null };
    }
    if (this.t - this.dodged < D.lasts) return [this.dodgeTo, 0.35];
    return [m.x < 3 ? 0.4 : m.x > FIELD_W - 3 ? -0.4 : 0, 1];
  }
  /** Theirs has it: no duel of the base's, he has to be brought down. */
  protected override runsOn() {
    const c = this.carry, m = this.wr, w = this.free;
    if (!c || c.over) return;
    c.yards = m.y - c.y;
    const ends = (how: "tackled" | "out" | "touchdown" | "down") => ((c.over = how), (c.overAt = this.t), void w.events.push(`ran:${m.id}:${how}`));
    if (m.y >= this.goal) return w.events.push(`td:${m.id}`), ends("touchdown");
    if (m.down > 0) return ends("down");
    if (m.x <= w.left + 0.41 || m.x >= w.right - 0.41) return ends("out");
    if (m.leap || this.t - c.at < KEEPS.after) return;
    for (const d of [this.me, this.me === this.cb1 ? this.cb2 : this.cb1]) {
      const far = Math.hypot(d.x - m.x, d.y - m.y), his = d === this.me;
      if (his ? (!d.leap && d.down <= 0 && far < KEEPS.near) || (d.leap?.kind === "dive" && far < KEEPS.dive) : !d.leap && d.down <= 0 && this.t - c.at > 0.6 && this.t >= this.stands && far < KEEPS.near) return (this.fell = { x: m.x, y: m.y }), w.events.push(`tackle:${m.id}:${d.id}`), ends("tackled");
    }
  }
  /** His press, by the ball: a hand on it counts, that is what he is there for. */
  protected override howTimed() {
    const was = super.howTimed(), m = this.me, w = this.free, got = w.held === m.id || w.events.slice(this.n0).some((e) => e === `hands:${m.id}:swat`);
    const off = this.jumped?.kind === "jump" ? w.t - this.jumped.at - LEAP.jump.peak : null, perfect = got && off !== null && Math.abs(off - COVERS.perfect.at) <= COVERS.perfect.near;
    return { ...was, perfect, ...(perfect ? { timed: "perfect" as const } : {}), over: false };
  }
}
