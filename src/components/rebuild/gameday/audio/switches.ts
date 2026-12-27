/**
 * One switch per sound. On: only what everybody knows, each with a cause one sees. Cory, on their phone (Dec 27): "weird random noises and it isnt
 * consistent or relistic". Everything else stays written and is off until there is a recording for it, or an ear has said yes.
 *
 * Basketball: the dribble (boards / asphalt), the net (cord / chain), the rim, the board, a shoe on a hard cut, the whistle and the buzzer.
 * Football: the catch, the hit, the man landing, the whistle (no steps: Cory, Dec 27). Both games: one cheer, for a touchdown, a dunk over somebody
 * and the last basket.
 */
import type { SoundId } from "./bodies";

export const SWITCHES: Record<SoundId, boolean> = {
  snapIn: false,
  gold: false,
  chest: false,
  hike: false,
  throwHard: false,
  throwSoft: false,
  toss: false,
  shiver: false,
  contest: false,
  out: false,
  live: false,
  stiff: false,
  downGrass: true,
  downStone: true,
  breath: false,
  oneBall: false,
  oneGold: false,
  oneNone: false,
  oneTotal: false,
  oneBest: false,
  plantGrass: false,
  plantStone: false,
  stride: false,
  strideStone: false,
  thump: false,
  lungeGrass: false,
  lungeStone: false,
  slipGrass: false,
  slipStone: false,
  thumpBest: false,
  bodies: false,
  miss: false,
  fenceRoar: false,
  catchTwo: true,
  catchOne: false,
  ballIn: false,
  landGrass: false,
  landStone: false,
  getUpGrass: false,
  getUpStone: false,
  bobble: false,
  swatAway: false,
  upGrass: false,
  upStone: false,
  slideGrass: false,
  slideStone: false,
  bump: false,
  ohh: false,
  fenceOhh: false,
  woodHard: true,
  woodSoft: false,
  stoneHard: true,
  stoneSoft: false,
  woodCross: false,
  stoneCross: false,
  hands: false,
  taken: false,
  netPerfect: false,
  chainPerfect: false,
  rolls: false,
  jam: false,
  shout: false,
  fenceHand: false,
  fenceAww: false,
  gamePoint: false,
  gate: false,
  fenceRise: false,
  fenceHands: false,
  wild: false,
  pickedOff: false,
  swish: true,
  rimNet: false,
  rim: true,
  chainNet: true,
  chainFence: false,
  glass: true,
  dunk: false,
  squeak: true,
  shoe: false,
  fallWood: false,
  fallStreet: false,
  horn: true,
  tap: false,
  padsSoft: false,
  pads: true,
  padsHard: true,
  line: false,
  turf: false,
  fallStone: false,
  scuff: false,
  cleat: false,
  leather: false,
  ballTurf: false,
  kick: false,
  whistle: true,
  handclap: false,
  cheer: false,
  roar: false,
  groan: false,
  ooh: false,
  fence: false,
  fenceOoh: false,
  murmur: false,
  sackOhh: false,
  bombWhoa: false,
  blockNo: false,
  anklesOoh: false,
  posterRoar: true,
};

/**
 * How loud, in steps by the cause and no finer: a hard dribble over a soft one, a big hit over a small one, the snap under a catch. What is said in
 * between comes out as the step nearest to it, so the same thing is never a little louder once and a little softer the next time.
 */
export const STEPS: Partial<Record<SoundId, readonly number[]>> = {
  woodHard: [0.22, 0.38],
  stoneHard: [0.22, 0.38],
  swish: [0.4],
  chainNet: [0.4],
  rim: [0.3, 0.45],
  glass: [0.28, 0.42],
  squeak: [0.08],
  whistle: [0.12],
  horn: [0.18],
  catchTwo: [0.18, 0.55],
  pads: [0.3, 0.48],
  padsHard: [0.66],
  downGrass: [0.36],
  downStone: [0.36],
  posterRoar: [0.45, 0.65],
  cleat: [0.05],
};
export const stepOf = (id: SoundId, vol: number): number => {
  const s = stepped ? STEPS[id] : undefined;
  return s ? s.reduce((a, b) => (Math.abs(b - vol) < Math.abs(a - vol) ? b : a)) : vol;
};
let stepped = true;
/** The same cause always sounds the same: what is said in its many kinds comes out as the one of them that is on. */
export const STAND_IN: Partial<Record<SoundId, SoundId>> = {
  woodSoft: "woodHard",
  woodCross: "woodHard",
  stoneSoft: "stoneHard",
  stoneCross: "stoneHard",
  netPerfect: "swish",
  chainPerfect: "chainNet",
  jam: "rim",
  dunk: "rim",
  rimNet: "rim",
  rolls: "rim",
  leather: "catchTwo",
  catchOne: "catchTwo",
  snapIn: "catchTwo",
  thump: "catchTwo",
  thumpBest: "catchTwo",
  padsSoft: "pads",
  bodies: "pads",
  stiff: "pads",
  stride: "cleat",
  strideStone: "cleat",
};
/** A sound as it will be heard: itself, its stand-in, or nothing. */
export const heardAs = (id: SoundId): SoundId | null => {
  if (SWITCHES[id]) return id;
  const other = STAND_IN[id];
  return other && SWITCHES[other] ? other : null;
};

/** For tests and the listening scripts: every sound on (the makers and their rules are still looked at), or back to how it ships. */
const AS_SHIPPED = { ...SWITCHES };
export function everySound(on: boolean) {
  for (const id of Object.keys(SWITCHES) as SoundId[]) SWITCHES[id] = on || AS_SHIPPED[id];
  stepped = !on;
}
