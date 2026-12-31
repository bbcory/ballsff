/**
 * Rebuild NBA — the offseason, one step at a time and one way only:
 * season review → lottery night → the draft → options and extensions → free agency →
 * Summer League → training camp → opening night. advanceOffseason() does the league's
 * work for the step being left; blocker() says what the user still has to do first.
 */
import { whole } from "../portions";
import { eachSeat } from "./seats";
import { makeRng, mixSeed } from "../../games/rng";
import { HOF_BAR, legacy } from "./awards";
import { levels, nextCap, ROSTER_MAX, ROSTER_MIN, TWO_WAY_SLOTS } from "./cba";
import { progressAll } from "./dev";
import { buildOrder, closeDraft, draftDone, genClass, lotteryPool, prospects, runLottery, simDraft, summerLeague } from "./draft";
import { ageIn, makeSchedule, setModes, wantFor } from "./league";
import { settleSheets, aiExtensions, aiOptions, applyOption, expireContracts, faDay, optionCalls, spendToFloor } from "./market";
import { aiUpkeep, payroll } from "./office";
import { aiCapFix } from "./trade";
import { offseasonPeople, seasonStartPeople } from "./people";
import { handsOff, byId, pushNews, rosterOf, type NbaSave, type OffState } from "./save";
import { seasonSetup } from "./extras";
import { storyRetired, storyYear } from "./story";
import { castVote, expansionDue, finishExpansion } from "./votes";
import { addStat, clamp, zeroStat, type NPlayer, type NYear } from "./types";

export const OFF_STEPS: OffState["step"][] = ["recap", "lottery", "draft", "options", "fa", "summer", "camp"];
export const STEP_NAME: Record<OffState["step"], string> = { recap: "Season review", lottery: "Lottery night", draft: "The draft", options: "Options and extensions", fa: "Free agency", summer: "Summer League", camp: "Training camp" };
export const STEP_NOTE: Record<OffState["step"], string> = {
  recap: "How the season went and who won what.",
  lottery: "The draft order is drawn. Also tonight: who's retiring.",
  draft: "Two rounds. Trade picks, make your selections.",
  options: "Pick up or decline options, make qualifying offers, extend your own players before they hit the market.",
  fa: "The league year turns over. One day of talking, then the signings start.",
  summer: "Your rookies and young players get a week of games.",
  camp: "Who got better over the summer. Cut down to 15 and set your rotation.",
};
export const FA_DAYS = 10;

/** The key under which a user's option decision is kept until the step ends. */
export const optKey = (id: string, kind: string, season: number) => `opt:${id}:${kind}:${season}`;

/** What stops the user from moving on, or null. */
export function blocker(save: NbaSave): string | null {
  const off = save.off;
  if (!off) return null;
  if (off.step === "recap" && save.job.fired) return "You need a new job first. Pick one of the teams that called.";
  if (off.step === "draft" && !draftDone(save)) return "The draft isn't finished.";
  if (off.step === "options" && expansionDue(save)) return "The expansion draft comes first.";
  if (off.step === "fa" && off.sheets?.length) return "Answer the offer sheet for your restricted free agent first.";
  if (off.step === "camp") {
    const std = rosterOf(save, save.team).filter((p) => p.r !== "tw").length;
    const tw = rosterOf(save, save.team).filter((p) => p.r === "tw").length;
    if (std > ROSTER_MAX) return `You have ${std} players on standard deals. Waive or trade ${std - ROSTER_MAX} to get to ${ROSTER_MAX}.`;
    if (tw > TWO_WAY_SLOTS) return `You have ${tw} two-way players. The limit is ${TWO_WAY_SLOTS}.`;
    if (std < ROSTER_MIN && !save.assist.roster) return `You need at least ${ROSTER_MIN} players. Sign ${ROSTER_MIN - std} more (minimum deals always work).`;
  }
  return null;
}

