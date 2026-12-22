/**
 * Rebuild MLB — the ratings formula, both directions. Pure.
 *
 * A rating is a real rate on a fixed scale: 60 is the average big-league regular, every 13 points is
 * one standard deviation of true talent in the majors, 99 is three above. The pack builder turns a
 * player's regressed real rates into ratings with `toRating`; the engine turns ratings back into rates
 * with `batterRates` / `pitcherRates`. Because it is the same line both ways, the league plays at real
 * levels with nothing to tune by hand. Never set a rating by hand: change the formula.
 */
import { HA, PA, isPitcherPos, type HitAttrs, type MEnv, type MPlayer, type MPos, type PitAttrs } from "./types";

export const MID = 60;
export const STEP = 13;
export const clampR = (x: number) => Math.max(20, Math.min(99, Math.round(x)));
export const zOf = (rating: number) => (rating - MID) / STEP;
export const toRating = (z: number) => clampR(MID + STEP * z);
export const logit = (p: number) => Math.log(p / (1 - p));
export const expit = (x: number) => 1 / (1 + Math.exp(-x));
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

/** What a pitcher who bats looks like (the designated hitter means this is almost never used). */
export const PITCHER_BAT: HitAttrs = [22, 22, 22, 25, 20, 40, 30, 50, 50];

export interface BatRates {
  k: number;
  bb: number;
  hbp: number;
  /** Home runs per ball in play. */
  hrc: number;
  babip: number;
  /** Extra-base share of non-homer hits, and triples' share of those. */
  xbh: number;
  tri: number;
}

/** A hitter's true rates against an average pitcher in a neutral park. */
export function batterRates(h: HitAttrs, env: MEnv): BatRates {
  const sd = env.sd;
  return {
    k: expit(logit(env.k) - sd.k * zOf(h[HA.avk])),
    bb: expit(logit(env.bb) + sd.bb * zOf(h[HA.eye])),
    hbp: env.hbp,
    hrc: expit(logit(env.hrc) + sd.hrc * zOf(h[HA.pow])),
    babip: clamp(env.babip + sd.babip * zOf(h[HA.con]), 0.2, 0.38),
    xbh: clamp(env.xbh + sd.xbh * zOf(h[HA.gap]), 0.08, 0.5),
    tri: clamp(env.tri * Math.exp(0.042 * (h[HA.spd] - MID)), 0.01, 0.4),
  };
}

export interface PitRates {
  k: number;
  bb: number;
  hrc: number;
  /** Ground-ball share of outs in play. */
  gb: number;
}

/** A pitcher's true rates against an average hitter. */
export function pitcherRates(pt: PitAttrs, env: MEnv): PitRates {
  const sd = env.sd;
  return {
    k: expit(logit(env.k) + sd.pk * zOf(pt[PA.stf])),
    bb: expit(logit(env.bb) - sd.pbb * zOf(pt[PA.ctl])),
    hrc: expit(logit(env.hrc) - sd.phrc * zOf(pt[PA.mov])),
    gb: clamp(env.gb + sd.pgb * zOf(pt[PA.gb]), 0.25, 0.72),
  };
}

/** Pitches a pitcher can throw before he tires, from his stamina rating (and back). */
const STA_PTS: [number, number][] = [[20, 20], [40, 60], [60, 90], [99, 112]];
export function pitchCap(sta: number): number {
  for (let i = 1; i < STA_PTS.length; i++) {
    const [s0, c0] = STA_PTS[i - 1] as [number, number];
    const [s1, c1] = STA_PTS[i] as [number, number];
    if (sta <= s1) return c0 + ((Math.max(s0, sta) - s0) / (s1 - s0)) * (c1 - c0);
  }
  return 112;
}
export function staFromCap(cap: number): number {
  for (let i = 1; i < STA_PTS.length; i++) {
    const [s0, c0] = STA_PTS[i - 1] as [number, number];
    const [s1, c1] = STA_PTS[i] as [number, number];
    if (cap <= c1) return clampR(s0 + ((Math.max(c0, cap) - c0) / (c1 - c0)) * (s1 - s0));
  }
  return 99;
}
/** Fastball speed in mph from the velocity rating (and back). */
export const mphOf = (vel: number) => Math.round((94.3 + (vel - MID) / 6) * 10) / 10;
export const velFromMph = (mph: number) => clampR(MID + (mph - 94.3) * 6);

