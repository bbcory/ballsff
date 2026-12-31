/**
 * Career · Football · fourth down. The game engine has a coach's rule for it (rebuild/sim.ts `fourthDown`: go for it when it is short and he is
 * far enough up the field, or late and behind; else kick), but every snap that is the career player's own was handed to him before that rule was
 * read. So with him on the field nobody ever kicked, his team or the other: 4th and 12 at his own 26, up 17-0, was a play.
 */
import type { PlayLog } from "@/lib/rebuild/sim";

/** THE SWITCH, on since Dec 30, 2026 (Cory: "Yes, kick"). true: the coach's rule is read first, for both teams, and the punt or the field goal that ends his series is seen (new look only). A game begun before goes on as it began (night.ts `kicks`). */
export const KICKS = {
  honest: true,
  /** Every kick since his last down is seen: the extra point after a score, and the other team's (Cory, Dec 30: he saw none at all as a quarterback). Off: only one that came right after his down. */
  all: true,
  /** The kickoffs seen too. Off until Cory says yes to how they look (BB Players/KICKING.md, first piece): till then a line says how each went. */
  kickoffs: false,
};
/** At most so many between two of his downs, the latest: a man who sat out half a game isn't shown all of it. */
export const MOST_SEEN = 4;

/** A kick he watches. */
export interface Kick {
  kind: "punt" | "fg" | "xp" | "ko";
  /** The kicking team is his. */
  ours: boolean;
  good: boolean;
  /** Fourth and how many (0: the clock is running out, and it is kicked on an earlier down), from where (yards from the kicking team's own goal), and how far the kick was. */
  togo: number;
  yl: number;
  far: number;
  /** A punt: yards it was brought back, null = nobody did (caught where he stood, or into the end zone). */
  back: number | null;
  touchback: boolean;
  /** A field goal in the last two minutes that ties it or wins it. */
  forWhat: "tie" | "win" | null;
  q: number;
  left: number;
  /** A kickoff: where the other team has it now (yards from their own goal), whether it was a short one to get the ball back and they did, and one that was carried all the way. */
  to?: number;
  onside?: "got" | "lost";
  td?: boolean;
  /** Blocked: the place in the line of the one who got it, and what is said. */
  blocked?: { by: string; line: string };
  /** Its place in the game's list. */
  at?: number;
  /** The game's own line: "R. Lyle punts 41 yards, fair catch". */
  text: string;
}

/** What came right after his last down (`plays` from `from` on), if that was a kick. (Flags in between don't count; anything else, and the ticker tells it.) */
export function kickAfter(plays: readonly PlayLog[], from: number, side: 0 | 1): Kick | null {
  const i = plays.findIndex((x, k) => k >= from && x.k !== "pen"), p = plays[i];
  if (!p || (p.k !== "punt" && p.k !== "fg" && p.k !== "fgx")) return null;
  const punt = p.k === "punt", yards = Number(/(\d+)[ -]yard/.exec(p.txt)?.[1] ?? NaN), back = /returned (-?\d+)/.exec(p.txt)?.[1];
  let was: readonly [number, number] = [0, 0];
  for (const x of plays.slice(0, i)) if (x.s) was = x.s;
  // (One brought back all the way is written down as the other team's play, like a kickoff.)
  const td = punt && !!p.td;
  const by = was[p.o] - was[p.o === 0 ? 1 : 0], late = !punt && p.q >= 4 && p.t <= 120;
  return {
    ...blockOf(p),
    kind: punt ? "punt" : "fg", ours: td ? p.o !== side : p.o === side, ...(td ? { td } : {}), good: p.k === "fg", togo: p.dn === 4 ? p.tg : 0, yl: p.yl, far: Number.isFinite(yards) ? yards : punt ? 40 : 117 - p.yl,
    back: punt && back ? Number(back) : null, touchback: punt && /touchback/.test(p.txt), forWhat: !late || by > 0 || by < -3 ? null : by === -3 ? "tie" : "win", q: p.q, left: p.t, text: p.txt,
  };
}

