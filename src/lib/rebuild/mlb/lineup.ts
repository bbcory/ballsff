/**
 * Rebuild MLB — the manager's card: lineups against right- and left-handers, the rotation, the bullpen
 * by role, and the cards the engine plays with. Pure.
 *
 * The same logic fills every computer team's card and yours when you leave it to your manager, so the
 * league is managed one way: best nine by bat plus glove at each spot, platoons falling out of the
 * handedness numbers, on-base at the top of the order, best reliever in the ninth.
 */
import { hashString } from "../../games/rng";
import type { BatCard, PitCard, SideSetup } from "./engine";
import { GLOVE_RUNS, PITCHER_BAT, batterRates, hitterWoba, leagueWoba, logit, outOfPosition, pitchCap, pitcherRa9, pitcherRates, zOf } from "./ratings";
import { HA, PA, isPitcherPos, type HitAttrs, type MCoach, type MEnv, type MPlayer, type MPos } from "./types";

export const LINEUP_POS: MPos[] = ["C", "SS", "CF", "2B", "3B", "RF", "LF", "1B", "DH"];
export type PenRole = PitCard["role"];

export interface TeamCard {
  /** Nine [player id, position] pairs against right-handed and left-handed starters, in batting order. */
  vr: [string, MPos][];
  vl: [string, MPos][];
  /** Rotation in order, and whose turn is next. */
  rot: string[];
  next: number;
  pen: [string, PenRole][];
  /** Parts you set by hand; your manager leaves them alone unless a player in them can't play. */
  hand?: { lu?: 1; rot?: 1; pen?: 1 };
}

/** League baselines the matchup is centered on (re-measured every season so scoring can't drift). */
export interface Base {
  k: number;
  bb: number;
  hr: number;
  babip: number;
}
export const baseOf = (env: MEnv): Base => ({ k: logit(env.k), bb: logit(env.bb), hr: logit(env.hrc), babip: 0 });

const HAND = { L: 0, R: 1, S: 2 } as const;

/** How a hitter's value shifts with the pitcher's hand (weighted on-base points). */
export function platoonEdge(b: "L" | "R" | "S", pitcherHand: 0 | 1): number {
  if (b === "S") return 0.004;
  if (b === "L") return pitcherHand === 0 ? -0.026 : 0.009;
  return pitcherHand === 0 ? 0.017 : -0.006;
}

const batCache = new WeakMap<HitAttrs, { env: MEnv; woba: number }>();
export function wobaOf(p: MPlayer, env: MEnv): number {
  const h = p.h ?? PITCHER_BAT;
  const c = batCache.get(h);
  if (c && c.env === env) return c.woba;
  const woba = hitterWoba(h, env);
  batCache.set(h, { env, woba });
  return woba;
}

/** His glove rating at a position (his own, one he also plays, or out of position). */
export function gloveAt(p: MPlayer, pos: MPos): number {
  if (!p.h) return 30;
  if (isPitcherPos(p.p)) return 30;
  return Math.max(20, p.h[HA.fld] - outOfPosition(p.p, pos, p.ps));
}

/** Runs a season he is worth in the lineup at a position against a pitcher's hand (bat plus glove). */
export function lineupValue(p: MPlayer, pos: MPos, hand: 0 | 1, env: MEnv): number {
  const bat = ((wobaOf(p, env) + platoonEdge(p.b, hand) - leagueWoba(env)) / 1.22) * 600;
  if (pos === "DH") return bat;
  return bat + zOf(gloveAt(p, pos)) * GLOVE_RUNS[pos] * 1.6;
}

export function batCard(p: MPlayer, pos: MPos, env: MEnv, base: Base): BatCard {
  const h = p.h ?? PITCHER_BAT;
  const r = batterRates(h, env);
  const can: Partial<Record<MPos, number>> = {};
  if (!isPitcherPos(p.p)) {
    can[p.p] = h[HA.fld];
    for (const x of p.ps ?? []) can[x] = gloveAt(p, x);
  }
  return {
    id: p.id,
    hand: HAND[p.b],
    lk: logit(r.k),
    lbb: logit(r.bb),
    lhr: logit(r.hrc),
    babip: r.babip + base.babip,
    xbh: r.xbh,
    tri: r.tri,
    spd: h[HA.spd],
    stl: h[HA.stl],
    pos,
    glove: pos === "DH" ? 60 : gloveAt(p, pos),
    arm: h[HA.arm],
    bat: wobaOf(p, env),
    can,
  };
}

