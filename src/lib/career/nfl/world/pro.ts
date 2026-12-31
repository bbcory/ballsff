/**
 * Career · Football world — Part 5: the pro career, on the real Rebuild football league.
 *
 * The world holds one Rebuild league save (src/lib/rebuild/) with him in it as a normal player (id "me-…").
 * The league runs every other team as it always does: AI depth charts, trades, cuts, injuries, free agency,
 * re-signings, the draft, the cut-down to 53. That is where his camp battles, benchings, trades and cuts
 * come from. The world steps the league a week at a time, writes his own game's result into it, and reads
 * what happened to him back out as facts.
 *
 * A career happens today (CONTRACT.md "When it happens"): the league is today's real one at its real date,
 * never shifted. For a 2027 draft it plays out the rest of the real 2026 season and its offseason up to the
 * draft; if he stayed in school longer, the same league plays those seasons on without him first.
 *
 * His ratings belong to the career (the core grows them), so before every step the league copy is set
 * from the career player, and the league's own yearly progression never touches him.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import { makeRng, mixSeed } from "@/lib/games/rng";
import { judge, mayLose, rosterOn, WARNING, wayBack } from "../../hard-truths";
import { fixOn } from "../../fixes";
import { advanceOffseason, simOffseason } from "@/lib/rebuild/offseason";
import { buildDeal, capScale, marketApy, minSalary, yearsLeft } from "@/lib/rebuild/contracts";
import { autoDepth } from "@/lib/rebuild/depth";
import { capSheet, promote, releasePlayer } from "@/lib/rebuild/office";
import { needAt } from "@/lib/rebuild/trade";
import { DEPTH_SIZE, POS_ATTRS, STARTERS, ovrFrom } from "@/lib/rebuild/positions";
import { redoWildCard, SEASON_OVER, newSave, playoffSeeds, rosterOf, simWeek, type RebuildSave } from "@/lib/rebuild/season";
import type { RebuildPack } from "@/lib/rebuild/pack";
import type { Player, Pos, StatLine } from "@/lib/rebuild/types";
import { AWARD_LABEL, defScore, offScore, votedLine } from "@/lib/rebuild/awards";
import { footballBox, footballStatLine, footballStats } from "../../box";
import { eachTitleOnce } from "../../math";
import { lateMoney, lateOn, lateStep, trainerLine, type Late } from "../../late";
import { numberOn, numberTodo } from "../../number-choice";
import type { CareerPlayer, Fact, FiledFact, GameAsk, GameMode, GameResult, MateLine, SeasonLine, Todo } from "../../contract";
import { asEnginePlayer, meId } from "./roster";
import { contractStats } from "./sim";
import type { NflWorld, ProState } from "./state";
import { clamp, rngFor } from "./util";
import { DRILLS_ON, drillsFor } from "./drills";
import { weekOptions } from "./run";
import { skipTodo } from "./college";
import { guysProSeason } from "./guys";

/** Keep the league small enough to save often: box scores and play-by-play are dropped after each step. */
export function trimLeague(save: RebuildSave) {
  save.box = {};
  save.plays = {};
  if (save.news.length > 120) save.news = save.news.slice(-120);
  if (save.tx.length > 300) save.tx = save.tx.slice(-300);
  // Past seasons of players who have left the league, old award rows and the long retired list grow every year.
  const here = new Set(save.players.map((x) => x.id));
  for (const id of Object.keys(save.career)) if (!here.has(id)) delete save.career[id];
  for (const id of Object.keys(save.pre ?? {})) if (!here.has(id)) delete save.pre[id];
  if (save.retired.length > 400) save.retired = save.retired.slice(-400);
  const keepFrom = save.season - 3;
  save.awards = save.awards.filter((a) => a.s >= keepFrom || a.id.startsWith("me-") || a.k === "mvp");
  save.updated = 0;
  save.created = 0;
}

function playOutSeason(save: RebuildSave) {
  let guard = 40;
  while (save.week < SEASON_OVER && guard-- > 0) {
    simWeek(save);
    save.box = {};
    save.plays = {};
  }
}

/**
 * Today's real league from the pack, played on to the draft of `draftYear` (the real class of that year is in it).
 * Heavy (a season or more): called once, when he declares. A year he stayed in school is a season it plays without him.
 */
export function makeLeague(pack: RebuildPack, seed: number, draftYear: number, /** Kicks can be blocked in it (CareerPlayer.blk). */ blk = false): RebuildSave {
  const save = newSave(pack, 0, 0, seed);
  // (A career's league is as it was: only his own man is hurt more, injuries-more.ts.)
  delete save.bumps;
  if (blk) save.blk = 1;
  // No team is "the user's": every team runs itself.
  save.team = -1;
  playOutSeason(save);
  simOffseason(save, { auto: true, stopAt: "draft" });
  let guard = 12;
  while ((save.draft?.y ?? save.season) < draftYear && guard-- > 0) {
    // That year's draft goes on without him, then the season, then the next offseason.
    simOffseason(save, { auto: true });
    playOutSeason(save);
    simOffseason(save, { auto: true, stopAt: "draft" });
    trimLeague(save);
  }
  trimLeague(save);
  return save;
}

/** The first draft today's league can hold (the pack's next one). */
export const firstDraft = (pack: RebuildPack) => pack.season + 1;

export const leagueMe = (save: RebuildSave, p: { id: string }) => save.players.find((x) => x.id === meId(p));

/** Write his ratings, age and body into the league copy of him. */
export function syncMe(save: RebuildSave, p: CareerPlayer) {
  const me = leagueMe(save, p);
  if (!me) return;
  const fresh = asEnginePlayer(p, me.t);
  me.a = fresh.a;
  me.ovr = fresh.ovr;
  me.pot = fresh.pot;
  me.age = p.age;
  me.ht = p.body.ht;
  me.wt = p.body.wt;
  me.arch = fresh.arch;
  me.j = p.num;
}

/** The real season of the league (never shifted). */
export const proYear = (pro: ProState) => pro.league.season;

/** His team index, or -1 as a free agent. */
export const proTeam = (pro: ProState, p: { id: string }) => leagueMe(pro.league, p)?.t ?? -1;

/** Where he sits on his team's depth chart at his position (1 = first), or 0 when not on it. */
export function proPlace(save: RebuildSave, p: { id: string; pos: string }): number {
  const me = leagueMe(save, p);
  if (!me || me.t < 0) return 0;
  const list = save.depth[me.t]?.[p.pos as Pos] ?? [];
  const i = list.indexOf(me.id);
  return i < 0 ? 0 : i + 1;
}

