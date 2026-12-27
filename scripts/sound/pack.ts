/**
 * Recordings into one small file a sport, with what this PC has (convert.ps1). The recordings themselves stay outside the repository.
 *   bun scripts/sound/pack.ts find <file>                         where the single sounds in a long recording begin and end
 *   bun scripts/sound/pack.ts pack <plan.json> <recordings> [out] the tape, and what is on it into audio/tapes.ts
 * plan.json: { "sport": "hoops", "takes": [{ "id": "rim", "file": "244348.wav", "from": 1.2, "long": 0.5 }, …] }
 * or, ready made in scripts/sound/plan/: { "sport", "sounds": [{ "id", "takes": 7, "long": 0.22, "loud": 1, "source": "file", "after"?, "before"? }] }: the clearest
 * single sounds of the source are picked. A sound with no source is left out, and is silence in the game once the tape is there.
 * `out` left out = public/sounds, and audio/tapes.ts is written. Given = a trial: nothing in the app is touched.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TAKES, type SoundId } from "../../src/components/rebuild/gameday/audio/bodies";
import { TAPES, type Cut, type Sport } from "../../src/components/rebuild/gameday/audio/tapes";
import { wav } from "./tape";

const R = 44100;
const MOST = 1.5 * 1024 * 1024;
const GAP = 0.12;
const tmp = mkdtempSync(join(tmpdir(), "bb-pack-"));
process.on("exit", () => rmSync(tmp, { recursive: true, force: true }));
const convert = (a: string, b: string, rate = 96000) => {
  const r = Bun.spawnSync(["powershell.exe", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", join(import.meta.dir, "convert.ps1"), a, b, String(rate)]);
  if (r.exitCode) throw new Error(`${a}: ${r.stderr.toString().slice(0, 300)}`);
};
/** Any recording as numbers: one ear, 44100 a second. */
export function read(file: string): Float32Array {
  const w = join(tmp, `${createHash("sha1").update(file).digest("hex").slice(0, 10)}.wav`);
  convert(file, w);
  const b = readFileSync(w);
  for (let at = 12; at + 8 <= b.length; at += 8 + b.readUInt32LE(at + 4) + (b.readUInt32LE(at + 4) & 1))
    if (b.toString("latin1", at, at + 4) === "data") return Float32Array.from({ length: Math.min(b.length - at - 8, b.readUInt32LE(at + 4)) >> 1 }, (_, i) => b.readInt16LE(at + 8 + i * 2) / 32768);
  throw new Error(`${file}: no sound in it`);
}
/** Single sounds: up over the quiet by 14 dB, over when back within 6 dB of it for a tenth of a second. */
export function find(o: Float32Array): [from: number, long: number, top: number][] {
  const n = Math.round(R * 0.005);
  const e = Array.from({ length: Math.floor(o.length / n) }, (_, i) => 10 * Math.log10(o.subarray(i * n, i * n + n).reduce((a, v) => a + v * v, 0) / n + 1e-10));
  const quiet = [...e].sort((a, b) => a - b)[Math.floor(e.length * 0.2)]!;
  const out: [number, number, number][] = [];
  for (let i = 0; i < e.length; i++) {
    if (e[i]! < quiet + 14) continue;
    let [j, still, top] = [i, 0, -99];
    for (; j < e.length && still < 20; j++) {
      top = Math.max(top, e[j]!);
      still = e[j]! < quiet + 6 ? still + 1 : 0;
    }
    out.push([(i * n) / R, ((j - still - i) * n) / R, Math.round(top)]);
    i = j;
  }
  return out;
}

type Take = { id: SoundId; file: string; from: number; long: number };
interface Wanted { id: SoundId; takes: number; long: number; loud?: number; source?: string; after?: number; before?: number }
/** The ready plan's takes: the loudest single sounds of each source that are a moment apart, in the order they come. */
export function picked(sounds: readonly Wanted[], found: (file: string) => ReturnType<typeof find>): Take[] {
  return sounds.flatMap((w) => {
    if (!w.source) return [];
    const all = found(w.source).filter(([f]) => f >= (w.after ?? 0) && f <= (w.before ?? Infinity));
    const best = [...all].sort((a, b) => b[2] - a[2]).slice(0, w.takes);
    if (best.length < w.takes) console.log(`${w.id}: only ${best.length} of ${w.takes} single sounds in ${w.source}`);
    return best.sort((a, b) => a[0] - b[0]).map(([from]) => ({ id: w.id, file: w.source!, from, long: w.long }));
  });
}

