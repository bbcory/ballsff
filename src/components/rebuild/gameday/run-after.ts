/**
 * After the catch, one man against one corner (BB Players/FEEL.md): which of the big game's moves it is when he is brought down from behind, from the side or from in front, and what he does in
 * the end zone. All of them short: he plays again a second and a half later. Pure; the rules say that it happens, this only which one is seen.
 */

/** Runner and tackler (…b) as a pair, by where the tackler comes from: behind him, his side, or in front of him, squared up. `speed` = how much faster than drawn. */
export const SHORT = {
  behind: [{ id: "tkTrip", speed: 1.3 }, { id: "tkBack1", speed: 1.35 }],
  // (Two in three tackles of ONE ON ONE come from the side, none from in front.)
  side: [{ id: "tkSide3", speed: 1.15 }, { id: "tkSwing", speed: 1.15 }, { id: "tkTrip", speed: 1.3 }, { id: "tkSide1", speed: 1.35 }],
  front: [{ id: "tkFront2", speed: 1.15 }, { id: "tkFront1", speed: 1.35 }],
} as const;
/** The same out of the corner's dive (pack nfl-lay): he is laid out in the air when he has him, so nobody stands up beside the man first, and both go on the way they ran. */
export const LAID = {
  behind: [{ id: "lyDrag", speed: 1.1 }, { id: "lyAnkle", speed: 1.1 }],
  side: [{ id: "lyBig", speed: 1.1 }, { id: "lySide", speed: 1.1 }, { id: "lyAnkle", speed: 1.1 }],
  front: SHORT.front,
} as const;
/** On his feet, both at full speed (pack nfl-lay): nearly every second tackle. The two older ones of each side that still fit stay in between. */
export const RUN_DOWN = {
  behind: [{ id: "lyRide", speed: 1.1 }, { id: "tkBack1", speed: 1.35 }, { id: "lyWrap", speed: 1.1 }, { id: "tkTrip", speed: 1.3 }],
  side: [{ id: "lyWrap", speed: 1.1 }, { id: "lyWheel", speed: 1.1 }, { id: "tkTrip", speed: 1.3 }, { id: "tkSide3", speed: 1.15 }],
  front: SHORT.front,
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
export function bringDown(from: number, last: string | undefined, n = 0, over = false, laid: boolean | "low" | "stands" = false): { id: string; speed: number; flip: boolean } {
  if (over) return { ...(Math.abs(from) < 0.8 ? OVER.front : OVER.else), flip: from > 0 };
  const list = (laid === "low" ? LOW : laid === "stands" ? RUN_DOWN : laid ? LAID : SHORT)[Math.abs(from) > 2.2 ? "behind" : Math.abs(from) < 0.8 ? "front" : "side"], k = n % list.length, one = list[k]!.id !== last ? list[k]! : list[(k + 1) % list.length]!;
  // (Drawn with the tackler coming from the runner's left.)
  return { ...one, flip: from > 0 };
}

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
