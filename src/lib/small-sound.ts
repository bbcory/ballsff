/**
 * One audio engine for the small made sounds outside the arcade games: the daily games (components/games/kit.tsx) and the cards
 * (lib/card-sound.ts). The games themselves have their own, looked after more closely (rebuild/gameday/audio/keeper.ts; what is known of an
 * iPhone is in docs/sound.md). The same rules, for a sound now and then:
 *   - it starts only under a finger that is lifted. One made as a page opens is refused, and has to be asked again at the next tap;
 *   - a call, another app or a locked screen takes it away ("interrupted"), and it isn't always given back by itself;
 *   - what is played on a sleeping engine is all heard at once when it wakes: so only what was asked for just now is given to it.
 */
/** Seconds: a sound may wait for the engine this long; taps that didn't wake it before a new one is made; between two new ones. */
const WAITS = 0.35, DEAF = 0.8, RENEW = 4;
let ctx: AudioContext | null = null;
let armed = false, wished = false;
/** Since when it was last asked for, still asleep; since when taps have found it asleep; when it was made. (−1: it isn't.) */
let since = -1, deaf = -1, madeAt = -99;
const now = () => performance.now() / 1000;

function make() {
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  madeAt = now();
  deaf = since = -1;
  try {
    ctx = Ctor ? new Ctor() : null;
    // (Quiet when the phone is on silent, and never in the way of his own music.)
    const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
    if (ctx && session) session.type = "ambient";
  } catch {
    ctx = null;
  }
}
function quietly(f: () => Promise<void>) {
  try {
    void Promise.resolve(f()).catch(() => undefined);
  } catch {
    /* the next tap tries again */
  }
}
function tap() {
  const t = now();
  if (!ctx) {
    if (!wished) return;
    make();
  } else if (ctx.state === "running") return void (deaf = since = -1);
  else if (deaf >= 0 && t - deaf > DEAF && t - deaf <= 10 && t - madeAt > RENEW) {
    const old = ctx;
    quietly(() => old.close());
    make();
  }
  const c = ctx;
  if (!c) return;
  // (One just made hasn't had its chance yet; and what taps found long ago says nothing about now.)
  if (madeAt !== t && (deaf < 0 || t - deaf > 10)) deaf = t;
  since = t;
  quietly(() => c.resume());
}
function back() {
  const c = ctx;
  if (!c || document.visibilityState === "hidden" || c.state === "closed") return;
  // (It can say it runs and be silent: put to sleep and woken it is heard again.)
  if (c.state === "running") quietly(() => c.suspend());
  setTimeout(() => quietly(() => c.resume()), 250);
}
function arm() {
  if (armed) return;
  armed = true;
  for (const e of ["pointerup", "touchend", "click", "keydown"]) window.addEventListener(e, tap, { capture: true, passive: true });
  document.addEventListener("visibilitychange", back);
  window.addEventListener("pageshow", (e) => e.persisted && back());
}

/** Sounds may come that no tap asks for itself (a pack that opens by its own clock): the next tap, whatever it is on, starts the engine. */
export function wishSound(on: boolean) {
  wished = on;
  if (on && typeof window !== "undefined") arm();
}
/** The engine for a sound right now, or null when it can't be heard. */
export function smallEngine(): AudioContext | null {
  if (typeof window === "undefined") return null;
  arm();
  if (!ctx || ctx.state === "closed") make();
  const c = ctx;
  if (!c) return null;
  if (c.state === "running") {
    since = -1;
    return c;
  }
  const t = now();
  if (since < 0) since = t;
  quietly(() => c.resume());
  return t - since < WAITS ? c : null;
}
/** For the tests. */
export const forgetEngine = () => void ((ctx = null), (since = deaf = -1), (madeAt = -99), (wished = false));
