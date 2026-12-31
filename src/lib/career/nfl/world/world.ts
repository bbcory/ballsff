/**
 * Career · Football world — the WorldKit: high school, college, the draft and the pro career behind the
 * functions the shared screens call (docs/career/CONTRACT.md). Every function is pure and seeded: the
 * world is copied, changed and handed back, and the same world plus the same action gives the same result.
 */
import { newBumps } from "@/lib/injuries-more";
import { newHard, rosterOn } from "../../hard-truths";
import { newSchools } from "../../school-life";
import { afterGame, arrive } from "./school-nights";
import { many } from "@/lib/many";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { decidedGame, jobOpen, MOP_UP, winJobNew } from "./win-job";
import { fairNight } from "../../fair";
import type { RebuildPack } from "@/lib/rebuild/pack";
import { STARTERS } from "@/lib/rebuild/positions";
import type { Pos } from "@/lib/rebuild/types";
import { bookRows, footballStats } from "../../box";
import type { CareerPlayer, DraftPick, DraftView, Fact, FootballPos, GameAsk, GameMode, GameResult, MateLine, Now, Person, SeasonLine, SeasonView, Step, Todo, WorldKit } from "../../contract";
import { ORIGINS as CONTRACT_ORIGINS } from "../../contract";
import { hofVote as sharedHofVote, legacyOf } from "../../math";
import { numberFact } from "../../number-choice";
import { COLLEGE_AWARDS, STARTERS_AT, canDeclare, confOf, closeSeason, collegeCast, collegePlayed, collegeTodos, collegeWithout, collegeYear, isStarter, mustLeave, placeOf, portalOffers, seasonScore, shareAt, tagOf, portalPromiseOn, transferRoom } from "./college";
import { drillById, drillReward } from "./drills";
import { climbPick, draftFacts, draftGrade, draftViewOf, enterClass, gradeParts, pickFromGrade, runDraft } from "./draft";
import { FOOTBALL_GEAR } from "./gear";
import { COLLEGE_SCENES } from "./scenes-college";
import { HS_SCENES } from "./scenes-hs";
import { PRO_SCENES } from "./scenes-pro";
import { dropGuy, guysAfterDraft, guysAfterGame, linkOf, guysCollegeSeason, guysEnterClass, guysOnTransfer, guysToCollege, guysView, pitchAct, pitchTodo, seatGuys, starGuy } from "./guys";
import { courtNews, moreGames, nightDone, ORIGINS, createHs, doVisit, hsCast, hsTodos, originOf, campSeen, refreshInterest, boardOf, starsAfter, starsShown, START_GAP } from "./hs";
import { growth } from "../engine/growth";
import { fansFor, nameAfterCollege, nameLine, nameOf, nightOf, offersNew, OPEN, PROSPECT, starsFrom, starsOver, type Night } from "../../prospect";
import { confTable, top25, schoolStrengths } from "./league";
import { mock, newPre, preAct, preTodos, showcaseGame } from "./predraft";
import { numberChoice, endSeason, faOffers, lateDeal, lateList, lateNow, smallDeal, finishOffseason, firstDraft, lastOne, leagueMe, makeLeague, proAsk, proPlace, proPlayed, proTodos, proYear, resignOffer, lastCall, signMe, stepWeek, syncMe, tradeMe, trimLeague, votedOn, waitOffers } from "./pro";
import { talking, talkMin, talkOf } from "./talks";
import { capScale } from "@/lib/rebuild/contracts";
import { talk, type Act } from "../../talks";
import { SEASON_OVER } from "@/lib/rebuild/season";
import { yearsLeft } from "@/lib/rebuild/contracts";
import { makeRoster, meId, overallNow } from "./roster";
import { WEEK_CHOICES, addGame, applyChoice, avgGrade, castName, personOf, record, seasonLine, setPerson, squadOf, turn } from "./run";
import { fitAsk, fitNumbers } from "./nums";
import { seatRoom } from "../tale/room";
import { cast } from "../../tale/cast";
import { FRIEND, beginFriend, readGame, seatAcross, seatHs } from "../tale/friend";
import type { Names } from "../tale/names";
import { CONFERENCES, school } from "./schools";
import { quickScore, simCareerGame } from "./sim";
import { WORLD_VERSION, type ColState, type HsState, type NflWorld, type PreState, type ProState, type SchedGame } from "./state";
import { clamp, ord, rngFor } from "./util";

/** Training points every offseason (the engine's career check assumes six). */
export const OFFSEASON_POINTS = 6;

const STARTERS_PRO = { QB: 1, RB: 1, WR: 3, TE: 1, EDGE: 2, LB: 2, CB: 3, S: 2 };

// ---------------------------------------------------------------- the league pack

let pack: RebuildPack | null = null;
/** The Rebuild league data. index.ts loads it; the world needs it only when he declares for the draft. */
export const setPack = (p: RebuildPack | null) => {
  pack = p;
};
export const hasPack = () => !!pack;

// ---------------------------------------------------------------- helpers

const copy = (w: NflWorld): NflWorld => structuredClone(w);
const step = (w: NflWorld, facts: Fact[], notes: string[], player?: Step<NflWorld>["player"]): Step<NflWorld> => ({ world: w, facts, ...(notes.length ? { notes } : {}), ...(player && Object.keys(player).length ? { player } : {}) });

/** A feat that raises a ceiling (PLAN.md breakthroughs): a national award, a title, a record, All-Pro. */
const FEATS = new Set(["award", "allamerican", "title", "record", "allpro", "mvp"]);
const breaksIn = (facts: Fact[]) => facts.filter((f) => FEATS.has(f.k) && !(f.k === "allamerican" && f.v !== 1)).length;

function teamOf(w: NflWorld): { name: string; ab: string; c: string; c2: string } | null {
  if (w.stage === "hs" && w.hs) return w.hs.team;
  if (w.stage === "college" && w.col) return tagOf(school(w.col.ab));
  if ((w.stage === "pro" || w.stage === "retired") && w.pro) {
    const me = w.pro.league.players.find((x) => x.id.startsWith("me-"));
    const t = me ? w.pro.league.teams[me.t] : undefined;
    return t ? { name: t.n, ab: t.ab, c: t.c, c2: t.c2 } : null;
  }
  if (w.stage === "predraft" && w.col) return tagOf(school(w.col.ab));
  return null;
}

// ---------------------------------------------------------------- create

export function createWorld(input: { player: CareerPlayer; seed: number; year: number }): NflWorld {
  const { player: p, seed, year } = input;
  const o = originOf(p.origin === OPEN && !p.climb ? "" : p.origin);
  const w: NflWorld = { v: WORLD_VERSION, seed: seed >>> 0, start: year, year, stage: "hs", origin: o.id, n: 0, followers: o.fans, hist: [], cast: [], mocks: [], own: true, ...(arcadeOn() ? { apart: true as const } : {}), ...(newSchools() ? { schools: true as const } : {}), ...(newHard() ? { hard: true as const } : {}), ...(newBumps() ? { bumps: true as const } : {}), ...(p.climb ? { short: true as const } : {}), ...(p.sight ? { sight: true as const } : {}) };
  w.hs = createHs(w, p);
  // The parent, the friend, the writer and the talk-show voice are the story's own cast; the world names the
  // people it runs: coaches, the rival on his depth chart, the agent, the general manager and owner, a veteran.
  hsCast(w, w.hs);
  return w;
}

// ---------------------------------------------------------------- now

export function nowOf(w: NflWorld, p: CareerPlayer): Now {
  let todos: Todo[] = [];
  let when = "";
  if (w.stage === "hs" && w.hs) {
    todos = hsTodos(w);
    const i = w.hs.run.games.findIndex((g) => !g.res);
    when = i >= 0 ? (w.hs.run.games[i]?.when ?? "") : w.hs.signed ? "Summer" : "Signing day";
  } else if (w.stage === "college" && w.col) {
    todos = collegeTodos(w, p);
    const g = w.col.run.games.find((x) => !x.res);
    when = w.col.phase === "offseason" ? "Offseason" : w.col.phase === "awards" ? "Awards" : g?.when ?? "Post-season";
  } else if (w.stage === "predraft" && w.pre) {
    todos = w.pro ? preTodos(w, p) : [{ id: "pre:league", kind: "advance", title: "Getting the draft ready", note: hasPack() ? "Set up the league and its draft class." : "The league data is still loading. Try again in a moment." }];
    when = "Draft season";
  } else if (w.stage === "pro" && w.pro) {
    todos = proTodos(w, p);
    const s = w.pro.league;
    when = w.pro.phase === "decide" ? "Offseason" : s.week >= 23 ? "Season over" : s.week >= 19 ? "Playoffs" : `Week ${s.week}`;
  } else if (w.stage === "retired") {
    when = "Retired";
  }
  const pitch = w.stage === "hs" || w.stage === "college" ? pitchTodo(w) : null;
  if (pitch) todos = [pitch, ...todos];
  return { stage: w.stage, season: (w.stage === "pro" || w.stage === "retired") && w.pro ? proYear(w.pro) : w.year, when, team: teamOf(w), todos };
}

// ---------------------------------------------------------------- act

