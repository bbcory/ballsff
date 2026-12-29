import type { PlayResult } from "@/lib/rebuild/play/sim";

/** A play worth the big type: a score, a turnover, a sack, or 15 yards and up. */
export function isBigPlay(r: PlayResult): boolean {
  return Boolean(r.td || r.defTd) || r.kind === "int" || r.kind === "fum" || r.kind === "sack" || ((r.kind === "pass" || r.kind === "run") && r.yards >= 15);
}
