/**
 * The lineup change log (pure). Every time a football lineup is saved, the players who
 * changed spots are written down with who did it and how, so a commissioner can see
 * exactly what happened to a lineup and when. Tested in tests/lineup-log.test.ts.
 *
 * Storage (lineup-log.server.ts) is one lab_cache row per save, so it needs no table and
 * two saves at the same moment can never overwrite each other.
 */
export type LineupSource = "manager" | "baller" | "commissioner" | "best" | "espn" | "auto";
export const SOURCE_LABEL: Record<LineupSource, string> = {
  manager: "Manager",
  baller: "Manager, through Big Baller",
  commissioner: "Commissioner edit",
  best: "Commissioner: set best lineup",
  espn: "ESPN sync (copied the lineup from ESPN)",
  auto: "Automatic (an empty starting spot was filled)",
};
export interface LineupMove { playerId: string; from: string | null; to: string | null }
export interface LineupLogEntry { at: string; leagueId: string; teamId: string; week: number; by: string | null; source: LineupSource; moves: LineupMove[] }

const isBench = (s: string | null) => s === "BN";
/** Who changed spot type between two versions of a lineup. Moving between two bench spots is not a change. */
export function lineupMoves(before: { slot: string; playerId: string | null }[], after: { slot: string; playerId: string | null }[]): LineupMove[] {
  const was = new Map(before.filter((s) => s.playerId).map((s) => [s.playerId!, s.slot]));
  const now = new Map(after.filter((s) => s.playerId).map((s) => [s.playerId!, s.slot]));
  const out: LineupMove[] = [];
  for (const id of new Set([...was.keys(), ...now.keys()])) {
    const from = was.get(id) ?? null, to = now.get(id) ?? null;
    if (from !== to) out.push({ playerId: id, from, to });
  }
  // Players put into the lineup first, then the ones sat down, so the entry reads like the decision.
  const rank = (m: LineupMove) => (m.to && !isBench(m.to) && m.to !== "IR" ? 0 : m.to === "IR" ? 1 : m.to ? 2 : 3);
  return out.sort((a, b) => rank(a) - rank(b));
}
/** One move in plain words. */
export function moveText(m: LineupMove, name: string): string {
  const starter = (s: string | null) => Boolean(s) && !isBench(s) && s !== "IR";
  if (m.to === "IR") return `${name} to IR${m.from && m.from !== "IR" ? ` (was ${isBench(m.from) ? "on the bench" : `at ${m.from}`})` : ""}`;
  if (m.from === "IR") return m.to ? `${name} off IR, ${isBench(m.to) ? "to the bench" : `starting at ${m.to}`}` : `${name} off IR and out of the lineup`;
  if (starter(m.to) && starter(m.from)) return `${name} moved from ${m.from} to ${m.to}`;
  if (starter(m.to)) return `${name} started at ${m.to}`;
  if (starter(m.from) && isBench(m.to)) return `${name} benched (was at ${m.from})`;
  if (starter(m.from)) return `${name} taken out of ${m.from}`;
  if (isBench(m.to)) return `${name} added to the bench`;
  return `${name} removed from the bench`;
}
/** The key a save is stored under: sorts by league, then week, then time. */
export function logKey(leagueId: string, week: number, atMs: number, salt: string): string {
  return `lineup-log:${leagueId}:${String(week).padStart(2, "0")}:${String(atMs).padStart(14, "0")}-${salt}`;
}
export interface LineupLogRow { at: string; teamId: string; team: string; week: number; who: string; source: LineupSource; label: string; lines: string[] }
/** Entries into rows for the screen, newest first. */
export function logRows(entries: LineupLogEntry[], names: { team: Map<string, string>; user: Map<string, string>; player: Map<string, string> }): LineupLogRow[] {
  return [...entries].sort((a, b) => b.at.localeCompare(a.at)).map((e) => ({
    at: e.at, teamId: e.teamId, team: names.team.get(e.teamId) ?? "A team", week: e.week, source: e.source, label: SOURCE_LABEL[e.source] ?? e.source,
    who: e.source === "espn" || e.source === "auto" ? "The app" : e.by ? names.user.get(e.by) ?? "A member" : "The app",
    lines: e.moves.map((m) => moveText(m, names.player.get(m.playerId) ?? "A player")),
  }));
}
