/**
 * After the catch, one man against one corner (BB Players/FEEL.md): which of the big game's moves it is when he is brought down from behind, from the side or from in front, and what he does in
 * the end zone. All of them short: he plays again a second and a half later. Pure; the rules say that it happens, this only which one is seen.
 */

/** Runner and tackler (…b) as a pair, by where the tackler comes from: behind him, his side, or in front of him, squared up. `speed` = how much faster than drawn. */
export const SHORT = {
  behind: [{ id: "tkTrip", speed: 1.3 }, { id: "tkBack1", speed: 1.35 }],
  // (Two in three tackles of ONE ON ONE come from the side, none from in front.)
  // (Every other one is one of the three that look like nothing else: thrown round on to his back, over the top of the man, carried and put down.)
  side: [{ id: "tkSide3", speed: 1.15 }, { id: "tkToss", speed: 1.2 }, { id: "tkSwing", speed: 1.15 }, { id: "tkSide2", speed: 1.3 }, { id: "tkTrip", speed: 1.3 }, { id: "tkHitSide", speed: 1.25 }, { id: "tkSide1", speed: 1.35 }],
  // (In TWO ON TWO: the second corner is the last man and meets him. Stopped there, or run over backwards.)
  front: [{ id: "tkFront2", speed: 1.15 }, { id: "tkHit", speed: 1.15 }, { id: "tkFront1", speed: 1.35 }, { id: "tkDrive", speed: 1.35 }],
} as const;
/** From in front with pack nfl-lay: also the one who throws himself at his shins. */
const FRONT = [{ id: "lyScoop", speed: 1.1 }, ...SHORT.front] as const;
/** The same out of the corner's dive (pack nfl-lay): he is laid out in the air when he has him, so nobody stands up beside the man first, and both go on the way they ran. */
export const LAID = {
  behind: [{ id: "lyDrag", speed: 1.1 }, { id: "lyAnkle", speed: 1.1 }],
  side: [{ id: "lyBig", speed: 1.1 }, { id: "lySide", speed: 1.1 }, { id: "lyAnkle", speed: 1.1 }],
  front: FRONT,
} as const;
/** On his feet, both at full speed (pack nfl-lay): nearly every second tackle. The two older ones of each side that still fit stay in between. */
export const RUN_DOWN = {
  behind: [{ id: "lyRide", speed: 1.1 }, { id: "tkBack1", speed: 1.35 }, { id: "lyWrap", speed: 1.1 }, { id: "tkTrip", speed: 1.3 }],
  side: [{ id: "lyWrap", speed: 1.1 }, { id: "tkToss", speed: 1.2 }, { id: "lyWheel", speed: 1.1 }, { id: "tkSide2", speed: 1.3 }, { id: "tkTrip", speed: 1.3 }, { id: "tkHitSide", speed: 1.25 }, { id: "tkSide3", speed: 1.15 }],
  front: FRONT,
} as const;
/** Out of the LOW lunge, at his ankles. */
export const LOW = { behind: [{ id: "lyAnkle", speed: 1.1 }, { id: "lyDrag", speed: 1.1 }], side: [{ id: "lyAnkle", speed: 1.1 }, { id: "lySide", speed: 1.1 }], front: SHORT.front } as const;
/** He jumped over nobody but into a man who stood: taken out of the air (pack nfl-tackles). */
export const OUT_OF_THE_AIR = { id: "tkFlipOver", speed: 1.15 } as const;
/** What a corner looks like while he lunges: any of these is answered by a cut, a tackle or the grass. */
export const LUNGES = /^(ov(Lunge|Grab)|lnLow)$/;
/** The lunge that got nothing, and the run is over: one after the other. */
export const MISSED = [{ id: "ovSlide", speed: 1 }, { id: "ovPound", speed: 1.3 }] as const;
/** On the grass after a lunge he begins to get up with so much of `down` left (seconds). */
export const UP_FROM = 0.42;
/** The dive that a cut has answered: what becomes of him, each in its turn. As long as the rules have him off his balance (RUNS.cut.beats), and a little. */
export const BEATEN = { juke: ["lsFace", "lsRoll"], spin: ["lsRound", "lsRoll"], any: ["lsFace", "lsRound", "lsRoll"] } as const;
/** `move` = the runner's move that did it (run-one.ts `won`): past a juke he goes flat, a man who spins takes his arms round with him. */
export function beatenBy(n: number, last: string | undefined, move = ""): string {
  const list = move.startsWith("juke") ? BEATEN.juke : move.startsWith("spin") ? BEATEN.spin : BEATEN.any;
  return list[n % list.length] !== last ? list[n % list.length]! : list[(n + 1) % list.length]!;
}
/** Brought down so near the line that he falls over it: from in front and from anywhere else. The rules call it a touchdown. */
export const OVER = { front: { id: "tkFwd", speed: 1.15 }, else: { id: "tkOver", speed: 1.15 } } as const;
/** `laid`: the corner is in his dive. `n` = how many there have been: each in its turn. `over`: he falls over the line. `from` = where the tackler is as the runner goes (radians, + = to his right, 0 = in front). `last` = the one before, never again at once. */
/** (The three side ones of the arcade look alone: with it off the picture stays as it was.) */
const ARCADE_SIDE = new Set(["tkToss", "tkSide2", "tkHitSide"]);
export function bringDown(from: number, last: string | undefined, n = 0, over = false, laid: boolean | "low" | "stands" = false, plain = false): { id: string; speed: number; flip: boolean } {
  if (over) return { ...(Math.abs(from) < 0.8 ? OVER.front : OVER.else), flip: from > 0 };
  const all: readonly { id: string; speed: number }[] = (laid === "low" ? LOW : laid === "stands" ? RUN_DOWN : laid ? LAID : SHORT)[Math.abs(from) > 2.2 ? "behind" : Math.abs(from) < 0.8 ? "front" : "side"];
  const list = plain ? all.filter((x) => !ARCADE_SIDE.has(x.id)) : all, k = n % list.length, one = list[k]!.id !== last ? list[k]! : list[(k + 1) % list.length]!;
  // (Drawn with the tackler coming from the runner's left.)
  return { ...one, flip: from > 0 };
}

