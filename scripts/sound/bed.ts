/** The making of a place's bed (audio/beds.ts) out of a long recording. */
const R = 44100;
export const BED_LONG = 45;
export const BED_EDGE = 0.25;
/** A stretch of a long recording made to go round: its end laid into its beginning, a little of each end repeated outside, at −20 dB. */
export function bedOf(o: Float32Array, from = 0): Float32Array {
  const [n, cross, edge] = [BED_LONG, 3, BED_EDGE].map((s) => Math.round(s * R)) as [
    number,
    number,
    number,
  ];
  const a = Math.round(from * R);
  if (o.length - a < n + cross) throw new Error(`a bed needs ${BED_LONG + 3} s from there on`);
  const loop = o.slice(a, a + n);
  for (let i = 0; i < cross; i++) {
    const k = i / cross;
    loop[i] = loop[i]! * Math.sin((k * Math.PI) / 2) + o[a + n + i]! * Math.cos((k * Math.PI) / 2);
  }
  const rms = Math.sqrt(loop.reduce((s, v) => s + v * v, 0) / n);
  const up = 0.1 / (rms + 1e-9);
  return Float32Array.from({ length: n + 2 * edge }, (_, i) =>
    Math.max(-0.9, Math.min(0.9, loop[(i - edge + n) % n]! * up)),
  );
}
