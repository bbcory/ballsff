/**
 * Nobody is drawn inside the man with the ball. Only where the OTHER man is drawn: the game has them apart, the picture did not always. Two
 * moments: beaten by a move, he stood on his foot while the game had him a step aside already, and was run through; and going up at a lay-up he
 * was carried across to the ball, through the man who has it. Now he steps off the line that man is running on and turns his shoulder as he is
 * passed, and in the air he stays on the side he is on. The man with the ball is never moved. Pure. Feet, seconds.
 */
export const GIVES = {
  /** Hips to hips, at least: as he is run by, and in the air. */
  room: 1.9,
  air: 1.8,
  /** (His hand on the ball: as near as that takes.) */
  block: 1.45,
  /** Seen coming this long before. */
  soon: 0.3,
  most: 2.8,
  /** Off balance beside him (a lunge, a stumble): his body no nearer than this, and drawn back by so much at the most. */
  reel: 2.15,
  drawn: 0.9,
  /** The half second after a shot, as he comes down: this far from him, by so much at the most, and how far over or under him it begins (feet). */
  down: 2.1,
  under: 2,
  high: [1.5, 4],
  /** Slower than this he runs by nobody. */
  runs: 3,
  quick: 17,
  back: 5,
  turn: 0.6,
} as const;
type Spot = { x: number; z: number };