/**
 * How a man gets up after a tackle in free football (arcade): on his belly or off his back, after a hard one slowly and shaking it off, after a big gain with a bit of swagger,
 * else quickly, the two that fit in turn. Never the one the man before him got up with. `secs`: no longer than it has always taken (the next ball comes when it comes).
 */
export type GetUp = { id: "upQuick" | "upFront" | "clFlat" | "upBack" | "koUpSlow" | "koUpPop"; secs: number };
/** The falls that hurt. */
export const HARD = /^(tk(Hit|Toss|Drive|FlipOver|Haul|Side2)|lyBig)/;
export function getUp(belly: boolean, hard: boolean, swagger: boolean, last: string | undefined, n: number): GetUp {
  const most = belly ? 0.65 : 0.76;
  const trip: GetUp[] = belly ? [{ id: "upQuick", secs: 0.55 }, { id: "upFront", secs: 0.65 }] : [{ id: "upBack", secs: 0.68 }, { id: "koUpPop", secs: 0.62 }];
  const first: GetUp = hard ? { id: belly ? "upFront" : "koUpSlow", secs: most } : swagger ? { id: belly ? "clFlat" : "koUpPop", secs: most } : trip[n % 2]!;
  return first.id !== last ? first : trip.find((x) => x.id !== last)!;
}

/** Two men have him at once, one from each side: `c` is the second one (runner, tackler …b, helper …c). */
export const gangDown = (from: number, last: string | undefined, fresh = false): { id: string; speed: number; flip: boolean } | null => {
  const id = fresh && last !== "lyTwo" && Math.abs(from) >= 0.8 ? "lyTwo" : Math.abs(from) > 2.2 ? "tkGang3" : "tkGang1";
  return id === last ? null : { id, speed: id === "lyTwo" ? 1.1 : 1.25, flip: from > 0 };
};
/** TWO ON TWO, the last man, beaten by a cut (`air:cut`): nearer than this he has thrown himself at him, else his feet cross (yards). */
export const DIVES = 2.5;
/** So near to the runner the other corner is in it too (yards). */
export const HELPS = 2.4;

/**
 * Five on five at the Lot (arcade; the big game's own rules, in which the ball lies where he was caught): the same tackles, at any speed. As drawn they carry him four yards on and more. Here only as far as he
 * was fast, and never past a line he didn't reach: `share` = how much of the way he really goes. The rest the ground slides back under the men who are in it, all of them alike, so that every grip stays where it is.
 * Null: as the big game has it (sacks, knockouts, its big hits).
 */