const proGameOf = (save: RebuildSave, t: number) => save.schedule.find((g) => g.week === save.week && (g.h === t || g.a === t) && (g.hs == null || g.as == null));

export const proGameId = (save: RebuildSave) => `p:${save.season}:${save.week}`;

// ---------------------------------------------------------------- todos

export function proTodos(w: NflWorld, p: CareerPlayer): Todo[] {
  const pro = w.pro as ProState;
  const save = pro.league;
  if (pro.retired) return [];
  if (pro.phase === "decide") return decideTodos(w, p);
  if (save.week >= SEASON_OVER) return [{ id: "p:season-end", kind: "advance", title: "Season over", note: "Awards, then the offseason." }];
  const me = leagueMe(save, p);
  if (!me) return [{ id: "p:week", kind: "advance", title: "Waiting", note: "You're not in the league right now." }];
  const wk = save.week;
  if (me.t < 0) return [{ id: "p:week", kind: "advance", title: `${wkName(wk)}: free agent`, note: "Stay ready. A team can call any week." }, skipTodo(wk <= 18)];
  const g = proGameOf(save, me.t);
  // (Out of it, or never in it: nobody needs him well by then.)
  // (New look: the rounds he only watches can also be gone past with one button. It runs the same weeks in the same order.)
  if (!g && wk >= 19 && !restsNow(save, me.t)) return [{ id: "p:week", kind: "advance", title: `${wkName(wk)}: no game`, note: "Your season is over. The playoffs go on." }, ...(w.tale?.arcade ? [{ id: "p:off", kind: "advance" as const, title: "Go to the offseason", note: "Skips the rest of the playoffs." }] : [])];
  if (me.st === "ps") return [{ id: "p:week", kind: "advance", title: `${wkName(wk)}: practice squad`, note: "You practice with the team and wait for a call-up." }, skipTodo(wk <= 18)];
  if (me.inj && me.inj.w > 0) return [{ id: "p:week", kind: "advance", title: `${wkName(wk)}: out hurt`, note: `${me.inj.t}. ${me.inj.w >= 99 ? "Out for the season." : `${me.inj.w} more week${me.inj.w === 1 ? "" : "s"}.`}` }];
  if (!g) return [{ id: "p:week", kind: "advance", title: `${wkName(wk)}: no game`, note: wk < 19 ? "A week off." : "Your team is the top seed and has this week off. You play in the next round." }];
  const out: Todo[] = [];
  const key = `${save.season}:${wk}`;
  if (DRILLS_ON && !(pro.drilled ?? []).includes(key)) {
    const list = drillsFor(p.pos);
    const d = list[(wk + save.season) % Math.max(1, list.length)];
    if (d) out.push({ id: `p:drill:${key}:${d.id}`, kind: "drill", title: `Practice: ${d.name}`, note: d.how });
  }
  if (!pro.chose.includes(key)) out.push({ id: `p:choice:${key}`, kind: "choice", title: "This week, off the field", options: weekOptions("pro", w.followers) });
  const home = g.h === me.t;
  const opp = save.teams[home ? g.a : g.h];
  const place = proPlace(save, p);
  const starts = place > 0 && place <= (STARTERS[p.pos as Pos] ?? 1);
  out.push({ id: proGameId(save), kind: "game", title: `${wkName(wk)}: ${home ? "vs" : "at"} ${opp?.n ?? ""}`, note: starts ? "You're starting." : place ? `You're ${place}${["th", "st", "nd", "rd"][place] ?? "th"} on the depth chart.` : "You're not on the depth chart this week." });
  out.push(skipTodo(wk <= 18));
  return out;
}

/** "Week 7", or what the playoff round is called. */
const wkName = (wk: number) => (wk >= 19 ? playoffName(wk) : `Week ${wk}`);
/** The first round is on and his team, the best of its conference, waits for the second. */
const restsNow = (save: RebuildSave, t: number) => save.week === 19 && Object.values(playoffSeeds(save)).some((s) => s[0] === t);
const playoffName = (wk: number) => ["Wild Card round", "Divisional round", "Conference championship", "Championship game"][wk - 19] ?? "Playoffs";

// ---------------------------------------------------------------- a game

export function proAsk(w: NflWorld, p: CareerPlayer, todo: string, mode: GameMode): GameAsk {
  const pro = w.pro as ProState;
  const save = pro.league;
  syncMe(save, p);
  const me = leagueMe(save, p) as Player;
  const g = proGameOf(save, me.t);
  const home = !!g && g.h === me.t;
  const oppT = g ? (home ? g.a : g.h) : 0;
  const side = (t: number) => {
    const tm = save.teams[t];
    const roster = rosterOf(save, t).filter((x) => x.st === "act");
    return { name: tm?.n ?? "", ab: tm?.ab ?? "", c: tm?.c ?? "#333333", c2: tm?.c2 ?? "#ffffff", ovr: Math.round(roster.slice().sort((a, b) => b.ovr - a.ovr).slice(0, 22).reduce((s, x) => s + x.ovr, 0) / 22), roster };
  };
  const place = proPlace(save, p);
  const n = STARTERS[p.pos as Pos] ?? 1;
  const starter = place > 0 && place <= n;
  const share = starter ? 1 : place === n + 1 ? 0.2 : place ? 0.06 : 0;
  return {
    sport: "nfl",
    mode,
    level: "pro",
    seed: rngFor(w.seed, "ask", todo).int(2 ** 31),
    player: p,
    us: side(me.t),
    them: side(oppT),
    home,
    role: { starter, share },
    trust: clamp(me.tr ?? 60, 0, 100),
    chem: 60,
    ...((g?.po ?? 0) > 0 ? { stakes: playoffName(save.week), big: true } : {}),
    // (The season he or the trainer has called his last, and no home game left in it after this one.)
    ...(home && arcadeOn() && !g!.po && save.week <= 18 && (w.tale?.bye?.y === save.season || w.lastRun === save.season) && !save.schedule.some((x) => x.week > save.week && x.week <= 18 && x.h === me.t) ? { lastHome: true as const } : {}),
  };
}