export function actOn(w0: NflWorld, p: CareerPlayer, todo: string, input?: { option?: string; score?: number; show?: boolean }): Step<NflWorld> {
  const w = copy(w0);
  w.n++;
  const facts: Fact[] = [];
  const notes: string[] = [];
  const player: NonNullable<Step<NflWorld>["player"]> = {};
  const opt = input?.option;

  if (todo === "skip") return skipAhead(w, p, opt ?? "week");

  // His guys: star one, let one go, ask one to come along.
  if (todo.startsWith("guy:")) {
    if (todo === "guy:star") starGuy(w, p, opt, notes);
    else if (todo === "guy:drop") dropGuy(w, opt);
    else if (todo === "guy:pitch") pitchAct(w, opt, notes);
    return { world: w, facts, notes };
  }

  // The weekly choice at every level.
  const weekly = /^(hs|c|p):choice:(.+)$/.exec(todo);
  if (weekly) {
    const level = weekly[1] === "hs" ? "hs" : weekly[1] === "c" ? "college" : "pro";
    const def = WEEK_CHOICES[level].find((c) => c.id === opt) ?? WEEK_CHOICES[level][0];
    if (def && !(def.minFans && w.followers < def.minFans)) {
      const coaches: { hc?: { trust: number }; pos?: { trust: number } } = {};
      if (level === "hs" && w.hs) coaches.hc = w.hs.coach;
      if (level === "college" && w.col) {
        coaches.hc = w.col.coach;
        coaches.pos = w.col.pos;
      }
      const r = applyChoice(w, def, coaches, p);
      facts.push(...r.facts);
      Object.assign(player, r.player);
      notes.push(r.note);
      if (level === "hs" && w.hs) {
        w.hs.run.chose.push(Number(weekly[2]));
        if (def.id === "camp" && input?.show) notes[notes.length - 1] = campSeen(w, w.hs, p, facts) ?? r.note;
        else if (def.id === "camp") refreshInterest(w, w.hs, p, facts, Object.fromEntries(w.hs.offers.slice(0, 0).map((x) => [x, 0])));
      } else if (level === "college" && w.col) w.col.run.chose.push(Number(weekly[2]));
      else if (level === "pro" && w.pro) {
        w.pro.chose.push(weekly[2] as string);
        if (def.id === "film" || def.id === "community") {
          const me = leagueMe(w.pro.league, p);
          if (me) me.tr = clamp((me.tr ?? 60) + (def.hc ?? 0) * 2, 0, 100);
        }
      }
      // (What a coach thinks of him is written on his people after a game; said now, it has to be true now.)
      if (input?.show && level === "hs" && w.hs) hsCast(w, w.hs);
      else if (input?.show && level === "college" && w.col) collegeCast(w);
    }
    return step(w, facts, notes, player);
  }

  // The weekly practice drill (college and pro): training points and the position coach's trust.
  const drill = /^(c|p):drill:(.+):([a-z-]+)$/.exec(todo);
  if (drill) {
    const score = clamp(Math.round(input?.score ?? 50), 0, 100);
    const r = drillReward(score);
    const def = drillById(drill[3] as string);
    if (r.points) player.points = r.points;
    if (drill[1] === "c" && w.col) {
      w.col.pos.trust = clamp(w.col.pos.trust + r.trust, 0, 100);
      (w.col.run.drilled ??= []).push(Number(drill[2]));
    } else if (drill[1] === "p" && w.pro) {
      (w.pro.drilled ??= []).push(drill[2] as string);
      const me = leagueMe(w.pro.league, p);
      if (me) me.tr = clamp((me.tr ?? 60) + r.trust, 0, 100);
    }
    if (input?.show && w.stage === "college" && w.col) collegeCast(w);
    notes.push(`${def?.name ?? "Practice"}: ${score}. ${r.points ? `${r.points} training point${r.points === 1 ? "" : "s"}.` : turn(w, "drill-none", ["Nothing earned this time.", "Not enough for a training point.", "Short of a point today.", "No point for that one."])}`);
    if (score >= 90) facts.push({ k: "drill.best", v: drill[3] as string, t: `Best rep of the day in ${def?.name ?? "practice"}` });
    return step(w, facts, notes, player);
  }

  switch (w.stage) {
    case "hs":
      actHs(w, p, todo, opt, facts, notes, player);
      break;
    case "college":
      actCollege(w, p, todo, opt, facts, notes, player);
      break;
    case "predraft":
      actPre(w, p, todo, opt, facts, notes, player, input?.score);
      break;
    case "pro":
      actPro(w, p, todo, opt, facts, notes, player);
      break;
    default:
      break;
  }
  logForHof(w, facts);
  const b = breaksIn(facts);
  if (b) player.breaks = b;
  return step(w, facts, notes, player);
}

/** The pro honors the Hall of Fame vote counts. College awards don't count. */
function logForHof(w: NflWorld, facts: Fact[]) {
  (w.factLog ??= []).push(...facts.filter((f) => HOF_KEYS.has(f.k)).map((f) => (f.v == null ? { k: f.k } : { k: f.k, v: f.v })));
}

/** What the shared legacy score counts (math.ts legacyOf): pro honors, records, milestones and a little college. */
const HOF_KEYS = new Set(["mvp", "allpro", "allstar", "award", "title", "record", "milestone", "allamerican"]);

function actHs(w: NflWorld, p: CareerPlayer, todo: string, opt: string | undefined, facts: Fact[], notes: string[], player: NonNullable<Step<NflWorld>["player"]>) {
  const hs = w.hs as HsState;
  if (todo === "hs:visit" && opt && hs.offers.includes(opt) && !hs.visits.includes(opt)) notes.push(...doVisit(w, hs, p, opt, facts));
  else if (todo === "hs:top3" && opt && hs.offers.includes(opt)) {
    hs.top3 = [...(hs.top3 ?? []), opt].slice(0, 3);
    if (hs.top3.length === Math.min(3, hs.offers.length)) facts.push({ k: "top3", v: hs.top3.join(","), t: `Top three: ${hs.top3.map((ab) => school(ab).name).join(", ")}` });
  } else if ((todo === "hs:sign" || todo === "hs:walkon") && opt) {
    hs.signed = opt;
    // His guys can be asked to come along, each once.
    if ((w.guys ?? []).some((g) => !g.done && g.kind === "mate")) w.pitch = opt;
    facts.push({ k: "commit", v: opt, t: `Signed with ${school(opt).name}` });
    if (arcadeOn()) w.came = { stars: hs.stars, offers: hs.offers.length, pulled: [...(hs.pulled ?? [])], ab: opt, walkon: todo === "hs:walkon", ...(winJobNew() ? { job: true } : {}) };
    if (todo === "hs:walkon") facts.push({ k: "walkon", v: opt, t: `Walked on at ${school(opt).name}` });
  } else if (todo === "hs:campus" && hs.signed) {
    // Freshman year.
    const ab = hs.signed;
    const year = w.start + 1;
    w.year = year;
    w.stage = "college";
    // A promise is checked against the room on the day he arrives: it holds only if it was true then.
    const promised = !!hs.promise[ab];
    const col = collegeYear(w, p, ab, year, undefined, promised);
    if (col.camp) notes.push(col.camp);
    guysToCollege(w, col, notes);
    seatGuys(w, p, col);
    if (promised) col.promise = { what: hs.promise[ab] as string, by: 6 };
    const o = originOf(w.origin);
    col.coach.trust = clamp(col.coach.trust + (o.trust - 60) / 2, 0, 100);
    w.col = col;
    // The high school season goes into the book.
    w.hist.push(seasonLine("hs", hs.run, hs.team, `${record(hs.run).s} senior year`, [], overallNow(p)));
    const squad = squadOf("hs", hs.run, hs.team, meId(p), (id) => (id === meId(p) ? { year: "SR", ovr: overallNow(p) } : { year: "SR" }));
    if (squad) (w.squads ??= []).push(squad);
    collegeCast(w);
    facts.push({ k: "stage", v: "college", t: `Freshman at ${school(ab).name}` });
    arrive(w, ab, col, notes);
    facts.push({ k: "depth", v: placeOf(col, p), t: `${ord(placeOf(col, p))} on the depth chart` });
    notes.push(isStarter(col, p) ? "You're starting from day one." : promised ? `You're ${ord(placeOf(col, p))} on the depth chart, right behind the starter${(STARTERS_AT[p.pos] ?? 1) > 1 ? "s" : ""}, as they told you. Win the job.` : `You're ${ord(placeOf(col, p))} on the depth chart. Nobody is holding a spot for you here. Win one.`);
    player.age = p.age + 1;
    player.points = (player.points ?? 0) + OFFSEASON_POINTS;
    player.wear = Math.max(0, p.wear - 20);
    const extra = originOf(w.origin).points;
    if (extra) player.points = (player.points ?? 0) + extra;
  }
}

