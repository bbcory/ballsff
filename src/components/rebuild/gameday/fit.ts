/**
 * Moves that fit the man (arcade look only). Each move here says what it takes and how much of a show it is: from -1 (anybody's, and what a
 * man falls back on) to 1 (only the best do it). The better he is at it, the more of the show and the less of the plain; a badge or a takeover
 * for it brings the show out further. It only leans the odds of moves that already fit the moment, so it can never promise something the game
 * didn't do, and changes no result. Both phones get the same: it goes by ratings, badges and nothing else.
 */
export type Takes = readonly [skill: string, show: number];
/** How good he is at each thing, 0…1, and what a badge or takeover adds to it, 0…1. */
export interface Skills {
  of: Readonly<Record<string, number>>;
  more?: Readonly<Record<string, number>> | undefined;
}
export const level = (v: number, from: number, to: number) => Math.max(0, Math.min(1, (v - from) / (to - from)));

/** How many times as often as an ordinary man (1 = no different). */
export function fit(takes: Takes | undefined, s: Skills | undefined): number {
  if (!takes || !s) return 1;
  const [skill, show] = takes;
  const v = s.of[skill];
  if (v === undefined) return 1;
  return Math.exp(show * (3.6 * (v - 0.5) + 1.5 * Math.min(1, s.more?.[skill] ?? 0)));
}

/**
 * How often a lay-up of this grade (its `show`) is his, by how good a finisher he is (0…1): a poor one gets it up there any way he can, seven times in
 * ten, and never does the hard ones; the best hardly ever does a plain one.
 */
export function gradeOf(show: number, s: Skills | undefined): number {
  const v = Math.min(1, (s?.of["layup"] ?? 0.5) + 0.25 * Math.min(1, s?.more?.["layup"] ?? 0));
  if (show <= -0.4) return 0.12 + 3 * (1 - v) ** 1.6;
  if (show >= 0.6) return v < 0.2 ? 0 : 3 * v ** 2.2;
  return 0.25 + 4.8 * v * (1 - v);
}

const table = (skill: string, shows: Record<string, number>): [string, Takes][] => Object.entries(shows).map(([id, x]) => [id, [skill, x]]);

