/**
 * The lineup page's formations (Cory, Dec 29, 2026: "lined up visually based on how it would be in game"): who stands where, drawn for a phone held upright. Pure.
 *
 * The truth about the men is the depth chart, one for all formations: that is what the games use. A game you play lines up in shotgun, trips, bunch, empty, singleback and goal line, always with three
 * receivers, a tight end and a back, against a nickel defense, and a simmed game goes by the starters alone (play/sim.ts, sim.ts units()). `inGames` says which pictures are what a game really plays;
 * for the others `extra` marks the men a game doesn't bring in. The spots agree with play/design.ts where it has the formation (formations.test.ts).
 */
import { FALLBACK, isActive, outOfPosition, type Lineup } from "./depth";
import type { FormId, Slot } from "./play/design";
import type { DefScheme, OffScheme } from "./schemes";
import type { DepthChart, Player, Pos } from "./types";

export type OffForm = "gun" | "ace" | "iform" | "twote" | "trips" | "empty" | "goal";
export type DefForm = "43" | "34" | "nickel" | "dime";
/** `FB`: nobody is listed as one. The second back or a tight end takes it (`fullback`). */
export type SpotPos = Pos | "FB";
export interface FieldSpot {
  pos: SpotPos;
  /** Which of that position on the depth chart (0 = first). */
  i: number;
  label: string;
  /** Middle of the man, 0 to 100 across. */
  x: number;
  /** How far behind the line, in rows (a row is a man high). */
  y: number;
  /** A game doesn't bring him in for this. */
  extra?: boolean;
}
export interface FieldForm<T extends string> {
  id: T;
  name: string;
  spots: FieldSpot[];
  inGames: boolean;
  /** What it means for the games, in one or two plain sentences. */
  note: string;
}

const s = (pos: SpotPos, i: number, label: string, x: number, y: number, extra?: boolean): FieldSpot => ({ pos, i, label, x, y, ...(extra ? { extra } : {}) });
/** The five up front. The center stands a little left of the middle, so a tight end fits beside the tackle. */
const C = 44.8, G = 15.2;
const LINE = [s("OT", 0, "LT", C - 2 * G, 0), s("IOL", 0, "LG", C - G, 0), s("IOL", 1, "C", C, 0), s("IOL", 2, "RG", C + G, 0), s("OT", 1, "RT", C + 2 * G, 0)];
const TE = s("TE", 0, "TE", C + 3 * G, 0), L = 8.2, R = 90.6;
const wr1 = (x = L) => s("WR", 0, "WR1", x, 1), wr2 = (x = R) => s("WR", 1, "WR2", x, 1), slot = (x: number) => s("WR", 2, "Slot", x, 1), qb = (y: number) => s("QB", 0, "QB", C, y), rb = (x: number, y: number) => s("RB", 0, "RB", x, y);
export const PLAYS = "The men in your games. When you sim, it goes by who starts, not by the formation.";

export const OFF_FORMS: FieldForm<OffForm>[] = [
  { id: "gun", name: "Shotgun", inGames: true, note: PLAYS, spots: [...LINE, TE, wr1(), slot(R - G), wr2(), qb(2), rb(C + G + 3, 2)] },
  { id: "ace", name: "Singleback", inGames: true, note: PLAYS, spots: [...LINE, TE, wr1(), slot(L + G), wr2(), qb(1), rb(C, 2)] },
  { id: "iform", name: "I-form", inGames: false, note: "Your games don't use this formation yet.", spots: [...LINE, TE, wr1(), wr2(), qb(1), rb(C - 12, 2), s("FB", 0, "FB", C + 12, 2, true)] },
  { id: "twote", name: "Two tight ends", inGames: false, note: "Your games don't use this formation yet.", spots: [...LINE, TE, s("TE", 1, "TE2", L + G, 1, true), wr1(), wr2(), qb(1), rb(C, 2)] },
  { id: "trips", name: "Trips", inGames: true, note: PLAYS, spots: [...LINE, s("TE", 0, "TE", R - 2 * G, 1), wr1(), slot(R - G), wr2(), qb(2), rb(C - G - 3, 2)] },
  { id: "empty", name: "Empty", inGames: true, note: PLAYS, spots: [...LINE, s("TE", 0, "TE", R - 2 * G, 1), wr1(), rb(L + G, 1), slot(R - G), wr2(), qb(2)] },
  { id: "goal", name: "Goal line", inGames: true, note: PLAYS, spots: [...LINE, TE, wr1(L + 4), slot(L + G + 4), wr2(R - 10), qb(1), rb(C, 2)] },
];