/** Who hangs it up this summer. */
function retirements(save: NbaSave) {
  const rng = makeRng(mixSeed(save.seed, `retire:${save.season}`));
  const out: NonNullable<OffState["ret"]> = [];
  for (const p of save.players) {
    if (p.t <= -2 || p.id === save.hold) continue;
    let chance = 0;
    if (p.age >= 40) chance = 0.8;
    else if (p.age >= 38) chance = p.ovr >= 80 ? 0.3 : 0.65;
    else if (p.age >= 36) chance = p.ovr >= 78 ? 0.08 : p.ovr >= 72 ? 0.3 : 0.6;
    else if (p.age >= 34) chance = p.ovr >= 74 ? 0 : p.ovr >= 68 ? 0.18 : 0.5;
    else if (p.age >= 31 && p.t === -1 && p.ovr < 66) chance = 0.5;
    // Under contract for next season and still useful: he plays it out.
    if (p.t >= 0 && p.c && p.c.s + p.c.y.length - 1 > save.season && p.ovr >= 72) chance *= 0.25;
    if (rng.next() >= chance) continue;
    const total = addStat({ ...p.cs }, p.s);
    if (p.t >= 0 || total.gp >= 300) out.push({ n: p.n, id: p.id, t: p.t, age: p.age, ovr: p.ovr });
    const pts = legacy(p, total);
    if (total.gp >= 400 || (p.hon?.length ?? 0) > 0) {
      const rec: NbaSave["ret"][number] = { id: p.id, n: p.n, cs: total };
      if (p.hon?.length) rec.hon = p.hon;
      save.ret.push(rec);
    }
    if (pts >= HOF_BAR) {
      save.hof.push({ id: p.id, n: p.n, s: save.season, pts: total.pts, hon: p.hon?.length ?? 0, t: p.t });
      pushNews(save, { k: "league", t: `${p.n} retires as a future Hall of Famer`, x: `${total.pts.toLocaleString()} points over ${p.exp + 1} seasons.`, ...(p.t >= 0 ? { tm: p.t } : {}), p: p.id });
    } else if (p.ovr >= 76 || p.t === save.team) {
      pushNews(save, { k: "league", t: `${p.n} retires at ${p.age}`, ...(p.t >= 0 ? { tm: p.t } : {}) });
    }
    if (p.t >= 0 && p.c) {
      // A retiring player's remaining salary comes off the books.
      delete p.c;
    }
    p.t = -3;
    delete p.r;
  }
  if (save.ret.length > 400) save.ret.splice(0, save.ret.length - 400);
  save.off!.ret = out.sort((a, b) => b.ovr - a.ovr).slice(0, 24);
}

/** The league year turns over: stats into the books, a new cap, everyone a year older, expired deals to the market, the summer's growth. */
export function rollYear(save: NbaSave) {
  const old = save.season;
  const lv = levels(save.cap);
  const rng = makeRng(mixSeed(save.seed, `year:${old}`));
  save.teams.forEach((_, t) => {
    const fo = save.fo[t]!;
    const pay = payroll(save, t, old);
    if (pay > lv.tax) fo.taxed.push(old);
    // Finishing over the second apron freezes the first-round pick seven drafts out.
    if (pay > lv.apron2) {
      const pk = save.picks.find((p) => p.y === old + 7 && p.r === 1 && p.o === t && p.t === t);
      if (pk) pk.fz = 1;
    }
    fo.hard = 0;
    fo.mle = 0;
    delete fo.mleKind;
    fo.dead = fo.dead.filter((d) => d.s + d.y.length - 1 > old);
    fo.coach.yrs++;
    fo.coach.left = Math.max(0, fo.coach.left - 1);
    fo.coach.age++;
    fo.last = -9;
  });
  for (const p of save.players) {
    if (p.t <= -2 && p.t !== -3) continue;
    if (p.s.gp > 0) {
      const s = p.s;
      const ab = p.t >= 0 ? save.teams[p.t]!.ab : "–";
      const line: NYear = [old, ab, s.gp, Math.round(s.min), s.pts, s.orb + s.drb, s.ast, s.stl, s.blk, s.fgm, s.fga, s.tpm, s.tpa, s.ftm, s.fta];
      (p.yrs ??= []).unshift(line);
      addStat(p.cs, s);
      p.cs.min = Math.round(p.cs.min);
    }
  }
  save.season = old + 1;
  save.cap = nextCap(save.cap, rng.next());
  // Growth and aging are judged on the season just played, so they run before the stat lines are cleared.
  for (const p of save.players) if (p.t > -2) p.age = ageIn(p.bd, save.season);
  progressAll(save);
  for (const p of save.players) {
    if (p.t === -3) continue;
    if (p.t === -2) continue;
    p.s = zeroStat();
    delete p.ps;
    delete p.twg;
    delete p.hot;
    p.fat = 0;
    if (p.inj) {
      if (p.inj.d >= 999) p.inj = { t: p.inj.t, d: 25 + rng.int(70) };
      else delete p.inj;
    }
    const rookie = p.dr?.[0] === old;
    if (p.t >= 0) {
      if (!rookie) {
        p.exp++;
        p.bird = Math.min(3, p.bird + 1);
      }
    }
    p.want = wantFor(p.ovr);
    if (p.r === "gl") p.r = "nba";
  }
  expireContracts(save);
  // A new year of picks comes into view; the class for the next draft arrives.
  for (let t = 0; t < save.teams.length; t++) for (const r of [1, 2] as const) if (!save.picks.some((p) => p.y === save.season + 7 && p.r === r && p.o === t && !p.sw)) save.picks.push({ y: save.season + 7, r, o: t, t });
  if (!prospects(save, save.season).length) genClass(save, save.season);
  // Players stashed overseas: about half come over each summer.
  for (const p of save.players) {
    if (p.t !== -3 || p.stash === undefined) continue;
    if (p.stash === save.team || rng.next() < 0.55) {
      const t = p.stash;
      delete p.stash;
      p.t = -1;
      p.own = t;
      if (t === save.team) pushNews(save, { k: "team", t: `${p.n} is ready to come over from ${p.col}`, x: "You hold his rights. Find him in free agency if you want him.", tm: t, p: p.id });
    }
  }
}

