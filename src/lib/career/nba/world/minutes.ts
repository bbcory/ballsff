/**
 * Career · Basketball world — how many minutes the coach has for him, and why.
 *
 * His rating against the men at his spot decides starter or bench and the size of the share (`roleOn`, `proRole`: the
 * same rotation every team in the league gets). On top of that sits what he has EARNED with this coach: a good night
 * adds a minute or two to the next one, a bad one costs them, up to eight either way. It fades slowly, so it has to be
 * kept up, and it stays behind when he changes teams. Earned minutes count a little as rating too, which is how a man
 * playing well goes past the one in front of him.
 *
 * Only in play when the screens ask for it (`earn`, the arcade look); a career without it is untouched.
 * Pure.
 */
import type { CareerPlayer, GameAsk, GameResult, Level } from "../../contract";
import { clamp } from "@/lib/rebuild/nba/types";
import { overall } from "./ratings";
import { LEVELS, simGame } from "./sim";
import { Log, type HoopsWorld } from "./state";

/** Minutes earned (+) or lost (−), on a 48-minute game's scale, and which team it is with. `on` = the last game was played this way. */
export interface Minutes {
  k: string;
  v: number;
  on: boolean;
  /** What he is usually graded, simmed and by hand: a good night is one better than his own. */
  sim?: number;
  hand?: number;
  /** Games graded here so far. */
  n?: number;
}
export const EARN = {
  most: 8,
  /** Rating points an earned minute counts for in the pecking order. */
  rating: 0.35,
  /** The grade of an ordinary night, and how much of the bar is his own usual one; how fast his usual one follows him. */
  par: 62,
  own: 0.9,
  follow: 0.12,
  /** Where his usual one starts before anybody has seen him play. (One game never decides it: the first few each count less and less.) */
  start: 58,
  /** What a point above or below the bar is worth, and the most one night moves. */
  per: 0.07,
  night: 1.8,
  fade: 0.95,
  /** The most of a game anybody gets this way. */
  top: 0.8,
  /** What a hot night can add on the spot (two slots of the coach's plan: engine/shifts.ts LEASH.extra). */
  tonight: 4 / 48,
} as const;

const keyOf = (w: HoopsWorld) => (w.stage === "college" ? `college:${w.col?.s}` : w.stage === "pro" ? `pro:${w.lg.players.find((x) => x.id === w.id)?.t}` : w.stage);
export const earnedOf = (w: HoopsWorld) => (w.mins && w.mins.k === keyOf(w) ? w.mins.v : 0);
/** Games skipped over are played the way the last one was. */
export const earning = (w: HoopsWorld) => w.mins?.on === true;

export type RoleNow = GameAsk["role"];
/** The role he takes into a game: `base` is what his rating gets him, with the men at his spot in the coach's order. */
export function roleTonight(w: HoopsWorld, p: CareerPlayer, level: Level, base: { starter: boolean; share: number }, depth: { name: string; ovr: number; me?: boolean }[], least = 0): RoleNow {
  const of = LEVELS[level].mins;
  const up = earnedOf(w);
  const share = Math.round(clamp(base.share + up / 48, least, Math.max(base.share, EARN.top)) * 1000) / 1000;
  const at = depth.findIndex((d) => d.me);
  const other = at > 0 ? depth[at - 1] : depth[at + 1];
  return {
    starter: base.starter,
    share,
    base: base.share,
    mins: Math.max(1, Math.round(share * of)),
    of,
    more: Math.round(Math.min(share + EARN.tonight, 0.9) * of),
    ...(other ? { rival: { name: other.name, ovr: Math.round(other.ovr), mine: Math.round(overall(p)), ahead: at > 0 } } : {}),
  };
}

/** Where everybody is there to be looked at (the G League, Summer League, the showcase) the minutes are set: he is told how many, and none are earned. */
export function setRole(level: Level, share: number): RoleNow {
  const of = LEVELS[level].mins;
  return { starter: true, share, mins: Math.round(share * of), of, more: Math.round(Math.min(share + EARN.tonight, 0.9) * of) };
}

/** After a game: what it did to his minutes, and a line about it when it is worth a minute. */
export function minutesAfter(w: HoopsWorld, r: GameResult, log: Log) {
  const role = r.role;
  if (role?.mins === undefined || role.of === undefined) {
    if (w.mins) w.mins = { ...w.mins, on: false };
    return;
  }
  if (role.base === undefined) return;
  const was = earnedOf(w);
  const min = r.stats["min"] ?? 0;
  const seen = clamp((min * 48) / role.of / 20, 0, 1.1);
  const how = r.mode === "sim" ? "sim" : "hand";
  // (What he was usually graded somewhere else says nothing here: school grades are not pro ones.)
  const here = !w.mins || w.mins.k === "" || w.mins.k === keyOf(w) ? w.mins : undefined;
  const usual = here?.[how] ?? EARN.start;
  const n = here?.n ?? 0;
  const by = clamp((r.grade - (usual * EARN.own + EARN.par * (1 - EARN.own))) * EARN.per, -EARN.night, EARN.night) * seen;
  const v = Math.round(clamp(was * EARN.fade + by, -EARN.most, EARN.most) * 100) / 100;
  w.mins = { ...here, k: keyOf(w), v, on: true, [how]: Math.round((usual + (r.grade - usual) * Math.max(EARN.follow, 1 / (n + 3))) * 10) / 10, n: Math.min(99, n + 1) };
  const next = Math.max(1, Math.round(clamp(role.base + v / 48, 0, Math.max(role.base, EARN.top)) * role.of));
  if (next > role.mins) log.note(`Coach liked that. About ${next} minutes next game, up from ${role.mins}.`);
  else if (next < role.mins) log.note(r.grade < 55 ? `Coach is cutting you back. About ${next} minutes next game, down from ${role.mins}.` : `About ${next} minutes next game, down from ${role.mins}.`);
}

/** A game skipped over: simulated, and it moves his minutes like any other (nobody is told about each one). */
export function skipped(w: HoopsWorld, ask: GameAsk): GameResult {
  const r = simGame(ask);
  if (ask.role.mins === undefined) return r;
  const out = { ...r, role: ask.role };
  minutesAfter(w, out, new Log());
  return out;
}