function actCollege(w: NflWorld, p: CareerPlayer, todo: string, opt: string | undefined, facts: Fact[], notes: string[], player: NonNullable<Step<NflWorld>["player"]>) {
  const col = w.col as ColState;
  if (todo === "c:redshirt") {
    col.run.chose.push(-1);
    if (opt === "yes") {
      col.redshirt = true;
      facts.push({ k: "redshirt", t: "Redshirted his first year" });
    }
    return;
  }
  if (todo === "c:rs-season") {
    // The whole season goes by without him; he trains.
    for (const g of col.run.games.filter((x) => !x.res)) collegeWithout(w, p, g, facts, notes);
    // Every game after the last regular-season week (post-season the team earns) too.
    let guard = 6;
    while (col.phase === "post" && guard-- > 0) {
      const g = col.run.games.find((x) => !x.res);
      if (!g) break;
      collegeWithout(w, p, g, facts, notes);
    }
    if (col.phase !== "awards" && col.phase !== "offseason") col.phase = "awards";
    player.points = 8;
    notes.push("A year of practice: 8 training points.");
    return;
  }
  if (todo.startsWith("c:hurt:")) {
    const g = col.run.games.find((x) => !x.res);
    if (g) collegeWithout(w, p, g, facts, notes);
    return;
  }
  if (todo === "c:post") {
    if (col.phase === "season") col.phase = "awards";
    return;
  }
  if (todo === "c:awards") {
    const sc = seasonScore(col, p.pos);
    (w.prod ??= []).push({ year: col.run.year, sc: sc || avgGrade(col.run), power: CONFERENCES[confOf(col)].power, gs: col.run.gs });
    closeSeason(w, p, facts, notes);
    player.wear = Math.round(p.wear * 0.5);
    collegeMock(w, p, "End of season");
    // (What the boards say at the end of a season can give him another name: prospect.ts.)
    const next = w.prospect?.id ? nameAfterCollege(w.prospect.id, w.mocks.at(-1)?.pick ?? null, "nfl") : null;
    if (next) {
      w.prospect!.id = player.origin = next.id;
      facts.push({ k: "prospect", v: next.id, t: next.line });
      notes.push(next.line);
    }
    return;
  }
  if (todo === "c:next") {
    if (opt === "declare" && canDeclare(col, w.short)) return declare(w, p, facts, notes, player);
    if (opt === "portal") {
      col.portal = portalOffers(w, p);
      facts.push({ k: "portal.in", t: "Entered the transfer portal" });
      notes.push(col.portal.length ? `${col.portal.length} schools called.` : "Nobody called yet.");
      return;
    }
    return nextCollegeYear(w, p, col.ab, facts, notes, player);
  }
  if (todo === "c:declare") return declare(w, p, facts, notes, player);
  if (todo === "c:portal-pick") {
    if (!opt || opt === "stay") {
      delete col.portal;
      facts.push({ k: "stay", t: `Stayed at ${school(col.ab).name}` });
      return nextCollegeYear(w, p, col.ab, facts, notes, player);
    }
    if (col.portal?.includes(opt)) {
      facts.push({ k: "transfer", v: opt, t: `Transferred to ${school(opt).name}` });
      col.transfers++;
      // (A school with room for him said so: it is held to it the way a recruiting promise is.)
      const promised = portalPromiseOn() && transferRoom(w, p, opt, schoolStrengths(w.seed, col.run.year + 1)[opt] ?? 60);
      return nextCollegeYear(w, p, opt, facts, notes, player, promised);
    }
  }
}

function nextCollegeYear(w: NflWorld, p: CareerPlayer, ab: string, facts: Fact[], notes: string[], player: NonNullable<Step<NflWorld>["player"]>, promised = false) {
  const prev = w.col as ColState;
  const year = prev.run.year + 1;
  guysCollegeSeason(w, prev, notes);
  w.year = year;
  const col = collegeYear(w, p, ab, year, prev, promised);
  if (promised) {
    col.promise = { what: "Promised a real shot to start", by: 6 };
    notes.push("The coach said it again on your first day: you'll get a real shot to start.");
  }
  if (ab !== prev.ab) guysOnTransfer(w, ab);
  seatGuys(w, p, col);
  if (ab !== prev.ab) col.coach.trust = 48;
  w.col = col;
  collegeCast(w);
  if (ab !== prev.ab) arrive(w, ab, col, notes);
  if (ab === prev.ab) facts.push({ k: "stay", t: `Back at ${school(ab).name} for year ${col.years + 1}` });
  if (w.short && ab === prev.ab && prev.played >= 1) notes.push("The whole town knows your name now. The story goes on at the draft.");
  facts.push({ k: "depth", v: placeOf(col, p), t: `${ord(placeOf(col, p))} on the depth chart going into the season` });
  notes.push(isStarter(col, p) ? "You start the season as a starter." : `Camp is over: you're ${ord(placeOf(col, p))} on the chart.`);
  player.age = p.age + 1;
  player.points = (player.points ?? 0) + OFFSEASON_POINTS;
}

/** He declares: the league (and its real draft class) is set up now. */
function declare(w: NflWorld, p: CareerPlayer, facts: Fact[], notes: string[], player: NonNullable<Step<NflWorld>["player"]>) {
  if (w.col) guysCollegeSeason(w, w.col, notes);
  delete w.pitch;
  w.stage = "predraft";
  w.pre = newPre();
  w.pre.showcase = showcaseGame(w);
  w.year = (w.col?.run.year ?? w.year) + 1;
  // (Nobody is drafted before his third year out of high school: a short school plays one season, and the others go by here.)
  const by = w.short && w.tale?.mended && w.col ? Math.max(0, w.start + 4 - w.year) : 0;
  if (by) {
    w.year += by;
    player.age = p.age + by;
    notes.push(`${by === 1 ? "Another season" : "Two more seasons"} at ${school(w.col!.ab).name} went by. You're ${player.age}.`);
  }
  facts.push({ k: "declare", t: by ? "Declared for the draft after his third year of college" : "Declared for the draft" });
  facts.push({ k: "stage", v: "predraft", t: "Draft season" });
  buildLeague(w, p, notes);
}

function buildLeague(w: NflWorld, p: CareerPlayer, notes: string[]) {
  if (w.pro || !pack) {
    if (!pack) notes.push("The league is still loading. Open Career again in a moment.");
    return;
  }
  // His draft is the spring after his last college fall, never before the league's next real draft.
  const draftYear = Math.max(firstDraft(pack), w.year);
  const league = makeLeague(pack, w.seed, draftYear, !!p.blk);
  w.year = league.draft?.y ?? draftYear;
  w.pro = { league, t: -1, seasons: 0, chose: [], filed: [], seen: [], phase: "season", decided: [], starts: {} };
  guysEnterClass(w, league);
  enterClass(w, league, p, w.injuries ?? 0);
  mock(w, league, p, "Declared");
  void notes;
}

function actPre(w: NflWorld, p: CareerPlayer, todo: string, opt: string | undefined, facts: Fact[], notes: string[], player: NonNullable<Step<NflWorld>["player"]>, score?: number) {
  if (todo === "pre:league") return buildLeague(w, p, notes);
  if (!w.pro) return;
  if (todo === "pre:draft") return draftNight(w, p, facts, notes, player);
  preAct(w, p, todo, opt, facts, notes, score);
}

/** The draft itself, then the undrafted market, then the rest of his first offseason. */
function draftNight(w: NflWorld, p: CareerPlayer, facts: Fact[], notes: string[], player: NonNullable<Step<NflWorld>["player"]>) {
  const pro = w.pro as ProState;
  const save = pro.league;
  syncMe(save, p);
  enterClass(w, save, p, w.injuries ?? 0);
  const projected = w.mocks[w.mocks.length - 1]?.pick ?? null;
  guysEnterClass(w, save);
  const res = runDraft(w, save, p, w.seed);
  w.night = res.picks;
  guysAfterDraft(w, save, res.picks, res.team, notes);
  facts.push(...draftFacts(res, save, projected));
  const me = save.players.find((x) => x.id === meId(p));
  if (res.at == null || !me) {
    // Undrafted: he picks from the teams that call.
    const prospect = save.prospects.find((x) => x.id === meId(p));
    if (prospect) {
      save.prospects = save.prospects.filter((x) => x.id !== prospect.id);
      delete prospect.pr;
      prospect.t = -1;
      prospect.st = "fa";
      save.players.push(prospect);
      const calls = faOffers(save, prospect, w.seed).slice(0, 3);
      const t = calls[0]?.t ?? null;
      if (t != null) {
        signMe(save, prospect, t, 3, 0);
        prospect.k = { s: save.season, base: [800, 960, 1100], pro: [0, 0, 0], gtd: [0, 0, 0] };
        facts.push({ k: "team", v: save.teams[t]?.ab ?? "", t: `Signed with the ${save.teams[t]?.n ?? ""} as an undrafted free agent` });
        notes.push(`Undrafted. The ${save.teams[t]?.nick} signed you right after the last pick.`);
      }
    }
  } else {
    notes.push(`Pick ${res.at}, round ${res.round}: the ${save.teams[me.t]?.n}.`);
    facts.push({ k: "contract", v: 4, t: "Signed his rookie deal: four years" });
  }
  w.stage = "pro";
  facts.push({ k: "stage", v: "pro", t: "Turned pro" });
  // Undrafted signings, camp, the cut to 53, the new season.
  finishOffseason(w, p, facts, notes);
  // (The rookie season's veteran and practice squad man, after the cut: they take nobody's place.)
  if (w.tale?.arcade) seatRoom(save, p, w.seed);
  const now = leagueMe(save, p);
  pro.t = now?.t ?? -1;
  const tm = now && now.t >= 0 ? save.teams[now.t] : undefined;
  if (tm) setPerson(w.cast, { role: "gm", name: castName(w.seed, "gm", tm.ab), note: `General manager, ${tm.n}` });
  if (tm) setPerson(w.cast, { role: "owner", name: castName(w.seed, "owner", tm.ab), note: `Owner, ${tm.n}` });
  player.age = p.age + 1;
  player.points = (player.points ?? 0) + OFFSEASON_POINTS;
  player.wear = Math.max(0, p.wear - 20);
}