/** The contract's stat keys back to the engine's season line. */
function toStatLine(s: Record<string, number>): StatLine {
  const m: [string, keyof StatLine][] = [["cmp", "pc"], ["att", "pa"], ["pyd", "py"], ["ptd", "ptd"], ["int", "int"], ["sck", "sk"], ["car", "ra"], ["ryd", "ry"], ["rtd", "rtd"], ["fum", "fum"], ["tgt", "tg"], ["rec", "rc"], ["recyd", "wy"], ["rectd", "wtd"], ["tkl", "tk"], ["tfl", "tfl"], ["sack", "sks"], ["pd", "pd"], ["dint", "dint"], ["ff", "ff"], ["dtd", "dtd"]];
  const out: StatLine = {};
  for (const [a, b] of m) if (s[a]) (out[b] as number) = s[a] as number;
  return out;
}

function subLine(into: StatLine, line: StatLine) {
  for (const [k, v] of Object.entries(line) as [keyof StatLine, number][]) {
    if (k === "gp" || k === "rl" || k === "wl" || k === "fgl") continue;
    const cur = (into[k] as number | undefined) ?? 0;
    (into[k] as number) = Math.max(0, cur - v);
  }
}

function addLine(into: StatLine, line: StatLine) {
  for (const [k, v] of Object.entries(line) as [keyof StatLine, number][]) (into[k] as number) = ((into[k] as number | undefined) ?? 0) + v;
}

/** In `seen`: this season's title is filed already. */
const titleKey = (season: number) => `title:${season}`;

/** His game into the league: the league plays the whole week, then his game's score and his line become the ones he played. */
export function proPlayed(w: NflWorld, p: CareerPlayer, r: GameResult, facts: Fact[], notes: string[], started = false) {
  const pro = w.pro as ProState;
  const save = pro.league;
  // His own book for the season: exactly the games he played, as he played them.
  const book = ((pro.lines ??= {})[String(save.season)] ??= { gp: 0, gs: 0, stats: {} });
  if ((r.stats["snaps"] ?? r.plays) > 0) {
    book.gp++;
    if (started) book.gs++;
    for (const [k, v] of Object.entries(r.stats)) book.stats[k] = (book.stats[k] ?? 0) + v;
  }
  syncMe(save, p);
  const me = leagueMe(save, p) as Player;
  const g = proGameOf(save, me.t);
  const wk = save.week;
  const had = me.inj, st = me.st;
  stepWeek(w, p, facts, notes);
  if (!g) return;
  // (The league played his game its own way first, and may have hurt him in it. He finished the one that counts.)
  if (fixOn("ownGame") && !had && (r.stats["snaps"] ?? r.plays) > 0) asHeWas(leagueMe(save, p), st);
  const played = save.schedule.find((x) => x.id === g.id) ?? g;
  const home = played.h === me.t;
  played.hs = home ? r.score[0] : r.score[1];
  played.as = home ? r.score[1] : r.score[0];
  const into = played.po ? (save.post ??= {}) : save.stats;
  const line = (into[me.id] ??= {});
  const simmed = save.box[played.id]?.players[me.id];
  if (simmed) subLine(line, simmed);
  addLine(line, toStatLine(r.stats));
  if (r.own && !played.po) {
    const own = ((save.handD ??= {})[me.id] ??= { pd: 0, dint: 0, tfl: 0, sks: 0, tk: 0 });
    for (const k of ["pd", "dint", "tfl", "sks", "tk"] as const) own[k] += r.own[k];
  }
  if (!simmed) line.gp = (line.gp ?? 0) + 1;
  if (r.box) {
    (pro.boxes ??= {})[played.id] = r.box;
    // The league played this game its own way before his result came in. Everyone else in it gets the line from
    // the game that was really played, so his teammates' season totals are the sum of the box scores he sees.
    const league = save.box[played.id]?.players ?? {};
    for (const [id, l] of Object.entries(league)) if (id !== me.id && into[id]) subLine(into[id] as StatLine, l);
    for (const l of [...r.box.us, ...r.box.them]) {
      if (l.id === me.id) continue;
      const cur = (into[l.id] ??= {});
      addLine(cur, footballStatLine(l.stats));
      if (!league[l.id]) cur.gp = (cur.gp ?? 0) + 1;
    }
  }
  // A playoff loss in the real result ends the season the same way (the next round was built from the league's sim).
  if (played.po) fixPlayoff(save, played, me.t, r.won);
  else if (fixOn("bracket")) redoWildCard(save);
  if (r.injury) {
    me.inj = { t: r.injury.what, w: r.injury.weeks, at: wk };
    facts.push({ k: "injury", v: r.injury.what, t: `${r.injury.what}: out ${r.injury.weeks} week${r.injury.weeks === 1 ? "" : "s"}` });
  }
  const opp = save.teams[home ? played.a : played.h];
  const level = r.score[0] === r.score[1];
  facts.push({ k: r.won ? "game.win" : level ? "game.tie" : "game.loss", v: opp?.ab ?? "", t: `${r.won ? "Beat" : level ? "Tied" : "Lost to"} the ${opp?.n ?? ""} ${r.score[0]}-${r.score[1]}` });
  for (const m of r.moments.slice(0, 2)) if (m.k !== "game.win" && m.k !== "game.loss") facts.push({ k: m.k, v: opp?.ab ?? "", t: m.text });
  if (played.po === 4 && r.won) {
    facts.push({ k: "title", v: "pro", t: "Won the championship" });
    pro.seen.push(titleKey(save.season));
  }
  trimLeague(save);
}

/** The man as he went into the game: not hurt, and where he stood. */
export function asHeWas(me: Player | undefined, st: Player["st"]) {
  if (!me?.inj) return;
  delete me.inj;
  me.st = st;
}

/**
 * The league built its next playoff round from its own sim of his game. If he played it the other way,
 * swap his team in or out of the next round.
 */
function fixPlayoff(save: RebuildSave, g: { h: number; a: number; po?: number }, t: number, won: boolean) {
  const opp = g.h === t ? g.a : g.h;
  const next = save.schedule.filter((x) => (x.po ?? 0) === (g.po ?? 0) + 1);
  for (const n of next) {
    if (won && (n.h === opp || n.a === opp)) {
      if (n.h === opp) n.h = t;
      else n.a = t;
    }
    if (!won && (n.h === t || n.a === t)) {
      if (n.h === t) n.h = opp;
      else n.a = opp;
    }
  }
  if (g.po === 4) save.champion = won ? t : opp;
}