// ---------------------------------------------------------------- value

const W = { bb: 0.69, hbp: 0.72, s: 0.88, d: 1.25, t: 1.58, hr: 2.02 };
const WOBA_SCALE = 1.22;

function wobaFrom(k: number, bb: number, hbp: number, hrc: number, babip: number, xbh: number, tri: number): number {
  const contact = Math.max(0, 1 - k - bb - hbp);
  const hr = contact * hrc;
  const hits = contact * (1 - hrc) * babip;
  const x = hits * xbh;
  const t = x * tri;
  return bb * W.bb + hbp * W.hbp + (hits - x) * W.s + (x - t) * W.d + t * W.t + hr * W.hr;
}

const lgCache = new WeakMap<MEnv, number>();
export function leagueWoba(env: MEnv): number {
  let v = lgCache.get(env);
  if (v == null) {
    v = wobaFrom(env.k, env.bb, env.hbp, env.hrc, env.babip, env.xbh, env.tri);
    lgCache.set(env, v);
  }
  return v;
}

export function hitterWoba(h: HitAttrs, env: MEnv): number {
  const r = batterRates(h, env);
  return wobaFrom(r.k, r.bb, r.hbp, r.hrc, r.babip, r.xbh, r.tri);
}

/** Runs a season for where he plays: the harder the position, the more a bat is worth there. */
export const POS_RUNS: Record<MPos, number> = { C: 9, SS: 7, CF: 2.5, "2B": 2.5, "3B": 2, RF: -6.5, LF: -6.5, "1B": -11, DH: -15, SP: 0, RP: 0 };
/** How much a glove matters at each spot (runs per standard deviation of glove over a season). */
export const GLOVE_RUNS: Record<MPos, number> = { C: 6, SS: 5, CF: 5, "2B": 4.5, "3B": 4.5, RF: 4, LF: 4, "1B": 3, DH: 0, SP: 0, RP: 0 };
const REPLACEMENT = 20;
const RUNS_PER_WIN = 9.8;

/** Wins above a replacement player over a full season (600 plate appearances) at a position. */
export function hitterWar(h: HitAttrs, pos: MPos, env: MEnv): number {
  const bat = ((hitterWoba(h, env) - leagueWoba(env)) / WOBA_SCALE) * 600;
  const legs = zOf(h[HA.spd]) * 1.6 + zOf(h[HA.stl]) * 1.0;
  const glove = zOf(h[HA.fld]) * GLOVE_RUNS[pos] + (pos === "C" || pos === "RF" || pos === "3B" || pos === "SS" ? zOf(h[HA.arm]) * 1.2 : 0);
  // Catchers play about four games in five.
  return ((bat + legs + glove + POS_RUNS[pos] + REPLACEMENT) / RUNS_PER_WIN) * (pos === "C" ? 0.82 : 1);
}

/** Runs allowed per nine innings against an average lineup with an average defense. */
export function pitcherRa9(pt: PitAttrs, env: MEnv): number {
  const r = pitcherRates(pt, env);
  // Ground balls go for fewer extra bases and turn double plays.
  const gbEdge = (r.gb - env.gb) * 0.9;
  const woba = wobaFrom(r.k, r.bb, env.hbp, r.hrc, env.babip, env.xbh * (1 - gbEdge), env.tri);
  const lg = leagueWoba(env);
  const outRate = 1 - (r.bb + env.hbp + Math.max(0, 1 - r.k - r.bb - env.hbp) * (r.hrc + (1 - r.hrc) * env.babip));
  const lgOut = 1 - (env.bb + env.hbp + Math.max(0, 1 - env.k - env.bb - env.hbp) * (env.hrc + (1 - env.hrc) * env.babip));
  const lgRunsPerPa = (env.rpg / 27) * lgOut;
  const runsPerPa = Math.max(0.02, lgRunsPerPa + (woba - lg) / WOBA_SCALE - gbEdge * 0.012);
  return (runsPerPa / outRate) * 27;
}