function actPro(w: NflWorld, p: CareerPlayer, todo: string, opt: string | undefined, facts: Fact[], notes: string[], player: NonNullable<Step<NflWorld>["player"]>) {
  const pro = w.pro as ProState;
  const save = pro.league;
  if (todo === "p:week" || todo === "p:off") {
    // ("p:off": he is out of it, so every week left goes by.)
    for (let guard = 0; guard < 8; guard++) {
      stepWeek(w, p, facts, notes);
      const me = leagueMe(save, p);
      if (me?.inj && me.inj.w === 0) facts.push({ k: "return", t: "Back from injury" });
      trimLeague(save);
      if (todo === "p:week" || save.week >= SEASON_OVER) break;
    }
    return;
  }
  if (todo === "p:season-end") {
    const r = endSeason(w, p, facts, notes);
    player.age = r.age;
    player.points = OFFSEASON_POINTS;
    // The offseason heals about half of a season's wear; the rest stays with him.
    player.wear = Math.round(p.wear * 0.5);
    return;
  }
  const me = leagueMe(save, p);
  const done = (pro.decided ??= []);
  /** A deal run out, no word from his club and none from anybody: nothing to choose, so it is said on the screen he is on. */
  const quiet = () => {
    if (!w.sight || !me || me.t < 0 || done.includes("contract") || yearsLeft(me.k, save.season + 1) > 0 || lastOne(w, resignOffer(save, me)) || lateList(w, p, me, faOffers(save, me, w.seed)).length) return;
    done.push("contract");
    me.t = -1;
    me.st = "fa";
    facts.push({ k: "freeagent", t: "Became a free agent" });
    notes.push("Nobody offered a deal. You wait for a call.");
  };
  // Contract talks (lib/career/talks.ts): what he tapped is kept; signing reads the table those taps make.
  if (todo === "p:talk" && talking(w, p)) {
    pro.talk = JSON.parse(opt ?? "[]") as Act[];
    return;
  }
  if (todo === "p:talk-sign" && me) {
    const at = talkOf(w, p);
    const deal = at && talk(at.facts, at.rules, at.acts).signed;
    if (!deal) return;
    // (No club named: the last one to call, which can only be asked about a man with no team.)
    if (deal.t < 0) me.t = -1;
    const t = deal.t >= 0 ? deal.t : lastCall(save, me);
    delete pro.talk;
    delete pro.offers;
    delete pro.waited;
    if (!done.includes("contract")) done.push("contract");
    if (t === null) {
      me.t = -1;
      me.st = "fa";
      return;
    }
    const again = t === me.t;
    // (All the years he agreed to: none of them counts as already gone.)
    signMe(save, me, t, deal.terms.years, deal.terms.perYear, true, deal.terms.guaranteed, talkMin(me.exp, capScale(save.cap)));
    const years = `${deal.terms.years} ${deal.terms.years === 1 ? "year" : "years"}`;
    if (again) facts.push({ k: "contract", v: deal.terms.years, t: `Re-signed with the ${save.teams[t]?.n}: ${years}` });
    else {
      facts.push({ k: "team", v: save.teams[t]?.ab ?? "", t: `Signed with the ${save.teams[t]?.n}` });
      facts.push({ k: "contract", v: deal.terms.years, t: `${deal.terms.years}-year deal` });
    }
    return;
  }
  if (todo === "p:retire") {
    done.push("retire");
    if (opt === "retire") return retire(w, p, facts, notes);
    if (lateNow(w, p) === "last") w.lastRun = save.season + 1;
    if (lateNow(w, p) !== "no") w.warned ??= save.season;
    if (rosterOn(w) && w.stand?.gone && me && me.t < 0) {
      done.push("contract");
      const offers = smallDeal(w, p, me);
      if (offers.length) pro.offers = offers;
      else notes.push("Nobody has a spot for you yet. You wait for a call.");
    }
    quiet();
    if (w.tale?.bye && save.season >= w.tale.bye.y) w.tale.bye = { y: save.season + 1, more: true };
    return;
  }
  if (todo === "p:contract" && me) {
    done.push("contract");
    if (opt === "resign") {
      const offer = lateDeal(w, p, me, lastOne(w, resignOffer(save, me)));
      if (offer) {
        signMe(save, me, me.t, offer.years, agentApy(w, offer.apy), w.tale?.mended);
        facts.push({ k: "contract", v: offer.years, t: `Re-signed with the ${save.teams[me.t]?.n}: ${offer.years} ${w.tale?.mended && offer.years === 1 ? "year" : "years"}` });
        return;
      }
    }
    if (w.sight && !lateList(w, p, me, faOffers(save, me, w.seed)).length) {
      done.splice(done.indexOf("contract"), 1);
      quiet();
      // (Already heard today: he is not asked a second time whether he goes on.)
      if (!done.includes("retire")) done.push("retire");
      return;
    }
    delete pro.waited;
    pro.offers = lateList(w, p, me, faOffers(save, me, w.seed).map((o) => lastOne(w, { ...o, apy: agentApy(w, o.apy) })));
    facts.push({ k: "freeagent", t: "Became a free agent" });
    return;
  }
  if (todo === "p:fa" && me) {
    const o = pro.offers?.find((x) => String(x.t) === opt);
    if (o) {
      signMe(save, me, o.t, o.years, o.apy, w.tale?.mended);
      facts.push({ k: "team", v: save.teams[o.t]?.ab ?? "", t: `Signed with the ${save.teams[o.t]?.n}` });
      facts.push({ k: "contract", v: o.years, t: `${o.years}-year deal` });
    } else {
      // Waiting: fewer offers, and lower ones, until camp. Then he is on the open market.
      const next = waitOffers(pro, save, me);
      if (next) return void (pro.offers = next);
      me.t = -1;
      me.st = "fa";
    }
    delete pro.offers;
    return;
  }
  if (todo === "p:camp" && me) {
    done.push("trade");
    if (opt === "trade") {
      facts.push({ k: "trade.ask", t: "Asked for a trade" });
      const to = tradeMe(save, me, w.seed + w.n);
      if (to != null) {
        facts.push({ k: "trade", v: save.teams[to]?.ab ?? "", t: `Traded to the ${save.teams[to]?.n}` });
        notes.push(`Done: you're a ${save.teams[to]?.nick ?? ""} now.`);
      } else notes.push("The team said no. You're staying.");
    }
    return;
  }
  if (todo === "p:num" && me) {
    const offered = numberChoice(w, p, me)[0]?.options?.map((o) => o.id);
    if (!opt || !offered?.includes(opt)) return;
    w.numAsked = save.season;
    if (opt !== "keep") {
      facts.push(numberFact(p.num, opt, save.season + 1));
      player.num = opt;
      me.j = opt;
      notes.push(`You're number ${opt} now.`);
    }
    return;
  }
  if (todo === "p:camp-open") {
    finishOffseason(w, p, facts, notes);
    return;
  }
}

/** The marketer's clients sign for a little less: the dealmaker's for a little more. */
const agentApy = (w: NflWorld, apy: number) => Math.round(apy * (w.pre?.agent === "deal" ? 1.06 : w.pre?.agent === "brand" ? 0.98 : 1));

function retire(w: NflWorld, p: CareerPlayer, facts: Fact[], notes: string[]) {
  const pro = w.pro as ProState;
  pro.retired = true;
  w.stage = "retired";
  facts.push({ k: "retire", t: `Retired after ${many(w.hist.filter((h) => h.stage === "pro").length, "pro season")}` });
  facts.push({ k: "stage", v: "retired" });
  // The shared legacy score and vote (math.ts), so the Legacy screen's "how close" and the vote agree.
  const legacy = legacyOf(votedOn(w.factLog ?? [], w.hist), w.hist);
  const vote = sharedHofVote(legacy.score, 1, rngFor(w.seed, "hof").next());
  w.hof = { score: legacy.score, inputs: legacy.parts.map((x) => ({ k: x.t, t: x.t, v: x.v })), result: vote.inn ? "in" : "out", pct: vote.pct };
  facts.push({ k: "hof", v: vote.inn ? "in" : "out", t: vote.inn ? `Voted into the Hall of Fame with ${vote.pct} percent of the vote` : `Fell short of the Hall of Fame with ${vote.pct} percent of the vote` });
  notes.push(vote.inn ? "First ballot." : "The vote didn't go his way.");
  void p;
}

// ---------------------------------------------------------------- games