/** Nobody this good belongs on a practice squad: the middle of a 53 is 74. */
const NOT_THERE = 75;
/** On the practice squad though he would start for them, or is too good for any (careers from before Dec 29, 2026 got stuck there): up he goes. */
function offPracticeSquad(save: RebuildSave, p: CareerPlayer) {
  const me = leagueMe(save, p);
  if (!me || me.st !== "ps" || me.t < 0 || me.ovr < 60 || (me.ovr < NOT_THERE && standsAt(save, me, me.t) > (STARTERS[me.p] ?? 1))) return;
  if (!promote(save, me.id, me.t).ok) {
    // (No room, or no money for it: the last man at his spot goes.)
    const last = rosterOf(save, me.t).filter((x) => x.st === "act" && x.p === me.p).sort((a, b) => a.ovr - b.ovr)[0];
    if (last) releasePlayer(save, last.id, me.t);
    if (!promote(save, me.id, me.t).ok) me.st = "act";
  }
  save.depth[me.t] = autoDepth(rosterOf(save, me.t));
}

/** One league week (his game included as the league plays it), then what changed for him. */
export function stepWeek(w: NflWorld, p: CareerPlayer, facts: Fact[], notes: string[]) {
  const pro = w.pro as ProState;
  const save = pro.league;
  syncMe(save, p);
  const before = snapshot(save, p);
  const mine = leagueMe(save, p);
  const g = mine && mine.t >= 0 ? proGameOf(save, mine.t) : undefined;
  simWeek(save);
  // His team's game as the league played it. If he played it himself, proPlayed puts the real one over this.
  const lg = g ? save.box[g.id] : undefined;
  if (g && lg && mine) {
    const names = new Map(save.players.map((x) => [x.id, { id: x.id, n: x.n, p: x.p, j: x.j }]));
    // (Last season's box scores stay to look back on until the first game of the next.)
    if (pro.boxYear !== save.season) pro.boxes = {};
    pro.boxYear = save.season;
    (pro.boxes ??= {})[g.id] = footballBox(lg.players, lg.side, g.h === mine.t ? 0 : 1, (id) => names.get(id), "");
  }
  syncMe(save, p);
  offPracticeSquad(save, p);
  readChanges(w, p, before, facts, notes);
}

interface Snap {
  t: number;
  st: string;
  place: number;
  years: number;
}

function snapshot(save: RebuildSave, p: CareerPlayer): Snap {
  const me = leagueMe(save, p);
  return { t: me?.t ?? -1, st: me?.st ?? "fa", place: proPlace(save, p), years: yearsLeft(me?.k, save.season) };
}

/** What happened to him in a league step, as facts: a trade, a cut, the practice squad, the depth chart. */
function readChanges(w: NflWorld, p: CareerPlayer, b: Snap, facts: Fact[], notes: string[]) {
  const pro = w.pro as ProState;
  const save = pro.league;
  const me = leagueMe(save, p);
  if (!me) return;
  const tm = save.teams[me.t];
  if (b.t >= 0 && me.t >= 0 && me.t !== b.t) {
    facts.push({ k: "trade", v: tm?.ab ?? "", t: `Traded to the ${tm?.n ?? ""}` });
    notes.push(`You've been traded to the ${tm?.n}.`);
  } else if (b.t >= 0 && me.t < 0) {
    facts.push({ k: "cut", t: `Released by the ${save.teams[b.t]?.n ?? ""}` });
    notes.push(`The ${save.teams[b.t]?.nick} let you go.`);
  } else if (b.t < 0 && me.t >= 0) {
    facts.push({ k: "team", v: tm?.ab ?? "", t: `Signed with the ${tm?.n ?? ""}` });
    notes.push(`The ${tm?.nick} signed you.`);
  }
  if (b.st !== "ps" && me.st === "ps") {
    facts.push({ k: "practice.squad", t: `Sent to the ${tm?.nick ?? ""} practice squad` });
    notes.push("You're on the practice squad.");
  } else if (b.st === "ps" && me.st === "act") {
    facts.push({ k: "roster.made", t: "Called up to the active roster" });
    notes.push("Called up to the active roster.");
  }
  // Starter or backup: news only once the change has held for a second week (injuries shuffle charts for a week).
  const place = proPlace(save, p);
  const n = STARTERS[p.pos as Pos] ?? 1;
  if (me.t >= 0 && place) {
    const role: "starter" | "backup" = place <= n ? "starter" : "backup";
    const r = (pro.role ??= { now: role });
    if (me.t !== b.t) pro.role = { now: role };
    else if (role === r.now) delete r.pending;
    else if (r.pending === role) {
      pro.role = { now: role };
      if (role === "starter") {
        facts.push({ k: "starter", t: `Named a starter for the ${tm?.n ?? ""}` });
        notes.push("You're a starter now.");
      } else {
        facts.push({ k: "benched", t: "Lost the starting job" });
        notes.push("You've lost your starting spot.");
      }
    } else r.pending = role;
  }
  pro.t = me.t;
}

// ---------------------------------------------------------------- the offseason

