/**
 * Rebuild NBA — the regular season's daily business beyond the games: in-season development,
 * the weekly tick (morale, trade talk, scouting, college box scores), and the dates on the
 * league calendar (the Cup, contract guarantee day, the trade deadline, All-Star weekend,
 * the buyout market).
 */
import { eachSeat } from "./seats";
import { DAY } from "./cba";
import { inSeasonDev } from "./dev";
import { pushInbox, pushNews, type NbaSave } from "./save";

/** Extra daily steps other modules add (trades, people, scouting, the Cup, All-Star). Kept as a list so this file has no cycles. */
export type DailyStep = (save: NbaSave) => void;
const steps: DailyStep[] = [];
export function addDailyStep(fn: DailyStep) {
  if (!steps.includes(fn)) steps.push(fn);
}

/** Daily steps that belong to one GM's desk: run for every other GM in a friends league. */
const desk: DailyStep[] = [];
export function addSeatStep(fn: DailyStep) {
  if (!desk.includes(fn)) desk.push(fn);
}

export function dailyEvents(save: NbaSave) {
  inSeasonDev(save);
  for (const fn of steps) fn(save);
  deskNotes(save);
  eachSeat(save, (s) => {
    for (const fn of desk) fn(s);
    deskNotes(s);
  });
  if (save.day === DAY.deadline - 7) pushNews(save, { k: "league", t: "The trade deadline is a week away", x: "After it, rosters can only change through free agents and the buyout market." });
  if (save.day === DAY.buyout) pushNews(save, { k: "league", t: "Playoff eligibility deadline", x: "Players waived after today can't play in the playoffs for a new team." });
}

/** Tidy one GM's inbox and warn him about the dates that matter to him. */
function deskNotes(save: NbaSave) {
  // Notes that no longer need an answer clear themselves: a healed injury, yesterday's deadline, anything two weeks old.
  for (const it of save.inbox) {
    if (it.done) continue;
    if (save.day - it.d > 14 && it.k !== "offer") it.done = 1;
    else if (it.k === "deadline" && save.day > DAY.deadline) it.done = 1;
    else if (it.k === "injury" && it.ref && !save.players.find((p) => p.id === it.ref)?.inj) it.done = 1;
    else if (it.k === "offer" && it.ref && !save.offers.some((o) => String(o.id) === it.ref)) it.done = 1;
  }
  if (save.day === DAY.guarantee - 3) {
    const mine = save.players.filter((p) => p.t === save.team && p.c?.ng?.includes(save.season - p.c.s));
    if (mine.length) pushInbox(save, { k: "contract", t: "Contracts become guaranteed in three days", x: `${mine.map((p) => p.n).join(", ")}: waive before January 10 and the rest of this season's salary comes off your books.` });
  }
  if (save.day === DAY.deadline - 1) pushInbox(save, { k: "deadline", t: "Tomorrow is trade deadline day", x: "Last chance to make a trade this season. Offers on your desk run out when the day ends." });
}
