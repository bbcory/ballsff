/**
 * A franchise game left in the middle (the app closed, the back button): it waits. The franchise asks the player whether to go on or to
 * let his coaches finish it, and never decides for him. These say which game is waiting and which screen it goes on in.
 */
import { myGameToday, type MlbSave } from "./mlb/season";
import { liveGame } from "./nhl/assistant";
import type { HSave } from "./nhl/season";
import type { NbaSave } from "./nba/save";
import { userGameToday } from "./nba/season";
import { isPlayed, type RebuildSave } from "./season";

/** Football: the screen the game goes on in, or null when nothing waits (none, or a stale one the week has moved past). */
export function nflWaiting(save: RebuildSave): "moments" | "full" | "jump" | null {
  const c = save.call;
  const g = c && save.schedule.find((x) => x.id === c.g);
  if (!c || !g || isPlayed(g)) return null;
  const mode = c.mode ?? "moments";
  return mode === "moments" || mode === "full" ? mode : "jump";
}

/** Basketball: the same. "play" is the game he plays himself, "coach" and "watch" the bench. */
export function nbaWaiting(save: NbaSave): "play" | "coach" | "watch" | null {
  const l = save.live;
  if (!l || save.league || userGameToday(save)?.id !== l.gid) return null;
  return l.play || l.stand ? "play" : l.mode === "watch" ? "watch" : "coach";
}

/** Hockey: the bench game still on tonight. */
export const nhlWaiting = (save: HSave): boolean => !!save.live && !!liveGame(save);

/** Baseball: the game he is managing, not yet played. */
export function mlbWaiting(save: MlbSave): boolean {
  const g = save.call && myGameToday(save);
  return !!g && g.id === save.call!.gid;
}