/** The end of a pro season: his line into the history book, awards, then the offseason up to the decisions. */
export function endSeason(w: NflWorld, p: CareerPlayer, facts: Fact[], notes: string[]): { age: number } {
  const pro = w.pro as ProState;
  const save = pro.league;
  syncMe(save, p);
  const me = leagueMe(save, p);
  const season = save.season;
  guysProSeason(w, save, me && me.t >= 0 ? me.t : null);
  // His team goes in the book as it finished, before the offseason moves anyone.
  if (me && me.t >= 0 && !pro.filed.includes(season)) {
    const mine = pro.lines?.[String(season)];
    const tm = save.teams[me.t];
    const mates = save.players
      .filter((x) => x.t === me.t)
      .map((x): MateLine => {
        const own = x.id === me.id;
        const l = save.stats[x.id];
        return { id: x.id, name: x.n, pos: x.p, num: x.j, ...(own ? { me: true } : {}), gp: own ? (mine?.gp ?? 0) : (l?.gp ?? 0), stats: own ? { ...(mine?.stats ?? {}) } : footballStats(l), ovr: x.ovr };
      })
      .filter((m) => m.gp > 0 && Object.keys(m.stats).length > 0);
    const done = save.schedule.filter((g) => !g.po && g.hs != null && g.as != null && (g.h === me.t || g.a === me.t));
    const won = done.filter((g) => (g.h === me.t ? (g.hs as number) > (g.as as number) : (g.as as number) > (g.hs as number))).length;
    if (mates.length && tm) (w.squads ??= []).push({ season, stage: "pro", team: tm.n, ab: tm.ab, record: `${won}-${done.length - won}`, mates });
  }
  // The recap stage gives out the season's awards.
  if (!save.off) {
    const before = snapshot(save, p);
    advanceToStage(save, p, "retire");
    readChanges(w, p, before, facts, notes);
  }
  const line = me ? seasonLineOf(w, p, season) : null;
  if (line) w.hist.push(line);
  for (const a of save.awards.filter((x) => x.s === season && x.id === meId(p) && x.k !== "opow" && x.k !== "dpow" && x.k !== "rpow")) {
    const key = `${a.s}:${a.k}`;
    if (pro.seen.includes(key)) continue;
    pro.seen.push(key);
    if (a.k === "ap1") facts.push({ k: "allpro", v: season, t: "First-team All-Pro" });
    else if (a.k === "mvp") facts.push({ k: "mvp", v: season, t: "Named the league's Most Valuable Player" });
    else facts.push({ k: "award", v: a.k, t: AWARD_LABEL[a.k] });
  }
  if (me && proBowl(save, me)) facts.push({ k: "allstar", v: season, t: "Named to the Pro Bowl" });
  for (const [k, r] of Object.entries(save.records ?? {})) {
    if (r.id !== meId(p)) continue;
    const key = `rec:${k}:${r.v}`;
    if (pro.seen.includes(key)) continue;
    pro.seen.push(key);
    facts.push({ k: "record", v: k, t: `Set the league record (${k}): ${r.v}` });
  }
  // (A title he won on the field was filed that night. This is for one his team won without him.)
  if (save.champion != null && me && save.champion === me.t && !pro.seen.includes(titleKey(season))) facts.push({ k: "title", v: "pro", t: "Won the championship" });
  pro.filed.push(season);
  if (w.tale?.mended) facts.push({ k: "season.over", v: line?.finish ?? "Unsigned" });
  pro.unsigned = me && me.t >= 0 ? 0 : (pro.unsigned ?? 0) + 1;
  if (rosterOn(w) && me && line) keptOn(w, p, me, line.gs, facts, notes);
  pro.phase = "decide";
  pro.decided = [];
  return { age: p.age + 1 };
}

/** Top players at his position by the award formula: the Pro Bowl. */
function proBowl(save: RebuildSave, me: Player): boolean {
  const off = ["QB", "RB", "WR", "TE"].includes(me.p);
  const sc = (x: Player) => (off ? offScore(save.stats[x.id] ?? {}) : defScore(votedLine(save, x)));
  const conf = save.teams[me.t]?.conf;
  const peers = save.players.filter((x) => x.p === me.p && x.t >= 0 && save.teams[x.t]?.conf === conf).sort((a, b) => sc(b) - sc(a) || b.ovr - a.ovr);
  const spots = Math.max(2, (STARTERS[me.p] ?? 1) + 1);
  return peers.slice(0, spots).some((x) => x.id === me.id) && (save.stats[me.id]?.gp ?? 0) >= 8;
}

function seasonLineOf(w: NflWorld, p: CareerPlayer, season: number): SeasonLine {
  const pro = w.pro as ProState;
  const save = pro.league;
  const me = leagueMe(save, p) as Player;
  const reg = save.stats[me.id] ?? {};
  const tm = save.teams[me.t];
  const last = save.history[save.history.length - 1];
  const row = last?.rows.find((x) => x.t === me.t);
  const fin = last?.finish[me.t] ?? 0;
  const finish = ["Missed the playoffs", "Lost in the Wild Card round", "Lost in the Divisional round", "Lost the conference championship", "Lost the championship game", "Champions"][fin] ?? "";
  void reg;
  const book = pro.lines?.[String(season)] ?? { gp: 0, gs: 0, stats: {} };
  return { season, stage: "pro", team: tm?.n ?? "Free agent", ab: tm?.ab ?? "FA", gp: book.gp, gs: book.gs, stats: { ...book.stats }, record: row ? `${row.w}-${row.l}${row.ties ? `-${row.ties}` : ""}` : "", finish: me.t >= 0 ? finish : "Unsigned", awards: save.awards.filter((x) => x.s === season && x.id === me.id && x.k !== "opow" && x.k !== "dpow" && x.k !== "rpow").map((x) => AWARD_LABEL[x.k]), ovr: me.ovr };
}

/** Run the offseason until it reaches `stage`, keeping him in the league with his own ratings. */
function advanceToStage(save: RebuildSave, p: CareerPlayer, stage: string) {
  const keep = leagueMe(save, p);
  const copy = keep ? { ...keep, a: { ...keep.a } } : null;
  simOffseason(save, { auto: true, stopAt: stage as never });
  // The league's yearly retirements and progression never touch him: he decides when he's done, the career grows him.
  if (copy && !leagueMe(save, p)) {
    save.players.push(copy);
    if (copy.t >= 0) save.depth[copy.t] = autoDepth(rosterOf(save, copy.t));
  }
  syncMe(save, p);
  trimLeague(save);
}

