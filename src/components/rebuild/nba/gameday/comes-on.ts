/**
 * A Career player's takeover coming on in basketball (arcade look only): what he makes of it, once, in place of his usual cheer. Which one goes
 * by the kind of player the takeover belongs to (CareerExt.kind), not by its name. Only a picture: it waits until nothing is asked of him.
 */
export const LIT = { fin: "e_muscle", sht: "e_wrist", ply: "e_smart", def: "e_no", reb: "e_beat" } as const;
export type Lit = (typeof LIT)[keyof typeof LIT];
interface Him {
  pl: { cx?: { sig?: string; kind?: string } };
}
/** The move for this event, if it is his takeover coming on. (A badge of his that did something comes as the same kind of event.) */
export function litBy(ev: { k: string; e?: number; id?: string }, ents: readonly Him[]): Lit | undefined {
  if (ev.k !== "badge" || ev.e === undefined) return undefined;
  const cx = ents[ev.e]?.pl.cx;
  return cx?.sig && cx.sig === ev.id ? (LIT[cx.kind as keyof typeof LIT] ?? "e_beat") : undefined;
}
/** Still worth showing this many steps after it came on (five seconds). */
export const LIT_FOR = 300;
/** Seen, once it has been on this long (steps). */
export const LIT_SEEN = 24;
/** What he can do about it now: all of it standing, his arms alone on the run, or neither yet. */
export function litNow(o: { idle: boolean; busy: boolean; pace: number; since: number }): "stand" | "run" | null {
  if (!o.idle || o.busy) return null;
  if (o.pace < 5.5) return "stand";
  // (He may be about to stop: a moment before settling for less.)
  return o.pace > 7.5 && o.since > 45 ? "run" : null;
}