export function pitCard(p: MPlayer, role: PenRole, env: MEnv, ok = true): PitCard {
  const pt = p.pt ?? [25, 25, 25, 50, 25, 30];
  const r = pitcherRates(pt, env);
  // A starter working out of the bullpen is held to a reliever's workload.
  const cap = role === "SP" ? pitchCap(pt[PA.sta]) : Math.min(pitchCap(pt[PA.sta]), role === "LONG" ? 60 : 40);
  return { id: p.id, hand: p.th === "L" ? 0 : 1, lk: logit(r.k), lbb: logit(r.bb), lhr: logit(r.hrc), gb: r.gb, cap, role, ra: pitcherRa9(pt, env), ok };
}

/** Can he play today? On the 26-man, not on an injured list, not designated, not nursing something. */
export const isActive = (p: MPlayer, t: number) => p.t === t && p.lv === 0 && !p.dfa && !(p.inj && p.inj.il);
export const canPlay = (p: MPlayer, t: number) => isActive(p, t) && !p.inj;
export const pitches = (p: MPlayer) => !!p.pt && (isPitcherPos(p.p) || p.pt[PA.stf] >= 45);
export const hits = (p: MPlayer) => !isPitcherPos(p.p);

function bestNine(bats: MPlayer[], hand: 0 | 1, env: MEnv): [string, MPos][] {
  const taken = new Set<string>();
  const slot = new Map<MPos, MPlayer>();
  for (const pos of LINEUP_POS) {
    let best: MPlayer | undefined;
    let bs = -1e9;
    for (const p of bats) {
      if (taken.has(p.id)) continue;
      // What he gives here, less what the club loses by not having him at his best other spot.
      const v = lineupValue(p, pos, hand, env);
      if (v > bs) (bs = v), (best = p);
    }
    if (best) (slot.set(pos, best), taken.add(best.id));
  }
  // Improve by swapping spots and bringing in bench bats while the total goes up.
  const total = () => { let t = 0; for (const [pos, p] of slot) t += lineupValue(p, pos, hand, env); return t; };
  for (let pass = 0; pass < 4; pass++) {
    let better = false;
    for (const a of LINEUP_POS)
      for (const b of LINEUP_POS) {
        const pa = slot.get(a), pb = slot.get(b);
        if (a >= b || !pa || !pb) continue;
        const now = lineupValue(pa, a, hand, env) + lineupValue(pb, b, hand, env);
        const swap = lineupValue(pa, b, hand, env) + lineupValue(pb, a, hand, env);
        if (swap > now + 0.01) (slot.set(a, pb), slot.set(b, pa), (better = true));
      }
    for (const pos of LINEUP_POS) {
      const cur = slot.get(pos);
      if (!cur) continue;
      for (const p of bats) {
        if (taken.has(p.id)) continue;
        if (lineupValue(p, pos, hand, env) > lineupValue(cur, pos, hand, env) + 0.01) {
          taken.delete(cur.id);
          taken.add(p.id);
          slot.set(pos, p);
          better = true;
          break;
        }
      }
    }
    if (!better) break;
  }
  void total;
  // The order: on-base first, the best bat second, power third and fourth, then down the list.
  const nine = [...slot.entries()].map(([pos, p]) => ({ pos, p, bat: wobaOf(p, env) + platoonEdge(p.b, hand), obp: (p.h ?? PITCHER_BAT)[HA.eye] * 0.5 + (p.h ?? PITCHER_BAT)[HA.con] * 0.3 + (p.h ?? PITCHER_BAT)[HA.avk] * 0.2, pow: (p.h ?? PITCHER_BAT)[HA.pow] }));
  nine.sort((a, b) => b.bat - a.bat);
  const order: typeof nine = [];
  const top = nine.slice(0, 5);
  const lead = top.slice(1).sort((a, b) => b.obp - a.obp)[0] ?? top[0];
  const rest = nine.filter((x) => x !== lead);
  const best = rest.shift();
  const pow = rest.slice(0, 3).sort((a, b) => b.pow - a.pow);
  const others = rest.filter((x) => !pow.slice(0, 2).includes(x));
  for (const x of [lead, best, pow[0], pow[1], ...others]) if (x && !order.includes(x)) order.push(x);
  return order.map((x) => [x.p.id, x.pos]);
}

