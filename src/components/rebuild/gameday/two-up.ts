/**
 * Two men up for one ball (BB Players/CATCH.md): which of the two pair drawings each gets, out of what the rules have settled (play/contact.ts), and where the one who
 * loses it has to be so that they touch and never go through each other. Pure; it decides nothing about how it ends.
 * Not receiver and corner but winner and loser: a pick over a receiver is the same pair (scripts/athlete/football/pk_two.py).
 */

/** The frame both have the ball at, and the one they are down again on (30 a second). */
export const CONTACT = 8, DOWN = 17;
/** Middle to middle as they are drawn, in heights: side by side, and one behind the other. */
export const GAP = 0.28, AHEAD = 0.26;
/** What is needed of a man's contact (play/contact.ts has more). */
export interface TwoEnd {
  who: string;
  t: number;
  body: { x: number; y: number; dir: number };
  stance: string;
  ends: string;
  foe: { id: string; far: number; hands: boolean; up: boolean } | null;
  by: string | null;
  press?: number | null;
  /** What comes after for him (play/contact.ts). */
  after?: string;
}
/** MOSSED (feels B and C): the loser goes down for it (`after` "down"): knocked off balance up there and flat on his back, one or the other (pk_moss.py). */
export const MOSSED = ["mossBack", "mossSit"] as const;
export interface TwoShown {
  who: string;
  id: "twOver" | "twKnock" | "twUnder" | "twBack" | "twFront" | "dfBehind" | (typeof MOSSED)[number];
  /** Made with the other man on the winner's left; turned over for his right. */
  flip: boolean;
  /** Which way he is turned as it is drawn (map, as `dir`). */
  face: number;
  /** Yards his feet should be brought by the contact (never more than `most`). */
  bring: [number, number];
}

/** Both of them, or null when this isn't two men up beside each other with one of them taking it, or knocking it away from the other. */
export function twoFor(a: TwoEnd, b: TwoEnd, tall: number, most = 0.6, moss = false): [TwoShown, TwoShown] | null {
  const got = (e: TwoEnd) => (e.ends === "caught" ? 2 : e.ends === "knocked" ? 1 : 0), [win, lose] = got(a) >= got(b) ? [a, b] : [b, a];
  if (!got(win) || got(lose) || win.stance !== "jump" || lose.stance !== "jump") return null;
  if (win.foe?.id !== lose.who || lose.foe?.id !== win.who || Math.abs(win.t - lose.t) > 0.12) return null;
  const [dx, dy] = [lose.body.x - win.body.x, lose.body.y - win.body.y], { dir } = win.body;
  // The winner's right and ahead on the map, and how far the other one is each way.
  const [rx, ry, fx, fy] = [Math.cos(dir), -Math.sin(dir), Math.sin(dir), Math.cos(dir)], across = dx * rx + dy * ry, on = dx * fx + dy * fy, right = across >= 0;
  const faces = Math.cos(lose.body.dir - dir) < 0;
  // From behind him, both going the same way: over his back. (He has him in front of him and more so than beside him.)
  const over = !faces && on > Math.abs(across);
  const want = over ? [fx * AHEAD * tall - dx, fy * AHEAD * tall - dy] as const : ((side) => [rx * side - dx, ry * side - dy] as const)((right ? 1 : -1) * GAP * tall);
  const far = Math.hypot(want[0], want[1]);
  // (Too far to be put there: they are not at it together, whatever the words say.)
  if (far > most * 2) return null;
  // The loser goes most of the way, the winner the rest: his hands have a ball to be at.
  const his = far > most ? most / far : 1, rest = 1 - his, caught = win.ends === "caught";
  // (Which of the two falls goes by when the winner pressed: it stays the same when the ball is settled anew.)
  const falls = moss && caught && lose.after === "down" ? MOSSED[Math.round((win.press ?? win.t) * 60) % 2]! : null;
  return [
    { who: win.who, id: over ? (caught ? "twBack" : "dfBehind") : caught ? "twOver" : "twKnock", flip: right, face: dir, bring: [-want[0] * rest, -want[1] * rest] },
    // (Facing the other way, his near side is the other one. In front of him, only which arm he throws up.)
    { who: lose.who, id: falls ?? (over ? "twFront" : "twUnder"), flip: over ? right : right !== faces, face: dir + (faces ? Math.PI : 0), bring: [want[0] * his, want[1] * his] },
  ];
}

/** How near (middle to middle, heights) and how high somebody has to come over a man for him to duck. */
const OVER = { near: 0.5, high: 0.3 } as const;
/** A man on his feet with somebody going over him for the ball: he ducks, arms over his head, and looks round after him (lnUnder, pack nfl-land; lowest at the contact).
 *  `over` = the one in the air at his contact, `him` = where the other stands then and how fast he is. Null: not over him, or he is running (nobody ducks in a sprint). */
export function ducks(over: { body: { x: number; y: number; up: number }; stance: string }, him: { x: number; y: number; dir: number; speed: number }, tall: number): { id: "lnUnder"; flip: boolean; frame: number } | null {
  const [dx, dy] = [over.body.x - him.x, over.body.y - him.y];
  if (over.stance !== "jump" || over.body.up < OVER.high * tall || Math.hypot(dx, dy) > OVER.near * tall || him.speed > 3) return null;
  // (Drawn looking up to his left.)
  return { id: "lnUnder", flip: dx * Math.cos(him.dir) - dy * Math.sin(him.dir) > 0, frame: CONTACT };
}

/** How much faster than drawn the way up may be played before a hand goes further in one picture than a hand can (measured: under 0.46 yards at 60 a second). */
const FASTEST = 2, SLOWER: Readonly<Record<string, number>> = { dfCross: 1.4, twKnock: 1.9 };
/** The way down may be hurried less: the ball is being torn in then. */
const FALLS = 1.6;
/** Where in his drawing a man is. `t` = seconds until the contact (under 0: since), `lead` = seconds from his press to it, `down` = seconds from it until he is on the grass
 *  (contact.lands - contact.t). The way up is stretched to the time he had, or hurried; pressed too late for that he comes into it partway (blend him in). The way down lands
 *  him when the game does, whatever part of the jump he took it in; from the grass on it runs at real speed. */
export function frameAt(t: number, lead: number, id = "", down = (DOWN - CONTACT) / 30): number {
  if (t > 0) return Math.max(0, CONTACT - t * Math.min(CONTACT / Math.max(0.01, lead), 30 * (SLOWER[id] ?? FASTEST)));
  const rate = Math.min((DOWN - CONTACT) / Math.max(0.01, down), 30 * FALLS), lands = (DOWN - CONTACT) / rate;
  return -t < lands ? CONTACT - t * rate : DOWN + (-t - lands) * 30;
}
