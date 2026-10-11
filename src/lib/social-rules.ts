export const INTRODUCTION_LIMIT = 500;
export const GAME_MESSAGE_LIMIT = 1000;
export const WATCH_MINUTES = 15;
export function contactAllowed(
  mutual: boolean,
  openInbox: boolean,
  accepted: boolean,
  blocked: boolean,
) {
  return !blocked && (mutual || openInbox || accepted);
}
export function visibleSocial(scope: string, self: boolean, mutual: boolean, blocked = false) {
  return !blocked && (self || scope === "public" || (scope === "friends" && mutual));
}
export function validIntroduction(text: string) {
  return text.trim().length > 0 && text.trim().length <= INTRODUCTION_LIMIT;
}
export function sameGame(
  a: { sport: string; competition: string; gameId: string },
  b: { sport: string; competition: string; gameId: string },
) {
  return a.sport === b.sport && a.competition === b.competition && a.gameId === b.gameId;
}
