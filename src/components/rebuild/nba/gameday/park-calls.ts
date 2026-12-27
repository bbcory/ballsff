/**
 * Park's big words across the middle. One question decides every one of them: whose is it? They are only for what HE did, or what was done to HIM; whatever anybody else does is
 * seen and heard, not said (the other man dived and missed, and "COULDN'T GET IT" stood over his own pick-up). Something done to him says "you", something he did says it of the
 * other man or of the ball. What concerns both teams (the clock, a whistle) says whose it was. The other games keep their own words (practice.tsx). Pure.
 */
import type { Ev } from "@/lib/rebuild/nba/play/sim";

export interface Whose {
  /** His man on the court. */
  me: number;
  /** His team has the ball (as it happened). */
  ours: boolean;
  /** Nobody else on the court but the two of them. */
  solo: boolean;
  /** His team is this one. */
  team: 0 | 1;
  /** The name behind the first one, big. */
  name: (i: number) => string;
  /** Is this man on his team? */
  ally?: (i: number) => boolean;
  /** A move that got past his man is said when he really is past him, not here (`ahead`). */
  later?: boolean;
}
export interface Call {
  text: string;
  good: boolean;
}

/** Pops' and Jet's. */
const of = (name: string) => `${name}'${name.endsWith("S") ? "" : "S"}`;
/** A teammate's good moment: small, over the man himself, never across the middle (there it would be taken for his own). `who`: over whom. */
export function mateCall(ev: Ev, w: Pick<Whose, "me" | "team">, teamOf: (i: number) => number | undefined): { who: number; text: string } | null {
  const mate = (i: number | undefined): i is number => i !== undefined && i !== w.me && teamOf(i) === w.team;
  if (ev.k === "steal" && mate(ev.by)) return { who: ev.by, text: "Steal" };
  if (ev.k === "block" && mate(ev.by)) return { who: ev.by, text: "Block" };
  if (ev.k === "dive" && ev.ok && mate(ev.e)) return { who: ev.e, text: "Got it" };
  if (ev.k === "down" && ev.how === "ankles" && mate(ev.by)) return { who: ev.by, text: "Ankles" };
  if (ev.k === "make" && mate(ev.e)) return ev.oop ? { who: ev.e, text: "Alley-oop" } : ev.kind === "dunk" ? { who: ev.e, text: "Dunk" } : null;
  return null;
}
export function parkCall(ev: Ev, w: Whose): Call | null {
  const mine = (i: number | undefined) => i === w.me, yes = (text: string): Call => ({ text, good: true }), no = (text: string): Call => ({ text, good: false });
  const they = w.solo ? "HE" : "THEY";
  // (Out of bounds, and then the check at the top: "OUT", and whose ball it is as he gets it. After a basket only the second one.)
  const line = ev as { k: string; to?: 0 | 1 };
  if (line.k === "line") return line.to === w.team ? yes("OUT") : no("OUT");
  if (ev.k === "check") return !w.ally ? null : w.ally(ev.e) ? yes("YOUR BALL") : no(w.solo ? "HIS BALL" : "THEIR BALL");
  // (By a name it could be read both ways: "FOUL ON TEE".)
  const whistle = (our: boolean, more = ""): Call => (our ? no(`YOUR TEAM'S FOUL${more}`) : yes(`THEIR FOUL${more}`));
  switch (ev.k) {
    case "release":
      return ev.perfect && !ev.auto && mine(ev.e) ? yes("PERFECT") : null;
    case "make":
      if (ev.call === "over" && mine(ev.under)) return no("HE DUNKED ON YOU");
      if (!mine(ev.e)) return null;
      return ev.glass ? yes("OFF THE GLASS") : ev.oop ? yes("ALLEY-OOP") : ev.call === "over" && ev.under !== undefined ? yes(`POSTERIZED ${w.name(ev.under)}`) : null;
    case "fire":
      return ev.team === w.team ? yes(w.solo ? "YOU'RE ON FIRE" : "YOUR TEAM IS ON FIRE") : no(`${they}'RE ON FIRE`.replace("HE'RE", "HE'S"));
    case "steal":
      if (mine(ev.by)) return yes(ev.how === "pass" ? "YOU STOLE THE PASS" : "YOU STOLE IT");
      return mine(ev.e) ? no(ev.how === "pass" ? "HE STOLE YOUR PASS" : "HE STOLE IT FROM YOU") : null;
    case "block":
      if (mine(ev.by)) return yes(ev.how === "pin" ? "PINNED IT" : ev.chase ? "CHASED HIM DOWN" : "BLOCKED HIM");
      return mine(ev.e) ? no("HE BLOCKED YOU") : null;
    case "clock":
      if (ev.lost) return w.ours ? no(w.solo ? "YOU LOST IT" : "YOUR TEAM LOST IT") : yes(`${they} LOST IT`);
      return w.ours ? no("YOU RAN OUT OF TIME") : yes(`${they} RAN OUT OF TIME`);
    case "move":
      return mine(ev.e) && ev.timed && ev.beat >= 12 && !w.later ? yes("BEAT HIM") : null;
    case "down":
      if (ev.how === "stumble") return null;
      if (mine(ev.by)) return yes(ev.how === "ankles" ? `BROKE ${of(w.name(ev.e))} ANKLES` : `LAID ${w.name(ev.e)} OUT`);
      return mine(ev.e) ? no(ev.how === "ankles" ? "HE DROPPED YOU" : "HE LAID YOU OUT") : null;
    case "lob":
      if (ev.how !== "blown" && ev.how !== "tipped") return null;
      if (ev.how === "tipped" && mine(ev.by)) return yes("YOU BROKE IT UP");
      return mine(ev.e) ? no(ev.how === "tipped" ? "HE BROKE IT UP" : "OFF YOUR HANDS") : null;
    case "dive":
      return mine(ev.e) ? (ev.ok ? yes("YOU GOT IT") : no("YOU MISSED THE BALL")) : null;
    case "charge":
      // (The one with the ball ran the other over: his foul.)
      return mine(ev.by) ? yes("HE FOULED YOU") : mine(ev.e) ? no("YOUR FOUL") : whistle(w.ours);
    case "foul": {
      const shots = ev.shots ? ` · ${ev.shots} ${ev.shots === 1 ? "SHOT" : "SHOTS"}` : "";
      return mine(ev.by) ? no(`YOUR FOUL${shots}`) : mine(ev.on) ? yes(`HE FOULED YOU${shots}`) : whistle(!w.ours, shots);
    }
    case "wall":
      return mine(ev.by) ? yes("SHUT HIM DOWN") : mine(ev.e) ? no("HE CUT YOU OFF") : null;
    case "tip":
      // (Three on three: the second finger he gets on it in the same trip makes it his. `one` marks the first, so the word has to say that another counts.)
      return mine(ev.by) ? yes("one" in ev && ev.one ? "TIP IT AGAIN, IT'S YOURS" : "YOU TIPPED IT") : null;
    case "reach":
      return mine(ev.e) && !ev.ok ? no(ev.timed ? "HE KEPT IT" : "EARLY") : null;
    case "reb":
      return ev.off && mine(ev.e) ? yes("YOUR REBOUND") : null;
    case "ft":
      return mine(ev.e) ? (ev.made ? yes("GOOD") : no("MISSED")) : null;
    default:
      return null;
  }
}