export function askOf(w: NflWorld, p: CareerPlayer, todo: string, mode: GameMode): GameAsk {
  const ask = askPlain(w, p, todo, mode);
  return w.bumps ? { ...ask, bumps: true } : ask;
}
function askPlain(w: NflWorld, p: CareerPlayer, todo: string, mode: GameMode): GameAsk {
  const ask = fitAsk(w, p, plainAsk(w, p, todo, mode));
  // (The friend looks like himself in the arcade game: on his high school team, and wherever he plays after it.)
  return w.tale ? cast(ask, [[w.stage === "hs" ? w.tale.src : undefined, "manny"], [FRIEND, "manny"]]) : ask;
}
function plainAsk(w: NflWorld, p: CareerPlayer, todo: string, mode: GameMode): GameAsk {
  if (w.stage === "pro" && w.pro) return proAsk(w, p, todo, mode);
  const seed = rngFor(w.seed, "ask", todo).int(2 ** 31);
  if (w.stage === "hs" && w.hs) {
    const hs = w.hs;
    const g = hs.run.games.find((x) => x.id === todo) ?? (hs.run.games.find((x) => !x.res) as SchedGame);
    // High school is played around him: a recruit is the best player on most fields he walks onto, more so the more stars
    // he has. His own team is a step closer to him than the other one, and how good either is still varies by school, but not by much: a few
    // points across a whole line and the back behind it runs for ten a carry without him (Cory, Dec 23, 2026).
    const mine = overallNow(p);
    const gap = w.origin === OPEN ? START_GAP : clamp(6 + (hs.stars - 3) * 2.2, 3, 10);
    const usStr = Math.round(mine - gap + 2.6 + (hs.str - 52) * 0.35);
    const themStr = Math.round(mine - gap + 0.5 + (g.str - hs.str) * 0.45);
    const us = seatHs(w, makeRoster(w.seed, `hs:${hs.team.ab}`, usStr, "hs", w.start), g.id);
    const them = makeRoster(w.seed, `hs:${g.vs.ab}:${g.id}`, themStr, "hs", w.start);
    return {
      sport: "nfl",
      mode,
      level: "hs",
      seed,
      player: p,
      us: { ...hs.team, ovr: usStr, roster: us },
      them: { ...g.vs, ovr: themStr, roster: them },
      home: g.home,
      role: { starter: true, share: 1 },
      trust: hs.coach.trust,
      chem: 60,
      stakes: hs.run.games.indexOf(g) === hs.run.games.length - 1 ? "Rivalry night. Every college that offered is here." : `Scouts from ${Math.max(1, Math.round(hs.offers.length * 0.6 + hs.stars * 2))} schools are here`,
      ...(hs.run.games.indexOf(g) === hs.run.games.length - 1 ? { big: true } : {}),
    };
  }
  if (w.stage === "predraft" && w.pre) {
    const g = w.pre.showcase ?? showcaseGame(w);
    return {
      sport: "nfl",
      mode,
      level: "college",
      seed,
      player: p,
      us: { name: "College all-stars", ab: "ALL", c: "#1e3a8a", c2: "#e5e7eb", ovr: 72, roster: makeRoster(w.seed, "showcase:us", 72, "college", w.year) },
      them: { ...g.vs, ovr: g.str, roster: makeRoster(w.seed, "showcase:them", g.str, "college", w.year) },
      home: true,
      role: { starter: true, share: 0.55 },
      trust: 60,
      chem: 50,
      stakes: g.stakes ?? "Every team's scouts are here",
    };
  }
  const col = w.col as ColState;
  const g = col.run.games.find((x) => x.id === todo) ?? (col.run.games.find((x) => !x.res) as SchedGame);
  const s = school(col.ab);
  const n = STARTERS_AT[p.pos] ?? 1;
  const place = placeOf(col, p);
  const us = col.roster.filter((x) => x.p !== p.pos || col.depth.indexOf(x.id) < 8);
  const them = seatAcross(w, makeRoster(w.seed, `${g.vs.ab}:${col.run.year}`, g.str, "college", col.run.year), g.vs.ab);
  return {
    sport: "nfl",
    mode,
    level: "college",
    seed,
    player: p,
    us: { ...tagOf(s), ovr: Math.round(col.str), roster: orderedRoster(col, p) ?? us },
    them: { ...g.vs, ovr: Math.round(g.str), roster: them },
    home: g.neutral ? true : g.home,
    // (A game that will be over early puts the backups in.)
    role: { starter: place <= n, share: jobOpen(w) && place > n && decidedGame(col.str, g.str) ? Math.max(MOP_UP, shareAt(place, n)) : shareAt(place, n) },
    trust: Math.round((col.coach.trust + col.pos.trust) / 2),
    chem: 55,
    ...(g.stakes ? { stakes: g.stakes } : g.name ? { stakes: g.name } : {}),
    // (A rival, his conference's title, a bowl, the play-offs.)
    ...(/^(title|bowl|po)$/.test(g.kind) || g.stakes?.startsWith("Rivalry") ? { big: true } : {}),
  };
}

/** His team's roster with the players at his position in depth order (the engine starts whoever is listed first). */
function orderedRoster(col: ColState, p: CareerPlayer) {
  const order = new Map(col.depth.map((id, i) => [id, i]));
  const at = col.roster.filter((x) => x.p === p.pos).map((x) => ({ ...x, ovr: x.ovr }));
  // The engine builds its own depth chart by overall, so the players he beat out drop just below him.
  const mine = col.depth.indexOf(meId(p));
  const others = at.map((x) => ((order.get(x.id) ?? 99) < mine ? x : { ...x, ovr: Math.min(x.ovr, overallNow(p) - 1) }));
  return [...col.roster.filter((x) => x.p !== p.pos), ...others];
}

/**
 * Skip ahead: every game of his in the stretch is simmed from his ratings and handed back in `Step.results` so the
 * core grows him from each. The weekly choice is left alone (a week skipped is a week of ordinary practice), drills are
 * skipped, weeks out hurt pass as they would.
 */
/** "New offers: A, B, C and 2 more." Nothing new, no line. */
const offerLine = (fresh: string[]): string => (fresh.length ? `New offer${fresh.length > 1 ? "s" : ""}: ${fresh.slice(0, 3).map((ab) => school(ab).name).join(", ")}${fresh.length > 3 ? ` and ${fresh.length - 3} more` : ""}.` : "");

function skipAhead(w: NflWorld, p0: CareerPlayer, span: string): Step<NflWorld> {
  const facts: Fact[] = [];
  const notes: string[] = [];
  const results: GameResult[] = [];
  let named: NonNullable<Step<NflWorld>["player"]> = {};
  let p = p0;
  let points = 0;
  const startStage = w.stage;
  const startYear = w.stage === "pro" && w.pro ? w.pro.league.season : w.col?.run.year;
  const startPhase = w.col?.phase;
  const weeks = span === "week" ? 1 : span === "month" ? 4 : 99;
  let done = 0;
  const held = new Set(w.stage === "hs" ? w.hs?.offers : []);
  for (let guard = 0; guard < 40 && done < weeks; guard++) {
    if (w.stage !== startStage) break;
    if (w.stage === "hs" && w.hs) {
      const i = w.hs.run.games.findIndex((g) => !g.res);
      if (i < 0) break;
      w.hs.run.chose.push(i);
      const id = w.hs.run.games[i]!.id, ask = askOf(w, p, id, "sim"), r = simCareerGame(ask);
      results.push({ ...r, foe: ask.them.name });
      const s = playedOn(w, p, id, r);
      w = s.world;
      facts.push(...s.facts);
      notes.push(...(s.notes ?? []));
      // (The name his games give him, and the people who start following, go on to him.)
      if (s.player?.origin) named = { origin: s.player.origin, ...(s.player.fans ? { fans: s.player.fans } : {}) };
      p = { ...p, wear: Math.min(100, p.wear + r.wear) };
      points += s.player?.points ?? 0;
      done++;
    } else if (w.stage === "college" && w.col) {
      const col = w.col;
      if (col.phase !== "season" && col.phase !== "post") break;
      if (span === "season" && startPhase === "season" && col.phase === "post") break;
      const t = nowOf(w, p).todos.find((x) => x.kind === "game" || x.id.startsWith("c:hurt") || x.id === "c:post" || x.id === "c:rs-season");
      if (!t) break;
      if (t.kind !== "game") {
        const s = actOn(w, p, t.id, {});
        w = s.world;
        facts.push(...s.facts);
        if (s.player?.wear != null) p = { ...p, wear: s.player.wear };
        done++;
        continue;
      }
      const g = col.run.games.find((x) => x.id === t.id);
      const wk = col.run.games.findIndex((x) => x.id === t.id);
      // The week's drill and choice go by.
      (col.run.drilled ??= []).push(wk);
      col.run.chose.push(wk);
      const ask = askOf(w, p, t.id, "sim"), r = simCareerGame(ask);
      results.push({ ...r, foe: ask.them.name });
      const s = playedOn(w, p, t.id, r);
      w = s.world;
      facts.push(...s.facts);
      p = { ...p, wear: Math.min(100, p.wear + r.wear) };
      points += s.player?.points ?? 0;
      done++;
      if (g && g.kind !== "reg" && g.kind !== "conf" && span !== "season") break;
    } else if (w.stage === "pro" && w.pro) {
      const save = w.pro.league;
      if (w.pro.phase === "decide" || save.week >= 23 || w.pro.league.season !== startYear) break;
      if (span === "season" && save.week > 18) break;
      const t = proTodos(w, p).find((x) => x.kind === "game" || x.id === "p:week");
      if (!t) break;
      const key = `${save.season}:${save.week}`;
      (w.pro.drilled ??= []).push(key);
      w.pro.chose.push(key);
      if (t.kind !== "game") {
        const s = actOn(w, p, t.id, {});
        w = s.world;
        facts.push(...s.facts);
        done++;
        continue;
      }
      const ask = askOf(w, p, t.id, "sim"), r = simCareerGame(ask);
      results.push({ ...r, foe: ask.them.name });
      const s = playedOn(w, p, t.id, r);
      w = s.world;
      facts.push(...s.facts);
      p = { ...p, wear: Math.min(100, p.wear + r.wear) };
      done++;
    } else break;
  }
  // (One line for every school that came in while the games went by, not one for each night.)
  if (offersNew() && startStage === "hs" && w.hs) {
    const at = notes.findIndex((x) => x.startsWith("New offer")), line = offerLine(w.hs.offers.filter((ab) => !held.has(ab)));
    for (let i = notes.length - 1; i >= 0; i--) if (notes[i]!.startsWith("New offer")) notes.splice(i, 1);
    if (line) notes.splice(at < 0 ? notes.length : at, 0, line);
  }
  if (results.length) notes.push(`Simmed ${results.length} game${results.length === 1 ? "" : "s"}: ${results.filter((r) => r.won).length}-${results.filter((r) => !r.won).length}.`);
  const player: NonNullable<Step<NflWorld>["player"]> = { wear: Math.round(p.wear * 10) / 10 };
  if (points) player.points = points;
  Object.assign(player, named);
  const b = breaksIn(facts);
  if (b) player.breaks = b;
  return { ...step(w, facts, notes, player), ...(results.length ? { results } : {}) };
}