/** The offseason decisions, one at a time. */
function decideTodos(w: NflWorld, p: CareerPlayer): Todo[] {
  const pro = w.pro as ProState;
  const save = pro.league;
  const me = leagueMe(save, p);
  const done = pro.decided ?? [];
  // (He said it was his last one, and it was. One year more, once.)
  const last = w.tale?.bye;
  if (!done.includes("retire") && last && save.season >= last.y)
    return [{ id: "p:retire", kind: "decision", title: last.more || p.age >= 40 ? "Time to retire" : "One more year?", note: last.more ? "One more, you said. That was it." : "You said it was the last one.", options: [{ id: "retire", label: "Retire" }, ...(last.more || p.age >= 40 ? [] : [{ id: "play", label: "One more year" }])] }];
  const late = lateNow(w, p);
  if (!done.includes("retire") && late !== "no" && (pro.unsigned ?? 0) < 2) {
    const over = late === "over";
    return [{ id: "p:retire", kind: "decision", title: over ? "Time to retire" : "One more year?", note: [`You're ${p.age}.`, trainerLine(late, p.pos, p.age), !me || me.t < 0 ? "No team has you under contract." : ""].filter(Boolean).join(" "), options: over ? [{ id: "retire", label: "Retire" }] : [{ id: "play", label: late === "last" ? "One last season" : "One more year" }, { id: "retire", label: "Retire" }] }];
  }
  if (!done.includes("retire") && (p.age >= 31 || !me || me.t < 0 || p.wear >= 85)) {
    // Two seasons without a team, or 40: the call is made for him.
    const done2 = (pro.unsigned ?? 0) >= 2 || (p.age >= 40 && !lateOn());
    const opts = done2 ? [{ id: "retire", label: "Retire" }] : [{ id: "play", label: "Keep playing" }, { id: "retire", label: "Retire" }];
    return [{ id: "p:retire", kind: "decision", title: done2 ? "Time to retire" : "Keep playing?", note: done2 ? "Nobody has called for two seasons." : retireNote(p, me), options: opts }];
  }
  if (!done.includes("contract") && me && me.t >= 0 && yearsLeft(me.k, save.season + 1) <= 0) {
    const offer = lateDeal(w, p, me, lastOne(w, resignOffer(save, me)));
    const tm = save.teams[me.t];
    const opts = [{ id: "test", label: "Test free agency", note: "Hear what every team offers" }];
    if (offer) opts.unshift({ id: "resign", label: `Re-sign with the ${tm?.nick}`, note: `${offer.years} ${w.tale?.mended && offer.years === 1 ? "year" : "years"}, ${money(offer.apy)} a year` });
    return [{ id: "p:contract", kind: "contract", title: "Your contract is up", note: offer ? `The ${tm?.nick} want you back.` : `The ${tm?.nick} are moving on.`, options: opts }];
  }
  if (pro.offers) {
    return [{ id: "p:fa", kind: "contract", title: "Free agency: pick your team", note: pro.offers.length ? ["Offers on the table.", "Some teams found somebody else. The offers are a little lower now.", "Camp opens in a few days. This is about what's left."][Math.min(2, pro.waited ?? 0)]! : "No offers yet. You can wait for a call.", options: [...pro.offers.map((o) => ({ id: String(o.t), label: save.teams[o.t]?.n ?? "", c: save.teams[o.t]?.c ?? "#374151", note: `${o.years} year${o.years === 1 ? "" : "s"}, ${money(o.apy)} a year` })), { id: "wait", label: "Wait for a better call" }] }];
  }
  if (!done.includes("trade") && me && me.t >= 0) {
    return [{ id: "p:camp", kind: "decision", title: "Next season", note: "Training camp opens soon.", options: [{ id: "camp", label: "Report to camp" }, { id: "trade", label: "Ask for a trade", note: "The team may move you, and some won't like it" }] }, ...numberChoice(w, p, me)];
  }
  return [{ id: "p:camp-open", kind: "advance", title: "Training camp", note: "Camp battles, cut-downs, then the season." }, ...numberChoice(w, p, me)];
}

/** Another number before the season (number-choice.ts): asked once. */
export function numberChoice(w: NflWorld, p: CareerPlayer, me: Player | undefined): Todo[] {
  const save = w.pro?.league;
  if (!numberOn() || !save || !me || me.t < 0 || w.numAsked === save.season) return [];
  const mates = save.players.filter((x) => x.t === me.t && x.id !== me.id);
  const wearer = mates.filter((x) => x.j === p.num).sort((a, b) => b.ovr - a.ovr)[0];
  return numberTodo("p:num", "nfl", p.pos, p.num, new Set(mates.map((x) => x.j)), wearer && wearer.ovr >= 72 ? wearer.n : undefined);
}
/** Whether his club keeps a man who neither starts nor helps (hard-truths.ts). */
function keptOn(w: NflWorld, p: CareerPlayer, me: Player, started: number, facts: Fact[], notes: string[]) {
  const pro = w.pro as ProState;
  const save = pro.league;
  if (me.t < 0) return;
  delete w.stand?.gone;
  const i = me.k ? save.season - me.k.s : -1;
  const tied = yearsLeft(me.k, save.season + 1) > 1 && (me.k!.base[i] ?? 0) + (me.k!.pro[i] ?? 0) >= 2 * minSalary(me.exp);
  if (!mayLose(w.seed)) return;
  const { st, verdict } = judge(w.stand ?? {}, started < 4 && me.ovr < 74, w.hist.filter((h) => h.stage === "pro").length, tied);
  w.stand = st;
  const tm = save.teams[me.t]!;
  if (verdict === "warn") {
    facts.push({ k: "roster.doubt", t: "Heard they're looking at other men" });
    notes.push(WARNING);
  }
  if (verdict !== "out") return;
  const tied1 = yearsLeft(me.k, save.season + 1) > 0;
  const t = me.t;
  me.t = -1;
  me.st = "fa";
  delete me.k;
  save.depth[t] = autoDepth(rosterOf(save, t));
  pro.t = -1;
  delete pro.role;
  facts.push({ k: "cut", t: `Released by the ${tm.n}` });
  notes.push(tied1 ? `The ${tm.nick} cut you loose. They're going with somebody else at your spot.` : `The ${tm.nick} didn't bring you back. They're going with somebody else at your spot.`);
}
/** Let go: a small deal from whoever needs him most, if anybody calls. */
export function smallDeal(w: NflWorld, p: CareerPlayer, me: Player): { t: number; years: number; apy: number }[] {
  const save = w.pro!.league;
  if (!wayBack(w.stand?.outs ?? 1, p.age, me.ovr, makeRng(mixSeed(w.seed, `wayback:${save.season}`)).next())) return [];
  const t = save.teams.map((_, i) => i).filter((i) => i !== w.pro!.t).sort((a, b) => needAt(save, b, me.p) - needAt(save, a, me.p) || a - b)[0];
  return t === undefined ? [] : [{ t, years: 1, apy: minSalary(me.exp) }];
}