/** Opening night: cut the pool down, build the schedule, reset the season. */
export function startSeason(save: NbaSave) {
  // Retired players and the far end of the free-agent pool leave the save (box scores from last season go too).
  save.box = {};
  const fa = save.players.filter((p) => p.t === -1).sort((a, b) => b.ovr + (b.pot - b.ovr) * 0.3 - (a.ovr + (a.pot - a.ovr) * 0.3));
  const drop = new Set(fa.slice(150).filter((p) => p.id !== save.hold).map((p) => p.id));
  save.players = save.players.filter((p) => !(p.t === -3 && p.stash === undefined) && !drop.has(p.id));
  for (const fo of save.fo) {
    if (fo.plan) {
      const ids = new Set(save.players.map((p) => p.id));
      fo.plan.ids = fo.plan.ids.filter((id) => ids.has(id));
    }
  }
  seasonSetup(save);
  if (!save.games.length || save.games.every((g) => g.hs !== undefined)) save.games = makeSchedule(save, save.season, 82, [], save.nid);
  save.nid += save.games.length + 10;
  delete save.po;
  delete save.aw;
  delete save.off;
  save.phase = "reg";
  save.day = Math.min(...save.games.map((g) => g.d));
  setModes(save);
  const desk = (s: NbaSave) => {
    s.offers = [];
    s.inbox = [];
    s.scout = Math.max(s.scout, 12);
    seasonStartPeople(s);
  };
  desk(save);
  eachSeat(save, desk);
  storyYear(save);
  pushNews(save, { k: "league", t: `The ${save.season - 1}-${String(save.season % 100).padStart(2, "0")} season starts tonight` });
}

/** Move the offseason on one step. `auto` also makes the user's own choices the way a computer team would. */
export function advanceOffseason(save: NbaSave, opts: { auto?: boolean } = {}): string | null {
  return whole(offseasonSteps(save, opts));
}

