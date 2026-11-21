/**
 * Who starts at quarterback for a team this week (pure, tested).
 *
 * Order of trust:
 *  1. The market: a healthy QB Sleeper projects as a starter (weekly number ≥ floor).
 *  2. ESPN's depth chart, skipping anyone not on the team any more (released, traded)
 *     or unlikely to play.
 *  3. Our own read: season-long projection.
 *
 * Why: Sleeper often hasn't posted next week's numbers yet. Before this, the fallback
 * ranked quarterbacks by their preseason projection, so a backup who was projected well
 * in August (Shedeur Sanders) ranked over the named starter (Deshaun Watson), and a
 * backup just named the starter (Anthony Richardson) stayed at backup level.
 */
export interface QbCandidate {
  id: string;
  /** 0–1 chance he plays given his injury tag (availabilityMultiplier). */
  available: number;
  /** Sleeper's weekly number for this week, if posted. */
  market: number | null;
  /** Season-long projection per game. */
  seasonPerGame: number;
}

export function pickQbStarter(qbs: QbCandidate[], espnOrder: string[], floor = 8): { starter: string | null; order: string[]; source: "market" | "depth" | "season" | null } {
  if (!qbs.length) return { starter: null, order: [], source: null };
  const healthy = (q: QbCandidate) => q.available >= 0.5;
  const depthAt = (id: string) => { const i = espnOrder.indexOf(id); return i < 0 ? 99 : i; };
  const market = qbs.filter((q) => healthy(q) && (q.market ?? 0) >= floor).sort((a, b) => (b.market ?? 0) - (a.market ?? 0))[0];
  const byDepth = espnOrder.length ? qbs.filter((q) => healthy(q) && depthAt(q.id) < 99).sort((a, b) => depthAt(a.id) - depthAt(b.id))[0] : undefined;
  const bySeason = [...qbs].filter(healthy).sort((a, b) => b.seasonPerGame - a.seasonPerGame)[0];
  const starter = market ?? byDepth ?? bySeason ?? null;
  const source = market ? "market" : byDepth ? "depth" : bySeason ? "season" : null;
  const rest = qbs.filter((q) => q.id !== starter?.id).sort((a, b) => depthAt(a.id) - depthAt(b.id) || b.seasonPerGame - a.seasonPerGame);
  return { starter: starter?.id ?? null, order: [...(starter ? [starter.id] : []), ...rest.map((q) => q.id)], source };
}

/**
 * Per-game starting point for a quarterback who is the starter but whose own season
 * projection is a backup's (just promoted). Never lowers anyone: the larger of his own
 * number and 85% of the league's typical starter.
 */
export function newStarterPrior(own: number, starterNumbers: number[]): number {
  const s = starterNumbers.filter((x) => x > 0).sort((a, b) => a - b);
  if (!s.length) return own;
  const mid = s.length % 2 ? s[(s.length - 1) / 2]! : (s[s.length / 2 - 1]! + s[s.length / 2]!) / 2;
  return Math.max(own, Math.round(mid * 0.85 * 10) / 10);
}
