/**
 * Real recordings in place of made sounds. Each sport has one small file with every take in it, one after another, and a list
 * (`TAPES`) of where each begins and how long it is. It is fetched a few seconds after the game is up, never before the first
 * picture, once for as long as the app is open. Until it is here, or if it never comes, the made sounds play (bodies.ts):
 * nobody waits and nothing is missing.
 */
import { TAKES, type SoundId } from "./bodies";

export type Sport = "hoops" | "foot";
/** Where a take is on the tape, in seconds: from, how long. `vol` brings a recording to the height the made one has. */
export type Cut = readonly [from: number, long: number];
export interface Tape {
  file: string;
  cuts: Partial<Record<SoundId, readonly Cut[]>>;
}
/** Empty until Cory has said yes to the recordings: then nothing is fetched at all. */
export const TAPES: Partial<Record<Sport, Tape>> = {};

/** How long after a game is up the tape is asked for (ms). */
const LATER = 2500;
const PEAK = 0.9;
const real = new Map<SoundId, AudioBuffer[]>();
const asked = new Map<Sport, "waiting" | "here" | "failed">();

/** How many different takes there are of a sound right now: the recordings', once they are here. */
export const takesOf = (id: SoundId): number => real.get(id)?.length ?? TAKES[id];
export const clip = (id: SoundId, take: number): AudioBuffer | null => {
  const r = real.get(id);
  return r?.length ? r[take % r.length]! : null;
};

/** One take off the tape: from where its sound really starts (files are padded a little when they are packed), brought to one height, its end eased. */
export function cutOut(
  all: Float32Array,
  rate: number,
  [from, long]: Cut,
): Float32Array<ArrayBuffer> {
  const a = Math.max(0, Math.round((from - 0.02) * rate));
  const b = Math.min(all.length, Math.round((from + long + 0.06) * rate));
  let top = 0;
  for (let i = a; i < b; i++) top = Math.max(top, Math.abs(all[i]!));
  let start = a;
  while (start < b && Math.abs(all[start]!) < top * 0.04) start++;
  start = Math.max(a, start - Math.round(0.001 * rate));
  const o = new Float32Array(Math.max(1, Math.min(b - start, Math.round(long * rate))));
  const ease = Math.min(o.length, Math.round(0.02 * rate));
  for (let i = 0; i < o.length; i++)
    o[i] = top ? (all[start + i]! * PEAK * Math.min(1, (o.length - i) / ease)) / top : 0;
  return o;
}

/** Fetches a sport's tape, once. Any trouble at all and the made sounds simply stay. */
export function fetchTape(sport: Sport, ctx: AudioContext, wait = LATER, tapes = TAPES) {
  const tape = tapes[sport];
  if (!tape || asked.has(sport)) return;
  asked.set(sport, "waiting");
  setTimeout(() => void bring(sport, tape, ctx), wait);
}
async function bring(sport: Sport, tape: Tape, ctx: AudioContext) {
  try {
    const r = await fetch(tape.file);
    if (!r.ok) throw new Error(String(r.status));
    const data = await r.arrayBuffer();
    // (The old way of asking works on every iPhone.)
    const all = await new Promise<AudioBuffer>(
      (ok, no) => void ctx.decodeAudioData(data, ok, no)?.catch(no),
    );
    const pcm = all.getChannelData(0);
    const cut = new Map<SoundId, AudioBuffer[]>();
    for (const [id, cuts] of Object.entries(tape.cuts) as [SoundId, readonly Cut[]][]) {
      const list: AudioBuffer[] = [];
      for (const c of cuts) {
        const o = cutOut(pcm, all.sampleRate, c);
        const b = ctx.createBuffer(1, o.length, all.sampleRate);
        b.copyToChannel(o, 0);
        list.push(b);
        // (A few at a time: a frame is due.)
        await new Promise((go) => setTimeout(go, 0));
      }
      if (list.length) cut.set(id, list);
    }
    for (const [id, l] of cut) real.set(id, l);
    asked.set(sport, "here");
  } catch {
    asked.set(sport, "failed");
  }
}
/** For the tests. */
export const tapeState = (s: Sport) => asked.get(s) ?? "never asked";
export const forgetTapes = () => (real.clear(), asked.clear());
