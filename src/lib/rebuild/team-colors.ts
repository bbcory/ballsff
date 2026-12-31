/**
 * Two teams that wear the same color (Dallas and New England, Detroit and New York) looked like one where their colors
 * stand side by side, and a very light team color is weak against the other side's white. Both mended by rule, new look only.
 */
import { arcadeOn } from "./arcade";

const WHITE = "#f4f5f7";
const rgb = (hex: string) => {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const;
};
/** 0 the same, about 1.7 opposite. */
const gap = (a: string, b: string) => {
  const [x, y] = [rgb(a), rgb(b)];
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) / 255;
};
const light = (hex: string) => {
  const [r, g, b] = rgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
};

/** The color for `them` next to `mine`: their own, or their second (or white) when the two are too close. */
export function apart(mine: string | undefined, them: { c: string; c2: string }): string {
  if (!arcadeOn() || !mine || gap(mine, them.c) >= 0.25) return them.c;
  if (gap(mine, them.c2) >= 0.25 && light(them.c2) >= 0.12) return them.c2;
  return gap(mine, WHITE) >= 0.25 ? WHITE : "#8a93a6";
}

/** A team in color against a side in white: a color close to white (light gold) gives way to the second one. */
export function againstWhite<T extends { c: string; c2: string }>(team: T): T {
  return arcadeOn() && gap(team.c, WHITE) < 0.6 && gap(team.c2, WHITE) >= 0.6 ? { ...team, c: team.c2, c2: team.c } : team;
}
