/** Career · Football, the new story: what the scenes ask about the career. Pure. */
import type { TaleEffect, TaleLine, TaleNow, Test } from "../../tale/types";
import { friendSchool } from "../world/guys";
import { STARTERS_AT, placeOf } from "../world/college";
import { school } from "../world/schools";
import type { NflWorld } from "../world/state";
import { friendIn, rivalIn } from "./friend";
import { namesFor, type Names } from "./names";

export const W = (n: TaleNow) => n.save.world as NflWorld;
export const names = (n: TaleNow): Names => W(n).tale?.names ?? namesFor(n.save.seed, n.save.player.last);
export const close = (n: TaleNow) => n.tale.people["friend"]?.close ?? 3;
export const tull = (n: TaleNow) => n.tale.people["tull"] ?? { close: 2, respect: 2 };
export const silent = (n: TaleNow) => !!n.tale.people["friend"]?.silent;

// ---------------------------------------------------------------- tests, and putting them together

export const all = (...t: Test[]): Test => (n) => t.every((x) => x(n));
export const any = (...t: Test[]): Test => (n) => t.some((x) => x(n));
export const not = (t: Test): Test => (n) => !t(n);
export const has = (...m: string[]): Test => (n) => m.some((x) => !!n.tale.marks[x]);
export const saw = (id: string, ago = 0): Test => (n) => !!n.tale.seen[id] && n.step - n.tale.seen[id].at >= ago;
export const near = (min: number): Test => (n) => close(n) >= min;
export const road = (...r: string[]): Test => (n) => r.includes(W(n).tale?.road ?? "");
/** Some room between two of these scenes. */
export const calm = (steps = 3): Test => (n) => Object.entries(n.tale.seen).every(([id, s]) => !id.startsWith("nfl.") || n.step - s.at >= steps);
/** That happened within the last few steps. */
export const fact = (k: string, within = 1e9, v?: string | number): Test => (n) => n.save.facts.some((f) => f.k === k && n.step - f.at <= within && (v === undefined || f.v === v));

/** The year at college: 0 = the first. */
export const year = (n: TaleNow) => (W(n).stage === "college" ? (W(n).col?.years ?? 0) : -1);
/** Pro seasons finished. */
export const pros = (n: TaleNow) => W(n).hist.filter((h) => h.stage === "pro").length;
/** Games of this season that have been played. */
export const week = (n: TaleNow) => W(n).col?.run.games.filter((g) => g.res).length ?? 0;
export const onTeam: Test = (n) => (W(n).pro?.t ?? -1) >= 0;
export const starts: Test = (n) => {
  const col = W(n).col;
  return !!col && placeOf(col, n.save.player) <= (STARTERS_AT[n.save.player.pos] ?? 1);
};
/** The rival is in his place: on the same chart, in front of him, starting. */
export const tullAhead: Test = (n) => {
  const w = W(n), r = rivalIn(w), col = w.col;
  if (w.stage !== "college" || !col || !r?.at.with) return false;
  const at = col.depth.indexOf(r.src);
  return at >= 0 && at < (STARTERS_AT[n.save.player.pos] ?? 1) && !starts(n);
};
/** The two of them are on the same college team. */
export const tullHere: Test = (n) => W(n).stage === "college" && !!rivalIn(W(n))?.at.with;

export const stars = (n: TaleNow) => friendIn(W(n))?.stars ?? 2;
/** "Somewhere to go": three stars or more on signing day. */
export const somewhere: Test = (n) => stars(n) >= 3;
export const starsWord = (x: number) => ({ 2: "TWO", 2.5: "TWO AND A HALF", 3: "THREE", 3.5: "THREE AND A HALF", 4: "FOUR" })[x] ?? String(x);
export const friendAt = (n: TaleNow) => {
  const w = W(n), f = friendIn(w);
  if (!f) return "";
  return school(f.at.stage === "hs" ? (f.bound ?? friendSchool(w, f, w.hs?.signed ?? "")) : f.at.ab).name;
};

// ---------------------------------------------------------------- numbers, said the way people say them

const some = (x: number, one: string, more = `${one}s`) => `${x} ${x === 1 ? one : more}`;
/** A stat line in words, or "" when there is nothing to say. Every number is the game's own. */
export function lineWords(s: Record<string, number> | undefined): string {
  const v = (k: string) => Math.round(s?.[k] ?? 0), out: string[] = [];
  if (v("att")) out.push(some(v("pyd"), "yard") + " passing");
  else if (v("rec")) out.push(`${some(v("rec"), "catch", "catches")}, ${some(v("recyd"), "yard")}`);
  if (!v("att") && v("car") >= 3) out.push(`${some(v("ryd"), "yard")} on the ground`);
  const td = v("ptd") + v("rtd") + v("rectd") + v("dtd");
  if (v("tkl")) out.push(some(v("tkl"), "tackle"));
  if (v("sack")) out.push(some(v("sack"), "sack"));
  if (v("dint")) out.push(some(v("dint"), "interception"));
  if (td) out.push(some(td, "touchdown"));
  return out.join(", ");
}

// ---------------------------------------------------------------- effects that go in pairs

/** Closeness moves, and the teammate in the world with it. */
export const nearer = (by: number): TaleEffect[] => [{ close: "friend", by }, { world: "friend.bond", value: by }];
export const mark = (m: string): TaleEffect => ({ mark: m });

// ---------------------------------------------------------------- lines

type Said = TaleLine["t"];
type Extra = Omit<TaleLine, "who" | "t">;
export const says = (who: string) => (t: Said, x: Extra = {}): TaleLine => ({ who, t, ...x });
export const him = says("friend");
export const mom = says("friend.mom");
export const see = says("narrator");
export const emory = says("tull");
/** Your parent: "Mom" or "Dad", as the career has it (the shared part's person). */
export const dad = says("parent");
