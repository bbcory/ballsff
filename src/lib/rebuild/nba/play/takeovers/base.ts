/**
 * Rebuild NBA · Gameday — fifteen takeovers, each with one thing of its own (TAKEOVERS-BASKETBALL.md). The part they share. Pure.
 *
 * Told apart by the takeover's own id, not by its kind. Only for the person's own man, in an arcade career game where he turns it on himself
 * (`career.tap`): ranked, online, Park, franchise and the old look never get here. One file for each kind beside this one holds its three rules.
 *
 * To build one: ask `owns(sim, e, id)` where the rules have to know, keep what it has to remember in `mem(sim)`, say in the kind's file what goes on
 * from step to step (`step`) and what is seen on the floor (`sights`). Nothing here may roll `sim`'s dice while no takeover is on.
 */
import type { Ent, HoopSim } from "../sim";
import type { Take } from "../takeover";

export type OwnId =
  | "sig.downhill" | "hot.fin" | "pure.fin"
  | "sig.zone" | "hot.sht" | "pure.sht"
  | "sig.maestro" | "hot.ply" | "pure.ply"
  | "sig.lockin" | "hot.def" | "pure.def"
  | "sig.glass" | "hot.reb" | "pure.reb";
/** Every one of them, by the name he knows it by, and its kind. */
export const OWN: Record<OwnId, { name: string; kind: Take }> = {
  "sig.downhill": { name: "Downhill Attack", kind: "fin" },
  "hot.fin": { name: "Rim Rocker", kind: "fin" },
  "pure.fin": { name: "Through Contact", kind: "fin" },
  "sig.zone": { name: "Automatic", kind: "sht" },
  "hot.sht": { name: "Tough Shot Maker", kind: "sht" },
  "pure.sht": { name: "From Anywhere", kind: "sht" },
  "sig.maestro": { name: "Dime Time", kind: "ply" },
  "hot.ply": { name: "Ankle Breaker", kind: "ply" },
  "pure.ply": { name: "Everybody Eats", kind: "ply" },
  "sig.lockin": { name: "Lockdown", kind: "def" },
  "hot.def": { name: "Rim Protector", kind: "def" },
  "pure.def": { name: "Nightmare", kind: "def" },
  "sig.glass": { name: "Glass Cleaner", kind: "reb" },
  "hot.reb": { name: "Second Chance", kind: "reb" },
  "pure.reb": { name: "Board Boss", kind: "reb" },
};
/** THE switch, for all fifteen at once: true = each does its own thing in Career, false = as it was. */
export const NEW_TAKEOVERS = false as boolean;
/**
 * The kinds where all three do their own thing: what they shared (takeover.ts FULL), the badge numbers and the old signature numbers are gone there. All or none by
 * the switch above. (Tests, counts and films put a kind in for themselves, and take it out again.)
 */
export const LIVE = new Set<Take>(NEW_TAKEOVERS ? ["fin", "sht", "ply", "def", "reb"] : []);

/** Is it his own man, with a takeover on that has its own thing? Then which one. */
export function own(sim: HoopSim, e: Ent | null | undefined): OwnId | null {
  const c = sim.career;
  if (!LIVE.size || !c?.tap || !sim.arc || !e || sim.n >= sim.sigUntil || e.team !== c.team || e.pl.id !== c.id) return null;
  const id = e.pl.cx?.sig as OwnId | undefined;
  return id && id in OWN && LIVE.has(OWN[id].kind) ? id : null;
}
export const owns = (sim: HoopSim, e: Ent | null | undefined, id: OwnId): boolean => own(sim, e) === id;
/**
 * A big man's Lockdown is still the live one (the numbers all defense takeovers shared, and its own), with the new picture when he stops a man cold: the
 * dead dribble made the other side score more out of his hands. Until he has one of his own.
 */
export const asBefore = (e: Ent | null | undefined): boolean => !!e && e.pl.cx?.sig === "sig.lockin" && (e.pl.p === "C" || e.pl.p === "PF");
/** Does the takeover he carries (on or not) work the new way in this game? Then its old numbers count for nothing. */
export const anew = (sim: HoopSim, sig: string | undefined): boolean => LIVE.size > 0 && !!sim.career?.tap && !!sim.arc && !!sig && sig in OWN && LIVE.has(OWN[sig as OwnId].kind) && !(sig === "sig.lockin" && asBefore(sim.me()));
/** How rare his is, 0 (Bronze) … 1 (Legend): how strong its one thing may be. */
export const rare = (e: Ent): number => (Math.min(5, Math.max(1, e.pl.cx?.rare ?? e.pl.cx?.b?.[e.pl.cx.sig ?? ""] ?? 1)) - 1) / 4;

