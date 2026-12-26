/**
 * Two men up for one ball (BB Players/CATCH.md): which of the two pair drawings each gets, out of what the rules have settled (play/contact.ts), and where the one who
 * loses it has to be so that they touch and never go through each other. Pure; it decides nothing about how it ends.
 * Not receiver and corner but winner and loser: a pick over a receiver is the same pair (scripts/athlete/football/pk_two.py).
 */

/** The frame both have the ball at, and the one they are down again on (30 a second). */
export const CONTACT = 8, DOWN = 17;
/** Middle to middle as they are drawn, in heights. */
export const GAP = 0.28;
/** What is needed of a man's contact (play/contact.ts has more). */
export interface TwoEnd {
  who: string;
  t: number;
  body: { x: number; y: number; dir: number };
  stance: string;
  ends: string;
  foe: { id: string; far: number; hands: boolean; up: boolean } | null;
  by: string | null;
}
export interface TwoShown {
  who: string;
  id: "twOver" | "twUnder";
  /** Made with the other man on the winner's left; turned over for his right. */
  flip: boolean;
  /** Yards his feet should be brought by the contact (never more than `most`). */
  bring: [number, number];
}

/** Both of them, or null when this isn't two men up beside each other with one of them taking it. */
export function twoFor(a: TwoEnd, b: TwoEnd, tall: number, most = 0.6): [TwoShown, TwoShown] | null {
  const [win, lose] = a.ends === "caught" ? [a, b] : [b, a];
  if (win.ends !== "caught" || (lose.ends !== "robbed" && lose.ends !== "short") || win.stance !== "jump" || lose.stance !== "jump") return null;
  if (win.foe?.id !== lose.who || lose.foe?.id !== win.who || Math.abs(win.t - lose.t) > 0.12) return null;
  const [dx, dy] = [lose.body.x - win.body.x, lose.body.y - win.body.y], { dir } = win.body;
  // His right hand side on the map, and how far the other one is that way.
  const [rx, ry] = [Math.cos(dir), -Math.sin(dir)], right = dx * rx + dy * ry >= 0;
  const side = (right ? 1 : -1) * GAP * tall, want = [rx * side - dx, ry * side - dy] as const;
  const far = Math.hypot(want[0], want[1]);
  // (Too far to be put beside him: they are not at it together, whatever the words say.)
  if (far > most * 2) return null;
  // The loser goes most of the way, the winner the rest: his hands have a ball to be at.
  const his = far > most ? most / far : 1, rest = 1 - his;
  const turn = Math.cos(lose.body.dir - dir) < 0;
  return [
    { who: win.who, id: "twOver", flip: right, bring: [-want[0] * rest, -want[1] * rest] },
    // (Facing the other way, his near side is the other one.)
    { who: lose.who, id: "twUnder", flip: right !== turn, bring: [want[0] * his, want[1] * his] },
  ];
}

/** How much faster than drawn the way up may be played before a hand goes further in one picture than a hand can (measured: under 0.46 yards at 60 a second). */
const FASTEST = 2, SLOWER: Readonly<Record<string, number>> = { dfCross: 1.4 };
/** Where in his drawing a man is, `t` = seconds until the contact (under 0: since), `lead` = seconds from his press to it. Before it the drawing is stretched to the time
 *  he had, or hurried; pressed too late for that he comes into it partway (blend him in). From the contact on it runs at real speed. */
export function frameAt(t: number, lead: number, id = ""): number {
  if (t <= 0) return CONTACT - t * 30;
  return Math.max(0, CONTACT - t * Math.min(CONTACT / Math.max(0.01, lead), 30 * (SLOWER[id] ?? FASTEST)));
}