/** Fill a club's card from the players who can play. */
export function autoCard(players: MPlayer[], t: number, env: MEnv, prev?: TeamCard): TeamCard {
  const roster = players.filter((p) => isActive(p, t));
  const bats = roster.filter((p) => hits(p) && !p.inj);
  const arms = roster.filter((p) => isPitcherPos(p.p) || (p.pt && !isPitcherPos(p.p) && pitcherRa9(p.pt, env) < env.rpg * 1.05));
  const ra = (p: MPlayer) => pitcherRa9(p.pt ?? [25, 25, 25, 50, 25, 30], env);
  const starters = arms.filter((p) => p.p === "SP" || !isPitcherPos(p.p)).sort((a, b) => ra(a) - ra(b));
  let rot = starters.slice(0, 5);
  if (rot.length < 5) rot = rot.concat(arms.filter((p) => !rot.includes(p)).sort((a, b) => (b.pt?.[PA.sta] ?? 0) - (a.pt?.[PA.sta] ?? 0)).slice(0, 5 - rot.length));
  const rotIds = new Set(rot.map((p) => p.id));
  const penArms = arms.filter((p) => !rotIds.has(p.id) && isPitcherPos(p.p)).sort((a, b) => ra(a) - ra(b));
  // Long men: extra starters and the arms with the most stamina among the lesser relievers.
  const long = new Set(penArms.filter((p) => p.p === "SP").map((p) => p.id));
  const short = penArms.filter((p) => !long.has(p.id));
  if (!long.size && short.length > 5) long.add((short.slice(3).sort((a, b) => (b.pt?.[PA.sta] ?? 0) - (a.pt?.[PA.sta] ?? 0))[0] as MPlayer).id);
  const pen: [string, PenRole][] = [];
  let n = 0;
  for (const p of penArms) {
    if (long.has(p.id)) pen.push([p.id, "LONG"]);
    else pen.push([p.id, n === 0 ? "CL" : n <= 2 ? "SU" : "MID"]), n++;
  }
  // Keep the rotation's order and place when the same five are still in it.
  let next = 0;
  let rotOrder = rot.map((p) => p.id);
  if (prev) {
    const kept = prev.rot.filter((id) => rotIds.has(id));
    rotOrder = kept.concat(rotOrder.filter((id) => !kept.includes(id)));
    const due = prev.rot[prev.next % Math.max(1, prev.rot.length)];
    next = Math.max(0, rotOrder.indexOf(due ?? ""));
  }
  return { vr: bestNine(bats, 1, env), vl: bestNine(bats, 0, env), rot: rotOrder, next, pen };
}

/** Does a hand-set card still work (everyone in it can play)? */
export function cardProblems(card: TeamCard, players: Map<string, MPlayer>, t: number): string[] {
  const out: string[] = [];
  const check = (id: string, what: string) => { const p = players.get(id); if (!p || !isActive(p, t)) out.push(`${p?.n ?? "A player"} is in ${what} but isn't on the active roster.`); };
  for (const [id] of card.vr) check(id, "the lineup against right-handers");
  for (const [id] of card.vl) check(id, "the lineup against left-handers");
  for (const id of card.rot) check(id, "the rotation");
  if (card.vr.length < 9 || card.vl.length < 9) out.push("A lineup has fewer than nine players.");
  if (card.rot.length < 5) out.push("The rotation has fewer than five starters.");
  return out;
}

