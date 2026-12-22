/** Rebuild NHL — small wording helpers the screens share. Pure. */
import type { GEvent } from "./engine";
import { say } from "./news";
import { clauseOf, yearsLeft } from "./office";
import { playerOf, type HSave } from "./season";
import { clock, gaa, money, pts, svPct, type HGame, type HPlayer, type HStat } from "./types";
import { capHit } from "./office";

export const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
export const FINISH = ["Missed the playoffs", "Lost in the first round", "Lost in the second round", "Lost in the conference final", "Lost the Stanley Cup Final", "Won the Stanley Cup"];
export const sv = (s: HStat | undefined) => ((s?.sa ?? 0) ? svPct(s).toFixed(3).replace(/^0/, "") : "–");
export const heightText = (inches: number) => `${Math.floor(inches / 12)}'${inches % 12}"`;
/** "Bedard" from "Connor Bedard", keeping "van Riemsdyk" whole. */
export const lastName = (n: string) => n.split(" ").slice(1).join(" ") || n;
export const shortName = (n: string) => `${n[0]}. ${lastName(n)}`;

/** His season in a few characters: "12 G, 20 A" or "14-6-2, .912". */
export function lineText(p: HPlayer, s: HStat | undefined): string {
  if (!s?.gp) return "";
  return p.p === "G" ? `${s.w ?? 0}-${s.l ?? 0}-${s.otl ?? 0}, ${sv(s)}` : `${s.g ?? 0} G, ${s.a ?? 0} A`;
}
export const seasonText = (save: HSave, p: HPlayer) => lineText(p, (save.phase === "playoffs" && save.post[p.id]?.gp ? save.post : save.stats)[p.id]);
export const goalieText = (s: HStat | undefined) => (s?.gp ? `${s.w ?? 0}-${s.l ?? 0}-${s.otl ?? 0} · ${sv(s)} · ${gaa(s).toFixed(2)}` : "");

const CLAUSE = { NMC: "no-move", NTC: "no-trade", M: "no-trade list" } as const;
/** "$8.25M, 3 years left, no-move". */
export function dealText(save: HSave, p: HPlayer): string {
  if (!p.k) return p.xp ? (p.xp[1] === "U" ? "Contract is up (unrestricted)" : p.qo != null ? "Restricted, qualified" : "Contract is up (restricted)") : p.st === "out" ? "Unsigned" : "No contract";
  const y = yearsLeft(p, save.season);
  if (y <= 0) return `${money(p.k.cap[0] ?? 0)} from next season`;
  const c = clauseOf(p, save.season);
  return `${money(capHit(p, save.season))}, ${y === 1 ? "last year" : `${y} years left`}${p.k.k === "elc" ? ", entry-level" : ""}${c ? `, ${CLAUSE[c]}` : ""}`;
}
export function injuryText(p: HPlayer): string {
  if (!p.inj) return "";
  return `${p.inj.t} · ${p.inj.d >= 900 ? "out for the season" : p.inj.d === 1 ? "1 day" : p.inj.d < 14 ? `${p.inj.d} days` : `${Math.round(p.inj.d / 7)} weeks`}`;
}

export const teamGames = (save: HSave, t: number): HGame[] => [...save.schedule, ...(save.po?.games ?? [])].filter((g) => g.h === t || g.a === t);
export const lastGames = (save: HSave, t: number, n: number): HGame[] => teamGames(save, t).filter((g) => g.hs != null).slice(-n);
export const resultFor = (g: HGame, t: number): "W" | "L" | "O" => ((g.h === t ? (g.hs ?? 0) > (g.as ?? 0) : (g.as ?? 0) > (g.hs ?? 0)) ? "W" : g.ot && !g.po ? "O" : "L");
export const findGame = (save: HSave, id: string | undefined): HGame | undefined => (id ? (save.schedule.find((g) => g.id === id) ?? save.po?.games.find((g) => g.id === id)) : undefined);
export const otText = (g: Pick<HGame, "ot" | "po">) => (g.ot === 1 || (g.po && g.ot) ? " OT" : g.ot === 2 ? " SO" : "");

/** "2nd 14:05" for a moment in a game. */
export function gameClock(t: number, playoff = false): string {
  if (t < 3600) return `${ordinal(Math.floor(t / 1200) + 1)} ${clock(t % 1200)}`;
  if (!playoff) return t >= 3900 ? "Shootout" : `OT ${clock(t - 3600)}`;
  const n = Math.floor((t - 3600) / 1200) + 1;
  return `${n === 1 ? "OT" : `${n}OT`} ${clock((t - 3600) % 1200)}`;
}

/** One line of the play list. The wording is fixed for a given game and moment. */
export function eventText(save: HSave, g: HGame, e: GEvent, i: number): string {
  const n = (id?: string) => (id ? (playerOf(save, id)?.n ?? "A former player") : "");
  const team = save.teams[e.s === 0 ? g.h : g.a]?.nick ?? "";
  const key = `${g.id}:${i}`;
  if (e.k === "g") {
    if (e.str === "so") return `${team} win it in the shootout.`;
    const by = [e.a1, e.a2].filter(Boolean).map((x) => lastName(n(x)));
    const tail = by.length === 2 ? ` from ${by[0]} and ${by[1]}` : by.length ? ` from ${by[0]}` : ", unassisted";
    const close = (e.y ?? 30) < 18;
    const how = e.str === "en" ? ["into the empty net", "finds the open net"] : close ? ["buries it from in tight", "tucks it in at the side of the net", "jams it home"] : (e.y ?? 0) >= 45 ? ["scores from the point", "beats him from distance"] : ["scores from the circle", "beats the goalie clean", "picks the corner"];
    return `${n(e.p)} ${say(save, key, how)}${tail}.${e.str === "pp" ? " Power play." : e.str === "sh" ? " Short-handed." : ""}`;
  }
  if (e.k === "p") return e.why ? `${n(e.p)}: ${e.why.toLowerCase()}, ${e.m ?? 2} minutes.` : `${n(e.p)} to the box.`;
  if (e.k === "f") return e.a1 ? `${n(e.p)} and ${n(e.a1)} fight. Five minutes each.` : `${n(e.p)} drops the gloves.`;
  if (e.k === "s") return `${n(e.p)} ${say(save, key, ["stops", "slides across to rob", "gets a pad on", "takes one away from"])} ${lastName(n(e.a1)) || "a shooter"}${(e.y ?? 30) < 18 ? " in tight" : ""}.`;
  if (e.k === "c") return `${team} change goalies${e.p ? `: ${n(e.p)} is in` : ""}.`;
  return "";
}

export const powerLine = (s: { ppg: number; ppn: number }) => `${s.ppg}/${s.ppn}`;
export { pts };
