// Written by scripts/athlete/pack.py (see README there). Which file holds what: the bodies, the skeleton and the recorded moves.
export const FILES = { version: "59df19d3" } as const;
export const BODIES: Record<"nba" | "nfl", { v: number; t: number }> = {"nba":{"v":8230,"t":14573},"nfl":{"v":6335,"t":10750}};
export const BONES = ["hips","spine","chest","neck","head","clavp","armp","forep","twistp","handp","fingp","clavn","armn","foren","twistn","handn","fingn","thighp","shinp","footp","toep","thighn","shinn","footn","toen"] as const;
export const PARENT: readonly number[] = [-1,0,1,2,3,2,5,6,7,7,9,2,11,12,13,13,15,0,17,18,19,0,21,22,23];
/** Where each joint is in the standing mesh, in heights. */
export const JOINTS: readonly (readonly [number, number, number])[] = [[0.0,0.556,-0.002],[0.0,0.625,-0.004],[0.0,0.715,-0.006],[0.0,0.842,0.002],[0.0,0.892,0.01],[0.02,0.822,0.012],[0.11455,0.81148,0.01148],[0.21678,0.69682,0.01332],[0.25514,0.65976,0.06887],[0.29351,0.62271,0.12442],[0.31987,0.58989,0.17704],[-0.02,0.822,0.012],[-0.11455,0.81148,0.01148],[-0.21678,0.69682,0.01332],[-0.25514,0.65976,0.06887],[-0.29351,0.62271,0.12442],[-0.31987,0.58989,0.17704],[0.0591,0.55233,-0.00096],[0.07993,0.30271,0.01679],[0.11054,0.04181,0.00539],[0.11292,0.014,0.086],[-0.0591,0.55233,-0.00096],[-0.07993,0.30271,0.01679],[-0.11054,0.04181,0.00539],[-0.11292,0.014,0.086]];
export const CLIPS = {
  stand: { n: 15, o: 0, v: [0.005, 0.001], loop: true },
  walk: { n: 34, o: 1560, v: [-0.005, 0.763], loop: true },
  jog: { n: 24, o: 5096, v: [0.016, 1.728], loop: true },
  run: { n: 22, o: 7592, v: [-0.002, 2.157], loop: true },
  sprint: { n: 19, o: 9880, v: [0.004, 3.006], loop: true },
  back: { n: 30, o: 11856, v: [0.121, -1.526], loop: true },
  dset: { n: 10, o: 14976, v: [0.141, 0.08], loop: true },
  slide: { n: 15, o: 16016, v: [-1.66, 0.375], loop: true },
  hset: { n: 22, o: 17576, v: [0.047, -0.048], loop: true },
  hwalk: { n: 30, o: 19864, v: [-0.06, 0.852], loop: true },
  jumper: { n: 49, o: 22984, v: [0.0, 0.0], loop: false },
  ft: { n: 48, o: 28080, v: [0.0, 0.0], loop: false },
  layup: { n: 45, o: 33072, v: [0.0, 0.0], loop: false },
  spin: { n: 34, o: 37752, v: [0.0, 0.0], loop: false },
  throw: { n: 51, o: 41288, v: [0.0, 0.0], loop: false },
  fallB: { n: 64, o: 46592, v: [0.0, 0.0], loop: false },
  dive: { n: 25, o: 53248, v: [0.0, 0.0], loop: false },
} as const;
export type Move = keyof typeof CLIPS;
