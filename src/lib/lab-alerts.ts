/** Pure planning for Lab alerts (outside leagues). Tested in tests/lab-alerts.test.ts. */

export interface LabAlert { userId: string; key: string; title: string; body: string; path: string }

export interface AlertTeam { id: string; userId: string; name: string; starters: string[]; rostered: string[] }

export interface AlertInput {
  season: number;
  week: number;
  now: number;
  teams: AlertTeam[];
  /** Fresh status for a starter: ruled out, and his game's kickoff (null = bye / unknown). */
  status: (playerId: string) => { name: string; out: boolean; injury: string; kickoff: string | null } | null;
  /** This week's top usage risers, best first (empty outside the Tuesday window). */
  risers: { id: string; name: string; pos: string; team: string; jump: number; kind: "carries" | "targets" }[];
}

/**
 * One alert per league for starters ruled out before kickoff (several names in
 * one message), plus one waiver riser per league that isn't rostered there.
 * Keys are stable per week so the job can run often and still send each once.
 */
export function labAlertPlan(input: AlertInput): LabAlert[] {
  const out: LabAlert[] = [];
  for (const t of input.teams) {
    const hurt = [...new Set(t.starters)].flatMap((id) => {
      const s = input.status(id);
      if (!s || !s.out || !s.kickoff) return [];
      const kick = Date.parse(s.kickoff);
      // Only before his game, and only for this week's slate (within 6 days).
      if (!Number.isFinite(kick) || kick <= input.now || kick - input.now > 6 * 86400_000) return [];
      return [{ id, ...s }];
    });
    if (hurt.length) {
      const ids = hurt.map((h) => h.id).sort().join("+");
      const names = hurt.map((h) => h.name);
      out.push({
        userId: t.userId,
        key: `out:${input.season}:${input.week}:${t.id}:${ids}`.slice(0, 300),
        title: hurt.length === 1 ? `${names[0]} is ${hurt[0]!.injury || "out"}` : `${hurt.length} of your starters are out`,
        body: `${hurt.length === 1 ? "He's" : `${names.join(", ")} are`} in your ${t.name} lineup. Find a replacement before kickoff.`,
        path: "/lab/start-sit",
      });
    }
    const taken = new Set(t.rostered);
    const riser = input.risers.find((r) => !taken.has(r.id));
    if (riser) {
      out.push({
        userId: t.userId,
        key: `riser:${input.season}:${input.week}:${t.id}`,
        title: `Waiver riser in ${t.name}: ${riser.name}`,
        body: `${riser.pos} · ${riser.team}. His share of the team's ${riser.kind} jumped ${riser.jump} points last week, and he's a free agent in your league.`,
        path: "/lab/risers",
      });
    }
  }
  return out;
}
