/**
 * Career · Football: he takes his team's kicks himself, whatever he plays (BB Players/KICKING.md; Cory, Dec 30: "let me kick"). The game stops where his team kicks, he
 * kicks on the screen (rules: rebuild/play/kick-hand.ts), and what came of it goes back into the league's engine as one short word. That word is also what is kept of it, so
 * a game that is opened again kicks the same (night.ts `shots`). An empty word: the kicker does it, as ever.
 */
import type { Question } from "@/lib/rebuild/sim";
import type { Kickoff, Punt } from "@/lib/rebuild/play/kick-hand";
import type { KickKind } from "@/lib/rebuild/play/kick-prefs";

/** A kick that is waiting for him. */
export interface KickAsk {
  kind: KickKind;
  /** A field goal or an extra point: how far, in yards. */
  far: number;
  /** Yards to the goal line he kicks toward, from the line (a kickoff: from the 35). */
  toGoal: number;
  /** Who kicks it for his team: his name, his leg and his aim. */
  name: string;
  kpw: number;
  kac: number;
  q: number;
  left: number;
  /** His team's points and theirs, before it. */
  score: [number, number];
  /** Fourth and how many; 0 for a kick on no fourth down. */
  togo: number;
  /** A late one that ties it or wins it. */
  forWhat: "tie" | "win" | null;
  /** A kickoff where the short one makes sense: late, and behind. */
  onside: boolean;
  /** They get a hand on this one, whatever he does with it: the place in their line of the man who does (rebuild/kick-block.ts). */
  blocked?: string;
}

/** "The kicker does it." */
export const SIM_IT = "";
export const fgWord = (good: boolean) => (good ? "fg+" : "fg-");
export const xpWord = (good: boolean) => (good ? "xp+" : "xp-");
const two = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(n)));
export const puntWord = (p: Punt) => `punt:${two(p.gross, 1, 99)}:${p.touchback ? "t" : two(p.back, 0, 99)}:${two(p.theirs, 1, 99)}`;
export const kickoffWord = (k: Kickoff) => `ko:${k.end === "touchback" ? "t" : k.end === "short" ? "s" : "r"}:${two(k.theirs, 1, 99)}`;
export const onsideWord = (got: boolean) => (got ? "onside+" : "onside-");

/** Which of the engine's questions is which kick. ("fourth" is a field goal or a punt, as the coach has it.) */
export const kindOf = (q: Question["kind"], coach: "fg" | "punt" | null): KickKind | null => (q === "xp" ? "xp" : q === "kick" ? "kickoff" : q === "fg" ? "fg" : q === "fourth" ? coach : null);

const FITS: Record<KickKind, RegExp> = { fg: /^fg[+-]$/, xp: /^xp[+-]$/, punt: /^punt:\d{1,2}:(t|\d{1,2}):\d{1,2}$/, kickoff: /^(ko:[tsr]:\d{1,2}|onside[+-])$/ };
/** A word that answers this kick. (Kept ones may be from before a rule changed: then the kicker does it.) */
export const fits = (word: string, kind: KickKind) => FITS[kind].test(word);
