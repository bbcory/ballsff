/**
 * Position-aware replacement level for daily sports (NBA/NHL/MLB) trade values.
 * Each position's replacement is the player just past what the league starts
 * there (dedicated slots × teams, plus a share of flex). Multi-position players
 * get their best (scarcest) eligibility.
 */
export type ScarcityPlayer = { id: string; positions: string[] | null; value: number };

export function scarcityValues(
  pool: ScarcityPlayer[],
  slots: { slot: string; count: number }[],
  teams = 12,
): Map<string, number> {
  const sorted = [...pool].sort((a, b) => b.value - a.value);
  const overall = sorted[Math.min(sorted.length - 1, 100)]?.value ?? 0;
  const dedicated = new Map<string, number>();
  for (const s of slots) if (!["BN", "IR", "UTIL", "FLEX", "IL"].includes(s.slot)) dedicated.set(s.slot, (dedicated.get(s.slot) ?? 0) + s.count);
  const repl = new Map<string, number>();
  for (const [pos, count] of dedicated) {
    const at = sorted.filter((p) => (p.positions ?? []).includes(pos));
    if (at.length < 3) continue;
    const idx = Math.min(at.length - 1, Math.round(count * teams * 1.25));
    repl.set(pos, at[idx]?.value ?? 0);
  }
  const out = new Map<string, number>();
  for (const p of sorted) {
    const levels = (p.positions ?? []).map((pos) => repl.get(pos)).filter((v): v is number => v != null);
    const base = levels.length ? Math.min(...levels) : overall;
    out.set(p.id, Math.round(Math.max(0, p.value - base) * 10) / 10);
  }
  return out;
}
