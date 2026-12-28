/**
 * Career · Football, the new story: the friend and the rival as men in the football world. The world's own files call these at the few places
 * where the story touches them; everything here does nothing in a career without the story (`NflWorld.tale` missing). Pure.
 *
 * The friend is one certain man on the high school team from the first day: the one the player makes the most plays with. He
 * is in `NflWorld.guys` like every other teammate the world follows, under `FRIEND`, and only the story moves his stars.
 */
import type { Player } from "@/lib/rebuild/types";
import type { BoxLine, BoxScore, FootballPos } from "../../contract";
import type { GuyState, NflWorld } from "../world/state";
import { school } from "../world/schools";
import { makeRng, mixSeed } from "../world/util";
import type { Names } from "./names";

export const FRIEND = "guy-friend";
export const RIVAL_ID = "guy-tull";

/** Which way he went after signing day. */
export type Road = "came" | "bags" | "away" | "stopped" | "left";

/** The story's part of the football world. */
export interface TaleWorld {
  names: Names;
  /** The career was made with the arcade look: it has the rookie season (rookie.ts). */
  arcade?: true;
  /** Made since the league story's faults were mended (Dec 28, 2026): what the world does differently for it asks for this. Missing: as it always was. */
  mended?: true;
  /** The season he said would be his last, and whether he has had his one more year after it. */
  bye?: { y: number; more?: true };
  /** His number in high school, never the player's. */
  num: string;
  /** His roster id in high school, and the fast sophomore's. */
  src: string;
  tre: string;
  /** Big nights together that raised his stars (two at most). */
  nights: number;
  /** The last game the two of them played in: how it was for a player at this position. */
  night?: { g: string; v: number; how: "bad" | "middling" | "big" };
  /** Schools that are done with him this year. */
  done?: string[];
  /** The school that asked for Saturday. */
  sat?: string;
  /** The game he sits out, and how many series he gets first. */
  sit?: { g: string; series: number };
  road?: Road;
  /** The last game his player was in, as the story reads it. */
  last?: { won: boolean; margin: number; stats: Record<string, number>; started: boolean; vs: string; other?: Record<string, number>; together?: "bad" | "middling" | "big" };
  /** The college whose coach sat in the third row. */
  dunn?: string;
  /** His pro team the last time he played for one, by its letters. */
  club?: string;
  /** The rival left the school where the two of them started. */
  rivalGone?: boolean;
}

/** Who he plays beside: he throws, they catch; they run or catch, he throws; on defense, the man next to them. */
const BESIDE: Record<FootballPos, string> = { QB: "WR", RB: "QB", WR: "QB", TE: "QB", EDGE: "LB", LB: "LB", CB: "S", S: "LB" };
/**
 * "Together" for this position (guys.ts `linkOf`): the worst third of nights ends at the first number, the best third starts at the
 * second. Measured over 600 skipped high school games a position with the friend in his place.
 */
export const NIGHTS: Record<FootballPos, [number, number]> = { QB: [5.5, 8.3], RB: [6.2, 9.5], WR: [4.8, 7.5], TE: [2.8, 5.0], EDGE: [1.6, 3.0], LB: [3.0, 4.3], CB: [1.4, 2.3], S: [2.3, 3.2] };
export const nightOf = (pos: string, v: number): "bad" | "middling" | "big" => {
  const [lo, hi] = NIGHTS[pos as FootballPos] ?? [3, 8];
  return v >= hi ? "big" : v <= lo ? "bad" : "middling";
};