/**
 * Defense and rebounding only get their chance on some trips, so theirs stay lit longer: this many times the ball changes hands (the others: 6). 0: as the
 * others.
 */
export const LONG = 10;
/** These three get their chance least: they stay until it has come once, twice the usual times at the most. */
const RARE = new Set(["sig.lockin", "hot.def", "pure.reb"]);
export const longer = (sim: HoopSim, sig: string | undefined, usual: number): number => (!anew(sim, sig) || !/^(def|reb)$/.test(OWN[sig as OwnId].kind) ? 0 : RARE.has(sig!) ? usual * 2 : LONG);
/** One of those three, past the usual times, with its chance come and gone: over. */
export const spentIt = (sim: HoopSim, sig: string | undefined, left: number, usual: number): boolean => anew(sim, sig) && RARE.has(sig!) && left <= usual && !!mem(sim).mom;

/** The picture of the last moment, for the half second (steps) after it. Null: none now. */
export function pictured(sim: HoopSim, pic: Extract<Sight, { k: "pic" }>["pic"]): Sight[] {
  const m = mem(sim).mom;
  return m && sim.n - m.n < 30 ? [{ k: "pic", pic, e: m.e, x: m.x, y: m.y, at: (sim.n - m.n) / 30, ...(m.hit ? { hit: m.hit } : {}) }] : [];
}

/** What is seen on the floor while it is on, in feet. How it looks is the screen's business (gameday/takeover-floor.ts). */
export type Sight =
  /** The floor from `r` feet off the rim to half court; `at`: how far off he stands in it (0: he isn't, or has no ball). */
  | { k: "zone"; r: number; at: number }
  /** A line across the floor, `r` from the rim; `at` 0 … 1: how near he is to where it counts. */
  | { k: "line"; r: number; at: number }
  /** A place on the floor that is lit. */
  | { k: "spot"; x: number; y: number; r: number }
  /** A ring where something comes down: sure (gold) or a good guess (gray). `at` 0 … 1: how far it has closed. */
  | { k: "ring"; x: number; y: number; r: number; sure: boolean; at: number; /** Glass Cleaner's: a lit diamond, not a ring. */ glass?: boolean }
  /** A man who glows, or lifts his hand: he is the one to throw it to. */
  | { k: "man"; e: number; how: "glow" | "hand"; /** A thin line runs to him from this one: he is there to be thrown to. */ from?: number }
  /** The ball itself, on its way up to somebody, and where it will be caught; `at` 0 … 1: how far it has come. */
  | { k: "comet"; x: number; y: number; at: number }
  /** Somebody has been put down: the floor cracks under him. `at`: steps since. */
  | { k: "fall"; e: number; at: number }
  /** Two bodies have just met here; `at` 0 … 1: how far the ring has gone out. */
  | { k: "shock"; x: number; y: number; at: number }
  /** The one picture of a defense or rebounding takeover's moment (gameday/takeover-pics.ts). `at` 0 … 1: its half second. `x`, `y`: where it happened. */
  | { k: "pic"; pic: "wall" | "hand" | "streak" | "back" | "burst"; e: number; x: number; y: number; at: number; hit?: true }
  /** Something trails behind him: his feet on the floor, or his hands. */
  | { k: "trail"; e: number; of: "feet" | "hands" };

/** What one of them remembers while it is on. Empty again each time one comes on. Each kind keeps its own part, in its own file's type. */
export interface Mem {
  /** The step it came on. */
  since: number;
  fin?: unknown;
  sht?: unknown;
  ply?: unknown;
  def?: unknown;
  reb?: unknown;
  /** The last time its one thing happened: the step, who it happened to, and where. */
  mom?: { n: number; e: number; x: number; y: number; /** Rim Protector: the ball was hit. */ hit?: true };
}
const MEM = new WeakMap<HoopSim, Mem>();
export function mem(sim: HoopSim): Mem {
  let m = MEM.get(sim);
  if (!m) MEM.set(sim, (m = { since: sim.n }));
  return m;
}
/** Its one thing has just happened, to `e`: the screen draws its picture from this, and a count counts it. */
export const moment = (sim: HoopSim, e: Ent, hit?: boolean): void => void (mem(sim).mom = { n: sim.n, e: e.i, x: e.x, y: e.y, ...(hit ? { hit: true as const } : {}) });
export const forget = (sim: HoopSim): void => void MEM.set(sim, { since: sim.n });

/** One kind's file: what goes on every step while one of its three is on, and what is seen of it. */
export interface Kind {
  step?(sim: HoopSim, me: Ent, id: OwnId): void;
  sights?(sim: HoopSim, me: Ent, id: OwnId): Sight[];
}
