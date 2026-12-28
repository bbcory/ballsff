/**
 * City · a room is made out of sight while he walks up to its door, so it stands there when he goes in (its shaders were most of the wait:
 * 2 to 3 seconds of "Opening"). One room at a time, and it is let go of when he walks off again.
 */

/** Within this many feet of the door it is begun, and kept until he is this far off. */
export const AHEAD = { begin: 30, keep: 45 } as const;
/** Only from the doors' own side of the street: somebody passing across the road builds nothing. */
const SIDE = -12;

/** Which room should be standing for somebody at (x, z), with `held` standing now. */
export function roomFor<R extends string>(x: number, z: number, doors: readonly (readonly [R, number, number])[], held: R | null): R | null {
  if (x > SIDE) return null;
  let best: R | null = null, far = Infinity;
  for (const [room, dx, dz] of doors) {
    const d = Math.hypot(x - dx, z - dz);
    if (d < (room === held ? AHEAD.keep : AHEAD.begin) && d < far) [best, far] = [room, d];
  }
  return best;
}

/** `out` is the room's own way back to the street; `seen`: he is in it (until then it need not draw). The answer closes it. */
export type Make<R, G> = (room: R, host: HTMLElement, out: (got?: G) => void, seen: () => boolean) => Promise<() => void>;

export function roomsAhead<R extends string, G>(make: Make<R, G>, newHost: () => HTMLElement) {
  type Held = { room: R; host: HTMLElement; seen: boolean; out: ((got?: G) => void) | null; made: Promise<() => void>; broke: boolean };
  let held: Held | null = null;
  /** The room he has just been in: he stands at its door coming out, and it is not made again until he has walked off. */
  let spent: R | null = null;
  const drop = (): void => {
    const h = held;
    held = null;
    // (One still being made is closed as soon as it is there.)
    if (h) void h.made.then((close) => (close(), h.host.remove()), () => h.host.remove());
  };
  return {
    drop,
    get room(): R | null {
      return held?.room ?? null;
    },
    ahead(room: R | null): void {
      if (room && room === spent) return drop();
      spent = null;
      if (room === (held?.room ?? null)) return;
      drop();
      if (!room) return;
      const host = newHost();
      host.style.visibility = "hidden";
      const h = { room, host, seen: false, out: null, broke: false } as unknown as Held;
      held = h;
      h.made = make(room, host, (got) => h.out?.(got), () => h.seen);
      // (Broke off out of sight: nothing is said, and it is not tried again until he has walked off. At the door it is made as always.)
      h.made.catch(() => void (h.broke = true));
    },
    /** He goes in: the room that stands ready for this door, now seen, or null. */
    take(room: R, out: (got?: G) => void): { host: HTMLElement; made: Promise<() => void> } | null {
      const h = held;
      spent = room;
      if (!h || h.room !== room || h.broke) return void drop(), null;
      held = null;
      [h.seen, h.out, h.host.style.visibility] = [true, out, ""];
      return { host: h.host, made: h.made };
    },
  };
}
