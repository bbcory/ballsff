/**
 * Park · the town as a screen of the game: Coral Street and the basketball part, walked (scripts/city, the one town). Pure: the switch,
 * who gets its door, and the address of the page the town runs in.
 *
 * The town is a page of its own inside Park's screen (components/park/town-screen.tsx puts it in a frame). That is on purpose:
 * - nothing of it is fetched before he opens it: the frame is not there before, and neither is its code;
 * - leaving lets go of everything: with the frame goes its picture maker, its sound, its timers and every file it held;
 * - it can be opened again and again, each time from nothing.
 */

/** The one switch. On since Dec 27, 2026: the door shows with the arcade look, which only the site admin has. Off: no door anywhere. This one line. */
export const TOWN = { on: true };
/** (Picture pages on this PC can look at it early with ?town=1; that is not in the app people get.) */
const early = (): boolean => import.meta.env.DEV && typeof window !== "undefined" && window.location.search.includes("town=1");
/** Whether Park shows the town's door: only with the arcade look on, and only with the town's own switch on. */
export const townOn = (arcade: boolean): boolean => arcade && (TOWN.on || early());

/** The plain page the town runs in (public/park-town.html), and the name of the frame it is shown in. */
export const TOWN_PAGE = "/park-town.html";
export const TOWN_FRAME = "bb-town";
/** What Park's screen hands the page, on its own window, for as long as the town is open: where the town's code is. */
export const TOWN_KEY = "BB_TOWN";

/** Where he stood in the City: the street, the spot (feet) and the way he faced. */
export interface CitySpot {
  place: "coral" | "street" | "gym" | "field";
  x: number;
  z: number;
  heading: number;
}
/** What a career hands the town when it opens it: which one, and the one next thing with its place (scripts/city/next-mark.ts). */
export interface CityAsk {
  /** His team's two colors: what he has on in the City while he has picked no clothes of his own. */
  colors?: { c: string; c2: string };
  sport: "nba" | "nfl";
  slot: number;
  next: { at: "home" | "gym" | "lot"; title: string; go: string } | null;
  /** The next game, where `next` is something else: it stays one tap away. */
  game?: { title: string } | null;
  /** He is coming back from what he started out there: to where he stood. */
  back?: CitySpot | null;
}
/** Which street he starts on, so that the thing is on it. */
export const townPage = (ask?: CityAsk | null): string => (ask?.back ? (ask.back.place === "coral" ? TOWN_PAGE : `${TOWN_PAGE}?place=${ask.back.place}`) : ask?.next?.at === "gym" ? `${TOWN_PAGE}?place=gym` : ask?.next?.at === "lot" ? `${TOWN_PAGE}?place=field` : TOWN_PAGE);
/**
 * Whether the page may run the code at this address: only the app's own (the same site as the page), never one from elsewhere.
 * (The page asks this before it loads anything, so a made-up link to it can start nothing.)
 */
export const ownCode = (code: unknown, page: string): code is string => {
  if (typeof code !== "string" || !code) return false;
  try {
    return new URL(code, page).origin === new URL(page).origin;
  } catch {
    return false;
  }
};
