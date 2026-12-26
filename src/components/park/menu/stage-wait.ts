/**
 * Waiting for somebody to be drawn, so that it never ends in a dead screen. A try is given up when nothing moves for a while: a file that never
 * comes, a graphics card that let go of the picture. Then it is tried once more by itself, and after that the screen says so and offers a button.
 * The last try is left running: when he comes after all, the word goes away.
 */
export interface Waited {
  there(): boolean;
  /** The graphics card has let go of it. */
  lost(): boolean;
  stop(): void;
}
export type Word = "wait" | "there" | "stuck";
/** Seconds without him before it is tried again: while files come, and while the phone builds his paint (throwing that away would only start it anew). `good`: so long he has to stand there for all to be well again. */
export const PATIENCE = { files: 12, paint: 25, lost: 2, tries: 2, good: 20 } as const;
const TICK = 250;

export function waitForHim<S extends Waited>(o: {
  /** A new picture every time: one whose graphics were lost can't be used again. */
  open: () => Promise<S>;
  /** The stage of this try, or none. */
  got: (s: S | null) => void;
  say: (w: Word) => void;
  /** Nothing is drawn while the app is put away: that time doesn't count. */
  away?: () => boolean;
}): { again(): void; stop(): void } {
  let tries = 0;
  let now: { stage: S | null; quiet: number; gone: number; good: number; failed: boolean } | null = null;
  let word: Word | null = null;
  const say = (w: Word) => void (w !== word && o.say((word = w)));
  const leave = () => {
    const was = now;
    now = null;
    o.got(null);
    try {
      was?.stage?.stop();
    } catch {
      /* It is gone already. */
    }
  };
  const start = () => {
    if (now) leave();
    tries++;
    const mine = (now = { stage: null as S | null, quiet: 0, gone: 0, good: 0, failed: false as boolean });
    void Promise.resolve()
      .then(o.open)
      .then(
        (s) => {
          if (now !== mine) return s.stop();
          mine.stage = s;
          mine.quiet = 0;
          o.got(s);
        },
        (e: unknown) => {
          console.error("stage", e);
          mine.failed = true;
        },
      );
  };
  const tick = () => {
    if (!now || o.away?.()) return;
    const s = TICK / 1000;
    now.gone = now.stage?.lost() ? now.gone + s : 0;
    if (!now.gone && now.stage?.there()) {
      // (Lost again and again is not a new start each time.)
      if ((now.good += s) > PATIENCE.good) tries = 0;
      now.quiet = 0;
      return say("there");
    }
    now.quiet += s;
    // (A card that let go often gives the picture back in a moment by itself.)
    const over = now.failed || now.gone > PATIENCE.lost || now.quiet > (now.stage ? PATIENCE.paint : PATIENCE.files);
    if (!over) return void (word === "there" && say("wait"));
    if (tries < PATIENCE.tries) {
      say("wait");
      start();
    } else say("stuck");
  };
  say("wait");
  start();
  const id = setInterval(tick, TICK);
  return {
    again() {
      tries = PATIENCE.tries - 1;
      say("wait");
      start();
    },
    stop() {
      clearInterval(id);
      leave();
    },
  };
}
