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
/** What a link can be for: football has two games for two phones, and "two" is TWO ON TWO together (&pg=two). */
export type InviteFor = InviteGame | "two" | "one";
/** An invitation as it is read. `two`: football's TWO ON TWO together, and not against each other. */
export interface Invite {
  code: string;
  game: InviteGame;
  two?: true;
  /** Basketball's ONE ON ONE at the Cage against a friend (&pg=one), and not Park with friends. */
  one?: true;
}

const SITE = "https://bbsports.app";
/** The letters a code is made of (room.ts newCode); anything else in a link is not a code. */
const CODE = /^[A-Z]{5}$/;
export const cleanCode = (v: unknown): string => {
  const s = typeof v === "string" ? v.trim().toUpperCase() : "";
  return CODE.test(s) ? s : "";
};

export const inviteLink = (code: string, game: InviteFor, site = SITE): string =>
  `${site}/rebuild?at=gameday&sport=${game === "hoops" ? "nba" : game === "one" ? "nba&pg=one" : `nfl&pg=${game}`}&park=${code}`;

/** What the maker sends: the link first (one tap), the code after it for whoever would rather type. */
export const inviteText = (code: string, game: InviteFor, site = SITE): string =>
  game === "one"
    ? `Play me one on one on BB Sports: ${inviteLink(code, game, site)}\nOr open Park, One on one with a friend, Join with a code: ${code}`
    : game === "two"
    ? `Play two on two with me on BB Sports: ${inviteLink(code, game, site)}\nOr open football Park, Same team with a friend, Join with a code: ${code}`
    : game === "foot"
    ? `Play football with me on BB Sports: ${inviteLink(code, game, site)}\nOr open football Park, Against a friend, Join with a code: ${code}`
    : `Play Park with me on BB Sports: ${inviteLink(code, game, site)}\nOr tap With friends, then Join with a code: ${code}`;

/** An address's question part as an invitation. Null: there is none in it. */
export function readInvite(search: string): Invite | null {
  let q: URLSearchParams;
  try {
    q = new URLSearchParams(search);
  } catch {
    return null;
  }
  const code = cleanCode(q.get("park"));
  const pg = q.get("pg");
  return code ? (pg === "one" ? { code, game: "hoops", one: true } : pg === "two" ? { code, game: "foot", two: true } : { code, game: pg === "foot" ? "foot" : "hoops" }) : null;
}

let taken = false;
let came = false;
/** This phone came into its room by a link (so it is ready on arrival; he may still say he isn't). Asked once. */
export const cameByLink = (): boolean => (came ? ((came = false), true) : false);
let held: Invite | null | undefined;
const now = () => {
  if (held === undefined) {
    const said = typeof window === "undefined" ? null : readInvite(window.location.search);
    if (said) (wipe(), keep(said));
    held = said ?? (typeof window === "undefined" ? null : kept());
  }
  return held;
};
/**
 * Signing in may load the app anew, and the address no longer has the code: so it is also kept in this tab until it is used
 * or given up, for half an hour at the most. (Nothing of the sign-in is touched.)
 */
const KEPT = "bb.park.invite";
export const KEPT_FOR = 30 * 60_000;
function keep(i: Invite) {
  try {
    window.sessionStorage.setItem(KEPT, JSON.stringify({ q: `?park=${i.code}&pg=${i.one ? "one" : i.two ? "two" : i.game}`, t: Date.now() }));
  } catch {
    /* private mode: kept only as long as the page is */
  }
}
function kept(): Invite | null {
  try {
    const v = JSON.parse(window.sessionStorage.getItem(KEPT) ?? "null") as { q?: unknown; t?: unknown } | null;
    return v && typeof v.q === "string" && typeof v.t === "number" && Date.now() - v.t < KEPT_FOR ? readInvite(v.q) : null;
  } catch {
    return null;
  }
}
function forget() {
  try {
    window.sessionStorage.removeItem(KEPT);
  } catch {
    /* nothing kept */
  }
}
/** The invitation leaves the address the moment it is read. */
function wipe() {
  try {
    const u = new URL(window.location.href);
    u.searchParams.delete("park");
    u.searchParams.delete("pg");
    window.history.replaceState(window.history.state, "", u.pathname + u.search + u.hash);
  } catch {
    /* an address that can't be rewritten stays as it is */
  }
}
/** Nobody will use it (this isn't open for him): it is forgotten. */
export const dropInvite = () => void (now(), forget(), (taken = true));
/** The words for somebody whose app doesn't have this yet. */
/** The same for somebody Gameday itself isn't open to. */
export const INVITE_SHUT_OUT = "Playing Park with a friend isn't open for you yet.";
export const INVITE_SHUT = "Playing Park with a friend isn't open for you yet. Everything here is.";
/** The invitation this visit began with, if nobody has used it yet: for whoever decides which page to open. */
export const invited = (): Invite | null => (taken ? null : now());
/** The friends' screen of `game` takes the code, once: a second look (Back, then in again) finds nothing. */
export function takeInvite(game: InviteGame): string {
  const i = invited();
  if (!i || i.game !== game) return "";
  taken = true;
  came = true;
  forget();
  return i.code;
}
/** Tests only. */
export function resetInvite(search?: string) {
  taken = false;
  came = false;
  held = search === undefined ? undefined : readInvite(search);
}