const FRONT = (x: number[]) => [s("EDGE", 0, "EDGE", x[0]!, 0), s("IDL", 0, "DT", x[1]!, 0), s("IDL", 1, "DT", x[2]!, 0), s("EDGE", 1, "EDGE", x[3]!, 0)];
const FOUR = FRONT([26, 42, 58, 74]), CORNERS = [s("CB", 0, "CB1", L, 1), s("CB", 1, "CB2", R, 1)], DEEP = [s("S", 0, "FS", 34, 2), s("S", 1, "SS", 66, 2)];
const NOT_YET = "In games your defense is always nickel for now.";
export const DEF_FORMS: FieldForm<DefForm>[] = [
  { id: "43", name: "4-3", inGames: false, note: NOT_YET, spots: [...FOUR, ...CORNERS, s("LB", 2, "LB", 29, 1, true), s("LB", 0, "LB", 50, 1), s("LB", 1, "LB", 71, 1), ...DEEP] },
  { id: "34", name: "3-4", inGames: false, note: NOT_YET, spots: [s("EDGE", 0, "OLB", 17, 0.12), s("IDL", 1, "DE", 34, 0), s("IDL", 0, "NT", 50, 0), s("IDL", 2, "DE", 66, 0, true), s("EDGE", 1, "OLB", 83, 0.12), ...CORNERS, s("LB", 0, "LB", 38, 1), s("LB", 1, "LB", 62, 1), ...DEEP] },
  { id: "nickel", name: "Nickel", inGames: true, note: "This is your defense in every game, the ones you play and the ones you sim.", spots: [...FOUR, ...CORNERS, s("LB", 0, "LB", 32, 1), s("LB", 1, "LB", 53, 1), s("CB", 2, "Nickel", 74, 1), ...DEEP] },
  { id: "dime", name: "Dime", inGames: false, note: NOT_YET, spots: [...FOUR, ...CORNERS, s("CB", 3, "Dime", 28, 1, true), s("LB", 0, "LB", 50, 1), s("CB", 2, "Nickel", 72, 1), ...DEEP] },
];
/** What the game calls the same formation. */
export const GAME_FORM: Partial<Record<OffForm, FormId>> = { gun: "spread", ace: "ace", trips: "trips", empty: "empty", goal: "heavy", iform: "iform", twote: "twote" };
/** The spot in the game's own words (the five a formation can have men of its own for). */
export const slotOf = (x: FieldSpot): Slot | null => (x.pos === "FB" || x.label === "TE2" || x.label === "Slot" ? "SLOT" : x.label === "WR1" || x.label === "WR2" || x.label === "TE" || x.label === "RB" ? x.label : null);

/** The front his scheme runs, and the set his offense lives in: what the page opens on. */
export const frontOf = (d: DefScheme | undefined): DefForm => (d === "34two" || d === "34one" ? "34" : !d || d === "nickel" || d === "multi" ? "nickel" : "43");
export const setOf = (o: OffScheme | undefined): OffForm => (o === "te" ? "twote" : o === "pro" || o === "power" || o === "wide" || o === "inside" ? "ace" : "gun");

/** How well he blocks, for the fullback's spot: a back by his pass blocking and strength, a tight end by both kinds of blocking. */
export const blocks = (p: Player): number => (p.p === "TE" ? 0.5 * (p.a.rbk ?? 50) + 0.5 * (p.a.pbk ?? 50) : 0.6 * (p.a.pbk ?? 50) + 0.4 * (p.a.str ?? 50));
/** Who can stand at fullback: backs and tight ends who aren't out there already. The better blockers first. */
export const fullbacks = (roster: Player[], l: Lineup): Player[] => roster.filter((p) => isActive(p) && (p.p === "RB" || p.p === "TE") && p.id !== l.RB[0]?.id && p.id !== l.TE[0]?.id).sort((a, b) => blocks(b) - blocks(a) || a.id.localeCompare(b.id));

export interface Standing {
  spot: FieldSpot;
  p: Player | undefined;
  /** What he plays at there. */
  at: number;
}
/** Everybody in his place. The starters are the lineup's own (depth.ts lineupFrom); behind them the depth chart goes on in its order. */
export function standing(form: FieldForm<string>, l: Lineup, depth: DepthChart, roster: Player[], fb?: string): Standing[] {
  const byId = new Map(roster.map((p) => [p.id, p]));
  const own = (pos: Pos): Player[] => (pos === "QB" ? [l.QB] : pos === "K" ? [l.K] : pos === "P" ? [l.P] : l[pos]);
  const out: Standing[] = form.spots.filter((x) => !x.extra).map((spot) => {
    const p = own(spot.pos as Pos)[spot.i];
    return { spot, p, at: p ? (l.rating.get(p.id) ?? p.ovr) : 0 };
  });
  const used = new Set(out.map((x) => x.p?.id));
  for (const spot of form.spots.filter((x) => x.extra)) {
    let p: Player | undefined;
    if (spot.pos === "FB") {
      const can = fullbacks(roster, l);
      p = can.find((x) => x.id === fb) ?? can[0];
    } else {
      const pos = spot.pos;
      p = (depth[pos] ?? []).slice(spot.i).map((id) => byId.get(id)).find((x) => x && isActive(x) && !used.has(x.id));
      if (!p) for (const alt of FALLBACK[pos]) if ((p = roster.filter((x) => x.p === alt && isActive(x) && !used.has(x.id)).sort((a, b) => b.ovr - a.ovr)[0])) break;
    }
    if (p) used.add(p.id);
    out.push({ spot, p, at: p ? (spot.pos === "FB" ? Math.round(blocks(p)) : outOfPosition(p, spot.pos)) : 0 });
  }
  return form.spots.map((x) => out.find((o) => o.spot === x)!);
}
