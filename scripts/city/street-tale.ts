/**
 * City · a scene of his career told out on the street, one maker for all of them: he comes up to somebody, the camera goes from behind him to
 * two or three quiet places and looks at who speaks, he answers with a button, and it goes back behind him: his thumb never leaves the street.
 * What is said is the career's (tale-talk.ts); who stands where, what is looked at and what is done is data (street-tales.ts). Feet, seconds.
 */
import type { TaleShow } from "@/lib/career/tale/engine";
import { TaleTalk } from "./tale-talk";

export type P3 = [number, number, number];
export interface View { from: P3; to: P3; /** Upright, for a wide picture. */ deg: number; /** Held upright, where that needs a place of its own. */ up?: Partial<Omit<View, "up">> }
/** What a scene can do besides talking: told once a picture while it is on. */
export interface Doing {
  /** Which line, and how far into it; `null` while he is asked. */
  line: { id: string; t: string } | null;
  since: number;
  /** Seconds since he answered, and what. */
  pick: string | null;
  dt: number;
}
export interface Place {
  /** In another part of town than Coral Street (elsewhere-tale.ts). */
  part?: "field" | "hoops";
  /** On the sign when he is near ("LOU"). */
  sign: string;
  /** Where the bubble hangs. */
  mark: P3;
  /** Where he stands for it, and which way he faces. */
  him: { x: number; z: number; turn: number };
  /** Only from sunset to sunrise: what is said is said in the evening. */
  evening?: true;
  /** From how near it can begin. */
  near: number;
  /** Which picture each speaker has. */
  who: Readonly<Record<string, string>>;
  /** Which picture everybody else has who speaks (somebody on the phone: him). */
  others?: string;
  /** Which picture a line has that is about something else. */
  seen?: readonly { says: RegExp; shot: string }[];
  /** `all` (him and them) and `you` there always are. */
  shots: Readonly<Record<string, View>> & { all: View; you: View };
  /** Which way the camera behind him looks when it is over: with room behind him. */
  after: number;
  /** On the way in and out the camera goes by here, round what stands between. */
  by?: P3;
  /** The body in the street that speaks for a speaker (notice.ts moves its head, hand and mouth). */
  body: Readonly<Record<string, string>>;
}
export const shotOf = (p: Place, b: { id: string; t: string }): string => p.seen?.find((s) => s.says.test(b.t))?.shot ?? (b.id === "you" ? "you" : (p.who[b.id] ?? (b.id === "narrator" ? "all" : (p.others ?? "all"))));
export const upright = (v: View, wide: boolean): Omit<View, "up"> => (wide ? v : { from: v.up?.from ?? v.from, to: v.up?.to ?? v.to, deg: v.up?.deg ?? v.deg * 1.4 });

const smooth = (u: number) => { const t = Math.min(1, Math.max(0, u)); return t * t * (3 - 2 * t); };
const mix = (a: P3, b: P3, k: number): P3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
/** From one place to another looking on at things: where it looks is worked out as a way and not as a point, so a far point doesn't whip round. */
export function between(a: Omit<View, "up">, b: Omit<View, "up">, k: number): Omit<View, "up"> {
  const way = (v: Omit<View, "up">): P3 => { const d: P3 = [v.to[0] - v.from[0], v.to[1] - v.from[1], v.to[2] - v.from[2]], l = Math.hypot(...d) || 1; return [d[0] / l, d[1] / l, d[2] / l]; };
  const [wa, wb] = [way(a), way(b)];
  const [ya, yb] = [Math.atan2(wa[0], wa[2]), Math.atan2(wb[0], wb[2])];
  const y = ya + Math.atan2(Math.sin(yb - ya), Math.cos(yb - ya)) * k, p = Math.asin(wa[1]) + (Math.asin(wb[1]) - Math.asin(wa[1])) * k;
  const from = mix(a.from, b.from, k);
  return { from, to: [from[0] + Math.sin(y) * Math.cos(p) * 10, from[1] + Math.sin(p) * 10, from[2] + Math.cos(y) * Math.cos(p) * 10], deg: a.deg + (b.deg - a.deg) * k };
}

/** The same, bent toward a place on the way. */
/** How far apart two cameras look along the ground, in radians. */
export const apart = (a: Omit<View, "up">, b: Omit<View, "up">) => {
  const way = (v: Omit<View, "up">) => Math.atan2(v.to[0] - v.from[0], v.to[2] - v.from[2]);
  return Math.abs(Math.atan2(Math.sin(way(a) - way(b)), Math.cos(way(a) - way(b))));
};

export const round = (a: Omit<View, "up">, b: Omit<View, "up">, k: number, by?: P3): Omit<View, "up"> => {
  const v = between(a, b, k);
  if (!by) return v;
  const w = 2 * k * (1 - k), off = [0, 1, 2].map((i) => w * (by[i]! - (a.from[i]! + b.from[i]!) / 2)) as P3;
  return { ...v, from: [v.from[0] + off[0], v.from[1] + off[1], v.from[2] + off[2]], to: [v.to[0] + off[0], v.to[1] + off[1], v.to[2] + off[2]] };
};

