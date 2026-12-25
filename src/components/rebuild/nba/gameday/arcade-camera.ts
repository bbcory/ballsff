/**
 * Rebuild NBA · Gameday — the arcade look's camera on a tall picture. The ordinary one hangs at a fixed distance, which
 * on a narrow screen makes everybody small and still loses men off both sides. This one works out, every frame, the
 * closest place from which everything that matters is inside the picture, and glides there: out fast, in slowly.
 * It never turns, so "up" is always straight at the basket. Pure numbers, in the attacking team's view: x across from
 * the middle, y up, z away from the baseline being attacked. (three.js is not needed here.)
 */
export interface Spot {
  x: number;
  y: number;
  z: number;
}
export interface Want {
  /** Must be in the picture, whatever it costs. */
  must: Spot[];
  /** Wanted too, nearest to mattering first: each is taken in only while he stays at least `least` big. */
  hope: Spot[];
  /** The ball is out on a side, or on its way to the basket: it may back off further to keep the others in. */
  wide: boolean;
}

/** How far down it looks, and how tall the picture's angle is. */
export const TILT = 0.4;
/** The part of the picture that counts, from its middle: sides, top (the score sits above it) and bottom (thumbs). */
const SIDE = 0.9;
const TOP = 0.72;
const LOW = 0.66;
/** Never closer than this to what it looks at, so a lone man isn't a close-up; never further than this for a man on the wing. */
const SET = { fov: 50, near: 46, far: 80, wing: 112, pan: 5, out: 5, in: 1.2 };

const c = Math.cos(TILT);
const n = Math.sin(TILT);
/** A spot in the camera's own directions: right, up, forward. */
const turn = (p: Spot): [number, number, number] => [p.x, p.y * c - p.z * n, -p.y * n - p.z * c];

export class TallCamera {
  /** (The test page turns these to find the best ones.) */
  readonly set = { ...SET };
  readonly at: Spot = { x: 0, y: 30, z: 80 };
  private u = 0;
  private v = 0;
  private w = 0;
  private started = false;

  /** How far left, right, up and down the camera may stand (at the start of its own forward line) and still see all of `list`. */
  private edges(
    list: Spot[],
    sx: number,
    st: number,
    sl: number,
  ): [number, number, number, number] {
    let left = -1e9;
    let right = 1e9;
    let top = -1e9;
    let low = 1e9;
    for (const s of list) {
      const [a, b, d] = turn(s);
      left = Math.max(left, a - sx * d);
      right = Math.min(right, a + sx * d);
      top = Math.max(top, b - st * d);
      low = Math.min(low, b + sl * d);
    }
    return [left, right, top, low];
  }
  /** The closest place that holds all of `list`. */
  private fit(list: Spot[], kx: number, ky: number): [number, number, number] {
    const [left, right, top, low] = this.edges(list, kx * SIDE, ky * TOP, ky * LOW);
    const wide = (right - left) / (2 * kx * SIDE);
    const tall = (low - top) / (ky * (TOP + LOW));
    const w = Math.min(wide, tall);
    // Whatever room is left over goes evenly to both sides of it.
    const x0 = left + kx * SIDE * w;
    const x1 = right - kx * SIDE * w;
    const y0 = top + ky * TOP * w;
    const y1 = low - ky * LOW * w;
    return [(x0 + x1) / 2, (y0 + y1) / 2, w];
  }

  /** `aspect` = the picture's width over its height. `on` = the man (or ball) it is about. */
  step(want: Want, on: Spot, aspect: number, dt: number, snap: boolean) {
    const ky = Math.tan((this.set.fov * Math.PI) / 360);
    const kx = ky * aspect;
    const depth = turn(on)[2];
    const list = [...want.must];
    let best = this.fit(list, kx, ky);
    for (const h of want.hope) {
      const more = this.fit([...list, h], kx, ky);
      if (depth - more[2] > (want.wide ? this.set.wing : this.set.far)) continue;
      list.push(h);
      best = more;
    }
    const [u, v] = best;
    // Not a close-up: back off along the way it looks.
    const w = Math.min(best[2], depth - this.set.near);
    const k = (rate: number) => (snap || !this.started ? 1 : 1 - Math.exp(-dt * rate));
    this.started = true;
    this.w += (w - this.w) * k(w < this.w ? this.set.out : this.set.in);
    this.u += (u - this.u) * k(this.set.pan);
    this.v += (v - this.v) * k(this.set.pan);
    // However fast things went, what must be seen is: the glide gives way at the very edge of the picture.
    const [a, b, d, e] = this.edges(want.must, kx * 0.97, ky * 0.9, ky * 0.9);
    const most = snap ? 1e9 : dt * 120;
    const give = (now: number, to: number) => now + Math.min(most, Math.max(-most, to - now));
    this.w = give(this.w, Math.min(this.w, (b - a) / (kx * 1.94), (e - d) / (ky * 1.8)));
    this.u = give(
      this.u,
      Math.min(b - kx * 0.97 * this.w, Math.max(a + kx * 0.97 * this.w, this.u)),
    );
    this.v = give(this.v, Math.min(e - ky * 0.9 * this.w, Math.max(d + ky * 0.9 * this.w, this.v)));
    // Back from the camera's directions to the floor's.
    this.at.x = this.u;
    this.at.y = this.v * c - this.w * n;
    this.at.z = -this.v * n - this.w * c;
  }
}