/** Puts him in the world, two stars, before the first game. `roster` is the high school team as it is today. */
export function beginFriend(w: NflWorld, pos: FootballPos, names: Names, roster: Player[], mine: string) {
  if (w.tale || w.stage !== "hs" || !w.hs) return;
  const men = roster.filter((x) => x.p === BESIDE[pos] && !x.id.startsWith("me-")).sort((a, b) => b.ovr - a.ovr || a.id.localeCompare(b.id));
  const him = men[0];
  if (!him) return;
  const starters = him.p === "WR" ? 3 : him.p === "LB" ? (pos === "LB" ? 1 : 2) : him.p === "S" ? 2 : 1;
  let n = 10 + makeRng(mixSeed(w.seed, "nfl-tale-num")).int(79);
  if (String(n) === mine) n++;
  const num = String(n);
  const next = men[Math.min(starters, men.length - 1)] as Player;
  // The third row: of the schools within the two boys' reach, the one that wants the player most.
  const dunn = Object.entries(w.hs.interest).filter(([ab]) => school(ab).p <= 72).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0];
  w.tale = { names, src: him.id, tre: next.id, nights: 0, num, ...(dunn ? { dunn } : {}) };
  const g: GuyState = { id: FRIEND, src: him.id, name: names.name, pos: him.p, kind: "mate", bond: 30, stars: 2, at: { stage: "hs", team: w.hs.team.name, ab: w.hs.team.ab, with: true }, log: [{ season: w.year, t: "Your best friend since you were nine" }], cls: w.start };
  w.guys = [g, ...(w.guys ?? [])];
}

export const friendIn = (w: NflWorld) => (w.guys ?? []).find((g) => g.id === FRIEND);
export const rivalIn = (w: NflWorld) => (w.guys ?? []).find((g) => g.id === RIVAL_ID);

/** The high school team with the two of them on it under their own names, and the friend out of it for the game he sits. */
export function seatHs(w: NflWorld, roster: Player[], game: string): Player[] {
  const t = w.tale;
  if (!t) return roster;
  const sit = t.sit?.g === game ? t.sit.series : undefined;
  const fastest = roster.find((x) => x.id === t.tre)?.ovr ?? 0;
  return roster.map((x) => {
    if (x.id === t.src) return { ...x, n: t.names.name, j: t.num, ovr: Math.max(x.ovr, fastest + 1), ...(sit === undefined ? {} : sit === 0 ? { ho: 1 as const } : { series: sit }) };
    return x.id === t.tre ? { ...x, n: t.names.tre.name, exp: 1, age: 16 } : x;
  });
}
/** Another school's team with the friend (or the rival) on it, when that is where he plays: he starts, in the place of its best man at his spot. */
export function seatAcross(w: NflWorld, roster: Player[], ab: string): Player[] {
  if (!w.tale) return roster;
  let out = roster;
  for (const g of [friendIn(w), rivalIn(w)]) {
    if (!g || g.done || g.at.stage !== "college" || g.at.with || g.at.ab !== ab) continue;
    const best = out.filter((x) => x.p === g.pos).sort((a, b) => b.ovr - a.ovr)[0];
    if (best) out = out.map((x) => (x === best ? { ...x, id: g.id, n: g.name } : x));
  }
  return out;
}

/** What the game left behind for the story. Called with the box score of every game his player was in. */
export function readGame(w: NflWorld, pos: string, game: string, r: { won: boolean; score: [number, number]; stats: Record<string, number>; box?: BoxScore }, started: boolean, vs: string, link: (pos: string, me: BoxLine | undefined, mate: BoxLine) => number) {
  const t = w.tale;
  if (!t) return;
  const f = friendIn(w);
  const near = (l: BoxLine) => !!f && (l.id === f.src || l.id === f.id);
  const with_ = f && !f.done ? r.box?.us.find(near) : undefined;
  const across = f && !f.done ? r.box?.them.find(near) : undefined;
  const other = with_ ?? across;
  t.last = { won: r.won, margin: r.score[0] - r.score[1], stats: { ...r.stats }, started, vs, ...(other ? { other: { ...other.stats } } : {}) };
  const club = w.stage === "pro" ? w.pro?.league.teams[w.pro.t]?.ab : undefined;
  if (club) t.club = club;
  if (w.stage !== "hs" || !f || !r.box) return;
  const sat = t.sit?.g === game;
  // (No line in the box is a night when nothing came of the two of them. A game he sat out isn't a night at all.)
  const v = with_ ? Math.round(link(pos, r.box.us.find((l) => l.me), with_) * 10) / 10 : 0;
  const how = nightOf(pos, v);
  t.night = { g: game, v, how };
  t.last.together = how;
  if (how === "big" && t.nights < 2 && !sat) {
    t.nights++;
    f.stars = (f.stars ?? 2) + 0.5;
  }
}

/** Is this school done with him? */
export const doneWith = (w: NflWorld, ab: string) => !!w.tale?.done?.includes(ab);