export class GivesWay {
  x = 0;
  z = 0;
  vx = 0;
  vz = 0;
  /** How far his shoulders are turned out of the way (radians). */
  yaw = 0;
  private side = 0;
  /** `me`: his hips as drawn without this. `his`: where the game has him: that is where he is going to be. `h`: the man with the ball and how he is going (null: nobody to get out of the way of). */
  run(me: Spot, h: (Spot & { vx: number; vz: number; ball?: Spot }) | null, his: Spot, dt: number, snap: boolean) {
    if (snap || !h) return this.go(0, 0, 0, dt, snap);
    const v = Math.hypot(h.vx, h.vz);
    const [dx, dz] = [me.x - h.x, me.z - h.z];
    // (Where he is drawn now, with this in it: the side he is on is the side he stays on, whichever way that man turns.)
    const [nx, nz] = [dx + this.x, dz + this.z];
    if (v < GIVES.runs) {
      const d = Math.hypot(nx, nz) || 1;
      if (d >= GIVES.room) return this.go(0, 0, 0, dt, false);
      const by = Math.min(GIVES.most / d, GIVES.room / d);
      return this.go(nx * by - dx, nz * by - dz, 0, dt, false);
    }
    const [fx, fz] = [h.vx / v, h.vz / v];
    // (Sideways: off the line he is running on. How far on he is, less what he runs in the time he is seen coming.)
    const over = dx * -fz + dz * fx;
    const now = nx * -fz + nz * fx;
    const on = dx * fx + dz * fz;
    const left = on - Math.min(v * GIVES.soon, Math.max(0, on));
    if (Math.abs(left) >= GIVES.room) return this.go(0, 0, 0, dt, false);
    if (!this.side) {
      // (Right in front of him: away from the hand the ball is in, or the ball would go through him.)
      const b = h.ball ? (h.ball.x - h.x) * -fz + (h.ball.z - h.z) * fx : 0;
      const to = (his.x - h.x) * -fz + (his.z - h.z) * fx;
      this.side = Math.abs(over) > 0.9 ? Math.sign(over) : Math.abs(to) > 0.4 ? Math.sign(to) : Math.abs(b) > 0.3 ? -Math.sign(b) : over >= 0 ? 1 : -1;
    } else if (Math.abs(now) > 0.5) this.side = Math.sign(now);
    const by = Math.min(GIVES.most, Math.max(0, Math.sqrt(GIVES.room ** 2 - left ** 2) - over * this.side));
    this.go(-fz * this.side * by, fx * this.side * by, -this.side * GIVES.turn * Math.min(1, by / 0.8), dt, false);
  }
  /** Going up at him (`u` 0 … 1: how much of it there is yet): he stays on the side of him he went up on. */
  up(me: Spot, h: Spot, u: number, room: number, dt: number) {
    const [dx, dz] = [me.x - h.x, me.z - h.z];
    const { x: ax, z: az } = this.axis;
    const on = dx * ax + dz * az;
    const off = dz * ax - dx * az;
    const by = Math.abs(off) >= room ? 0 : Math.max(0, Math.sqrt(room ** 2 - off ** 2) - on) * u;
    // (Straight to it: what it makes up for is eased already.)
    [this.x, this.z, this.vx, this.vz] = [ax * by, az * by, 0, 0];
    this.yaw *= Math.exp(-dt * GIVES.back);
  }
  private reeling = 0;
  /** Off balance, his move carries his body a stride from where his feet are: not into the man with the ball (`h`: his chest as drawn; `me`: his own). What to add. */
  reels(me: Spot, h: Spot | null, dt: number, snap: boolean): Spot {
    this.reeling = snap ? 0 : this.reeling + ((h ? 1 : 0) - this.reeling) * (1 - Math.exp(-dt * 30));
    const [dx, dz] = h ? [me.x - h.x, me.z - h.z] : [0, 0];
    const d = Math.hypot(dx, dz);
    if (!h || d < 0.05 || d >= GIVES.reel) return { x: 0, z: 0 };
    const by = (Math.min(GIVES.drawn, GIVES.reel - d) * this.reeling) / d;
    return { x: dx * by, z: dz * by };
  }
  private readonly off_ = { x: 0, z: 0 };
  /** The man who has just shot comes down (`h`: his chest as drawn, `me`: this man's; `up`: how far one is over the other): not into each other. What to add. */
  under(me: Spot, h: Spot | null, up: number, dt: number, snap: boolean): Spot {
    const o = this.off_;
    let [gx, gz] = [0, 0];
    if (h) {
      const [dx, dz] = [me.x - h.x, me.z - h.z];
      const d = Math.hypot(dx, dz);
      const [lo, hi] = GIVES.high;
      const near = 1 - Math.min(1, Math.max(0, (Math.abs(up) - lo) / (hi - lo)));
      const by = d < GIVES.down ? Math.min(GIVES.under, GIVES.down - d) * near * near * (3 - 2 * near) : 0;
      // (Right over him there is no side: the one he is moved to already, or across the picture.)
      const l = Math.hypot(o.x, o.z);
      const [ux, uz] = d > 0.15 ? [dx / d, dz / d] : l > 0.05 ? [o.x / l, o.z / l] : [1, 0];
      [gx, gz] = [ux * by, uz * by];
    }
    const k = snap ? 1 : 1 - Math.exp(-dt * (Math.hypot(gx, gz) > Math.hypot(o.x, o.z) ? 24 : 5));
    o.x += (gx - o.x) * k;
    o.z += (gz - o.z) * k;
    if (!gx && !gz && Math.hypot(o.x, o.z) < 0.02) o.x = o.z = 0;
    return o;
  }
  private axis = { x: 1, z: 0 };
  /** As he goes up, (x, z) from him: beside him if he comes from behind, or else where he stands. */
  from(x: number, z: number, behind: boolean) {
    const l = Math.hypot(x, z);
    this.axis = behind || l < 0.3 ? { x: x < 0 ? -1 : 1, z: 0 } : { x: x / l, z: z / l };
  }
  /** He goes to where the game has him: this is let go of as fast as it came. */
  off(dt: number, snap: boolean) {
    this.go(0, 0, 0, dt, snap, GIVES.quick);
  }
  private go(gx: number, gz: number, turn: number, dt: number, snap: boolean, back: number = GIVES.back) {
    if (snap) return void ([this.x, this.z, this.vx, this.vz, this.yaw, this.side] = [0, 0, 0, 0, 0, 0]);
    // (Quickly out of the way, slowly back. On a spring that never overshoots.)
    const q = gx || gz ? GIVES.quick : back;
    const e = Math.exp(-q * dt);
    for (const [p, w, g] of [["x", "vx", gx], ["z", "vz", gz]] as const) {
      const a = this[p] - g;
      const b = this[w] + q * a;
      this[p] = g + (a + b * dt) * e;
      this[w] = (this[w] - q * b * dt) * e;
    }
    this.yaw += (turn - this.yaw) * (1 - Math.exp(-dt * (turn ? 14 : GIVES.back)));
    if (!gx && !gz && Math.hypot(this.x, this.z) < 0.03) [this.x, this.z, this.vx, this.vz, this.side] = [0, 0, 0, 0, 0];
  }
}
/** He looked beaten, and the game has him in front of the man with the ball all the same (`his`), a good step from where he is drawn (`at`). */
export function stillAhead(his: Spot, at: Spot, h: Spot & { vx: number; vz: number }) {
  const v = Math.hypot(h.vx, h.vz);
  return v > GIVES.runs && Math.hypot(his.x - at.x, his.z - at.z) > 0.6 && ((his.x - h.x) * h.vx + (his.z - h.z) * h.vz) / v > 1.2;
}