/** Where the late years have him (late.ts), for the season about to be played. */
export function lateNow(w: NflWorld, p: CareerPlayer): Late {
  if (!lateOn() || !w.pro) return "no";
  return lateStep(p.pos, p.age, 0, w.lastRun !== undefined && w.pro.league.season >= w.lastRun);
}
/** His own team's offer in the late years: one year for less, then a camp invite at the minimum. */
export function lateDeal(w: NflWorld, p: CareerPlayer, me: Player, offer: { years: number; apy: number } | null) {
  const late = lateNow(w, p);
  if (!offer || late === "no" || late === "over") return offer;
  return { years: 1, apy: late === "smaller" ? Math.max(minSalary(me.exp), Math.round(offer.apy * lateMoney(p.pos, p.age))) : minSalary(me.exp) };
}
/** What the others offer in the late years. The summer he is first told, and a last season, always have one camp that will have him. */
export function lateList(w: NflWorld, p: CareerPlayer, me: Player, offers: { t: number; years: number; apy: number }[]) {
  const late = lateNow(w, p);
  if (late === "no" || late === "over") return offers;
  if (late === "smaller" && offers.length) return offers.map((o) => ({ ...o, ...lateDeal(w, p, me, o)! }));
  const save = w.pro!.league;
  // (The warning comes a season ahead: the phone is never silent the same summer.)
  const first = offers[0] ?? (late === "last" || w.warned === save.season ? { t: save.teams.map((_, t) => t).filter((t) => t !== me.t).sort((a, b) => needAt(save, b, me.p) - needAt(save, a, me.p) || a - b)[0]!, years: 1, apy: 0 } : undefined);
  return first ? [{ t: first.t, years: 1, apy: minSalary(me.exp) }] : [];
}

function retireNote(p: CareerPlayer, me: Player | undefined): string {
  if (!me || me.t < 0) return "No team has you under contract.";
  if (p.wear >= 85) return "You hurt every morning now, and it takes longer to go away.";
  return `You're ${p.age}, and it gets a little harder every year.`;
}

const money = (k: number) => (k >= 1000 ? `$${(k / 1000).toFixed(k >= 10000 ? 0 : 1)}M` : `$${k}K`);

/** Whoever has said it is his last season signs for one. */
export const lastOne = <T extends { years: number } | null>(w: NflWorld, offer: T): T => (offer && w.tale?.bye ? { ...offer, years: 1 } : offer);

/** What his team offers to keep him, if it wants him at all. */
export function resignOffer(save: RebuildSave, me: Player): { years: number; apy: number } | null {
  const place = proPlace(save, { id: me.id, pos: me.p });
  const wanted = place > 0 && place <= (DEPTH_SIZE[me.p] ?? 3) - 1 && me.ovr >= 60;
  if (!wanted) return null;
  const apy = Math.round(marketApy(me.p, me.ovr, me.age, me.exp, capScale(save.cap)) * 0.96);
  const years = me.age <= 27 ? 4 : me.age <= 30 ? 3 : me.age <= 32 ? 2 : 1;
  return { years, apy: Math.max(apy, minSalary(me.exp)) };
}

/** Offers in free agency: teams that need his position and can fit him. */
export function faOffers(save: RebuildSave, me: Player, seed: number): { t: number; years: number; apy: number }[] {
  const rng = rngFor(seed, "fa", save.season, me.id);
  const base = marketApy(me.p, me.ovr, me.age, me.exp, capScale(save.cap));
  const rows: { t: number; v: number }[] = [];
  for (let t = 0; t < save.teams.length; t++) {
    if (t === me.t) continue;
    const v = needAt(save, t, me.p) + rng.normal() * 0.15;
    rows.push({ t, v });
  }
  const n = me.ovr >= 80 ? 4 : me.ovr >= 70 ? 3 : me.ovr >= 62 ? 2 : me.ovr >= 56 ? 1 : 0;
  return rows
    .sort((a, b) => b.v - a.v)
    .slice(0, n)
    .map(({ t, v }) => ({ t, years: me.age <= 27 ? 3 + rng.int(2) : me.age <= 31 ? 2 : 1, apy: Math.max(minSalary(me.exp), Math.round(base * clamp(0.85 + v * 0.2, 0.8, 1.25))) }));
}

/** How often he can wait before camp, and what every wait costs him. */
export const WAITS = 3, WAIT_COST = 0.88;
/** He waits: the teams that needed him least have found somebody else, the others offer a little less. Null: it is camp, nobody asks any more. */
export function waitOffers(pro: ProState, save: RebuildSave, me: Player): ProState["offers"] | null {
  const n = (pro.waited = (pro.waited ?? 0) + 1), left = pro.offers ?? [];
  if (n >= WAITS || !left.length) return null;
  const need = (o: { t: number }) => needAt(save, o.t, me.p);
  const stay = left.length > 1 ? left.filter((o) => o !== [...left].sort((a, b) => need(a) - need(b))[0]) : left;
  return stay.map((o) => ({ ...o, years: Math.max(1, Math.min(o.years, n > 1 ? 2 : o.years)), apy: Math.max(minSalary(me.exp), Math.round(o.apy * WAIT_COST)) }));
}
/** Where he would stand on that team's chart by rating alone, from 1. */
export const standsAt = (save: RebuildSave, me: Player, t: number) => 1 + save.players.filter((x) => x.t === t && x.id !== me.id && x.p === me.p && x.st === "act" && x.ovr >= me.ovr).length;
/** Good enough that no team would keep him off its 53: among the men it dresses at his spot, the last one not counted, and 60 at least. */
export const belongs = (save: RebuildSave, me: Player, t: number) => me.ovr >= 60 && standsAt(save, me, t) <= Math.max(1, (DEPTH_SIZE[me.p] ?? 3) - 1);
/** What a club pays somebody it calls the day before camp, against his price. */
const LAST_CALL = 0.6;
/** Camp opens and he has no team: the one that needs him most calls, for a year. Nobody does if he is no better than what they have. */
export function lastCall(save: RebuildSave, me: Player): number | null {
  if (me.t >= 0) return null;
  const teams = save.teams.map((_, t) => t).filter((t) => belongs(save, me, t)).sort((a, b) => needAt(save, b, me.p) - needAt(save, a, me.p) || a - b);
  const price = Math.round(marketApy(me.p, me.ovr, me.age, me.exp, capScale(save.cap)) * LAST_CALL), floor = minSalary(me.exp);
  // (The one that needs him most and has the money; if none has, the one that needs him most makes room, as with every offer.)
  const t = teams.find((x) => capSheet(save, x).space >= price) ?? teams[0];
  if (t === undefined) return null;
  signMe(save, me, t, 1, Math.max(floor, price), true);
  return t;
}