export const FOOTBALL: ReadonlyMap<string, Takes> = new Map([
  ...table("juke", { juke1: -0.6, juke2: 0, juke3: 0.5, juke4: -0.2, juke5: 0.4, juke6: 0.5, juke7: 0.6, juke8: 0, juke9: 0.8, juke10: 0.7, juke11: 0.5, juke12: 0.6, juke13: 0.6 }),
  ...table("spin", { spin1: -0.4, spin2: 0, spin3: 0.9, spin4: 0.5, spin5: 0.4 }),
  ...table("truck", { truck1: -0.4, truck2: 0.6, truck3: 0.6, truck4: 0.2, truck5: -0.3 }),
  ...table("stiff", { stiff1: 0.3, stiff2: 0.3, stiff3: 0.5, stiff4: 0.5, stiff5: 0.4 }),
  ...table("release", { rlBlast: -0.4, rlSkip: -0.2, rlSwipe: 0.2, rlHop: 0.3, rlUnder: 0.3, rlStack: 0.4, rlOver: 0.5, rlSell: 0.9 }),
  ...table("route", { brSlant: -0.2, brOut: -0.3, brCross: -0.3, brCurl: -0.3, brHitch: -0.3, brPost: -0.1, brCorner: 0, brChop: 0.1, brLean: 0.2, brClub: 0.3, brBrake: 0.3, brDuck: 0.4, brPivot: 0.5, brBound: 0.5, brWhip: 0.6, brTurf: 0.7, brShake: 0.9, brRock: 0.9 }),
  ...table("hands", { ctBelly: -0.8, ctTrap: -0.6, ctChest: -0.3, ctLace: -0.2, ctPunch: 0, ctStab: 0.4, ctOneRun: 0.5, ctScoop1: 0.7, ctPin: 0.8, ctRake: 0.8, ctOneUp: 0.8, ctLean1: 0.8, ctSpear: 0.9, ctDiveOne: 0.9 }),
  ...table("contest", { ctTraffic: -0.3, ctBrace: -0.1, ctJump: -0.2, ctThread: 0.3, ctRise: 0.4, ctAbove: 0.4, ctMoss: 0.7, ctFade: 0.4, ctSplit: 0.6, ctTurnAir: 0.6, ctRipAway: 0.6 }),
  ...table("toes", { ctToe: -0.2, ctTap: 0.3, ctDrag: 0.6 }),
  ...table("finesse", { rxRip: -0.3, rxSlap: 0.1, rxSwim: 0.3, rxDip: 0.5, rxOver: 0.6, rxSpin: 0.8, rxGhost: 0.9, ruEdge: 0.3, ruSkinny: 0.5, ruDip: 0.6, ruStutter: 0.6 }),
  ...table("power", { rxPull: 0.2, rxClub: 0.3, rxBull: 0.6, rxYank: 0.6, rxHump: 0.8, ruLong: 0.3, ruPush: 0.3, ruBull: 0.5, ruLift: 0.7 }),
  ...table("pblock", { blHug: -0.6, blSet: -0.1, blHands: 0.2, blRide: 0.2, blSink: 0.3, blPost: 0.4, blAnchor: 0.5, blMirror: 0.5, blSnatch: 0.8 }),
  ...table("rblock", { blShovel: -0.2, blDown: 0, blReach: 0.1, blSeal: 0.2, blDrive: 0.4, blClimb: 0.4 }),
  ...table("hit", { tkFront2: 0.7, tkSide3: 0.7, tkHit: 0.8, tkHitSide: 0.8, tkDrive: 0.5, tkToss: 0.6, sack2: 0.3, sack3: 0.3 }),
  ...table("tackle", { tkSwing: -0.6, tkFront4: -0.4, tkBack3: -0.3, tkFront3: -0.2, tkFront1: 0.2, tkSide1: 0.2, tkTrip: -0.6, tkHaul: -0.2 }),
  ...table("ball", { swHack: -0.2, swUp: 0, swJab: 0.2, swTip: 0.2, swRake: 0.2, swHook: 0.4, swSpike: 0.7, ctPickOne: 0.9, ctPickSky: 0.1 }),
  ...table("press", { cvRide: -0.3, cvStab: 0.1, cvJam: 0.5 }),
  ...table("arm", { thTouch: -0.1, thOver: -0.2, thLob: 0.1, thDeep: 0.2, thBullet: 0.6, thRocket: 0.9 }),
  ...table("poise", { pkTight: -0.5, pkHold1: 0, pkHold2: 0, pkBounce: -0.2, pkCalm: 0.7, thNoLook: 0.9, thSide: 0.4, thJump: 0.4 }),
]);
/** What a full badge is worth of each number it changes (career/nfl/engine/badges.ts, Legend), and which skill it speaks for. */
const PERK: Record<string, readonly [skill: string, full: number]> = {
  juke: ["juke", 0.085], spin: ["spin", 0.085], truck: ["truck", 0.085], stiff: ["stiff", 0.035], release: ["release", 0.45], route: ["route", 0.36],
  hands: ["hands", 0.015], contest: ["contest", 0.085], sideline: ["toes", 0.12], pblock: ["pblock", 0.38], rblock: ["rblock", 0.38], tackle: ["tackle", 0.045],
  bigHit: ["hit", 0.75], picks: ["ball", 0.42], breakup: ["ball", 0.06], press: ["press", 0.45], deepAcc: ["arm", 0.25], pressAcc: ["poise", 0.45],
};
/** A star's own ability (play/stars.ts). */
const STAR: Record<string, readonly string[]> = { cannon: ["arm"], escape: ["poise"], ankle: ["juke", "spin"], truck: ["truck", "stiff"], jump: ["contest"], yac: ["stiff"], route: ["route", "release"], anchor: ["pblock", "rblock"], wrecker: ["finesse", "power"], enforcer: ["tackle", "hit"], lockdown: ["press"], hawk: ["ball"] };
export function footballSkills(a: Partial<Record<string, number>>, perks?: Partial<Record<string, number>>, star?: string | null): Skills {
  // (From the end of the bench to the best there is: half of the men who start come out around the middle.)
  // (What a player isn't rated in is no reason to think him bad at it.)
  const g = (...of: [string, number][]) => {
    let [t, w] = [0, 0];
    for (const [k, x] of of) if (a[k] !== undefined) [t, w] = [t + a[k]! * x, w + x];
    return w ? level(t / w, 58, 96) : 0.5;
  };
  const of = {
    juke: g(["elu", 3], ["agi", 2]), spin: g(["agi", 1], ["elu", 1]), truck: g(["pow", 3], ["str", 1]), stiff: g(["str", 1], ["pow", 1]), release: g(["rel", 1]), route: g(["rte", 1]), hands: g(["cth", 1]), contest: g(["cit", 1]),
    toes: g(["cth", 1], ["agi", 1]), finesse: g(["prf", 1]), power: g(["prp", 1]), pblock: g(["pbk", 1]), rblock: g(["rbk", 1]), hit: g(["tak", 1], ["str", 1]), tackle: g(["tak", 1]), ball: g(["bsk", 1]), press: g(["prs", 1]), arm: g(["thp", 1]), poise: g(["tup", 1], ["awr", 1]),
  };
  const more: Record<string, number> = {};
  for (const [k, v] of Object.entries(perks ?? {})) {
    const p = PERK[k];
    if (p && v) more[p[0]] = Math.max(more[p[0]] ?? 0, Math.min(1, v / p[1]));
    if (k === "rushWin" && v) more["finesse"] = more["power"] = Math.min(1, v / 0.27);
  }
  for (const k of (star && STAR[star]) || []) more[k] = Math.max(more[k] ?? 0, 0.6);
  return { of, more };
}