export function playedOn(w0: NflWorld, p: CareerPlayer, todo: string, r: GameResult): Step<NflWorld> {
  const w = copy(w0);
  w.n++;
  const facts: Fact[] = [];
  const notes: string[] = [];
  const player: NonNullable<Step<NflWorld>["player"]> = {};
  if (r.injury) w.injuries = (w.injuries ?? 0) + 1;
  if (w.stage === "hs" && w.hs) {
    const hs = w.hs;
    const g = hs.run.games.find((x) => x.id === todo && !x.res);
    if (g) {
      addGame(hs.run, g, r, true);
      readGame(w, p.pos, g.id, r, true, g.vs.name, linkOf);
      guysAfterGame(w, p, r.box, r.grade, notes);
      const before = starsShown(hs.stars);
      if (w.origin === OPEN && offersNew()) {
        const night: Night = { ...nightOf("nfl", p.pos, r, growth.hand), ...nightDone(p, r.stats, g), ...(r.mode === "sim" ? { sim: true } : {}) };
        const nights = (w.prospect ??= { nights: [] }).nights;
        nights.push(p.scouts ? { ...night, g: r.grade, had: hs.offers.length - (hs.camps?.length ?? 0) } : night);
        hs.stars = starsOver(nights);
      } else if (w.origin === OPEN) {
        const night = p.scouts ? fairNight(nightOf("nfl", p.pos, r, growth.hand), r) : nightOf("nfl", p.pos, r, growth.hand);
        (w.prospect ??= { nights: [] }).nights.push(p.scouts ? { ...night, g: r.grade, had: hs.offers.length - (hs.camps?.length ?? 0) } : night);
        hs.stars = clamp(hs.stars + starsFrom(night), 1.5, 5);
      } else hs.stars = starsAfter(hs.stars, r.grade);
      hs.starsLine.push(Math.round(hs.stars * 10) / 10);
      const after = starsShown(hs.stars);
      if (after !== before) {
        facts.push({ k: "stars", v: after, t: `Now a ${after}-star recruit` });
        notes.push(after > before ? `Up to ${after} stars.` : `Down to ${after} stars.`);
      }
      const fresh = refreshInterest(w, hs, p, facts);
      const line = offerLine(fresh);
      if (line) notes.push(line);
      notes.push(...courtNews(w, hs));
      if (w.prospect && !w.prospect.id && hs.run.games.every((x) => x.res)) {
        const id = nameOf(w.prospect.nights, after);
        w.prospect.id = player.origin = id;
        player.fans = fansFor(after);
        w.followers = Math.round(w.followers * player.fans);
        facts.push({ k: "prospect", v: id, t: PROSPECT[id] });
        notes.push(nameLine(id, after, w.prospect.nights, before));
      }
      hs.coach.trust = clamp(Math.round(hs.coach.trust + (r.grade - 60) / 8), 0, 100);
      facts.push({ k: r.won ? "game.win" : "game.loss", v: g.vs.ab, t: `${r.won ? "Beat" : "Lost to"} ${g.vs.name} ${r.score[0]}-${r.score[1]}` });
      for (const m of r.moments.slice(0, 2)) if (m.k !== "game.win" && m.k !== "game.loss") facts.push({ k: m.k, v: g.vs.ab, t: m.text });
      if (r.injury) facts.push({ k: "injury", v: r.injury.what, t: r.injury.what });
      hsCast(w, hs);
    }
  } else if (w.stage === "college" && w.col) {
    const backup = !isStarter(w.col, p);
    readGame(w, p.pos, todo, r, !backup, w.col.run.games.find((x) => x.id === todo)?.vs.name ?? "", linkOf);
    collegePlayed(w, p, todo, r, facts, notes);
    afterGame(w, todo, r.grade, !backup, notes);
    if (w.col.phase === "season" || r.box) guysAfterGame(w, p, r.box, r.grade, notes);
    collegeCast(w);
    void backup;
    const g = w.col.run.games.find((x) => x.id === todo);
    if (g && (g.kind === "reg" || g.kind === "conf") && w.col.years >= 1) collegeMock(w, p, g.when);
  } else if (w.stage === "predraft" && w.pre && w.pro) {
    const g = w.pre.showcase ?? showcaseGame(w);
    g.res = { us: r.score[0], them: r.score[1], won: r.won, grade: r.grade, mode: r.mode, line: "" };
    w.pre.showcase = g;
    w.pre.done.push("showcase");
    // A big week in front of every team counts like a little more production.
    (w.prod ??= []).push({ year: w.year, sc: r.grade, power: true, gs: 1 });
    facts.push({ k: "game.big", v: "showcase", t: r.grade >= 75 ? "Stood out at the all-star showcase" : r.grade <= 45 ? "A quiet showcase week" : "Held his own at the all-star showcase" });
    mock(w, w.pro.league, p, "Showcase");
  } else if (w.stage === "pro" && w.pro) {
    const started = ((): boolean => {
      const place = proPlace(w.pro.league, p);
      return place > 0 && place <= ((STARTERS_PRO as Record<string, number>)[p.pos] ?? 1);
    })();
    const league = w.pro.league, mine = leagueMe(league, p)?.t ?? -1;
    const tonight = league.schedule.find((g) => g.hs == null && g.week === league.week && (g.h === mine || g.a === mine));
    readGame(w, p.pos, todo, r, started, tonight ? (league.teams[tonight.h === mine ? tonight.a : tonight.h]?.n ?? "") : "", linkOf);
    proPlayed(w, p, r, facts, notes, started);
  }
  logForHof(w, facts);
  const b = breaksIn(facts);
  if (b) player.breaks = b;
  return step(w, facts, notes, player);
}

/** The new story begins (tale/): his friend is a certain man on this team from the first day. Does nothing after that, or past the first game. */
export function beginTale(w0: NflWorld, p: CareerPlayer, names: Names): NflWorld {
  const w = copy(w0), hs = w.hs;
  if (hs && !hs.run.games.some((g) => g.res)) beginFriend(w, p.pos as FootballPos, names, makeRoster(w.seed, `hs:${hs.team.ab}`, 55, "hs", w.start), p.num);
  return w;
}

/** A college-season mock: from the grade alone (the league doesn't exist yet), with a few picks of noise. */
function collegeMock(w: NflWorld, p: CareerPlayer, when: string) {
  const col = w.col as ColState;
  const parts = gradeParts(w, p, w.injuries ?? 0);
  // In-season production counts before the season is filed.
  const sc = seasonScore(col, p.pos);
  if (sc) parts.prod = clamp((((w.prod ?? []).reduce((s, x) => s + x.sc, 0) + sc) / ((w.prod?.length ?? 0) + 1) - 55) * 2.4, 0, 100);
  const pick = p.climb ? climbPick(p, parts) : pickFromGrade(draftGrade(parts));
  const noise = rngFor(w.seed, "cmock", w.n).normal();
  w.mocks.push({ when: `${col.run.year} ${when}`, pick: pick == null ? null : Math.max(1, Math.round(pick + noise * Math.max(2, pick * 0.15))) });
  if (w.mocks.length > 40) w.mocks.splice(0, w.mocks.length - 40);
}

export function simOf(ask: GameAsk): GameResult {
  return simCareerGame(ask);
}

// ---------------------------------------------------------------- views

const yearOf = (exp: number) => (exp === 0 ? "Rookie" : `${ord(exp + 1)} yr`);
type Row = SeasonView["depth"][number];
/** The first men of a depth chart, and him: below them with his place if he is further down, or last if he isn't on it (the practice squad). */
function chart(ids: string[], me: string, show: number, row: (id: string) => Row): Row[] {
  const at = ids.indexOf(me);
  const top = ids.slice(0, show).map(row);
  if (at >= 0 && at < show) return top;
  return [...top, { ...row(me), at: at < 0 ? 0 : at + 1 }];
}
/** What his place on the chart means for him. */
function spotOf(ids: string[], me: string, starters: number, out: string): Pick<SeasonView, "spot"> {
  const at = ids.indexOf(me) + 1;
  if (out) return { spot: out };
  // (Signed, and the coaches haven't made their chart with him on it yet.)
  if (!at) return ids.length ? { spot: "You're not on the chart yet. The coaches put you on it when the season starts." } : {};
  return { spot: at <= starters ? "You start." : `You're ${ord(at)}. The first ${starters === 1 ? "one starts" : `${starters} start`}; you play when they need a rest, or when it's decided.` };
}