/** Sign him to a team: a new deal from next season. `whole`: it lasts as many seasons as it says (before, one signed in the summer ran out a year early). */
export function signMe(save: RebuildSave, me: Player, t: number, years: number, apy: number, whole = false, /** What was agreed; without it the usual share. */ guaranteed = Math.round(apy * years * 0.45), minBase = minSalary(me.exp)) {
  const season = save.season + (save.off ? 1 : 0);
  me.k = buildDeal({ apy, years, guaranteed, signedSeason: whole ? season : save.season, fromSeason: season, minBase });
  if (me.t !== t) {
    if (me.t >= 0) save.depth[me.t] = autoDepth(rosterOf(save, me.t).filter((x) => x.id !== me.id));
    me.t = t;
  }
  me.st = "act";
  save.depth[t] = autoDepth(rosterOf(save, t));
}

/** He asks for a trade: the team that needs him most takes him for a player of about his value at the same spot. */
export function tradeMe(save: RebuildSave, me: Player, seed: number): number | null {
  const rng = rngFor(seed, "trade-ask", save.season);
  let best = -1;
  let bv = -Infinity;
  for (let t = 0; t < save.teams.length; t++) {
    if (t === me.t) continue;
    const v = needAt(save, t, me.p) + rng.normal() * 0.2;
    if (v > bv) {
      bv = v;
      best = t;
    }
  }
  if (best < 0 || rng.next() < 0.3) return null;
  const from = me.t;
  const back = rosterOf(save, best).filter((x) => x.p === me.p && x.st === "act").sort((a, b) => Math.abs(a.ovr - me.ovr) - Math.abs(b.ovr - me.ovr))[0];
  me.t = best;
  if (back) back.t = from;
  save.depth[from] = autoDepth(rosterOf(save, from));
  save.depth[best] = autoDepth(rosterOf(save, best));
  return best;
}

/** Finish the offseason: free agency, the draft of others, camp, the cut to 53, a new season. */
export function finishOffseason(w: NflWorld, p: CareerPlayer, facts: Fact[], notes: string[]) {
  const pro = w.pro as ProState;
  const save = pro.league;
  const before = snapshot(save, p);
  // (Without this the league gives him a new deal like anybody else, a year before he would be asked. Also in a career begun before Dec 28, 2026.)
  save.own = meId(p);
  // (Turned everything down: he used to end up on somebody's practice squad.)
  // (Let go and nobody had anything: the phone doesn't ring on the last day either.)
  const free = leagueMe(save, p), called = free && !(rosterOn(w) && w.stand?.gone) ? lastCall(save, free) : null;
  if (called !== null) notes.push(`The ${save.teams[called]?.nick} called on the last day before camp: one year.`);
  advanceToStage(save, p, "__none__");
  // advanceToStage stops when the offseason is over (the new season has started).
  if (save.off) {
    let guard = 20;
    while (save.off && guard-- > 0) {
      const r = advanceOffseason(save, true);
      if (!r.ok) break;
    }
  }
  syncMe(save, p);
  const me = leagueMe(save, p);
  readChanges(w, p, before, facts, notes);
  if (me && me.t >= 0 && me.st === "act" && before.st !== "act") facts.push({ k: "roster.made", t: `Made the ${save.teams[me.t]?.nick ?? ""} 53-man roster` });
  pro.phase = "season";
  pro.decided = [];
  delete pro.offers;
  delete pro.waited;
  delete pro.talk;
  trimLeague(save);
}

// ---------------------------------------------------------------- Hall of Fame

export interface HofInput {
  k: string;
  t: string;
  v: number;
}

/**
 * What the world kept for the vote, as the shared legacy score reads it. The log has no seasons, so a pro title takes one he was a champion in from
 * his book: one filed twice (seasons before Dec 29, 2026) lands on the same season and counts once.
 */
export function votedOn(log: readonly { k: string; v?: number | string }[], hist: readonly SeasonLine[]): FiledFact[] {
  const won = hist.filter((h) => h.stage === "pro" && h.finish === "Champions").map((h) => h.season);
  let n = 0;
  return log.map((f, i) => ({ ...f, s: f.k === "title" && f.v === "pro" && won.length ? won[Math.min(n++, won.length - 1)]! : -1 - i, at: 0 }));
}

/** The Hall of Fame vote: awards, All-Pro and Pro Bowl years, titles, records and career numbers for his position. */
export function hofVote(hist: SeasonLine[], facts: { k: string; v?: number | string }[], pos: string): { score: number; inputs: HofInput[]; result: "in" | "out" } {
  const pro = hist.filter((h) => h.stage === "pro");
  const count = (k: string) => facts.filter((f) => f.k === k).length;
  const tot = (k: string) => pro.reduce((s, h) => s + (h.stats[k] ?? 0), 0);
  const seasons = pro.filter((h) => h.gp >= 8).length;
  const inputs: HofInput[] = [
    { k: "mvp", t: "MVP awards", v: count("mvp") * 22 },
    { k: "allpro", t: "First-team All-Pro years", v: count("allpro") * 10 },
    { k: "allstar", t: "Pro Bowl years", v: count("allstar") * 3.5 },
    { k: "award", t: "Other league awards", v: count("award") * 5 },
    { k: "title", t: "Championships", v: eachTitleOnce(votedOn(facts, hist)).filter((f) => f.k === "title" && f.v === "pro").length * 7 },
    { k: "record", t: "League records", v: count("record") * 6 },
    { k: "seasons", t: "Seasons as a regular", v: Math.max(0, seasons - 5) * 2 },
  ];
  const career: Record<string, [string, number, number]> = {
    QB: ["pyd", 35000, 25],
    RB: ["ryd", 9000, 25],
    WR: ["recyd", 11000, 25],
    TE: ["recyd", 7500, 25],
    EDGE: ["sack", 95, 25],
    LB: ["tkl", 1200, 25],
    CB: ["dint", 40, 25],
    S: ["dint", 35, 25],
  };
  const c = career[pos];
  if (c) inputs.push({ k: "career", t: `Career ${c[0] === "pyd" ? "passing yards" : c[0] === "ryd" ? "rushing yards" : c[0] === "recyd" ? "receiving yards" : c[0] === "sack" ? "sacks" : c[0] === "tkl" ? "tackles" : "interceptions"}`, v: Math.round(clamp(tot(c[0]) / c[1], 0, 1.6) * c[2]) });
  const score = Math.round(inputs.reduce((s, x) => s + x.v, 0));
  return { score, inputs: inputs.map((x) => ({ ...x, v: Math.round(x.v * 10) / 10 })), result: score >= 60 ? "in" : "out" };
}

export { POS_ATTRS, ovrFrom };
