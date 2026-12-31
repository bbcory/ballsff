/** What football's halftime card says: the downs before halftime, and the man who did most in them. */
import { halftimeAt, statsSoFar } from "@/lib/rebuild/broadcast";
import type { PlayLog } from "@/lib/rebuild/sim";
import type { StatLine } from "@/lib/rebuild/types";
import type { Half } from "./half-card";

const worth = (s: StatLine) =>
  (s.py ?? 0) * 0.4 + (s.ry ?? 0) + (s.wy ?? 0) + 20 * ((s.ptd ?? 0) + (s.rtd ?? 0) + (s.wtd ?? 0)) + 15 * (s.sks ?? 0) + 30 * (s.dint ?? 0);

/** "14 for 180 yards, 2 touchdowns": what he did most of. */
export function said(s: StatLine): string {
  const td = (n = 0) => (n ? `, ${n} ${n === 1 ? "touchdown" : "touchdowns"}` : "");
  if ((s.py ?? 0) * 0.4 > Math.max(s.ry ?? 0, s.wy ?? 0)) return `${s.pc ?? 0} of ${s.pa ?? 0} for ${s.py} yards${td(s.ptd)}`;
  if ((s.wy ?? 0) > (s.ry ?? 0)) return `${s.rc ?? 0} ${s.rc === 1 ? "catch" : "catches"}, ${s.wy} yards${td(s.wtd)}`;
  if (s.ry) return `${s.ra ?? 0} ${s.ra === 1 ? "run" : "runs"}, ${s.ry} yards${td(s.rtd)}`;
  const parts = [s.sks ? `${s.sks} ${s.sks === 1 ? "sack" : "sacks"}` : "", s.dint ? `${s.dint} ${s.dint === 1 ? "interception" : "interceptions"}` : ""];
  return parts.filter(Boolean).join(", ");
}

export function footHalf(
  game: { plays: PlayLog[]; score: [number, number]; stats: Record<string, StatLine>; side: Record<string, 0 | 1> },
  mine: 0 | 1,
  abs: [string, string],
  colors: [string, string],
  nameOf: (id: string) => string | undefined,
): Half {
  const at = halftimeAt(game.plays);
  const st = statsSoFar(game.plays, at < 0 ? game.plays.length - 1 : at);
  const them = mine ? 0 : 1;
  const row = (label: string, of: (t: 0 | 1) => string): Half["rows"][number] => [label, of(mine), of(them)];
  let best: { id: string; v: number } | null = null;
  for (const [id, s] of Object.entries(game.stats)) if (nameOf(id) && worth(s) > (best?.v ?? 0)) best = { id, v: worth(s) };
  return {
    abs: [abs[mine], abs[them]],
    colors: [colors[mine], colors[them]],
    score: [game.score[mine], game.score[them]],
    rows: [
      row("Total yards", (t) => `${st[t].yards}`),
      row("Third downs", (t) => `${st[t].third[0]}/${st[t].third[1]}`),
      row("Turnovers", (t) => `${st[t].turnovers}`),
    ],
    best: best ? { name: `${nameOf(best.id)}, ${abs[game.side[best.id] ?? mine]}`, line: said(game.stats[best.id]!) } : null,
  };
}
