/**
 * The sounds of the City's rooms (Pack Day, the Shoe Wall, Fresh Cuts) and of the story's scenes: a few soft ones, each only when the page says so.
 * Nothing before the first touch, and quiet when the phone is on silent.
 *   import { roomSound } from "@/components/rebuild/gameday/audio/rooms";  roomSound("tear")
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import { soundKept } from "@/lib/switches";
import { dice, making, RATE } from "./bodies";
import { LOUDNESS } from "./level";
import { volumeOf } from "./volumes";
import { appEngine } from "./play";
import * as M from "./room-makers";

export type Room = keyof typeof SOUNDS;
const SOUNDS = {
  slide: { make: M.slide, vol: 0.18 },
  tear: { make: M.tear, vol: 0.2 },
  flip: { make: M.flip, vol: 0.2 },
  shoeOn: { make: M.shoeOn, vol: 0.22 },
  cape: { make: M.cape, vol: 0.14 },
  clippers: { make: M.clippers, vol: 0.1 },
  snips: { make: M.snips, vol: 0.14 },
  buzz: { make: M.phone, vol: 0.2 },
  knock: { make: M.knock, vol: 0.22 },
  door: { make: M.roomDoor, vol: 0.2 },
} as const;
/** So long between two of the same (seconds): a finger that moves says `tear` many times. */
const GAP = 0.11;

let ctx: AudioContext | null = null;
let touched = false;
const made = new Map<string, AudioBuffer>();
const last = new Map<Room, { at: number; take: number }>();
if (typeof window !== "undefined")
  for (const e of ["pointerup", "touchend", "click", "keydown", "pointerdown"])
    window.addEventListener(e, () => (touched = true), { capture: true, passive: true });

function engine(): AudioContext | null {
  if (typeof window === "undefined" || !touched) return null;
  // (In the app its own engine, which obeys the Sound setting; a City page on its own makes one.)
  const app = appEngine();
  if (app !== undefined) return app;
  try {
    // (A City page. New look: the one Sound setting of everything played, lib/switches.ts. Old look: the City's own Sound switch, city-steps.ts.)
    if (arcadeOn() ? !soundKept("football") : localStorage.getItem("bb-games-sound") === "off") return null;
  } catch {
    // (No storage: sound as it comes.)
  }
  if (!ctx) {
    ctx = new AudioContext();
    const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = "ambient";
  }
  if (ctx.state !== "running") void ctx.resume().catch(() => undefined);
  return ctx;
}
function buffer(c: AudioContext, what: Room, take: number): AudioBuffer {
  const key = `${what}:${take}`;
  let b = made.get(key);
  if (!b) {
    const o = SOUNDS[what].make(dice(take * 31 + 7));
    b = c.createBuffer(1, o.length, RATE);
    b.getChannelData(0).set(o);
    made.set(key, b);
  }
  return b;
}
/** `pan`: −1 left … 1 right. */
export function roomSound(what: Room, pan = 0) {
  const c = engine();
  if (!c) return;
  const was = last.get(what);
  if (was && c.currentTime - was.at < GAP) return;
  // (Three of each, and never the same one twice running.)
  const take = was
    ? (was.take + 1 + Math.floor(Math.random() * 2)) % 3
    : Math.floor(Math.random() * 3);
  last.set(what, { at: c.currentTime, take });
  const src = c.createBufferSource(),
    g = c.createGain();
  src.buffer = buffer(c, what, take);
  g.gain.value = SOUNDS[what].vol * LOUDNESS * volumeOf("bed");
  const p = c.createStereoPanner ? c.createStereoPanner() : null;
  if (p) ((p.pan.value = pan), src.connect(g).connect(p).connect(c.destination));
  else src.connect(g).connect(c.destination);
  src.start();
}

/** A gym a long way off round you: its hum, very low. Returns what stops it. */
export function gymHum(): () => void {
  const c = engine();
  if (!c) return () => undefined;
  const o = M.hum(dice(3));
  const b = c.createBuffer(1, o.length, RATE);
  b.getChannelData(0).set(o);
  const src = c.createBufferSource(),
    g = c.createGain();
  [src.buffer, src.loop] = [b, true];
  g.gain.value = 0;
  g.gain.setTargetAtTime(0.06 * LOUDNESS * volumeOf("bed"), c.currentTime, 0.6);
  src.connect(g).connect(c.destination);
  src.start();
  return () => {
    g.gain.setTargetAtTime(0, c.currentTime, 0.25);
    src.stop(c.currentTime + 1.2);
  };
}

/**
 * As soon as the engine can be heard, within so many seconds: the tap that opened the scene has only just started it, and the first sound of a visit
 * was always lost. `play` may return what stops it. Returns what stops it, or the waiting for it.
 */
function soon(play: () => void | (() => void), seconds: number): () => void {
  if (typeof window === "undefined") return () => undefined;
  let stop: void | (() => void) = undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const until = performance.now() + seconds * 1000;
  const go = () => {
    if (engine()) stop = play();
    else if (performance.now() < until) timer = setTimeout(go, 120);
  };
  go();
  return () => (clearTimeout(timer), stop?.());
}

const SCENES_ON = false;
/** A story scene opens: the phone for what comes by phone, two knocks at home or in an office, a gym's hum round one that happens in a gym. Returns what stops it. */
export function sceneSound(kind: string, place?: string): () => void {
  // (Off with the other made sounds, Dec 27: a made phone, knock and hum are none of the things everybody knows.)
  if (!SCENES_ON) return () => undefined;
  if (kind === "text" || kind === "group" || kind === "call")
    return soon(() => roomSound("buzz"), 1.2);
  if (kind !== "scene") return () => undefined;
  if (place === "home" || place === "office") return soon(() => roomSound("knock"), 1.2);
  if (place === "locker" || place === "training") {
    const [door, hum] = [soon(() => roomSound("door"), 1.2), soon(gymHum, 60)];
    return () => (door(), hum());
  }
  // (The hum may come in later too: at the first tap in the scene, if the one before it didn't count.)
  if (place === "gym" || place === "tunnel") return soon(gymHum, 60);
  return () => undefined;
}

let cheer: Float32Array | null = null;
let cheering = false;
/**
 * City: a few people by a fence go up, about a second and a half (Field Street's tailgate). The made crowd the games
 * have switched off; it is made the first time it is asked for, in slices, so nothing stops.
 */
export function tailgateCheer(pan = 0): void {
  const c = engine();
  if (!c || cheering) return;
  cheering = true;
  const g = cheer ? null : making("fenceRoar", 0);
  const go = () => {
    if (g) {
      const t0 = performance.now();
      let s = g.next();
      while (!s.done && performance.now() - t0 < 6) s = g.next();
      if (!s.done) return void setTimeout(go, 16);
      cheer = s.value;
    }
    cheering = false;
    const b = c.createBuffer(1, cheer!.length, RATE);
    b.getChannelData(0).set(cheer!);
    const src = c.createBufferSource(),
      gain = c.createGain();
    src.buffer = b;
    gain.gain.value = 0.12 * LOUDNESS * volumeOf("bed");
    const p = c.createStereoPanner ? c.createStereoPanner() : null;
    if (p) ((p.pan.value = pan), src.connect(gain).connect(p).connect(c.destination));
    else src.connect(gain).connect(c.destination);
    src.start();
  };
  go();
}
