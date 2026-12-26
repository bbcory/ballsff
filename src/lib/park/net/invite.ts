/**
 * Park online: the invitation. The code goes out as a link too, so whoever gets it by message is in the room with one
 * tap: the link opens Gameday with the code in the address, and the friends' screen takes it from there and joins.
 *
 *   maker:   room.share() sends `inviteText(code, game)`
 *   friend:  taps the link -> the app opens Play Now of that sport with &park=ABCDE (and &pg=foot for football)
 *   the app: `invited()` says which game's friends screen to open (see docs/park-online.md, "The way in"); that
 *            screen calls `takeInvite(game)` once and joins.
 */
export type InviteGame = "hoops" | "foot";

const SITE = "https://bbsports.app";
/** The letters a code is made of (room.ts newCode); anything else in a link is not a code. */
const CODE = /^[A-Z]{5}$/;
export const cleanCode = (v: unknown): string => {
  const s = typeof v === "string" ? v.trim().toUpperCase() : "";
  return CODE.test(s) ? s : "";
};

export const inviteLink = (code: string, game: InviteGame, site = SITE): string =>
  `${site}/rebuild?at=gameday&sport=${game === "foot" ? "nfl&pg=foot" : "nba"}&park=${code}`;

/** What the maker sends: the link first (one tap), the code after it for whoever would rather type. */
export const inviteText = (code: string, game: InviteGame, site = SITE): string =>
  game === "foot"
    ? `Play football with me on BB Sports: ${inviteLink(code, game, site)}\nOr open football Park, With a friend, Join with a code: ${code}`
    : `Play Park with me on BB Sports: ${inviteLink(code, game, site)}\nOr tap With friends, then Join with a code: ${code}`;

/** An address's question part as an invitation. Null: there is none in it. */
export function readInvite(search: string): { code: string; game: InviteGame } | null {
  let q: URLSearchParams;
  try {
    q = new URLSearchParams(search);
  } catch {
    return null;
  }
  const code = cleanCode(q.get("park"));
  return code ? { code, game: q.get("pg") === "foot" ? "foot" : "hoops" } : null;
}

let taken = false;
let held: { code: string; game: InviteGame } | null | undefined;
const now = () => {
  if (held === undefined)
    held = typeof window === "undefined" ? null : readInvite(window.location.search);
  return held;
};
/** The invitation this visit began with, if nobody has used it yet: for whoever decides which page to open. */
export const invited = (): { code: string; game: InviteGame } | null => (taken ? null : now());
/** The friends' screen of `game` takes the code, once: a second look (Back, then in again) finds nothing. */
export function takeInvite(game: InviteGame): string {
  const i = invited();
  if (!i || i.game !== game) return "";
  taken = true;
  return i.code;
}
/** Tests only. */
export function resetInvite(search?: string) {
  taken = false;
  held = search === undefined ? undefined : readInvite(search);
}