export function seasonOf(w: NflWorld, p: CareerPlayer): SeasonView {
  if (w.stage === "hs" && w.hs) {
    const hs = w.hs;
    const next = hs.run.games.findIndex((g) => !g.res);
    return {
      schedule: hs.run.games.map((g, i) => ({ when: g.when, vs: g.vs.name, ab: g.vs.ab, home: g.home, ...(g.res ? { result: `${g.res.won ? "W" : "L"} ${g.res.us}-${g.res.them}`, won: g.res.won } : {}), ...(i === next ? { next: true } : {}), ...boxAt(hs.run, g.id) })),
      team: bookRows(hs.run.mates ?? {}, meId(p), (id) => (id === meId(p) ? { year: "SR", ovr: overallNow(p) } : { year: "SR" })),
      stats: { ...hs.run.stats },
      standing: `${record(hs.run).s} · ${w.origin === OPEN && !w.prospect ? "Not ranked yet" : `${w.prospect?.id ? `${PROSPECT[w.prospect.id]}, ` : ""}${starsShown(hs.stars)}-star recruit`} · ${hs.offers.length} offer${hs.offers.length === 1 ? "" : "s"}`,
      table: hs.offers.slice(0, offersNew() ? undefined : 8).map((ab) => ({ name: school(ab).name, ab, rec: `Interest ${hs.interest[ab] ?? 0}`, ...(hs.signed === ab ? { me: true } : {}) })),
      tableName: "Colleges after you",
      ...(offersNew() ? { board: boardOf(hs, p.pos) } : {}),
      depth: [{ name: `${p.first} ${p.last}`, ovr: overallNow(p), year: "SR", me: true }],
      trust: [{ who: hs.coach.name, v: hs.coach.trust }],
      awards: [],
    };
  }
  if ((w.stage === "college" || w.stage === "predraft") && w.col) {
    const col = w.col;
    const s = school(col.ab);
    const next = col.run.games.findIndex((g) => !g.res);
    const cid = confOf(col);
    const conf = confTable(cid, col.table, col.strength, col.run.year);
    const rank = top25(col.table, col.strength, col.run.year);
    const me = meId(p);
    return {
      schedule: col.run.games.map((g, i) => ({ when: g.when, vs: g.vs.name, ab: g.vs.ab, home: g.home, ...(g.res ? { result: `${g.res.won ? "W" : "L"} ${g.res.us}-${g.res.them}`, won: g.res.won } : {}), ...(i === next ? { next: true } : {}), ...boxAt(col.run, g.id) })),
      team: bookRows(col.run.mates ?? {}, me, collegeMore(col, p)),
      stats: { ...col.run.stats },
      standing: `${record(col.run).s}${rank.includes(col.ab) ? ` · No. ${rank.indexOf(col.ab) + 1}` : ""} · ${CONFERENCES[cid].name}`,
      table: cid === "ind" ? [] : conf.map((ab) => ({ name: school(ab).name, ab, rec: `${col.table[ab]?.cw ?? 0}-${col.table[ab]?.cl ?? 0} (${col.table[ab]?.w ?? 0}-${col.table[ab]?.l ?? 0})`, ...(ab === col.ab ? { me: true } : {}) })),
      ...spotOf(col.depth, me, STARTERS_AT[p.pos] ?? 1, col.redshirt ? "You're redshirting: practice this year, no games." : ""),
      depth: chart(col.depth, me, 6, (id) => {
        if (id === me) return { name: `${p.first} ${p.last}`, ovr: overallNow(p), year: ["FR", "SO", "JR", "SR", "5Y"][col.years] ?? "SR", me: true };
        const x = col.roster.find((r) => r.id === id);
        return { name: x?.n ?? "", ovr: x?.ovr ?? 0, year: ["FR", "SO", "JR", "SR", "5Y"][Math.min(4, x?.exp ?? 0)] ?? "SR" };
      }),
      trust: [{ who: col.coach.name, v: col.coach.trust }, { who: col.pos.name, v: col.pos.trust }],
      awards: awardOdds(col, p),
    };
  }
  if ((w.stage === "pro" || w.stage === "retired") && w.pro) {
    const save = w.pro.league;
    const me = leagueMe(save, p);
    // (Traded after the last game: the season on this page is the one he played, for the club he played it for.)
    const moved = arcadeOn() && w.pro.t >= 0 && w.pro.t !== me?.t && save.schedule.some((g) => g.hs != null);
    const t = moved ? w.pro.t : (me?.t ?? -1);
    const games = save.schedule.filter((g) => g.h === t || g.a === t).sort((a, b) => a.week - b.week);
    const nextIdx = games.findIndex((g) => g.hs == null);
    const line = save.stats[meId(p)] ?? {};
    const tm = save.teams[t];
    const div = save.teams.map((x, i) => ({ x, i })).filter(({ x }) => tm && x.conf === tm.conf && x.div === tm.div);
    const rec = (i: number) => {
      let wn = 0;
      let l = 0;
      let tie = 0;
      for (const g of save.schedule) {
        if (g.po || g.hs == null || g.as == null || (g.h !== i && g.a !== i)) continue;
        const mine = g.h === i ? g.hs : g.as;
        const theirs = g.h === i ? g.as : g.hs;
        if (mine > theirs) wn++;
        else if (mine < theirs) l++;
        else tie++;
      }
      return { wn, l, tie };
    };
    const depthIds = (me?.t ?? -1) >= 0 ? (save.depth[me!.t]?.[p.pos as Pos] ?? []) : [];
    return {
      schedule: games.map((g, i) => {
        const home = g.h === t;
        const o = save.teams[home ? g.a : g.h];
        const played = g.hs != null && g.as != null;
        const us = home ? g.hs : g.as;
        const them = home ? g.as : g.hs;
        return { when: g.po ? ["Wild Card", "Divisional", "Conference", "Championship"][g.po - 1] ?? "Playoffs" : `Week ${g.week}`, vs: o?.n ?? "", ab: o?.ab ?? "", home, ...(played ? { result: `${(us ?? 0) > (them ?? 0) ? "W" : (us ?? 0) < (them ?? 0) ? "L" : "T"} ${us}-${them}`, won: (us ?? 0) > (them ?? 0) } : {}), ...(i === nextIdx ? { next: true } : {}), ...(w.pro?.boxes?.[g.id] ? { box: w.pro.boxes[g.id] as import("../../contract").BoxScore } : {}) };
      }),
      team: (me?.t ?? -1) >= 0 ? proMates(w.pro, p) : [],
      stats: proStats(line as Record<string, number | undefined>),
      standing: tm ? `${rec(t).wn}-${rec(t).l}${arcadeOn() && rec(t).tie ? `-${rec(t).tie}` : ""} · ${tm.conf} ${tm.div}` : "Free agent",
      table: div.map(({ x, i }) => ({ name: x.n, ab: x.ab, rec: `${rec(i).wn}-${rec(i).l}`, ...(i === t ? { me: true } : {}) })).sort((a, b) => Number(b.rec.split("-")[0]) - Number(a.rec.split("-")[0])),
      ...spotOf(depthIds, meId(p), STARTERS[p.pos as Pos] ?? 1, me?.st === "ps" ? "You're on the practice squad: no games until they call you up." : ""),
      depth: (me?.t ?? -1) < 0 ? [] : chart(depthIds, meId(p), 5, (id) => {
        if (id === meId(p)) return { name: `${p.first} ${p.last}`, ovr: overallNow(p), year: yearOf(me?.exp ?? 0), me: true };
        const x = save.players.find((y) => y.id === id);
        return { name: x?.n ?? "", ovr: x?.ovr ?? 0, year: x ? yearOf(x.exp) : "" };
      }),
      trust: [{ who: "Head coach", v: me?.tr ?? 60 }],
      awards: [],
    };
  }
  return { schedule: [], stats: {}, standing: "", depth: [], trust: [], awards: [] };
}

/** A finished game's box score, when he was in it. */
const boxAt = (run: { boxes?: Record<string, import("../../contract").BoxScore> }, id: string) => (run.boxes?.[id] ? { box: run.boxes[id] as import("../../contract").BoxScore } : {});

/** What the world knows about each man on his college team: class year and overall. */
export const collegeMore = (col: ColState, p: CareerPlayer) => (id: string) => {
  if (id === meId(p)) return { year: ["FR", "SO", "JR", "SR", "5Y"][col.years] ?? "SR", ovr: overallNow(p) };
  const x = col.roster.find((r) => r.id === id);
  return x ? { year: ["FR", "SO", "JR", "SR", "5Y"][Math.min(4, x.exp)] ?? "SR", ovr: x.ovr } : undefined;
};

/** His pro team this season from the league's own book (his own row from the games as he played them). */
export function proMates(pro: ProState, p: CareerPlayer): MateLine[] {
  const save = pro.league;
  const me = leagueMe(save, p);
  if (!me || me.t < 0) return [];
  const mine = pro.lines?.[String(save.season)];
  return save.players
    .filter((x) => x.t === me.t)
    .map((x): MateLine => {
      const own = x.id === me.id;
      const l = save.stats[x.id];
      return { id: x.id, name: x.n, pos: x.p, num: x.j, ...(own ? { me: true } : {}), gp: own ? (mine?.gp ?? 0) : (l?.gp ?? 0), stats: own ? { ...(mine?.stats ?? {}) } : footballStats(l), ovr: x.ovr, year: x.exp === 0 ? "Rookie" : `Year ${x.exp + 1}` };
    })
    .filter((m) => m.gp > 0 && Object.keys(m.stats).length > 0);
}