/** A regular's day off: catchers about one game in five, everyone else now and then (more with age). Seeded by player and game. */
export function sitsToday(p: MPlayer, pos: MPos, gameNo: number, season: number): boolean {
  const h = hashString(`${p.id}:${season}:${gameNo}`) % 1000;
  if (pos === "C") return gameNo % 5 === hashString(`${p.id}:${season}`) % 5 || h < 30;
  const age = season - Math.floor(p.bd / 10000);
  return h < (age >= 35 ? 135 : age >= 32 ? 105 : 85);
}

export interface RestInfo {
  /** Pitches thrown on each of the last three days (yesterday first). */
  recent: (id: string) => [number, number, number];
}

/** Is a reliever available today given his last three days? */
export function armAvailable(r: [number, number, number]): boolean {
  if (r[0] >= 30) return false;
  if (r[0] > 0 && r[1] > 0 && r[0] + r[1] >= 35) return false;
  if (r[0] > 0 && r[1] > 0 && r[2] > 0) return false;
  if (r[0] + r[1] + r[2] >= 60) return false;
  return true;
}

/**
 * The side a club sends out for one game.
 * `oppHand` is the other starter's throwing hand; `starter` overrides the rotation (playoffs, a spot start).
 */
export function buildSide(players: Map<string, MPlayer>, all: MPlayer[], t: number, card: TeamCard, coach: MCoach | undefined, oppHand: 0 | 1, env: MEnv, base: Base, rest: RestInfo, gameNo: number, season: number, starterId: string, noRest = false): SideSetup {
  const lu = oppHand === 0 ? card.vl : card.vr;
  const usedIds = new Set<string>();
  const roster = all.filter((p) => canPlay(p, t));
  const benchPool = roster.filter((p) => hits(p) && !lu.some(([id]) => id === p.id));
  const lineup: BatCard[] = [];
  for (const [id, pos] of lu) {
    let p = players.get(id);
    const out = !p || !canPlay(p, t) || (!noRest && sitsToday(p, pos, gameNo, season));
    if (out) {
      // Best bench player for the spot.
      let best: MPlayer | undefined;
      let bs = -1e9;
      for (const b of benchPool) {
        if (usedIds.has(b.id)) continue;
        const v = lineupValue(b, pos, oppHand, env);
        if (v > bs) (bs = v), (best = b);
      }
      // Nobody on the bench (or only a far worse fit): the regular plays if he can.
      if (best && (!p || !canPlay(p, t) || bs > lineupValue(p, pos, oppHand, env) - 60)) p = best;
      else if (!p || !canPlay(p, t)) p = best;
    }
    if (!p) continue;
    usedIds.add(p.id);
    lineup.push(batCard(p, pos, env, base));
  }
  // A short lineup (injuries piled up): fill with anyone who can stand there.
  for (const p of roster) {
    if (lineup.length >= 9) break;
    if (usedIds.has(p.id) || !hits(p)) continue;
    usedIds.add(p.id);
    lineup.push(batCard(p, "DH", env, base));
  }
  const starter = players.get(starterId);
  for (const p of roster) {
    if (lineup.length >= 9) break;
    if (usedIds.has(p.id) || p.id === starterId) continue;
    usedIds.add(p.id);
    lineup.push(batCard(p, "DH", env, base));
  }
  const bench = roster.filter((p) => hits(p) && !usedIds.has(p.id)).map((p) => batCard(p, p.p, env, base));
  const pen: PitCard[] = [];
  for (const [id, role] of card.pen) {
    const p = players.get(id);
    if (!p || !canPlay(p, t) || id === starterId) continue;
    pen.push(pitCard(p, role, env, armAvailable(rest.recent(id))));
  }
  // Rotation members who aren't starting soon can cover an emergency.
  const sp = starter ? pitCard(starter, "SP", env) : pen.shift() ?? pitCard(roster[0] as MPlayer, "SP", env);
  if (!starter) sp.role = "SP";
  return { team: t, lineup, bench, sp, pen, hook: coach?.hook ?? 50, run: coach?.run ?? 50 };
}
