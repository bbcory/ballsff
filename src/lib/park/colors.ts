/** Telling two teams apart in a fast play. Pure. */
const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
/** How far apart two colors look, 0 to about 440. Under `CLOSE` you can't tell two men apart in a fast play. */
export const apart = (a: string, b: string): number => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]!));
export const CLOSE = 105;
/** Hue in degrees, how much color there is in it and how bright it is (0 to 1). */
const hsv = (hex: string): [number, number, number] => {
  const [r, g, b] = rgb(hex).map((v) => v / 255) as [number, number, number];
  const top = Math.max(r, g, b);
  const d = top - Math.min(r, g, b);
  const h = !d ? 0 : top === r ? ((g - b) / d + 6) % 6 : top === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, top ? d / top : 0, top];
};
/** The same color to anybody who only looks for a moment: near each other, or both of them a blue (a red, a green), light or dark. */
export function alike(a: string, b: string): boolean {
  if (apart(a, b) < CLOSE) return true;
  const [p, q] = [hsv(a), hsv(b)];
  if (Math.min(p[1], q[1]) < 0.35 || Math.min(p[2], q[2]) < 0.25) return false;
  const d = Math.abs(p[0] - q[0]);
  return Math.min(d, 360 - d) < 32;
}
/** What a team changes into for a game against somebody in its own color. No gold: that is the ring of whoever is you. */
const SPARE = ["#e2572b", "#1f9d63", "#7a45c9", "#d8437f", "#1d4ed8", "#f4f4f2", "#1b1e26"] as const;
/** The spare color that is furthest from all of these. */
export function spareFor(...not: string[]): string {
  const free = SPARE.filter((c) => !not.some((n) => alike(c, n)));
  const by = (c: string) => Math.min(...not.map((n) => apart(c, n)));
  return [...(free.length ? free : SPARE)].sort((a, b) => by(b) - by(a))[0]!;
}
