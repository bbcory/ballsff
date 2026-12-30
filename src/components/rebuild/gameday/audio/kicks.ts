/**
 * What is heard on a kick, and when (KICKING-BUILD.md, piece G): the crowd holds its breath before a late one, the foot, the ball going away, the post,
 * the net behind it, then the roar or the groan. One thing at a time: each waits for the one before.
 * WRITTEN, NOT ON: behind the kicking switch (play/kick-hand.ts) AND until the samples have been heard (HEARD). The kick's screen calls `kickSounds`.
 */
import { KICK_HAND } from "@/lib/rebuild/play/kick-hand";
import { appEngine, playCrowd, stopMade } from "./play";
import { volumeOf } from "./volumes";

const HEARD = false as boolean;
/** kick-sounds.wav, encoded. Not in public/ until it has had a yes. */
const FILE = "/sounds/kicks.m4a";

export type KickSound = "foot" | "flight" | "post" | "doink" | "net";
/** Where each is on the file: from, how long (seconds). The first of the two samples of each; change the numbers for the other. */
export const KICK_CUTS: Readonly<Record<KickSound, readonly [from: number, long: number]>> = {
  foot: [0, 0.87],
  flight: [4.34, 2.2],
  post: [11.62, 0.9],
  doink: [13.92, 1.24],
  net: [16.56, 1.43],
};

export interface Kicked {
  /** Seconds from the foot to the ball's arriving (or coming down). */
  hang: number;
  /** Field goals and extra points; punts and kickoffs have none: only the foot and the flight. */
  end?: "good" | "miss" | "post-good" | "post-miss";
  /** Did the home side kick it? The crowd is theirs. */
  home: boolean;
}
export interface KickCue {
  at: number;
  what: KickSound | "roar" | "groan";
  /** Seconds it may sound before the next one has its turn. */
  long: number;
}

/** Pure: the sounds of one kick in order, in seconds from the foot. */
export function kickCues({ hang, end, home }: Kicked): KickCue[] {
  const out: KickCue[] = [];
  const add = (what: KickCue["what"], from: number, long: number) => {
    const last = out[out.length - 1];
    out.push({ what, at: Math.max(from, last ? last.at + last.long : 0), long });
  };
  add("foot", 0, KICK_CUTS.foot[1]);
  // (The ball in the air fills only what is left of its hang; a flight too short to be heard is left out.)
  const air = Math.min(KICK_CUTS.flight[1], hang - KICK_CUTS.foot[1]);
  if (air > 0.3) add("flight", KICK_CUTS.foot[1], air);
  if (!end) return out;
  if (end === "post-miss") add("doink", hang, KICK_CUTS.doink[1]);
  if (end === "post-good") add("post", hang, KICK_CUTS.post[1]);
  const good = end === "good" || end === "post-good";
  if (good) add("net", hang, KICK_CUTS.net[1]);
  add(good === home ? "roar" : "groan", hang, 2.4);
  return out;
}

let sounds: Promise<AudioBuffer | null> | null = null;
let now: AudioBufferSourceNode | null = null;
let waiting: ReturnType<typeof setTimeout>[] = [];
const on = () => HEARD && KICK_HAND.on;

/** The ring is closing on a kick that matters late: the crowd stops. */
export function holdBreath() {
  if (on()) stopMade(["murmur", "cheer", "ooh", "groan", "roar", "ohh"]);
}
/** The screen is left, or the kick skipped. */
export function hushKick() {
  waiting.forEach(clearTimeout);
  waiting = [];
  now?.stop();
  now = null;
}
/** Call as the foot meets the ball. */
export function kickSounds(kick: Kicked) {
  // (No engine with the Sound setting off.)
  const ctx = on() ? appEngine() : null;
  if (!ctx) return;
  hushKick();
  sounds ??= fetch(FILE)
    .then((r) => (r.ok ? r.arrayBuffer() : null))
    .then((b) => (b ? ctx.decodeAudioData(b) : null))
    .catch(() => null);
  for (const { at, what, long } of kickCues(kick))
    waiting.push(
      setTimeout(() => {
        if (what === "roar" || what === "groan") return void playCrowd(what, 0.7);
        void sounds!.then((buffer) => {
          if (!buffer) return;
          const from = ctx.createBufferSource();
          const loud = ctx.createGain();
          from.buffer = buffer;
          // (A little under soft: the file is already at the takeover sounds' height.)
          loud.gain.value = volumeOf("game") * 0.8;
          from.connect(loud).connect(ctx.destination);
          // (The flight gives way on a fade, not a click.)
          loud.gain.setValueAtTime(loud.gain.value, ctx.currentTime + Math.max(0, long - 0.15));
          loud.gain.linearRampToValueAtTime(0, ctx.currentTime + long);
          now?.stop();
          from.start(0, KICK_CUTS[what][0], long);
          now = from;
        });
      }, at * 1000),
    );
}
