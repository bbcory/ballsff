/**
 * Pure helpers for the ESPN sweep (espn-sweep.server.ts): spotting trades in a
 * roster change and telling whether a team's ESPN lineup moved since last time.
 */

export interface Move { player: string; from: string; to: string }
export interface FoundTrade { a: string; b: string; moves: Move[] }

/**
 * Players who went straight from one league team to another. Two teams that
 * each sent the other at least one player made a trade; one-way moves aren't
 * trades (they're adds/drops that happened to cross). Three-team deals show
 * up as the pairs inside them.
 */
export function detectTrades(before: Map<string, string>, after: Map<string, string>): FoundTrade[] {
  const pairs = new Map<string, Move[]>();
  for (const [player, to] of after) {
    const from = before.get(player);
    if (!from || from === to) continue;
    const key = [from, to].sort().join("|");
    pairs.set(key, [...(pairs.get(key) ?? []), { player, from, to }]);
  }
  const out: FoundTrade[] = [];
  for (const [key, moves] of pairs) {
    const [a, b] = key.split("|") as [string, string];
    if (moves.some((m) => m.from === a) && moves.some((m) => m.from === b)) out.push({ a, b, moves: [...moves].sort((x, y) => x.player.localeCompare(y.player)) });
  }
  return out;
}

/** Same trade, same key, however many sweeps see it. */
export function tradeKey(season: number, week: number, t: FoundTrade) {
  return `espn-sweep:${season}:${week}:${t.moves.map((m) => `${m.player}>${m.to}`).join(",")}`;
}

/** A team's ESPN lineup as one comparable string (player → slot, sorted). */
export function lineupKey(slots: Record<string, string>) {
  return Object.entries(slots).sort(([a], [b]) => a.localeCompare(b)).map(([p, s]) => `${p}:${s}`).join(",");
}
