/**
 * Arcade career: what he has done to them lately, and how much more they mind him for it (`PlayOptions.keen`, rebuild/play/rated.ts). It is what keeps a season one
 * somebody could believe, whoever plays and whatever he is built like: the better he is and the better the thumb, the more he sees of it. Break a few and they
 * come up and sell out to stop him; go quiet and they back off. A better man only gets more room before they mind, so no point he spends can make him worse. Pure.
 */
import type { PlayResult } from "@/lib/rebuild/play/sim";
import type { FootballPos } from "../../contract";

interface Rule {
  /** His last downs that they go by. */
  last: number;
  /** What a down was worth to him, about in yards. */
  worth: (r: PlayResult, me: string) => number;
  /** So much in those downs nobody minds, a little more for a better man (so a point he spends always helps); past it, `per` for every ten more, up to `most`. (Found by playing seasons: scripts/career-nfl/ratings.ts, FIND.) */
  free: readonly [at70: number, at97: number];
  per: number;
  most: number;
  /** The same for a player of the builder since Dec 28, 2026 (60 to 95, fewer points): he has less to break them with. */
  now?: readonly [number, number];
}
const carried = (r: PlayResult, me: string) => (r.target === me && (r.kind === "run" || r.kind === "pass") ? Math.max(0, r.yards) + (r.td ? 8 : 0) : 0);
export const KEEN: Partial<Record<FootballPos, Rule>> = {
  RB: { last: 24, worth: carried, free: [30, 30], per: 0.9, most: 6, now: [60, 100] },
  WR: { last: 40, worth: carried, free: [6, 12], per: 1.2, most: 7 },
  TE: { last: 40, worth: carried, free: [2, 5], per: 1.6, most: 7 },
};
export function keenOf(pos: FootballPos, me: string, played: readonly { result: PlayResult }[], ovr = 80, made = false): number {
  const k = KEEN[pos];
  if (!k) return 0;
  const did = played.slice(-k.last).reduce((s, x) => s + k.worth(x.result, me), 0);
  const free = (made ? k.now : undefined) ?? k.free;
  return Math.max(0, Math.min(k.most, ((did - free[0] - (free[1] - free[0]) * Math.max(0, Math.min(1, (ovr - 70) / 27))) / 10) * k.per));
}