/** Innings a starter gives over a season from his stamina. */
export const starterInnings = (sta: number) => clamp(((pitchCap(sta) - 7) / 16.2) * 31, 90, 205);

export function pitcherWar(pt: PitAttrs, pos: MPos, env: MEnv): number {
  const ra = pitcherRa9(pt, env);
  if (pos === "SP") return (((env.rpg * 1.25 - ra) / 9) * starterInnings(pt[PA.sta])) / RUNS_PER_WIN;
  return (((env.rpg * 1.1 - ra) / 9) * 62 * 1.35) / RUNS_PER_WIN;
}

/** Overall from wins above replacement: 60 is a replacement player, 72 an average regular, 90 a five-win star. */
export const ovrFromWar = (war: number) => Math.max(30, Math.min(99, Math.round(60 + 6 * war)));

/** Overall for a hitter at a position. */
export function hitterOvr(h: HitAttrs, pos: MPos, env: MEnv): number {
  return ovrFromWar(hitterWar(h, pos, env));
}

/** Overall for a pitcher in a role. Relievers are graded on run prevention alone so a closer can read as a star. */
export function pitcherOvr(pt: PitAttrs, pos: MPos, env: MEnv): number {
  if (pos === "SP") return ovrFromWar(pitcherWar(pt, "SP", env));
  return Math.max(30, Math.min(99, Math.round(60 + 12.5 * (env.rpg * 1.1 - pitcherRa9(pt, env)))));
}

/** A player's overall at his own position (two-way players: the better of the two). */
export function ovrOf(p: Pick<MPlayer, "p" | "h" | "pt">, env: MEnv): number {
  if (isPitcherPos(p.p)) return p.pt ? pitcherOvr(p.pt, p.p, env) : 30;
  if (!p.h) return 30;
  // A two-way player is graded on both jobs together.
  return p.pt ? ovrFromWar(hitterWar(p.h, p.p, env) + Math.max(0, pitcherWar(p.pt, "SP", env))) : hitterOvr(p.h, p.p, env);
}

/** Wins above replacement over a full season in his role: the one scale trades, contracts and awards share. */
export function warOf(p: Pick<MPlayer, "p" | "h" | "pt">, env: MEnv): number {
  if (isPitcherPos(p.p)) return p.pt ? pitcherWar(p.pt, p.p, env) : -1;
  return (p.h ? hitterWar(p.h, p.p, env) : -1) + (p.pt ? Math.max(0, pitcherWar(p.pt, "SP", env)) : 0);
}

// ---------------------------------------------------------------- age

/** Age in years (with a fraction) on July 1 of a season, from a YYYYMMDD birth date. */
export function ageIn(bd: number, season: number): number {
  const y = Math.floor(bd / 10000);
  const m = Math.floor((bd % 10000) / 100);
  const d = bd % 100;
  return season - y + (6 - (m - 1)) / 12 + (1 - d) / 365;
}
export const ageYears = (bd: number, season: number) => Math.floor(ageIn(bd, season));

/** The eight field positions, hardest first: used when a player is asked to play out of position. */
export const SPECTRUM: MPos[] = ["C", "SS", "CF", "2B", "3B", "RF", "LF", "1B"];
/** Glove penalty (rating points) for playing `at` when his own position is `own`. */
export function outOfPosition(own: MPos, at: MPos, others: MPos[] | undefined): number {
  if (own === at || at === "DH") return 0;
  if (others?.includes(at)) return 3;
  if (at === "C") return 40;
  const a = SPECTRUM.indexOf(own);
  const b = SPECTRUM.indexOf(at);
  if (a < 0 || b < 0) return 30;
  const of = (x: MPos) => x === "LF" || x === "CF" || x === "RF";
  if (of(own) && of(at)) return at === "CF" ? 12 : 5;
  if (own === "SS" && (at === "2B" || at === "3B")) return 5;
  if ((own === "2B" || own === "3B") && at === "SS") return 14;
  if (at === "1B") return 9;
  return b < a ? 22 : 12;
}