export const BASKETBALL: ReadonlyMap<string, Takes> = new Map([
  ...table("dunk", { d_one: -0.4, d_two: -0.5, d_stand: -0.6, d_quick: -0.4, d_drop: -0.2, d_round: 0, d_put: -0.2, d_putone: 0, d_puttwo: 0, d_putleft: 0.3, d_base: 0.1, d_axe: 0.2, d_eagle: 0.2, d_hammer: 0.3, d_cannon: 0.4, d_swing: 0.2, d_stretch: -0.3, d_lean: 0.1, d_clutch: 0.2, d_toma: 0.4, d_rev: 0.4, d_glide: 0.4, d_cradle: 0.5, d_poster: 0.6, d_torch: 0.5, d_pike: 0.4, d_pump: 0.5, d_side: 0.3, d_split: 0.5, d_star: 0.4, d_knees: 0.4, d_cuff: 0.5, d_revone: 0.6, d_mule: 0.4, d_gallop: 0.4, d_switch: 0.6, d_walk: 0.7, d_scoop: 0.7, d_late: 0.8, d_wind: 0.8, d_360: 0.9, d_legs: 1, d_oop: -0.2, d_ooptwo: 0, d_oopside: 0.3, d_oopleft: 0.4, d_oopback: 0.7 }),
  // (Lay-ups come in three grades, `gradeOf`: up to -0.4 is what anybody does who only wants it to go in, from 0.6 on is only for a man who really can.)
  ...table("layup", { l_careful: -1, l_shelf: -1, l_put: -0.9, l_heave: -0.8, l_two: -0.7, l_power: -0.6, l_over: -0.5, l_quick: -0.4, l_high: 0, l_under: 0, l_scoop: 0.1, l_float: 0.2, l_drop: 0.2, l_runner: 0.2, l_sweep: 0.2, l_inside: 0.3, l_euro3: 0, l_hop3: 0.1, l_duck: 0.4, l_hide: 0.2, l_sling: 0.5, l_offer: 0.4, l_roll: 0.4, l_wrong: 0.6, l_rev: 0.6, l_hang: 0.6, l_switch: 0.6, l_rainbow: 0.7, l_rock: 0.7, l_blind: 0.8, l_dip: 0.8, l_bait: 0.9, l_mill: 0.9, l_360: 0.9 }),
  ...table("handle", { m_cross: -0.5, m_xlow: 0, m_xwide: 0.2, m_xpull: 0.3, m_xaway: 0.3, m_xhesi: 0.5, m_xinout: 0.5, m_xskip: 0.5, m_xfloat: 0.6, m_shammy: 0.9, m_inout: -0.3, m_inoutlow: 0, m_half: 0.3, m_shoulder: 0.4, m_inoutwide: 0.4, m_inout2: 0.6, m_xtween: 0.7, m_xdouble: 0.8, m_between: -0.4, m_tweenlow: 0, m_tweentall: 0.2, m_tweencross: 0.7, m_tweentwo: 0.8, m_knee: 0.6, m_behind: -0.2, m_behindlow: 0.2, m_wrapwide: 0.6, m_behindslide: 0.6, m_btbcross: 0.8, m_behindtween: 0.9, m_hesi: -0.3, m_stutter: 0.2, m_hop: 0.3, m_lookoff: 0.4, m_rocker: 0.4, m_hang: 0.7, m_shimmy: 0.8, m_rattle: 0.4, m_sky: 0.7, m_back: -0.4, m_retreat: -0.2, m_snatch: 0.4, m_hopback: 0.5, m_sidestep: 0.5, m_backtween: 0.8, m_push: -0.4, m_jab: 0, m_dip: 0.4, m_throwby: 0.6 }),
  ...table("shoot", { j_pull: -0.4, j_step: -0.3, j_turn: -0.2, j_catch: -0.2, j_left: 0, j_right: 0, j_lean: 0.2, j_fade: 0.3, j_sidestep: 0.3, j_apart: 0.4, j_vsit: 0.6, j_away: 0.5, j_room: 0.4, j_into: 0.5, j_under: 0.5, j_fadeup: 0.5, j_double: 0.6, j_hang: 0.6, j_spinaway: 0.6, j_snap: 0.6, j_oneleg: 0.8, j_onelegl: 0.8, j_onelegr: 0.8, j_heave2: -0.7, j_logo: 0.7 }),
  ...table("pass", { p_bounce1: -0.5, pass: -0.3, p_chest: -0.3, p_bounce: -0.2, p_push: -0.2, p_shovel: -0.2, p_over: 0, p_hand: 0, p_touch: 0.3, p_one: 0.3, p_hook: 0.3, p_outlet: 0.3, p_back: 0.3, p_drop: 0, p_scoop: 0.5, p_wrap: 0.5, p_skip: 0.6, p_behind: 0.8, p_nolook: 0.9 }),
  ...table("block", { g_block: -0.4, g_swat: 0, g_sweep: 0.3, g_pin: 0.5, g_spike: 0.7, g_smash: 0.7, k_pin: 0.6, k_pin2: 0.6, k_reject: 0.7, k_slap: 0.1, k_seats: 0.8, k_tip: -0.3 }),
  ...table("guard", { g_late: -0.7, g_turn: -0.6, g_high: 0.2, g_wall: 0.2, g_fly: 0.1, g_long: 0.4, x_skate: -0.4, x_back: 0.3, x_grab: 0 }),
  ...table("steal", { s_lunge: -0.6, s_poke: 0, s_rip: 0.5, s_swipe: -0.2, s_two: 0.3, c_pick: 0, c_snag: 0.4 }),
  ...table("board", { r_two: -0.3, r_one: 0, r_wide: 0.2, r_tip: 0.3, r_snatch: 0.6, r_fly: 0.6 }),
  ...table("strong", { h_box: -0.3, h_wide: -0.2, h_wedge: 0.3, h_seat: 0.5, h_hip: 0.5 }),
]);
/** The badges that speak for each (rebuild/nba/play/career.ts FX): a Career man's own. */
const WORN: Record<string, readonly string[]> = {
  dunk: ["posterizer", "lobfin", "hops"], layup: ["acrobat", "contact"], handle: ["ankle", "tight", "quick"], shoot: ["deadeye", "pullup", "limitless", "middy"], pass: ["dimer", "needle", "lobpass"], block: ["rimprot", "chase"], guard: ["clamps", "challenger", "braces"],
  steal: ["pickpocket", "interceptor"], board: ["rebchaser", "boxout", "worm"], strong: ["immovable", "brick", "postlock"],
};
export interface Hooper {
  a: object;
  cx?: { b?: Record<string, number>; f?: object } | undefined;
}
const known = new WeakMap<object, Skills>();
/** (A real player's Career badges come out of these same ratings, and only on a phone that has had Career open: never asked for here.) */
export function hoopSkills(p: Hooper, fine: Readonly<Record<string, number>>): Skills {
  let s = known.get(p);
  if (s) return s;
  const a = p.a as Record<string, number>;
  // (`from`, `to`: the league is spread differently at each. Between them, the men who play come out around the middle.)
  const at = (from: number, to: number, ...of: (number | undefined)[]) => {
    const l = of.filter((x): x is number => x !== undefined);
    return l.length ? level(l.reduce((x, y) => x + y, 0) / l.length, from, to) : 0.5;
  };
  const f = fine;
  const of = {
    dunk: at(45, 92, f["dnk"], f["vrt"], f["vrt"]), layup: at(42, 90, f["lay"], f["lay"], f["hnd"]), handle: at(32, 88, f["hnd"]), shoot: at(48, 94, Math.max(a["mid"] ?? 50, a["tp"] ?? 50)), pass: at(30, 86, f["pac"], f["vsn"]),
    block: at(24, 82, a["blk"]), guard: at(46, 88, Math.max(a["pdf"] ?? 50, a["idf"] ?? 50)), steal: at(34, 86, a["stl"]), board: at(36, 92, Math.max(a["drb"] ?? 50, a["orb"] ?? 50)), strong: at(46, 84, f["str"]),
  };
  const more: Record<string, number> = {};
  if (p.cx?.b) for (const [k, ids] of Object.entries(WORN)) more[k] = Math.max(0, ...ids.map((id) => (p.cx!.b![id] ?? 0) / 5));
  known.set(p, (s = { of, more }));
  return s;
}