function proStats(l: Record<string, number | undefined>): Record<string, number> {
  const m: [string, string][] = [["pc", "cmp"], ["pa", "att"], ["py", "pyd"], ["ptd", "ptd"], ["int", "int"], ["sk", "sck"], ["ra", "car"], ["ry", "ryd"], ["rtd", "rtd"], ["fum", "fum"], ["tg", "tgt"], ["rc", "rec"], ["wy", "recyd"], ["wtd", "rectd"], ["tk", "tkl"], ["tfl", "tfl"], ["sks", "sack"], ["pd", "pd"], ["dint", "dint"], ["ff", "ff"], ["dtd", "dtd"]];
  const out: Record<string, number> = {};
  for (const [a, b] of m) if (l[a]) out[b] = l[a] as number;
  return out;
}

/** Where he stands in the award races, in plain words. */
function awardOdds(col: ColState, p: CareerPlayer): { name: string; odds: string }[] {
  if (col.run.gs < 3) return [];
  const sc = seasonScore({ ...col, run: { ...col.run, gs: Math.max(6, col.run.gs) } }, p.pos);
  const say = (bar: number) => (sc >= bar + 2 ? "Favorite" : sc >= bar - 1 ? "In the race" : sc >= bar - 5 ? "Long shot" : "Out of it");
  return [
    { name: COLLEGE_AWARDS["poy"] as string, odds: say(89) },
    { name: COLLEGE_AWARDS[`pos:${p.pos}`] as string, odds: say(84) },
    { name: "All-American", odds: say(78) },
    { name: "All-conference", odds: say(70) },
  ];
}

export function draftOf(w: NflWorld, p: CareerPlayer): DraftView | null {
  if (w.stage === "hs") return null;
  if (w.stage === "college") {
    const col = w.col as ColState;
    if (col.years < 1 && !w.mocks.length) return null;
    return draftViewOf(w, p, w.injuries ?? 0, null, w.mocks[w.mocks.length - 1]?.pick ?? null);
  }
  if (w.stage === "predraft") return draftViewOf(w, p, w.injuries ?? 0, w.pro?.league ?? null, w.mocks[w.mocks.length - 1]?.pick ?? null);
  return null;
}

export function peopleOf(w: NflWorld): Person[] {
  // (The veteran who takes him under his wing is the story's own, a made-up man. Careers from before still carry a real player's name here: left out.)
  const out = w.cast.filter((x) => x.role !== "mentor").map((x) => ({ ...x }));
  if (w.stage === "pro" || w.stage === "retired") {
    // His college coaches stayed in college, and a trade changes who he works for. (Between clubs: those of the last one.)
    const pro = w.pro?.league, t = w.stage === "pro" ? (w.pro?.t ?? -1) : -1;
    const ab = pro?.teams[t]?.ab ?? w.hist.filter((h) => h.stage === "pro").at(-1)?.ab, name = pro?.teams.find((x) => x.ab === ab)?.n ?? ab;
    const put = (role: string, note: string, salt = `pro:${ab}`) => setPerson(out, { role, name: castName(w.seed, role, salt), note });
    // (In the rookie season's story the two coaches at the club that took him have names, and every screen says the same.)
    const drafted = w.tale?.arcade ? (w.night?.find((x) => x.me)?.ab ?? w.hist.find((h) => h.stage === "pro")?.ab ?? ab) : undefined;
    const named = (role: string, note: string, last: string) => (ab === drafted ? setPerson(out, { role, name: `${castName(w.seed, role, `pro:${ab}`).split(" ")[0]} ${last}`, note }) : put(role, note));
    if (ab) named("coach", `Head coach, ${name}`, "Hollings"), named("posCoach", `Position coach, ${name}`, "Mulgrew"), put("gm", `General manager, ${name}`, ab), put("owner", `Owner, ${name}`, ab);
    else for (const r of ["coach", "posCoach"]) if (out.some((x) => x.role === r)) out.splice(out.findIndex((x) => x.role === r), 1);
    return out;
  }
  if (w.col) {
    const c = out.find((x) => x.role === "coach");
    if (c) c.trust = w.col.coach.trust;
    const pc = out.find((x) => x.role === "posCoach");
    if (pc) pc.trust = w.col.pos.trust;
  }
  return out;
}

export function cardOf(w: NflWorld, p: CareerPlayer): { team: string; ab: string; c: string; c2: string; when: string; line: string } {
  const t = teamOf(w) ?? { name: "Free agent", ab: "FA", c: "#374151", c2: "#e5e7eb" };
  const base = { team: t.name, ab: t.ab, c: t.c, c2: t.c2 };
  if (w.stage === "hs" && w.hs) return { ...base, when: `Senior year · ${w.year}`, line: `${w.origin === OPEN && !w.prospect ? `Not ranked yet · ${p.pos}` : `${starsShown(w.hs.stars)}-star ${p.pos}`} · ${w.hs.offers.length} offer${w.hs.offers.length === 1 ? "" : "s"}` };
  if (w.stage === "college" && w.col) {
    const yr = ["Freshman", "Sophomore", "Junior", "Senior", "Fifth year"][w.col.years] ?? "Senior";
    return { ...base, when: `${yr} · ${w.col.run.year}`, line: `${isStarter(w.col, p) ? "Starting" : `${ord(placeOf(w.col, p))} on the chart`} · ${record(w.col.run).s}` };
  }
  if (w.stage === "predraft") {
    const last = w.mocks[w.mocks.length - 1]?.pick;
    return { ...base, when: `Draft season · ${w.year}`, line: last ? `Mocked at No. ${last}` : "Off the mock drafts" };
  }
  if (w.stage === "pro" && w.pro) {
    const pro = w.pro;
    const yrs = w.hist.filter((h) => h.stage === "pro").length + 1;
    const d = w.night?.find((x) => x.me);
    return { ...base, when: `Year ${yrs} · ${proYear(pro)}`, line: d ? `Pick ${d.pick} · ${p.pos}` : `Undrafted · ${p.pos}` };
  }
  const yrs = w.hist.filter((h) => h.stage === "pro").length;
  return { ...base, when: "Retired", line: `${yrs} pro season${yrs === 1 ? "" : "s"}${w.hof?.result === "in" ? " · Hall of Fame" : ""}` };
}

/** How good his staff is with each growth group. A trusted position coach grows his group faster. */
export function coachingOf(w: NflWorld): Record<string, number> {
  const out: Record<string, number> = {};
  if (w.stage === "college" && w.col) {
    const pos = w.col.pos;
    const f = 0.85 + pos.trust / 250 + Math.min(pos.yrs, 4) * 0.02;
    for (const g of ["pass", "arm", "run", "rec", "blk", "rush", "rund", "cov", "ball"]) out[g] = Math.round(f * 100) / 100;
    out["men"] = Math.round((0.9 + w.col.coach.trust / 300) * 100) / 100;
  } else if (w.stage === "pro") {
    for (const g of ["phy", "men", "pass", "arm", "run", "rec", "blk", "rush", "rund", "cov", "ball"]) out[g] = 1.05;
  }
  return out;
}

export function nudgeOf(w0: NflWorld, who: "coach" | "posCoach", by: number): NflWorld {
  const w = copy(w0);
  const d = Math.round(by / 3);
  if (w.stage === "college" && w.col) {
    const c = who === "coach" ? w.col.coach : w.col.pos;
    c.trust = clamp(c.trust + d, 0, 100);
  } else if (w.stage === "hs" && w.hs && who === "coach") w.hs.coach.trust = clamp(w.hs.coach.trust + d, 0, 100);
  else if (w.stage === "pro" && w.pro) {
    const me = w.pro.league.players.find((x) => x.id.startsWith("me-"));
    if (me) me.tr = clamp((me.tr ?? 60) + d, 0, 100);
  }
  return w;
}

// ---------------------------------------------------------------- the kit

/** The backgrounds: the contract's four ids, in football's words. */
export const FOOTBALL_ORIGINS = CONTRACT_ORIGINS.map((o) => {
  const mine = ORIGINS.find((x) => x.id === o.id);
  return { id: o.id, name: o.name, note: mine?.note ?? o.note };
});

/** Everybody new to a team in this step wears a number that suits him (nums.ts). */
const suited = (s: Step<NflWorld>, p: CareerPlayer): Step<NflWorld> => (fitNumbers(s.world, s.player?.num ?? p.num), s);

export const footballWorld: WorldKit<NflWorld> = {
  sport: "nfl",
  origins: FOOTBALL_ORIGINS,
  create: createWorld,
  now: nowOf,
  act: (w, p, todo, input) => suited(actOn(w, p, todo, input), p),
  ask: askOf,
  sim: simOf,
  played: (w, p, todo, r) => suited(playedOn(w, p, todo, r), p),
  season: seasonOf,
  history: (w) => w.hist,
  people: peopleOf,
  squads: (w) => w.squads ?? [],
  talks: talkOf,
  guys: guysView,
  draft: draftOf,
  draftNight: (w): DraftPick[] | null => w.night ?? null,
  gear: FOOTBALL_GEAR,
  scenes: [...HS_SCENES, ...COLLEGE_SCENES, ...PRO_SCENES],
  coaching: coachingOf,
  nudge: nudgeOf,
  mend: (w, p) => {
    fitNumbers(w, p.num);
    moreGames(w, p);
  },
  card: cardOf,
};

export { personOf, mustLeave, quickScore, avgGrade, record };
export type { SeasonLine, PreState };