export interface LotHit {
  from: number;
  /** Yards a second, as he was caught. */
  runner: number;
  tall: number;
  /** Yards from the spot up to each line that counts (behind him: below zero). */
  lines: readonly number[];
  /** Another one is right there on the other side. */
  help: boolean;
  /** The down's big hit, or a knockout. */
  hard: boolean;
  said: string;
}
/** Which ones, by where the tackler is. From in front every other one is the big game's own. */
export const LOT = {
  behind: ["lyDrag", "lyRide", "lyAnkle", "lyWrap"],
  side: ["lyWrap", "lyBig", "lyWheel", "lySide"],
  front: ["lyScoop"],
} as const;
/** At this speed (yards a second) he goes the whole way; and at least this share of it, or his legs would run on the spot. */
export const CARRIES = { full: 9, least: 0.3 } as const;
export function lotDown(h: LotHit, last: string | undefined, n: number): { id: string; speed: number; flip: boolean; share: number } | null {
  if (h.hard || /^(sack|ko|tkFlip)/.test(h.said)) return null;
  const where = Math.abs(h.from) > 2.2 ? "behind" : Math.abs(h.from) < 0.8 ? "front" : "side", all: readonly string[] = h.help && last !== "lyTwo" ? ["lyTwo"] : LOT[where], list = all.filter((x) => x !== last);
  if (!list.length || (where === "front" && !h.help && n % 2 === 1)) return null;
  const id = list[n % list.length]!, on = GOES[id]![1], left = Math.min(99, ...h.lines.filter((l) => l > -0.2));
  const share = Math.min(1, Math.max(CARRIES.least, h.runner / CARRIES.full), (left - 0.55 * h.tall) / (on * h.tall));
  // (No room to go anywhere: stopped where he was caught.)
  if (share < 0.12) return where === "front" ? null : { ...SHORT_OF[where].find((x) => x.id !== last)!, flip: h.from > 0, share: 1 };
  return { id, speed: 1.1, flip: h.from > 0, share };
}
/** The man with the ball goes down where his quarterback has just handed it to him: how far the quarterback gets out of the way, to his side (`way`: -1, 1), so that nobody falls through his legs or lies behind him.
 *  (dx, dy: the quarterback from the hips of the man who goes down, yards, + = up the field.) */
export const outOfTheWay = (dx: number, dy: number, way: number): number => (dy < -3.4 || dy > 2.2 ? 0 : way * Math.max(0, 2.3 - dx * way));
/** Running at the side line: yards until he would lie over it, on his way (`face`: radians, 0 = up the field, + = right). Far off if he runs along it. */
export const toSide = (x: number, face: number, wide: number): number => (Math.abs(Math.sin(face)) < 0.15 ? 99 : Math.max(0, (Math.sin(face) > 0 ? wide - x : x) - 0.4) / Math.abs(Math.sin(face)));
/** How much of the way on is behind him, so long after the tackle began (frames as drawn, 30 a second). */
export const onHisWay = (frame: number) => 1 - (1 - Math.min(1, Math.max(0, frame) / 26)) ** 1.6;
/** ...and a man who was beaten there while he ran at him (yards a second): not laid out for good, he is up again. Null: as the big game has it. */
export const lotBeaten = (by: string, speed: number, n: number, last: string | undefined): string | null => (speed > 3.5 && /^(juke|spin)/.test(by) ? beatenBy(n, last, by) : /^stiff/.test(by) ? "lnShed" : null);
/** Eyes on the ball, in five on five and in career (seconds before it is there): he whose ball it is, and anybody near where it comes down; and so long after he has it. */
export const EYES = { his: 1.3, near: 0.8, yards: 4, after: 0.45 } as const;

/** How far the runner goes in each before he lies (his own heights): away from the tackler, and on the way he ran. As drawn (pk_lay.py). */
const GOES: Record<string, readonly [number, number]> = { lyBig: [0.98, 0.92], lySide: [0.28, 1.29], lyWrap: [0.15, 1.63], lyWheel: [0.26, 1.6], lyRide: [0.06, 1.69], lyDrag: [0.04, 1.39], lyAnkle: [0.02, 1.86], lyTwo: [0.1, 1.68], lyScoop: [0.04, 1.57] };
export const goesOn = (id: string) => GOES[id]?.[1] ?? 1;
/** So far from the side line he has to lie (yards, his hips): at the Lot there is a fence. */
const CLEAR = 1.1;
/**
 * Beside the line (`x` from the left one, a field `wide`): the fall is turned toward the field, as little as it takes, both men together; and nobody is thrown sideways where there is no room for it.
 * `face`: the way he runs (radians, 0 = up the field, + = to the right). Returns which one it is now and which way it goes.
 */
