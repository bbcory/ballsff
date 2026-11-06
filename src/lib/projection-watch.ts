/**
 * Projection-drop alerts: a rostered player whose projection for this week
 * falls sharply after the week opened (role change, depth chart move, QB
 * change). Injuries that zero a player out are left to the injury alerts.
 */

export interface DropOptions {
  /** Only players projected for at least this many points when the week opened. */
  minBase: number;
  /** And who lost at least this many points… */
  minDrop: number;
  /** …and at least this share of their projection. */
  minPct: number;
}

export const DROP_DEFAULTS: DropOptions = { minBase: 8, minDrop: 4, minPct: 0.35 };

export interface ProjectionDrop { id: string; before: number; after: number; pct: number }

export function projectionDrops(base: Record<string, number>, now: Map<string, number>, opts: DropOptions = DROP_DEFAULTS): ProjectionDrop[] {
  const out: ProjectionDrop[] = [];
  for (const [id, after] of now) {
    const before = base[id];
    if (before === undefined || before < opts.minBase) continue;
    if (after <= 0.5) continue; // ruled out — injury alerts cover it
    const drop = before - after;
    if (drop < opts.minDrop || drop / before < opts.minPct) continue;
    out.push({ id, before: Math.round(before * 10) / 10, after: Math.round(after * 10) / 10, pct: Math.round((drop / before) * 100) });
  }
  return out.sort((a, b) => b.pct - a.pct);
}

/** Keep the week-opening value; add players who showed up later. */
export function mergeBaseline(base: Record<string, number>, now: Map<string, number>) {
  const next = { ...base };
  for (const [id, pts] of now) if (next[id] === undefined && pts > 0) next[id] = Math.round(pts * 10) / 10;
  return next;
}