if (import.meta.main) {
  const [how, a = "", from = "", out] = process.argv.slice(2);
  if (how === "find") for (const [f, l, t] of find(read(a))) console.log(`from ${f.toFixed(3)}  long ${l.toFixed(3)}  top ${t} dB`);
  else if (how === "pack") {
    const plan = JSON.parse(readFileSync(a, "utf8")) as { sport: Sport; takes?: Take[]; sounds?: Wanted[] };
    const kept = new Map<string, Float32Array>();
    const heard = (file: string) => kept.get(file) ?? (kept.set(file, read(join(from, file))), kept.get(file)!);
    plan.takes ??= picked(plan.sounds ?? [], (file) => find(heard(file)));
    if (!plan.takes.length) throw new Error("no takes: put file names in the plan's 'source'");
    const loud = Object.fromEntries((plan.sounds ?? []).filter((w) => w.source && (w.loud ?? 1) !== 1).map((w) => [w.id, w.loud!]));
    const parts: Float32Array[] = [];
    const cuts: Partial<Record<SoundId, Cut[]>> = {};
    let at = GAP;
    for (const t of plan.takes) {
      if (!(t.id in TAKES)) throw new Error(`no such sound: ${t.id}`);
      const all = heard(t.file);
      const o = Float32Array.from(all.subarray(Math.round(t.from * R), Math.round((t.from + t.long) * R)));
      let top = 0;
      for (const v of o) top = Math.max(top, Math.abs(v));
      if (!top) throw new Error(`${t.file} at ${t.from}: nothing there`);
      const ease = Math.min(o.length >> 1, Math.round(R * 0.015));
      for (let i = 0; i < o.length; i++) o[i] = ((o[i]! * 0.8) / top) * Math.min(1, (o.length - i) / ease);
      (cuts[t.id] ??= []).push([+at.toFixed(3), +(o.length / R).toFixed(3)]);
      parts.push(o);
      at += o.length / R + GAP;
    }
    const tape = new Float32Array(Math.ceil((at + GAP) * R));
    const flat = Object.fromEntries(Object.keys(cuts).map((k) => [k, 0])) as Record<string, number>;
    plan.takes.forEach((t, i) => tape.set(parts[i]!, Math.round(cuts[t.id]![flat[t.id]!++]![0] * R)));
    const w = join(tmp, "tape.wav");
    writeFileSync(w, wav(tape, R));
    const m = join(tmp, "tape.m4a");
    convert(w, m);
    const bytes = readFileSync(m);
    if (bytes.length > MOST) throw new Error(`${(bytes.length / 1048576).toFixed(2)} MB: over the 1.5 a sport may have`);
    const name = `${plan.sport}-${createHash("sha1").update(bytes).digest("hex").slice(0, 8)}.m4a`;
    const dir = out ?? "public/sounds";
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, name), bytes);
    const tapes = { ...TAPES, [plan.sport]: { file: `/sounds/${name}`, cuts, ...(Object.keys(loud).length ? { loud } : {}) } };
    if (out) writeFileSync(join(out, "tapes.json"), JSON.stringify(tapes, null, 1));
    else {
      const f = "src/components/rebuild/gameday/audio/tapes.ts";
      const s = readFileSync(f, "utf8");
      writeFileSync(f, s.slice(0, s.indexOf("export const TAPES")) + `export const TAPES: Partial<Record<Sport, Tape>> = ${JSON.stringify(tapes)};\n`);
    }
    console.log(`${name}: ${plan.takes.length} takes, ${at.toFixed(1)} s, ${(bytes.length / 1024).toFixed(0)} KB`);
  }
}
