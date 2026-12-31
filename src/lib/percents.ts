/**
 * Percentages shown side by side as parts of one whole: rounded so that together they never pass 100 (the biggest
 * remainders get the spare points). New look only; otherwise each is rounded by itself, as before. Pure.
 */
import { arcadeOn } from "./rebuild/arcade";

export function under100(list: number[], decimals = 0, on = arcadeOn()): number[] {
  const u = 10 ** decimals;
  if (!on) return list.map((x) => Math.round(x * u) / u);
  const exact = list.map((x) => x * u);
  const target = Math.min(100 * u, Math.round(exact.reduce((a, b) => a + b, 0)));
  const out = exact.map((x) => Math.floor(x + 1e-9));
  const order = exact.map((x, i) => ({ i, r: x - out[i]!, x })).sort((a, b) => b.r - a.r || b.x - a.x || a.i - b.i);
  let left = target - out.reduce((a, b) => a + b, 0);
  for (let k = 0; left > 0 && k < order.length; k++, left--) out[order[k]!.i]!++;
  // Parts that came in already rounded can pass 100: take it off the biggest.
  for (; left < 0; left++) out[out.indexOf(Math.max(...out))]!--;
  return out.map((x) => x / u);
}
