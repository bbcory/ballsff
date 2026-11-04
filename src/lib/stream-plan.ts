import type { LabPlayer } from "./lab";

/** Shared D/ST playoff schedule order; same loaded cells as the weekly stream plan. */
export function playoffDefenseBoard(players: readonly LabPlayer[]) {
  return players.filter((p) => p.pos === "DEF" && p.playoff.some((c) => c.week >= 15 && c.week <= 17 && c.opp && Number.isFinite(c.proj)))
    .sort((a, b) => b.schedule - a.schedule || b.playoffTotal - a.playoffTotal || a.id.localeCompare(b.id));
}

/** Independent weekly rentals; ties are stable by id. Overrides must remain available. */
export function streamPlan(players: readonly LabPlayer[], weeks: readonly number[], position: "DEF" | "K", rostered: ReadonlySet<string> = new Set(), overrides: Readonly<Partial<Record<number, string>>> = {}, currentWeek = 14) {
  const available = players.filter((p) => p.pos === position && !rostered.has(p.id));
  return weeks.map((week) => {
    const candidates = available.filter((p) => p.playoff.some((c) => c.week === week && c.opp && Number.isFinite(c.proj)))
      .sort((a, b) => b.playoff.find((c) => c.week === week)!.proj - a.playoff.find((c) => c.week === week)!.proj || a.id.localeCompare(b.id));
    const player = candidates.find((p) => p.id === overrides[week]) ?? candidates[0] ?? null;
    return { week, player, projection: player?.playoff.find((c) => c.week === week)?.proj ?? 0, grabWeek: Math.max(currentWeek, week - 1), candidates };
  });
}