/** The same step with a stop after each day of free agency, for a screen that has to go on painting. */
export function* offseasonSteps(save: NbaSave, opts: { auto?: boolean } = {}): Generator<void, string | null> {
  const off = save.off;
  if (!off) return null;
  const auto = !!opts.auto;
  // A friends league moves when the commissioner says so; whatever a GM left undone is done for him.
  if (!auto && !save.league) {
    const b = blocker(save);
    if (b) return b;
  }
  switch (off.step) {
    case "recap": {
      retirements(save);
      if (save.story && byId(save, save.story.id)?.t === -3 && byId(save, save.story.id)?.stash === undefined) storyRetired(save);
      if (save.lg.pending) castVote(save, null);
      offseasonPeople(save);
      const look = (s: NbaSave) => {
        for (const p of prospects(s)) p.pr!.kn = clamp(p.pr!.kn + 12, 0, 100);
      };
      look(save);
      eachSeat(save, look);
      const pool = lotteryPool(save);
      const lot = runLottery(save);
      const slots = buildOrder(save, lot);
      off.slots = slots.map((s) => (s.note && !s.note.startsWith("From ") ? [s.r, s.k, s.o, s.note] : [s.r, s.k, s.o]));
      off.lottery = pool.map((x) => ({ t: x.t, odds: x.odds, pick: lot.indexOf(x.t) + 1, before: x.before }));
      off.picks = [];
      off.step = "lottery";
      const first = save.teams[lot[0]!]!;
      pushNews(save, { k: "draft", t: `${first.n} win the lottery`, x: `They pick first in the ${save.season} draft.`, tm: lot[0]! });
      return null;
    }
    case "lottery":
      off.step = "draft";
      if (auto) simDraft(save, { toEnd: true });
      return null;
    case "draft": {
      if (!draftDone(save)) simDraft(save, { toEnd: true });
      closeDraft(save);
      save.teams.forEach((_, t) => {
        aiOptions(save, t);
        aiExtensions(save, t);
      });
      off.step = "options";
      return null;
    }
    case "options": {
      if (expansionDue(save)) finishExpansion(save);
      // Anything the user didn't decide goes the way the front office leans.
      const decide = (s: NbaSave) => {
        for (const call of optionCalls(s, s.team)) {
          if (call.kind === "player") continue;
          const key = optKey(call.p.id, call.kind, call.season);
          const said = s.off!.seen?.[key];
          const no = s.off!.seen?.[`${key}:no`];
          applyOption(s, call, said ? true : no ? false : call.lean);
        }
        if (auto || s.assist.resign) aiExtensions(s, s.team);
        s.off!.offers = [];
        delete s.off!.seen;
      };
      decide(save);
      eachSeat(save, decide);
      rollYear(save);
      off.faDay = 0;
      off.step = "fa";
      pushNews(save, { k: "league", t: "Free agency opens", x: "Teams can talk today. Signings start tomorrow." });
      return null;
    }
    case "fa": {
      while ((off.faDay ?? 0) <= FA_DAYS) {
        faDay(save);
        if (auto) settleSheets(save, true);
        // Somebody signed his restricted free agent: only he can say whether to match it, so the days stop here.
        else if (!save.league && off.sheets?.length) return `${byId(save, off.sheets[0]!.id)?.n ?? "Your free agent"} signed an offer sheet. Match it or let him go, then move on.`;
        yield;
      }
      settleSheets(save, auto);
      delete off.sheets;
      save.teams.forEach((_, t) => aiCapFix(save, t));
      spendToFloor(save);
      save.teams.forEach((_, t) => {
        if (auto || !handsOff(save, t, "roster")) aiUpkeep(save, t);
      });
      summerLeague(save);
      eachSeat(save, summerLeague);
      off.step = "summer";
      return null;
    }
    case "summer":
      off.step = "camp";
      // Computer teams get down to fifteen.
      save.teams.forEach((_, t) => {
        if (auto || !handsOff(save, t, "roster")) trimRoster(save, t);
      });
      return null;
    case "camp":
      if (auto || save.assist.roster || save.league) trimRoster(save, save.team);
      eachSeat(save, (s) => trimRoster(s, s.team));
      startSeason(save);
      return null;
  }
}

/** Get a team to a legal opening-night roster: 14–15 standard deals, at most three two-ways. */
function trimRoster(save: NbaSave, t: number) {
  const prev = save.phase;
  // The same upkeep the season uses, judged against the in-season limit.
  save.phase = "reg";
  const day = save.day;
  save.day = 0;
  const was = save.assist.roster;
  if (t === save.team) save.assist.roster = true;
  // A few passes: a team nobody looked after all summer can be a long way short.
  for (let i = 0; i < 4; i++) {
    aiUpkeep(save, t);
    const n = rosterOf(save, t).filter((p) => p.r !== "tw").length;
    if (n >= ROSTER_MIN && n <= ROSTER_MAX) break;
  }
  if (t === save.team) save.assist.roster = was;
  save.phase = prev;
  save.day = day;
}

/** Sim the whole offseason on autopilot (for tests and for "sim to next season"). */
export function simOffseason(save: NbaSave) {
  let guard = 0;
  while (save.phase === "off" && guard++ < 20) advanceOffseason(save, { auto: true });
}

export function newPlayers(save: NbaSave): NPlayer[] {
  return save.players.filter((p) => p.t === save.team && p.dr?.[0] === save.season - (save.off && ["fa", "summer", "camp"].includes(save.off.step) ? 1 : 0));
}
