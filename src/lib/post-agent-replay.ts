/**
 * Points Replay plays from game_plays rows (Post Agent, Dec 16, 2026). Pure, tested in tests/post-agent.test.ts.
 * Rows are matched to the player by ESPN athlete id upstream (athlete_role rushing = the runner,
 * receiving = the catcher), never by name. PPR points per touch: 0.1 a yard, 1 a catch, 6 a TD, -2 a lost fumble.
 */
import { round1 } from "./post-agent";
import type { ReplayPlay } from "./post-agent-videos/shared";

export interface PlayRow { sequence: number | string; period: number; clock: string; team: string; play_type: string; text: string; athlete_role: string | null; yard_line: string | null }

const COUNTED = new Set(["Rush", "Rushing Touchdown", "Pass Reception", "Passing Touchdown", "Fumble Recovery (Own)", "Fumble Recovery (Opponent)"]);

/** Yards gained in the play text ("for 12 yards", "for -3 yards", "for no gain"); null when it can't tell. */
export function yardsIn(text: string): number | null {
  if (/for no gain/i.test(text)) return 0;
  const m = text.match(/for (-?\d+) yards?/i);
  return m ? Number(m[1]) : null;
}

/** Yard line measured from the offense's own goal line (0-100): "NYG 40" for NYG = 40, "SEA 48" for NYG = 52. */
export function fromOwnGoal(yardLine: string | null, team: string): number | null {
  const m = (yardLine ?? "").trim().match(/^([A-Z]{2,3})\s+(\d{1,2})$/);
  if (!m) return yardLine?.trim() === "50" ? 50 : null;
  const n = Number(m[2]);
  return m[1] === team.toUpperCase() ? n : 100 - n;
}

/** One player's touches, in game order. Plays wiped out by a penalty are skipped. */
export function replayFromRows(rows: PlayRow[], team: string): ReplayPlay[] {
  const out: ReplayPlay[] = [];
  for (const r of [...rows].sort((a, b) => Number(a.sequence) - Number(b.sequence))) {
    if (!COUNTED.has(r.play_type)) continue;
    if (/NULLIFIED|No Play/i.test(r.text)) continue;
    const yards = yardsIn(r.text);
    if (yards === null) continue;
    const rec = r.athlete_role === "receiving";
    const td = /Touchdown/.test(r.play_type) || /TOUCHDOWN/.test(r.text);
    const lost = r.play_type === "Fumble Recovery (Opponent)";
    const pts = round1(yards * 0.1 + (rec ? 1 : 0) + (td ? 6 : 0) - (lost ? 2 : 0));
    out.push({
      q: r.period >= 5 ? "OT" : `Q${r.period}`, clock: r.clock, kind: rec ? "rec" : "rush", yards, td,
      from: fromOwnGoal(r.yard_line, team) ?? 25, pts,
    });
  }
  return out;
}
