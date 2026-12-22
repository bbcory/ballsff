/**
 * Rebuild NHL — moving the calendar. Pure.
 *
 * advanceDay is one day of the league: waivers settle, computer teams tidy their rosters,
 * the day's games are played and booked, injuries heal, the cap is charged, and the season
 * rolls into the playoffs and then the offseason when it's time.
 */
import { makeClass, scoutWeek } from "./draft";
import { note, pushNews } from "./news";
import { beginOffseason, fixCap } from "./offseason";
import type { HPack } from "./pack";
import { leagueNorm } from "./progress";
import { aiTrades, type TradeRecord } from "./trade";
import { aiUpkeep, chargeDay, dailyBooks, settleWaivers } from "./office";
import { setGoal } from "./owner";
import { fillLetters, leadership, moodTarget, room } from "./people";
import { SEASON_DAYS } from "./rules";
import { afterPlayoffDay, leagueOrder, newSave, playDay, healDay, regularSeasonDone, standings, startPlayoffs, type GameReport, type HSave, type NewSaveOpts } from "./season";
import type { HTeam } from "./types";

export interface DayReport {
  games: GameReport[];
  /** Trades the computer teams made today. */
  trades: TradeRecord[];
  /** Your game today, when you had one. */
  mine?: GameReport;
  /** The Cup was won today. */
  champ?: number;
  seasonOver?: boolean;
}

/**
 * The league's business before the day's games: waivers settle, computer teams tidy up and trade, scouts
 * go out. Runs once a day: getting behind the bench for tonight's game runs it first (live.ts), and
 * advanceDay then skips it.
 */
export function morning(save: HSave, hooks: DayHooks = {}, report: DayReport = { games: [], trades: [] }) {
  const key = `${save.season}:${save.phase}:${save.day}`;
  if (save.morn === key) return;
  save.morn = key;
  // Waivers from yesterday, worst record first.
  const order = leagueOrder(standings(save)).map((r) => r.t).reverse();
  for (const w of settleWaivers(save, order)) {
    const p = save.players.find((q) => q.id === w.id);
    if (!p) continue;
    if (w.to >= 0) pushNews(save, note(save, "move", `${p.n} is claimed off waivers by the ${(save.teams[w.to] as HTeam).nick} from the ${(save.teams[w.from] as HTeam).nick}.`, w.to, p.id));
    else if (w.from === save.team) pushNews(save, note(save, "move", `${p.n} clears waivers and reports to the AHL.`, w.from, p.id));
  }
  for (let t = 0; t < save.teams.length; t++) {
    if (t === save.team && !hooks.upkeepMine?.(save)) continue;
    // A computer team that has drifted over the cap moves money before it does anything else.
    if (t !== save.team && save.phase === "season" && (save.day + t) % 3 === 0) fixCap(save, t);
    const notes = aiUpkeep(save, t);
    if (t === save.team) for (const text of notes) pushNews(save, note(save, "move", text, t));
  }
  if (save.phase === "season") {
    report.trades.push(...aiTrades(save));
    if (save.day % 7 === 0) scoutWeek(save, save.season, hooks.watch?.(save) ?? []);
  }
}

/** One day. In the offseason this does nothing (offseason.ts moves that calendar). */
export function advanceDay(save: HSave, hooks: DayHooks = {}): DayReport {
  const report: DayReport = { games: [], trades: [] };
  if (save.phase === "offseason") return report;
  morning(save, hooks, report);
  hooks.beforeGames?.(save);
  report.games = playDay(save);
  for (const g of report.games) {
    pushNews(save, g.news.filter((n) => n.tm === save.team || n.t.includes("for the season")));
    if (g.g.h === save.team || g.g.a === save.team) report.mine = g;
  }
  hooks.afterGames?.(save, report);
  healDay(save);
  if (save.phase === "season") chargeDay(save);
  if (save.phase === "playoffs") {
    if (report.games.length && afterPlayoffDay(save)) {
      report.champ = save.po?.champ as number;
      report.seasonOver = true;
      save.day++;
      hooks.seasonOver?.(save);
      beginOffseason(save);
      return report;
    }
  }
  save.day++;
  if (save.phase === "season" && regularSeasonDone(save)) {
    hooks.regularSeasonOver?.(save);
    startPlayoffs(save);
  }
  return report;
}

export interface DayHooks {
  /** Should the routine roster upkeep run for your team today? (Your Assistant GM's roster job.) */
  upkeepMine?: (save: HSave) => boolean;
  beforeGames?: (save: HSave) => void;
  afterGames?: (save: HSave, report: DayReport) => void;
  regularSeasonOver?: (save: HSave) => void;
  seasonOver?: (save: HSave) => void;
  /** Draft prospects your scouts are watching closely. */
  watch?: (save: HSave) => string[];
}

/** A save that starts mid-season has already been charged for the days gone by: today's books, every day since opening night. */
function chargeSoFar(save: HSave) {
  if (save.day <= 0) return;
  save.lt = save.teams.map(() => 0);
  for (let t = 0; t < save.teams.length; t++) {
    const b = dailyBooks(save, t);
    const total = b.roster + b.buried + b.dead;
    // Real teams are all legal today, so a full payroll is charged at no more than the cap plus injury room.
    const fair = Math.min(total - b.relief, save.cap);
    save.paid[t] = ((fair + b.relief) * save.day) / SEASON_DAYS;
    save.lt[t] = (b.relief * save.day) / SEASON_DAYS;
  }
}

/** A new franchise: the save, this year's draft class and the league's rating baseline. */
export function createFranchise(pack: HPack, opts: NewSaveOpts): HSave {
  const save = newSave(pack, opts);
  save.norm = leagueNorm(save.players);
  makeClass(save, save.season, pack.prospects);
  const st = room(save);
  const real = pack.letters?.[save.teams[save.team]?.ab ?? ""];
  if (real) {
    const here = (id: string) => save.players.find((p) => p.id === id && p.t === save.team);
    if (here(real.c)) st.c = real.c;
    st.a = real.a.map(here).filter((p): p is NonNullable<typeof p> => !!p).sort((a, b) => leadership(b) - leadership(a)).slice(0, 2).map((p) => p.id);
    // A team with no captain today: its first alternate wears the C for you until you decide.
    if (!st.c) st.c = st.a.shift() ?? "";
  }
  fillLetters(save);
  setGoal(save);
  chargeSoFar(save);
  // Everyone has lived through the season so far, so the room starts with an opinion.
  for (const p of save.players) if (p.t === save.team && p.st !== "out") p.mo = Math.round(60 + (moodTarget(save, p) - 60) * 0.7);
  return save;
}
