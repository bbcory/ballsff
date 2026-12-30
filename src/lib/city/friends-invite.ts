/**
 * City with friends: inviting from the friends list (BB Players/CITY-FRIENDS.md, step 4). Who may be asked, what they are sent,
 * and the link that brings them onto your street. Nothing new on the server: friends are two follows, blocks are the app's own,
 * and the notification goes the app's usual way. Pure.
 */
import { ROOM, cleanCode } from "@/lib/park/net/room";

/** You and three: how many can be asked at once. */
export const MOST = ROOM.city - 1;

/**
 * Of those asked, who may be: each one following you and followed by you, neither having blocked the other, never yourself,
 * nobody twice. `follows`: the rows between you and them, as the table has them.
 */
export function mayAsk(me: string, asked: readonly string[], follows: readonly { follower_id: string; followed_id: string }[], blocked: ReadonlySet<string>): string[] {
  const has = (a: string, b: string) => follows.some((f) => f.follower_id === a && f.followed_id === b);
  return [...new Set(asked)].filter((id) => id !== me && !blocked.has(id) && has(me, id) && has(id, me)).slice(0, MOST);
}

export const cityPath = (code: string): string => `/rebuild?at=gameday&sport=nba&city=${code}`;
export const cityWords = (name: string) => ({ title: `${name} is in the City`, body: "Tap to walk the same street." });

/** The code an address carries, or "". */
export function readCityInvite(search: string): string {
  let q: URLSearchParams;
  try {
    q = new URLSearchParams(search);
  } catch {
    return "";
  }
  const code = cleanCode(q.get("city") ?? "");
  return code.length === ROOM.codeLength && code === q.get("city") ? code : "";
}

let held: string | undefined;
/** The invitation this visit began with, if nobody has used it yet. */
export function cityInvited(): string {
  if (held === undefined) held = typeof window === "undefined" ? "" : readCityInvite(window.location.search);
  return held;
}
/** The room takes it, once. */
export function takeCityInvite(): string {
  const code = cityInvited();
  held = "";
  return code;
}
/** Tests only. */
export const resetCityInvite = (search?: string) => void (held = search === undefined ? undefined : readCityInvite(search));
