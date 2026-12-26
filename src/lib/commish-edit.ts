/**
 * Commissioner lineup editing on My Team (Dec 25, 2026, Cory: after lock he had to find a hidden checkbox
 * before anything would move, and every save was slow). Pure rules, tested in commish-edit.test.ts.
 */
export type SlotMap = Record<string, string | null>;

type Seat = { slotId: string; player: { id: string } | null };
type Team<P extends { id: string }> = { slots: (Omit<Seat, "player"> & { player: P | null })[]; unassigned?: P[] };

/**
 * Does this save need the commissioner's override? Only when it goes past a lock: a past week, a locked
 * lineup, or a player whose game has started changing spots. An ordinary fix before kickoff stays an
 * ordinary save, so it isn't announced as an override.
 */
export function needsOverride(o: { before: SlotMap; after: SlotMap; started: (playerId: string) => boolean; lineupStatus?: string | null | undefined; pastWeek: boolean }): boolean {
  const changed = Object.keys(o.after).filter((k) => (o.before[k] ?? null) !== (o.after[k] ?? null));
  if (!changed.length) return false;
  if (o.pastWeek || o.lineupStatus === "locked" || o.lineupStatus === "final") return true;
  return changed.some((k) => [o.before[k], o.after[k]].some((id) => Boolean(id) && o.started(id!)));
}

/** The team as it looks with this lineup, so flipping back to it shows what was saved, not the older copy. */
export function seatLineup<T extends Team<P>, P extends { id: string }>(team: T, slots: SlotMap): T {
  const people = new Map<string, P>();
  for (const s of team.slots) if (s.player) people.set(s.player.id, s.player);
  for (const p of team.unassigned ?? []) people.set(p.id, p);
  const next = team.slots.map((s) => {
    if (!(s.slotId in slots)) return s;
    const id = slots[s.slotId] ?? null;
    return { ...s, player: id ? people.get(id) ?? null : null };
  });
  const seated = new Set(next.flatMap((s) => (s.player ? [s.player.id] : [])));
  return { ...team, slots: next, unassigned: [...people.values()].filter((p) => !seated.has(p.id)) };
}
