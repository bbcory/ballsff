/**
 * A franchise game left in the middle (the app closed, the back button): it waits. The franchise asks the player whether to go on or to
 * let his coaches finish it, and never decides for him. These say which game is waiting and which screen it goes on in.
 * A game that was opened and nothing more (no play, no score) is not waiting: it is put back as not started, so there is
 * nothing to ask. Never one he has seen anything of, or he could get it played again.
 */
import { finishManaged, myGameToday, openManaged, type MlbSave } from "./mlb/season";
import { finishLive as finishHockey, liveGame } from "./nhl/assistant";
import type { HSave } from "./nhl/season";
import { finishLive as finishBasketball } from "./nba/live";
import type { NbaSave } from "./nba/save";
import { userGameToday } from "./nba/season";
import { isPlayed, type RebuildSave } from "./season";
import { finishCall, untouchedCall } from "./live";

/** Football: the screen the game goes on in, or null when nothing waits (none, or a stale one the week has moved past). */
export function nflWaiting(save: RebuildSave): "moments" | "full" | "jump" | null {
  const c = save.call;
  const g = c && save.schedule.find((x) => x.id === c.g);
  if (!c || !g || isPlayed(g) || untouchedCall(save)) return null;
  const mode = c.mode ?? "moments";
  return mode === "moments" || mode === "full" ? mode : "jump";
}

const nbaUntouched = (save: NbaSave): boolean => !!save.live && !save.live.at && !save.live.acts.length && !save.live.stand;

/** Basketball: the same. "play" is the game he plays himself, "coach" and "watch" the bench. */
export function nbaWaiting(save: NbaSave): "play" | "coach" | "watch" | null {
  const l = save.live;
  if (!l || save.league || userGameToday(save)?.id !== l.gid || nbaUntouched(save)) return null;
  return l.play || l.stand ? "play" : l.mode === "watch" ? "watch" : "coach";
}

/** Hockey: the bench game still on tonight. */
export const nhlWaiting = (save: HSave): boolean => !!save.live && !!liveGame(save) && !nhlUntouched(save);
/** No period sent out yet. */
const nhlUntouched = (save: HSave): boolean => !!save.live && !!liveGame(save) && !save.call[save.live]?.length;

/** Baseball: the game he is managing, not yet played. */
export function mlbWaiting(save: MlbSave): boolean {
  const g = save.call && myGameToday(save);
  return !!g && g.id === save.call!.gid && !mlbUntouched(save);
}
const mlbUntouched = (save: MlbSave): boolean => {
  const c = save.call;
  const g = c && myGameToday(save);
  return !!g && g.id === c.gid && !c.answers.length && !openManaged(save, g, [], c.from).game.begun;
};

/** For a franchise screen that finds a game open and nothing to ask about: an untouched one is put back as not started, a stale one is finished. */
export function nflClear(save: RebuildSave): void {
  if (untouchedCall(save)) delete save.call;
  else finishCall(save);
}
export function nbaClear(save: NbaSave): void {
  if (nbaUntouched(save)) delete save.live;
  else finishBasketball(save);
}
export function nhlClear(save: HSave): void {
  if (nhlUntouched(save)) delete save.live;
  else finishHockey(save);
}
export function mlbClear(save: MlbSave): void {
  if (mlbUntouched(save)) delete save.call;
  else finishManaged(save);
}
