/**
 * Keeps the phone's audio engine alive for as long as a game wants it. An iPhone takes it away for a call, an alarm, a locked
 * screen or another app, and doesn't always give it back. What is known of it (docs/sound.md, "An iPhone's rules"):
 *   - it can stay "interrupted" until somebody asks for it back;
 *   - it can say "running" with its clock standing still; asking then does nothing, but putting it to sleep and waking it does;
 *   - the answer to asking may never come, so it is never waited for;
 *   - a new engine only starts under a finger, and a finger counts when it is lifted, not when it lands.
 * So it is put to sleep and woken once at every return, its clock is watched, and if none of that helps the next tap makes a
 * new one. It never starts before the first tap, and it leaves the engine alone while nobody asks for it.
 */
export interface World {
  make(): AudioContext;
  /** Seconds that never stop. */
  now(): number;
  /** The app is on the screen. */
  shown(): boolean;
}
/** Seconds: a "running" clock may stand still; between sleep and waking; between two askings; between two new engines; how long a game's asking counts. */
const STILL = 0.8;
/** Seconds within which events are one and the same finger (touchend, pointerup, click). */
const SAME_FINGER = 0.3;
const NAP = 0.25;
const AGAIN = 1;
const RENEW = 4;
const WANTED = 3;

export class Keeper {
  private ctx: AudioContext | null = null;
  /** The clock as last seen, and since when it hasn't moved. */
  private clock = -1;
  private moved = 0;
  private askedAt = -99;
  private newAt = -99;
  private wantedAt = -99;
  /** When it was put to sleep to be woken again (−1 = it wasn't). */
  private napAt = -1;
  /** It was woken from a nap and its clock hasn't moved since: only a new one helps. */
  private napped = false;
  private lost = false;
  /** It was built ahead of any tap and has not run yet: it gets little patience. */
  private early = false;
  /** Since when taps have found it asleep (−1 = they haven't). */
  private deafAt = -1;
  constructor(private readonly w: World) {}

  /** A game wants sound (its screen was touched). */
  want() {
    this.wantedAt = this.w.now();
  }

  /**
   * Built ahead, while a page loads: building the engine can hold the page for a second or more, and a tap must not pay for it. It sleeps until a tap
   * wakes it (an iPhone lets one be built without a finger, and be woken only by one).
   */
  ready() {
    if (this.ctx) return;
    try {
      this.ctx = this.w.make();
      this.early = true;
      this.rest();
    } catch {
      this.ctx = null;
    }
  }

  /** A finger was lifted, a mouse or a key pressed: what a phone takes for a person's say-so. */
  tap() {
    const t = this.w.now();
    if (t - this.wantedAt > WANTED) return;
    const c = this.ctx;
    if (!c || c.state === "closed" || this.lost) return void this.renew(t);
    if (c.state === "running" || this.napAt >= 0) {
      this.early = false;
      this.deafAt = -1;
      return;
    }
    if (this.deafAt < 0) this.deafAt = t;
    // (Asked at an earlier tap and still asleep: it isn't coming back.)
    // (One built ahead that a tap has not woken: a new one, built inside this tap as it always was. Not the same finger's next event.)
    else if (t - this.deafAt > (this.early ? SAME_FINGER : STILL)) return void this.renew(t);
    this.wake(t, true);
  }

  /** The app is back on the screen. */
  back() {
    const c = this.ctx;
    this.rest();
    if (!c || c.state === "closed") return;
    // (Whatever it says about itself: sometimes it runs, its clock moves, and nothing is heard.)
    if (c.state === "running") this.nap(c, this.w.now());
    else this.askedAt = -99;
  }

  /** The engine, if it can be heard right now. A game asks every frame, and that is when everything here happens. */
  get(): AudioContext | null {
    const t = (this.wantedAt = this.w.now());
    const c = this.ctx;
    if (!c || !this.w.shown() || c.state === "closed") return null;
    if (this.napAt >= 0) {
      if (t - this.napAt < NAP) return null;
      this.napAt = -1;
      this.rest();
      this.wake(t, true);
      return null;
    }
    if (c.state !== "running") {
      this.wake(t);
      return null;
    }
    if (c.currentTime !== this.clock) {
      this.clock = c.currentTime;
      this.moved = t;
      this.napped = this.lost = false;
      return c;
    }
    // (Just woken, it has to show that it goes before anything is played on it.)
    if (t - this.moved <= STILL) return this.napped ? null : c;
    // Says it runs, and doesn't.
    if (this.napped) this.lost = true;
    else this.nap(c, t);
    return null;
  }

  private rest() {
    // (Its clock as it is: only one that goes on from here is alive.)
    this.clock = this.ctx?.currentTime ?? -1;
    this.moved = this.w.now();
  }
  private nap(c: AudioContext, t: number) {
    this.napAt = t;
    this.napped = true;
    this.quietly(() => c.suspend());
  }
  private wake(t: number, now = false) {
    const c = this.ctx;
    if (!c || (!now && t - this.askedAt < AGAIN)) return;
    this.askedAt = t;
    this.quietly(() =>
      c.resume().catch((why: unknown) => {
        // (Built ahead and it says no: the next tap builds another.)
        if (this.early && this.ctx === c) this.lost = true;
        throw why;
      }),
    );
  }
  private quietly(f: () => Promise<void>) {
    try {
      void Promise.resolve(f()).catch(() => undefined);
    } catch {
      /* the next frame or tap tries again */
    }
  }
  private renew(t: number) {
    if (t - this.newAt < RENEW) return;
    this.newAt = t;
    const old = this.ctx;
    this.ctx = null;
    this.lost = this.napped = this.early = false;
    this.napAt = this.deafAt = -1;
    this.rest();
    // (The old one goes first: a phone may not like many.)
    if (old && old.state !== "closed") this.quietly(() => old.close());
    try {
      this.ctx = this.w.make();
      this.wake(t, true);
    } catch {
      this.ctx = null;
    }
  }
}