export function keepIn<T extends { id: string; speed: number; flip: boolean }>(t: T, x: number, face: number, tall: number, wide: number): { t: T; face: number } {
  const ends = (id: string, f: number) => {
    const [side, on] = GOES[id] ?? [0.1, 1];
    return x + tall * (on * Math.sin(f) + (t.flip ? -side : side) * Math.cos(f));
  };
  const out = (id: string, f: number) => Math.max(0, CLEAR - ends(id, f), ends(id, f) - (wide - CLEAR));
  if (t.id === "lyBig" && out(t.id, face) > 0) t = { ...t, id: "lySide" };
  const inward = x < wide / 2 ? 1 : -1;
  let best = face;
  for (let k = 0; k <= 12 && out(t.id, best) > 0; k++) best = face + inward * Math.sign(Math.cos(face) || 1) * k * 0.07;
  return { t, face: best };
}

/** How far up the field his hips get in each (his heights), where it isn't about one: as drawn. */
const ON: Record<string, number> = { tkSide3: 0.22, tkSwing: 0.49, tkToss: 0.23, tkHaul: 0.27, tkSling: 0.13, tkFront1: 0.3, tkFront2: 0, tkHit: 0, tkDrive: 0.1, tkFlipOver: 0.6 };
/** Ends where he was caught: from the side and from behind (packs nfl-tackles and the core). */
export const SHORT_OF = { side: [{ id: "tkSide3", speed: 1.15 }, { id: "tkToss", speed: 1.2 }, { id: "tkSwing", speed: 1.15 }], behind: [{ id: "tkSling", speed: 1.2 }, { id: "tkHaul", speed: 1.25 }] } as const;
/**
 * So near the goal line (`left`, yards on his way) that he would lie over it, his head half his height ahead of his hips: the rules say it is no touchdown, so he is stopped where he was caught.
 * Null: the one that was picked ends short of it.
 */
export function shortOf(id: string, from: number, left: number, tall: number, n: number, last: string | undefined): { id: string; speed: number; flip: boolean } | null {
  const on = GOES[id]?.[1] ?? ON[id] ?? 1;
  if (left < 0 || left > tall * (on + 0.55) || Math.abs(from) < 0.8) return null;
  const list = SHORT_OF[Math.abs(from) > 2.2 ? "behind" : "side"], one = list[n % list.length]!.id !== last ? list[n % list.length]! : list[(n + 1) % list.length]!;
  return { ...one, flip: from > 0 };
}
/** Getting up he stands at least this far from the man who had him (yards, from where he will be standing to the other's chest): he gets away from him as he does it, within so long (seconds). */
export const ELBOW_ROOM = { yards: 1.9, secs: 0.5 } as const;

/** In the end zone: big ones, on the spot; the camera comes round to his front, the ball in his arm. Everybody has his own and keeps it. */
export const DANCES = ["clArms", "clThrice", "clRound", "clFlex", "clRoar", "clSky"] as const;
/** Scoring again in the same go gets more each time: the second, the third; and for all four his knees and a kiss to the sky, only then. (Pack nfl-cheer; the ones that can be read
 *  from far off with the ball in one arm.) */
export const MORE = { second: ["clAxe", "clPlane", "clSurf"], third: ["clStar", "clHeel"], all: "clKneeSlide" } as const;
/** `nth` = which touchdown of his this is in the go (left out: nobody counts, it is his own). */
export function danceOf(seed: number, nth = 1): string {
  const s = Math.abs(Math.trunc(seed));
  return nth >= 4 ? MORE.all : nth === 3 ? MORE.third[s % MORE.third.length]! : nth === 2 ? MORE.second[s % MORE.second.length]! : DANCES[s % DANCES.length]!;
}
/** Nobody does it for longer than this (seconds). */
export const DANCE = 1.45;
/** Brought down: he and his man lie there until so long after it (seconds). The fall takes about 0.8, and the next ball may come after 1.4. */
export const LIES = 0.85;
/** The corner lets the man get up first (seconds more): both at once would stand chest to chest. */
export const AFTER_HIM = 0.4;
/** A lunge that got nothing, and the run is over: he slides on and stays down so long. */
export const SLIDES = 1;
/** Over the line with the corner this near (yards): he has him (the rules' own RUNS.grab, and a little). */
export const GOT_HIM = 1.2;
/** A lunge from nearer than this (yards) is a step and both arms, not a bound. */
export const CLOSE_UP = 1.6;
