/**
 * No animation is ever cut off (NEVER-CUT-OFF.md): the one measure both sports use. A page of one's own plays a clip where it is seen, projects the man's
 * head top, hands and feet to screen pixels about every 0.1 s, says what lies over the picture, and asks here. Pure: no three.js, no browser.
 */
export interface Rect { x: number; y: number; w: number; h: number }
export interface Frame {
  /** Seconds since the clip began. */
  t: number;
  /** Screen pixels by name ("head", "handL", "handR", "footL", "footR"); null: behind the camera. */
  points: Record<string, { x: number; y: number } | null>;
  /** What lies over the picture just now: buttons, cards, banners, the notch. */
  covers?: readonly Rect[] | undefined;
}
export interface Clip {
  id: string;
  /** Seconds, once through. */
  length: number;
  loop?: boolean | undefined;
  /** Seconds after the clip began that the scene moves on by itself; null or not said: only a tap ends it. */
  leaves?: number | null | undefined;
  /** A close-up of the face that is meant to be one: only the head counts. */
  closeUp?: boolean | undefined;
}
export interface Screen { w: number; h: number }
export interface Out {
  joint: string;
  /** The longest unbroken time out of the free picture, seconds. */
  seconds: number;
  /** The furthest out, pixels: past the screen's edge or deep into what covers him. */
  px: number;
  /** What did it: the screen's edge or something over the picture. */
  by: "edge" | "cover";
}
export interface Measured {
  id: string;
  screen: Screen;
  out: Out[];
  /** Seconds of the clip never seen because the scene left first (0: none). */
  early: number;
}

/** How far a point is out of the free picture (0: it is in it). */
export function outBy(p: { x: number; y: number } | null, screen: Screen, covers: readonly Rect[] = []): { px: number; by: Out["by"] } {
  if (!p) return { px: Math.max(screen.w, screen.h), by: "edge" };
  const edge = Math.max(0, -p.x, p.x - screen.w, -p.y, p.y - screen.h);
  if (edge > 0) return { px: edge, by: "edge" };
  let deep = 0;
  for (const r of covers) deep = Math.max(deep, Math.min(p.x - r.x, r.x + r.w - p.x, p.y - r.y, r.y + r.h - p.y));
  return { px: deep, by: "cover" };
}

/** Under this many pixels it is not seen. */
export const SLACK = 2;

export function measure(clip: Clip, screen: Screen, frames: readonly Frame[]): Measured {
  const step = frames.length > 1 ? (frames[frames.length - 1]!.t - frames[0]!.t) / (frames.length - 1) : 0.1;
  const runs = new Map<string, { run: number; out: Out }>();
  for (const f of frames) {
    for (const [joint, p] of Object.entries(f.points)) {
      if (clip.closeUp && joint !== "head") continue;
      const got = outBy(p, screen, f.covers);
      const was = runs.get(joint) ?? { run: 0, out: { joint, seconds: 0, px: 0, by: got.by } };
      was.run = got.px > SLACK ? was.run + step : 0;
      was.out.seconds = Math.max(was.out.seconds, was.run);
      if (got.px > SLACK && got.px > was.out.px) {
        was.out.px = got.px;
        was.out.by = got.by;
      }
      runs.set(joint, was);
    }
  }
  const out = [...runs.values()].map((r) => ({ ...r.out, seconds: Math.round(r.out.seconds * 100) / 100, px: Math.round(r.out.px) })).filter((o) => o.seconds > 0);
  // (A looping clip has been seen whole once it has gone round once.)
  const early = clip.leaves == null ? 0 : Math.max(0, Math.round((clip.length - clip.leaves) * 100) / 100);
  return { id: clip.id, screen, out: out.sort((a, b) => b.seconds - a.seconds || b.px - a.px), early };
}

/** Is it cut off at all (what a test fails on). */
export const cutOff = (m: Measured): boolean => m.out.length > 0 || m.early > 0.1;

/** For the list of the worst: seconds out, weighed by how far, and seconds never seen. */
export const badness = (m: Measured): number => m.out.reduce((n, o) => Math.max(n, o.seconds * (1 + o.px / Math.min(m.screen.w, m.screen.h))), 0) + m.early;

/** The screens every clip is measured on. */
export const SCREENS: readonly Screen[] = [{ w: 390, h: 844 }, { w: 844, h: 390 }, { w: 375, h: 667 }, { w: 568, h: 320 }, { w: 820, h: 1180 }];
