/**
 * Career, basketball: the nights he and his rival are on the same floor (271, Dec 31). Before one, the game says so and
 * how it stands between them; after it, what each of them scored. New look only. A career from before starts counting now.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import { rivalOf, rivalSchool } from "./kit";
import type { HoopsWorld, Log } from "./state";

export const RIVAL_NIGHTS = { on: true };
const on = () => RIVAL_NIGHTS.on && arcadeOn();

/** "You're 5-3 against him." Said from his side of it; nothing before the first one. */
export function standing(h: { w: number; l: number } | undefined): string {
  if (!h || !(h.w + h.l)) return "";
  return h.w === h.l ? `You're ${h.w}-${h.l} with him.` : h.w > h.l ? `You're ${h.w}-${h.l} against him.` : `He's ${h.l}-${h.w} against you.`;
}
const before = (w: HoopsWorld, name: string) => [`${name} is on the other side.`, standing(w.h2h)].filter(Boolean).join(" ");

/** The line for a pro game against team `opp`, or nothing. */
export function proNight(w: HoopsWorld, opp: number): string {
  if (!on()) return "";
  const r = rivalOf(w);
  const him = r.id ? w.lg.players.find((x) => x.id === r.id) : undefined;
  return him && him.t === opp && !him.inj ? before(w, r.name) : "";
}
/** The same for a college game against school `opp`, while the two of them are both in school. */
export function collegeNight(w: HoopsWorld, opp: number): string {
  if (!on()) return "";
  const r = rivalOf(w);
  return opp === rivalSchool(w).i && !w.lg.players.some((x) => x.id === r.id && x.t >= 0) ? before(w, r.name) : "";
}
/** Count one they both played (he played if `minutes`); `his` is what the rival scored, where there is a box to read it from. */
export function nightOver(w: HoopsWorld, won: boolean, minutes: number, points: number, his: number | undefined, log: Log) {
  if (!on() || !(minutes > 0)) return;
  const name = rivalOf(w).name;
  const h = (w.h2h ??= { n: name, w: 0, l: 0 });
  if (won) h.w++;
  else h.l++;
  log.note([his === undefined ? "" : `You had ${points}, ${name} had ${his}.`, standing(h)].filter(Boolean).join(" "));
}
