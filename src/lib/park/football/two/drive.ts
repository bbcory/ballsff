/**
 * TWO ON TWO at the Lot, one drive (BB Players/FREE-FOOTBALL.md): so many yards to the end zone, four downs, a touchdown or not. Pure: where the next down starts, how good the
 * corners are in it, when it is over. What happens in a down is the engine's (rebuild/play/two-on-two.ts).
 */
import { bitesOn } from "./bites";
import type { Rng } from "@/lib/games/rng";
import type { Play } from "@/lib/rebuild/play/design";
import type { Feel } from "@/lib/rebuild/play/feel";
import type { PlayOptions } from "@/lib/rebuild/play/sim";
import { TwoOnTwo, WAYS } from "@/lib/rebuild/play/two-on-two";
import { YouCover } from "@/lib/rebuild/play/you-cover";
import { HARD, YouThrow } from "@/lib/rebuild/play/you-throw";
import { pairOf } from "./pairs";

export const DRIVE = {
  downs: 4,
  /** Yards to the end zone as it begins. */
  toGo: 35,
  /** The Lot's goal line, and how far the ground goes on behind it before the fence (its yards). */
  goal: 100, deep: 8,
  /** How good the corners are (0 to 1): in the first drive, and so much more after every touchdown. */
  level: { first: 0.5, more: 0.08, most: 0.9 },
  /** Seconds the men stand there before the snap. */
  breath: 0.8,
  /** The same before the very first one: where he is, where the end zone is. */
  first: 2,
  /** And while two new corners walk in (pairs.ts). */
  walk: 2.5,
} as const;
export interface Drive {
  /** The down that is played or comes next, 1 to 4. */
  down: number;
  toGo: number;
  over: "touchdown" | "stopped" | "picked" | null;
  /** Touchdowns so far, over all his drives; which drive this is. */
  tds: number;
  n: number;
  /** Touchdowns in a row before this drive: who covers him goes by it (pairs.ts), if it is on (tougher.ts). Not said (two phones): none. */
  row?: number | undefined;
  /** Where it began: yards to the end zone, and how many tries (not said: DRIVE's). He catches, and a tougher pair is there: from farther back. */
  from?: number | undefined;
  tries?: number | undefined;
}
export const newDrive = (was?: Drive | null, /** The row he has from before (kept.ts). */ row = 0, /** He catches against the pairs: each says from where. */ pairs = false): Drive => {
  const now = !was ? row : was.over === "touchdown" ? (was.row ?? 0) + 1 : 0, p = pairs ? pairOf(now) : null, from = p && ((bitesOn() ? p.thinks : undefined) ?? p.from);
  return { down: 1, toGo: from ?? DRIVE.toGo, over: null, tds: was?.tds ?? 0, n: (was?.n ?? -1) + 1, row: now, ...(p && from ? { from, tries: p.tries } : {}) };
};
/** He throws: how hard they make it (you-throw.ts HARD). */
export const hardOf = (d: Drive) => (!d.tds && !d.row ? 0 : 1 + (d.row ?? 0));
export const levelOf = (d: Drive) => Math.min(DRIVE.level.most, DRIVE.level.first + d.tds * DRIVE.level.more);
export interface DownSeen {
  end: { kind: string } | null;
  carry: { x: number; y: number; yards: number; over: string | null } | null;
  wr: { y: number };
  ready: boolean;
}
/** The drive after this down; null while it is still being played. */
export function driveAfter(d: Drive, s: DownSeen): Drive | null {
  if (d.over || !s.end || (s.carry && !s.carry.over)) return null;
  if (s.carry?.over === "touchdown") return { ...d, toGo: 0, tds: d.tds + 1, over: "touchdown" };
  if (s.end.kind === "picked") return { ...d, over: "picked" };
  // (Where he was brought down; behind where it began counts too, but never farther back than the drive began.)
  const toGo = s.carry ? Math.max(1, Math.min((d.from ?? DRIVE.toGo) + 5, Math.round(d.toGo - (s.carry.y + s.carry.yards)))) : d.toGo;
  return d.down >= (d.tries ?? DRIVE.downs) ? { ...d, toGo, over: "stopped" } : { ...d, toGo, down: d.down + 1 };
}
/** One down of it, lined up. The only place that makes one. (The Lot's field has to be on: `setParkField("lot")`.) */
export function twoOnTwo(o: { off: PlayOptions["off"]; def: PlayOptions["def"]; play: Play; rng: Rng }, d: Drive, feel: Feel, /** Who he is: a receiver, the quarterback (rebuild/play/you-throw.ts), or one of the two who cover (you-cover.ts). */ you: "catch" | "throw" | "cover" = "catch"): TwoOnTwo {
  const los = DRIVE.goal - d.toGo, k = d.n * 4 + d.down - 1;
  const s = new { catch: TwoOnTwo, throw: YouThrow, cover: YouCover }[you]({ ...o, los }, (k * 5 + d.n) % WAYS.length, k % 2 ? 1 : -1, /* (He throws: only the row makes them better, nothing that stays.) */ you === "throw" ? HARD[Math.min(HARD.length - 1, hardOf(d))]!.good : you === "catch" && d.from !== undefined ? /* (He catches: who stands there is seen, and nothing else rises.) */ pairOf(d.row ?? 0).good : levelOf(d), DRIVE.goal + DRIVE.deep - los);
  s.feel = feel;
  s.breath = d.n || d.down > 1 ? DRIVE.breath : DRIVE.first;
  // (He throws: his first drive is kind, then one step harder for every touchdown in a row.)
  if (s instanceof YouThrow) s.harder(hardOf(d));
  // (Who covers is himself: nobody walks in.)
  if (d.from !== undefined && you === "catch") {
    s.against(pairOf(d.row ?? 0).how, d.down === 1);
    // (The one on him makes something of how he runs, for as long as this drive lasts: bites.ts.)
    if (bitesOn()) s.thinks(d.n, o.rng.next());
    // (Until they stand there.)
    if (d.down === 1) s.breath = Math.max(s.breath, DRIVE.walk);
  }
  return s;
}