const blockOf = (p: PlayLog): Pick<Kick, "blocked"> => (p.blk ? { blocked: { by: p.blk, line: `Blocked${/ BLOCKED( by .+)$/.exec(p.txt)?.[1] ?? ""}` } } : {});
/** The extra point, or a kickoff, as the game has written it down. */
export function small(p: PlayLog, side: 0 | 1): Kick {
  const at = { q: p.q, left: p.t, text: p.txt, togo: 0, forWhat: null, touchback: false, back: null, good: false } as const;
  if (p.k !== "ko") return { ...at, ...blockOf(p), kind: "xp", ours: p.o === side, good: p.k === "xp", yl: 85, far: 33 };
  // (One that is carried all the way back is written down as the other team's play.)
  const td = !!p.td, ours = td ? p.o !== side : p.o === side, onside = /onside/.test(p.txt) ? (/kicking team/.test(p.txt) ? "got" : "lost") : null;
  if (onside) return { ...at, kind: "ko", ours, onside, yl: 35, far: 12 };
  if (/touchback/.test(p.txt)) return { ...at, kind: "ko", ours, touchback: true, yl: 35, far: 68, to: p.y || 35 };
  if (/out of bounds/.test(p.txt)) return { ...at, kind: "ko", ours, yl: 35, far: 40, to: p.y || 40 };
  const m = /returned to the (opponent )?(\d+)/.exec(p.txt), to = td ? 100 : m ? (m[1] ? 100 - Number(m[2]) : Number(m[2])) : 30, caught = Math.min(3, to);
  return { ...at, kind: "ko", ours, yl: 35, far: 65 - caught, back: to - caught, to, ...(td ? { td } : {}) };
}
/** Every kick since then, in order: the last few of them. */
export function kicksAfter(plays: readonly PlayLog[], from: number, side: 0 | 1, /** The ones he kicked himself: he has seen those. */ his?: ReadonlySet<number>): Kick[] {
  const out: Kick[] = [];
  for (let i = from; i < plays.length; i++) {
    const p = plays[i]!;
    if (his?.has(i)) continue;
    if (p.k === "xp" || p.k === "xpx" || (p.k === "ko" && KICKS.kickoffs)) out.push({ ...small(p, side), at: i });
    else if (p.k === "punt" || p.k === "fg" || p.k === "fgx") out.push({ ...kickAfter(plays, i, side)!, at: i });
  }
  return out.slice(-MOST_SEEN);
}
/** A kickoff in a line, for the ones that aren't seen. */
export const kickoffLine = (k: Kick) => `${k.ours ? "We" : "They"} ${k.onside ? `tried an onside kick. ${(k.onside === "got") === k.ours ? "We" : "They"} have it` : k.td ? "kicked off, and it came all the way back. Touchdown" : k.touchback ? "kicked off, touchback" : `kicked off, out to ${k.to === 50 ? "midfield" : `the ${k.to! > 50 ? 100 - k.to! : k.to}`}`}.`;

/** A kick he would want to have seen, even in a hurry: missed or blocked, a short one to get the ball back, one brought back far or all the way, one that ties it or wins it. */
export const LONG_BACK = 40;
export const special = (k: Kick): boolean => !!k.blocked || !!k.td || !!k.onside || !!k.forWhat || ((k.kind === "xp" || k.kind === "fg") && !k.good) || (k.back ?? 0) >= LONG_BACK;
/** The other team's extra point: told in a line, unless it misses, is blocked, or comes in the last two minutes (Dec 31, 2026: one to four a game, three seconds each, and they nearly always go in). */
export const onlyTold = (k: Kick): boolean => k.kind === "xp" && !k.ours && k.good && !k.blocked && !(k.q >= 4 && k.left <= 120);
/** The ones he skipped, in one line: "Kick is good. They start at their 30." */
export function kicksSaid(kicks: readonly Kick[]): string {
  const own = (yl: number, theirs: boolean) => (yl === 50 ? "midfield" : yl < 50 ? `${theirs ? "their" : "our"} ${Math.round(yl)}` : `${theirs ? "our" : "their"} ${Math.round(100 - yl)}`);
  // (As they happened: one he skipped is written down after one that was only told.)
  return [...kicks]
    .sort((a, b) => (a.at ?? 0) - (b.at ?? 0))
    .map((k) => {
      const they = k.ours, who = they ? "They start" : "We start";
      if (k.kind === "xp") return `${k.ours ? "Kick" : "Their kick"} is good.`;
      if (k.kind === "fg") return `${k.ours ? "Our" : "Their"} ${k.far}-yard field goal is good.`;
      const at = k.kind === "ko" ? (k.to ?? 30) : k.touchback ? 20 : Math.max(1, Math.min(99, 100 - k.yl - k.far + (k.back ?? 0)));
      return `${k.kind === "punt" ? (k.ours ? "We punt. " : "They punt. ") : ""}${who} at ${own(at, they)}.`;
    })
    .join(" ");
}
