/**
 * Receiver against corner (rebuild/play/duel.ts): which drawn move shows what the game has just decided, or what the corner is showing. Nothing here decides
 * anything, and nothing is picked by chance: the same moment always looks the same, because it is there to be read.
 */
import { DUEL, type Hands, type Stance, type Way } from "@/lib/rebuild/play/duel";

/** A move for one of the two. `way`: to which side in the picture from behind the receiver (every one is drawn to the man's own left). `top` = the game runs his legs. */
export interface Shown {
  who: "me" | "foe";
  id: string;
  way: Way | 0;
  top?: boolean;
}
/** Where the corner's body points while he runs with him: this far round from straight up the field, to the side his hips are open to. */
export const OPENED = 1.6;

/** How the corner stands while the line is still to be won. */
export function stanceOf(s: Stance): { id: string; way: Way | 0 } {
  if (!s.up) return { id: "cbOff", way: 0 };
  return s.side === 0 ? { id: "cbPress", way: 0 } : { id: "cbShade", way: s.side };
}
/** Are his hands about to come (square and up only)? */
export const loads = (s: Stance, punch: number, t: number) => s.up && s.side === 0 && t >= punch - DUEL.tell && t < punch + DUEL.punchWin[1];

/** What one of the game's words about the two looks like. `stance` = how the corner stood, `guard` = a person plays the corner: what becomes of him is said by his
 *  own words then ("d"), not by the receiver's. */
export function duelMoves(ev: string, stance: Stance, guard = false): Shown[] {
  const all = shownFor(ev, stance);
  // (Nobody threw his hands at him unless the thumb said so: there is nothing to knock away.)
  return guard && !ev.startsWith("oo:d:") ? all.filter((m) => m.who === "me" || m.id === "cbTurn").map((m) => (m.id === "dlKnock" ? { ...m, id: m.way ? "dlSide" : "dlGo" } : m)) : all;
}
function shownFor(ev: string, stance: Stance): Shown[] {
  const [, what, a, b, c] = ev.split(":");
  const way = (Math.sign(Number(what === "hips" || what === "lean" || what === "trip" ? a : b)) || 0) as Way | 0;
  const away = (way ? -way : 0) as Way | 0;
  if (what === "line") {
    if (a === "jammed") return [{ who: "me", id: "dlJam", way: 0 }];
    if (a === "even") return way ? [{ who: "me", id: "dlSide", way }] : [{ who: "me", id: "dlGo", way: 0 }];
    return [{ who: "me", id: stance.up && stance.side === 0 ? "dlKnock" : way ? "dlSide" : "dlGo", way }, ...(stance.up ? [{ who: "foe", id: "cbBite", way: away || 1 } as const] : [])];
  }
  if (what === "hips") return way ? [{ who: "foe", id: "cbTurn", way, top: true }] : [];
  if (what === "break") {
    // (No side: he has stopped dead, or he is past him straight on. The stage knows which by how fast he goes: STILL.)
    if (a === "covered") return [...(way ? [{ who: "me", id: "dlStuck", way } as const] : []), { who: "foe", id: "cbSit", way: 0 }];
    if (a === "open") return [{ who: "me", id: way ? "dlBreak" : "dlStop", way }, { who: "foe", id: Number(c) === 2 ? "cbTrip" : "cbBite", way: away || 1 }];
    return way ? [{ who: "me", id: "dlSink", way }] : [];
  }
  if (what === "trip") return [{ who: "me", id: "dlTrip", way }];
  // A person's corner: the receiver's head, and what his answer made of him.
  if (what === "lean") return way ? [{ who: "me", id: "dlHead", way, top: true }] : [];
  if (what === "d") {
    if (a === "read") return [{ who: "foe", id: "cbSit", way: 0 }];
    // (Held: his hands are the game's own press, and the receiver goes back when they land.)
    if (a === "bit" || a === "wrong" || a === "beaten") return [{ who: "foe", id: a === "wrong" ? "cbTrip" : "cbBite", way: way || 1 }];
  }
  return [];
}

const MISSED: Record<Hands, string> = { 0: "dmSafe", 1: "dmUp", 2: "dmRun", 3: "dmToes" };
/** The frame the ball gets there, as in every catch. */
const GETS_THERE = 11;
/** He tried for it (`pressed`) and the game says no: which way it went wrong, from the moment the ball is there. Null: it was caught, or he did nothing (then it
 *  is an ordinary drop). */
export function missOf(ev: string, pressed: boolean): { id: string; frame: number } | null {
  const m = /^oo:catch:0:([0-3]):\d$/.exec(ev);
  return m && pressed ? { id: MISSED[Number(m[1]) as Hands], frame: GETS_THERE } : null;
}
/** No side to a break: under this he has stopped (yards a second), over it he is going by. */
export const STILL = 3;
/** "He's on you" is only drawn with a man there to run into (yards). */
export const CLOSE = 2;