/** Held upright the picture is narrow: on the way in it turns to what it goes to at once (by half way), from wherever it now stands. */
export const toward = (first: Omit<View, "up">, v: Omit<View, "up">, at: Omit<View, "up">, u: number): Omit<View, "up"> => {
  // (Over his head, not through him.)
  const from: P3 = [v.from[0], v.from[1] + 4.5 * Math.sin(Math.PI * Math.min(1, u)), v.from[2]];
  const way = between({ ...v, from, to: [from[0] + first.to[0] - first.from[0], from[1] + first.to[1] - first.from[1], from[2] + first.to[2] - first.from[2]] }, { ...v, from, to: at.to }, smooth(u * 2));
  // (The point looked at stays as far off as what it goes to: whoever stands short of that point is thinned away, and that was them.)
  const far = Math.hypot(at.to[0] - from[0], at.to[1] - from[1], at.to[2] - from[2]) / 10;
  return { ...v, from, to: [0, 1, 2].map((i) => from[i]! + (way.to[i]! - from[i]!) * far) as P3 };
};

export interface Street {
  over: HTMLElement;
  /** Him: where he is, and put him somewhere (feet a second he goes there). */
  me: { x: number; z: number; heading: number };
  wide(): boolean;
  view(v: Omit<View, "up">): void;
  /** Where the camera behind him would be now. */
  behind(): Omit<View, "up">;
  /** And from now on it looks this way. */
  turn(yaw: number): void;
  says(body: string, on: boolean): void;
  /** Everything of a scene that isn't talk: once a picture. */
  does?(d: Doing): void;
  /** Something is still being done that he should see before it goes on. */
  holds?(): boolean;
}

/** In and out of a scene the camera takes this long. */
const [IN, OUT] = [1.3, 1.5];
export class StreetTale {
  on = true;
  private t = 0;
  private shot = "";
  private shotAt = 0;
  private came = false;
  private ends = -1;
  private last: Omit<View, "up">;
  private readonly first: Omit<View, "up">;
  private readonly start: { x: number; z: number; turn: number };
  private readonly talk: TaleTalk;
  constructor(readonly place: Place, show: TaleShow, private readonly s: Street, done: (pick: string) => void) {
    this.first = this.last = s.behind();
    s.turn(place.after);
    this.start = { x: s.me.x, z: s.me.z, turn: s.me.heading };
    this.talk = new TaleTalk(s.over, show, {
      line: (b) => this.cut(shotOf(place, b)),
      asks: () => this.cut("you"),
      done,
      ends: () => (this.ends = this.t),
      ...(s.holds ? { holds: () => s.holds!() } : {}),
    });
    this.talk.next();
  }
  private cut(to: string) {
    if (to === this.shot) return;
    [this.shot, this.shotAt] = [this.place.shots[to] ? to : "all", this.t];
  }
  /** How fast his legs go (feet a second), for his body. */
  speed = 0;
  step(dt: number) {
    if (!this.on) return;
    this.t += dt;
    this.talk.step(dt);
    const { place, s, talk, start } = this;
    // The last few feet he walks by himself, and turns to them.
    const { x, z, turn } = place.him, far = Math.hypot(x - start.x, z - start.z), long = Math.max(0.5, far / 6);
    const k = smooth(this.t / long), was = [s.me.x, s.me.z] as const;
    if (this.t < long + 0.6) {
      [s.me.x, s.me.z] = [start.x + (x - start.x) * k, start.z + (z - start.z) * k];
      const way = far > 1 && k < 0.8 ? Math.atan2(x - start.x, z - start.z) : turn;
      s.me.heading += Math.atan2(Math.sin(way - s.me.heading), Math.cos(way - s.me.heading)) * (1 - Math.exp(-8 * dt));
    }
    this.speed = dt > 0 ? Math.hypot(s.me.x - was[0], s.me.z - was[1]) / dt : 0;
    const b = talk.line;
    // (Several may share a body, one of them in a scene: by the body, or the next name shuts the mouth of the one who talks.)
    const on = talk.speaking && b ? place.body[b.id] : undefined;
    for (const body of new Set(Object.values(place.body))) s.says(body, body === on);
    s.does?.({ line: talk.asking || talk.over ? null : (b ?? null), since: talk.since, pick: talk.pick, dt });
    this.film();
  }
  private film() {
    const { place, s } = this;
    if (this.ends >= 0) {
      const b = s.behind();
      // (Looking the other way from where it is going, a sweep passes over his head or through a fence: then it cuts, as between shots.)
      if (!place.by && apart(this.last, b) > 1.7) {
        s.view(b);
        this.on = false;
        return;
      }
      const k = smooth((this.t - this.ends) / OUT);
      s.view(round(this.last, s.behind(), k, place.by));
      if (k >= 1) this.on = false;
      return;
    }
    const v = upright(place.shots[this.shot] ?? place.shots.all, s.wide());
    // A slow step nearer, and no more.
    const near = 0.06 * (1 - Math.exp(-(this.t - this.shotAt) / 7));
    const at = { ...v, from: mix(v.from, v.to, near) };
    // (The first picture is come to, from behind him; after that it cuts.)
    if (this.t >= IN) this.came = true;
    const u = this.t / IN;
    this.last = this.came || this.shotAt > 0 ? at : s.wide() ? round(this.first, at, smooth(u), place.by) : toward(this.first, round(this.first, at, smooth(u), place.by), at, u);
    s.view(this.last);
  }
}
