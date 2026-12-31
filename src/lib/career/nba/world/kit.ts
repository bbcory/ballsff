import { endingOn } from "../../ending";
import { newBumps } from "@/lib/injuries-more";
import { newHard } from "../../hard-truths";
import { many } from "@/lib/many";
import { newSchools } from "../../school-life";
import { CHAPTER_AGENT } from "./state";
/**
 * Career · Basketball world — the one door the shared screens use (WorldKit). Every function takes the world and gives
 * back a new one: the world handed in is never changed, and the same step always leads to the same place.
 */
import { earning, minutesAfter, skipped } from "./minutes";
import { makeRng, mixSeed } from "@/lib/games/rng";
import { dpoyRace, mvpRace, rookieRace, sixthRace } from "@/lib/rebuild/nba/awards";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { dateText } from "@/lib/rebuild/nba/cba";
import { prospects } from "@/lib/rebuild/nba/draft";
import { confOrder, standings } from "@/lib/rebuild/nba/league";
import { byId } from "@/lib/rebuild/nba/save";
import { clamp, CONF_NAME } from "@/lib/rebuild/nba/types";
import type { CareerPlayer, GameAsk, GameResult, Now, Person, SeasonView, WorldKit } from "../../contract";
import { ballot, collegeAct, collegeAsk, collegePlayed, collegeRole, collegeTodos, confStandings, NON_WEEKS, NT_ROUND, posCoachWord, roundName, startCollege, WEEKS } from "./college";
import { AGENTS, draftView, logMock, preAct, preTodos, showAsk, showPlayed, startPre } from "./draft";
import { GEAR } from "./gear";
import { goingTo, hsAct, hsAsk, hsPlayed, inRegional, moreGames, offersNba, hsTodos, ORIGINS, standingOf, startHs, starsOf } from "./hs";
import { nameAfterCollege, OPEN } from "../../prospect";
import { isStar, runLeague, startLeague, syncMe, teamView } from "./league";
import { madeName, proCoach, YEAR } from "./people";
import { proAct, proAsk, proPlayed, proRole, proTodos, startPro } from "./pro";
import { HOOP_TALKS, talkOf } from "./talks";
import { fullNameOf, meId, overall } from "./ratings";
import { SCENES } from "./scenes";
import { CONFS, SCHOOLS, stateOf } from "./schools";
import { simGame } from "./sim";
import { fitAsk, fitNumbers } from "./nums";
import { Log, type HoopsWorld, type HStep } from "./state";
import { autoScore, train, trust } from "./week";
import { follow, keep, schoolYear, watching } from "../tale/world";

const copy = (w: HoopsWorld): HoopsWorld => structuredClone(w);

/** What the shared legacy score reads (career/math.ts `legacyOf`). */
const COUNTS = new Set(["mvp", "allpro", "allstar", "title", "record", "milestone", "allamerican", "award"]);
function finish(w: HoopsWorld, p: CareerPlayer, log: Log): HStep {
  w.n++;
  follow(w);
  fitNumbers(w, log.num ?? p.num);
  const won = log.facts.filter((f) => COUNTS.has(f.k)).map((f) => ({ ...f, s: w.season, at: w.n }));
  if (won.length) w.book = [...(w.book ?? []), ...won];
  const player: NonNullable<HStep["player"]> = {};
  if (log.points) player.points = log.points;
  if (log.breaks) player.breaks = log.breaks;
  if (log.wear !== undefined) player.wear = log.wear;
  if (log.age !== undefined) player.age = log.age;
  if (log.num !== undefined) player.num = log.num;
  if (log.origin !== undefined) player.origin = log.origin;
  if (log.fans !== undefined) player.fans = log.fans;
  return { world: w, facts: log.facts, ...(Object.keys(player).length ? { player } : {}), ...(log.notes.length ? { notes: log.notes } : {}), ...(log.results.length ? { results: log.results } : {}) };
}

/** Where in the league's calendar each part of his school year sits. */
const weekDay = (wk: number) => 34 + wk * 7;

/** Keep the pro league moving behind college, never much at once. */
function behind(w: HoopsWorld) {
  // High school was last season: the pro league, on its real date, waits for him to get to college and catch up to it.
  if (w.stage === "college" && w.col) runLeague(w.lg, w.season, w.col.ph === "season" ? weekDay(w.col.wk) : w.col.ph === "review" ? 200 : 152 + (w.col.br?.rd ?? 0) * 5, 30);
}

function nextYear(w: HoopsWorld, p: CareerPlayer, s: number, yr: number, log: Log, o: { stay?: boolean | undefined; promise?: "start" | "minutes" | "develop" | undefined } = {}): CareerPlayer {
  w.season++;
  // The league turns the page first: its draft is held, and next season's prospects head to their schools.
  runLeague(w.lg, w.season, 0);
  log.age = p.age + 1;
  log.wear = clamp((log.wear ?? p.wear) - 40, 0, 100);
  w.stage = "college";
  const him = { ...p, age: p.age + 1, wear: log.wear };
  startCollege(w, him, s, yr, log, { ...(o.stay ? { stay: true } : {}), ...(o.promise ? { promise: o.promise } : {}) });
  schoolYear(w);
  return him;
}

export const kit: WorldKit<HoopsWorld> = {
  sport: "nba",
  origins: ORIGINS,

  create({ player, seed, year }) {
    const lg = startLeague(seed >>> 0);
    // `year` is the fall of his senior year, so it ends in year + 1. A career made after the data file's own draft has
    // gone by starts later, and the league plays its own seasons on until he gets there.
    const w: HoopsWorld = { v: 1, seed: seed >>> 0, season: Math.max(year + 1, lg.season - 1), stage: "hs", n: 0, id: meId(player), lg, home: stateOf(player.town), origin: (player.climb && player.origin === OPEN) || ORIGINS.some((o) => o.id === player.origin) ? player.origin : "smalltown", hist: [], mock: [], tp: 0, best: {}, missed: 0, fans: 0, fac: [], ...(player.climb ? { short: true as const } : {}), ...(arcadeOn() ? { lines: {} } : {}), ...(newSchools() ? { schools: true as const } : {}), ...(newHard() ? { hard: true as const } : {}), ...(newBumps() ? { bumps: true as const } : {}), ...(arcadeOn() ? { hall: true as const } : {}), ...(player.sight ? { sight: true as const } : {}) };
    startHs(w, player);
    fitNumbers(w, player.num);
    return w;
  },

  now(w, p): Now {
    const base = { stage: w.stage, season: w.season };
    if (w.stage === "hs") {
      const hs = w.hs!;
      const k = hs.games.filter((g) => g.res).length;
      const when = hs.step === "games" ? `Game ${k + 1} of ${hs.games.length}` : hs.step === "visits" ? "Visits" : hs.step === "top3" ? "Top three" : hs.step === "signed" ? "Summer" : "Signing day";
      return { ...base, when, team: { name: hs.school, ab: hs.school.slice(0, 4).toUpperCase(), c: hs.c, c2: hs.c2 }, todos: hsTodos(w, p) };
    }
    if (w.stage === "college") {
      const c = w.col!;
      const s = SCHOOLS[c.s]!;
      const g = c.games[c.games.length - 1];
      const when = c.ph === "season" ? (c.wk <= NON_WEEKS ? `Week ${c.wk}` : `Week ${c.wk}, ${CONFS[s.conf]!.short} play`) : c.ph === "ct" ? (g ? roundName(c, g) : "Conference tournament") : c.ph === "nt" ? (NT_ROUND[g?.rd ?? 0] ?? "National tournament") : c.ph === "portal" ? "Transfer portal" : "After the season";
      return { ...base, when, team: { name: s.name, ab: s.ab, c: s.c, c2: s.c2 }, todos: collegeTodos(w, p) };
    }
    if (w.stage === "predraft") {
      const e = w.pre!;
      const s = SCHOOLS[w.col!.s]!;
      const when = { agent: "Declared", show: "Showcase", combine: "Combine week", interview: "Interviews", pick: "Workouts", workout: "Workouts", stay: "Withdrawal deadline", lottery: "Lottery night", night: "Draft night", undrafted: "After the draft", done: "Draft night" }[e.step];
      return { ...base, when, team: { name: s.name, ab: s.ab, c: s.c, c2: s.c2 }, todos: preTodos(w, p) };
    }
    if (w.stage === "retired") return { ...base, when: "Retired", team: null, todos: [] };
    const pro = w.pro!;
    const me = byId(w.lg, w.id)!;
    const when = pro.ph === "season" ? (w.lg.phase === "reg" ? dateText(w.lg.season, w.lg.day) : "Playoffs") : { summer: "Summer League", camp: "Training camp", review: "After the season", deal: "Contract talks", free: w.lg.phase === "off" ? "Free agency" : "Looking for a team", retire: "Summer" }[pro.ph];
    return { ...base, when, team: me.t >= 0 ? teamView(w.lg, me.t) : null, todos: proTodos(w, p) };
  },

  act(w0, p, todo, input = {}): HStep {
    const w = copy(w0);
    const log = new Log();
    const score = input.score ?? (/^(drill|combine|workout):/.test(todo) ? autoScore(w, p, todo) : undefined);
    const inp = { ...input, ...(score === undefined ? {} : { score }) };
    let ok = true;
    if (w.stage === "hs" && todo === "skip") {
      // The games left, simmed one after another; each counts as it would have on its own.
      const hs = w.hs!;
      ok = offersNba() && hs.step === "games" && hs.games.some((g) => !g.res);
      const held = new Set(hs.offers.map((o) => o.s));
      let man = p;
      for (let i = 0; ok && i < hs.games.length; i++) {
        if (hs.games[i]!.res) continue;
        const r = skipped(w, fitAsk(w, man, hsAsk(w, man, i, "sim", earning(w))));
        log.results.push(r);
        log.wear = clamp(Math.round(((log.wear ?? man.wear) + r.wear) * 10) / 10, 0, 100);
        hsPlayed(w, man, i, r, log);
        hsStats(w, r);
        man = { ...man, wear: log.wear, ...(log.origin ? { origin: log.origin } : {}) };
      }
      // (One line for every school that came in while the games went by, not one for each night.)
      const fresh = hs.offers.filter((o) => !held.has(o.s)).map((o) => SCHOOLS[o.s]!.name);
      log.notes = log.notes.filter((n) => !/^(A college wants|Colleges want) you:/.test(n));
      if (fresh.length) log.note(`New offer${fresh.length > 1 ? "s" : ""}: ${fresh.slice(0, 3).join(", ")}${fresh.length > 3 ? ` and ${fresh.length - 3} more` : ""}.`);
      if (ok) behind(w);
    } else if (w.stage === "hs") {
      ok = hsAct(w, p, todo, inp, log);
      if (ok && w.hs!.step === "done") {
        const o = goingTo(w.hs!);
        const s = o.s;
        w.hist.push({ season: w.season, stage: "hs", team: w.hs!.school, ab: w.hs!.school.slice(0, 4).toUpperCase(), gp: w.hs!.gp ?? 0, gs: w.hs!.gp ?? 0, stats: { ...(w.hs!.stats ?? {}) }, record: `${w.hs!.games.filter((g) => g.res![0] > g.res![1]).length}-${w.hs!.games.filter((g) => g.res![0] < g.res![1]).length}`, finish: earning(w) && !inRegional(w.hs!) ? "Missed the regionals" : w.hs!.games.at(-1)!.res![0] > w.hs!.games.at(-1)!.res![1] ? (arcadeOn() ? "Won the regional final" : "Regional champions") : "Lost the regional final", awards: [], ovr: Math.round(overall(p)) });
        nextYear(w, p, s, 1, log, o.say ? { promise: o.say } : {});
        log.fact("stage", "college", `First day at ${SCHOOLS[s]!.name}`);
      } else if (ok) behind(w);
    } else if (w.stage === "college") {
      const r = collegeAct(w, p, todo, inp, log);
      if (r === "no") ok = false;
      else if (r === "declare") {
        startPre(w, p, log);
        log.fact("stage", "predraft");
      } else if (r !== "ok") nextYear(w, p, r.s, w.col!.yr + 1, log, r);
      else {
        if (todo === "skip" || todo.startsWith("sit:")) track(w, p, log);
        // (What the boards say at the end of a season can give him another name: prospect.ts.)
        const next = todo === "review" && w.prospect?.id ? nameAfterCollege(w.prospect.id, w.mock.at(-1)?.pick ?? null, "nba") : null;
        if (next) {
          w.prospect!.id = log.origin = next.id;
          log.fact("prospect", next.id, next.line);
          log.note(next.line);
        }
        behind(w);
      }
    } else if (w.stage === "predraft") {
      const r = preAct(w, p, todo, inp, log);
      if (r === "no") ok = false;
      else if (r === "back") {
        w.lg.players = w.lg.players.filter((x) => x.id !== w.id);
        delete w.pre;
        log.fact("stay", undefined, `Pulled out of the draft and went back to ${SCHOOLS[w.col!.s]!.name}`);
        nextYear(w, p, w.col!.s, w.col!.yr + 1, log, { stay: true });
      } else if (r === "pro") {
        startPro(w, p, log);
        bringRival(w, p.pos);
        log.fact("stage", "pro");
      }
    } else if (w.stage === "pro") {
      syncMe(w.lg, p);
      ok = proAct(w, p, todo, inp, log);
      // The league's own summer growth touched his copy in its books: he is what his career says, not that.
      if (p.open) syncMe(w.lg, p);
      if ((w.stage as string) === "retired") log.fact("stage", "retired");
    } else ok = false;
    if (!ok) return { world: w0, facts: [], notes: ["That isn't on the table right now."] };
    return finish(w, p, log);
  },

  ask(w, p, todo, mode, o): GameAsk {
    const id = todo.replace(/^game:/, "");
    const more = (a: GameAsk): GameAsk => (w.bumps ? { ...a, bumps: true } : a);
    if (w.stage === "hs") return more(watching(w, fitAsk(w, p, hsAsk(w, p, Number(id), mode, o?.earn))));
    if (w.stage === "college") return more(watching(w, fitAsk(w, p, collegeAsk(w, p, Number(id), mode, o?.earn))));
    if (w.stage === "predraft") return more(fitAsk(w, p, showAsk(w, p, mode, o?.earn)));
    const x = copy(w);
    syncMe(x.lg, p);
    return more(watching(x, fitAsk(x, p, proAsk(x, p, id, mode, o?.earn))));
  },

  sim: simGame,

  played(w0, p, todo, result: GameResult): HStep {
    const w = copy(w0);
    const log = new Log();
    const id = todo.replace(/^game:/, "");
    minutesAfter(w, result, log);
    keep(w, w.stage, result);
    if (w.stage === "hs") {
      hsPlayed(w, p, Number(id), result, log);
      hsStats(w, result);
      behind(w);
    } else if (w.stage === "college") {
      const wk = w.col!.wk;
      collegePlayed(w, p, Number(id), result, log);
      if (w.col!.wk !== wk || w.col!.ph !== "season") track(w, p, log);
      behind(w);
    } else if (w.stage === "predraft") showPlayed(w, p, result, log);
    else {
      syncMe(w.lg, p);
      proPlayed(w, p, id, result, log);
    }
    return finish(w, p, log);
  },

  season: (w, p) => seasonView(w, p),
  history: (w) => w.hist,
  people: (w) => people(w),
  scenes: SCENES,
  draft: (w, p) => draftView(w, p),
  draftNight: (w) => w.night ?? null,
  gear: GEAR,

  coaching(w) {
    const out: Record<string, number> = {};
    for (const g of ["fin", "sht", "ply", "def", "reb", "phy"]) {
      if (w.stage === "college" || w.stage === "predraft") out[g] = w.col!.pos.g === g ? 1.08 + w.col!.pos.good * 0.2 : 0.94 + w.col!.pos.good * 0.08;
      else if (w.stage === "pro") {
        const me = byId(w.lg, w.id);
        out[g] = clamp(1 + ((me && me.t >= 0 ? w.lg.fo[me.t]!.coach.dev : 66) - 70) * 0.009, 0.82, 1.25);
      } else out[g] = 0.95;
    }
    // The late bloomer is behind on skill and catches up fast while he's young.
    if (w.origin === "latebloomer" && w.hist.length < 6) for (const g of ["fin", "sht", "ply", "def", "reb"]) out[g] = out[g]! * 1.12;
    return { ...out, post: out["fin"]!, ft: out["sht"]! };
  },
  toward: (w) => w.tp,
  give(w0, part) {
    const w = copy(w0), log = new Log();
    train(w, log, part);
    return { world: w, points: log.points };
  },

  nudge(w0, who, by) {
    const w = copy(w0);
    if (who === "coach") trust(w, by / 3, 0);
    else if (w.stage === "college") trust(w, 0, by / 3);
    else trust(w, by / 8, 0);
    return w;
  },

  talks: (w, p) => (HOOP_TALKS.on ? talkOf(w, p) : null),
  mend: (w, p) => {
    fitNumbers(w, p.num);
    moreGames(w, p);
  },

  card(w, p) {
    const n = this.now(w, p);
    const t = n.team;
    const last = w.hist[w.hist.length - 1];
    const line = w.stage === "retired" ? (w.hof?.in ? "Hall of Fame" : many(w.hist.filter((h) => h.stage === "pro").length, "pro season")) : w.stage === "hs" ? `${w.origin === OPEN && !w.prospect ? "Not ranked yet" : `${starsOf(w.hs!.rs)} stars`}, ${w.hs!.offers.length} offer${w.hs!.offers.length === 1 ? "" : "s"}` : w.stage === "predraft" || w.stage === "college" ? (w.mock[w.mock.length - 1]?.pick ? `Mock draft: No. ${w.mock[w.mock.length - 1]!.pick}` : `${YEAR[w.col!.yr]} ${p.pos}`) : `${Math.round(overall(p))} overall${last?.awards[0] ? `, ${last.awards[0]}` : ""}`;
    const card = { team: t?.name ?? (w.stage === "retired" ? "Retired" : "Free agent"), ab: t?.ab ?? "", c: t?.c ?? "#3f3f46", c2: t?.c2 ?? "#e4e4e7", when: `${w.season - 1}-${String(w.season % 100).padStart(2, "0")}, ${n.when}`, line };
    // Retired, new look: the card keeps the team he finished with, as football's does.
    const was = !t && w.stage === "retired" && endingOn() ? [...w.hist].reverse().find((h) => h.stage === "pro") : undefined;
    if (!was) return card;
    const worn = w.lg.teams.find((x) => x.ab === was.ab);
    return { ...card, team: was.team, ab: was.ab, c: worn?.c ?? card.c, c2: worn?.c2 ?? card.c2, when: "Retired" };
  },
};

function hsStats(w: HoopsWorld, r: GameResult) {
  const hs = w.hs!;
  hs.gp = (hs.gp ?? 0) + 1;
  const s = (hs.stats ??= {});
  for (const [k, v] of Object.entries(r.stats)) s[k] = Math.round(((s[k] ?? 0) + v) * 10) / 10;
}
/** One point on the draft graph a week. */
function track(w: HoopsWorld, p: CareerPlayer, log: Log) {
  const c = w.col!;
  const when = c.ph === "season" ? `${YEAR[c.yr]} week ${Math.min(WEEKS, c.wk)}` : c.ph === "ct" ? `${YEAR[c.yr]} conference tournament` : `${YEAR[c.yr]} national tournament`;
  if (w.mock[w.mock.length - 1]?.when !== when) logMock(w, p, when, log);
}

const odds = (at: number) => (at === 1 ? "Leading" : at <= 3 ? "In the race" : at <= 10 ? "Outside shot" : at > 0 ? "Long way off" : "Not in it yet");
function seasonView(w: HoopsWorld, p: CareerPlayer): SeasonView {
  if (w.stage === "hs") {
    const hs = w.hs!;
    const next = hs.games.findIndex((g) => !g.res);
    return {
      schedule: hs.games.map((g, i) => ({ when: `Game ${i + 1}`, vs: g.opp, ab: g.ab, home: g.home, ...(g.res ? { result: `${g.res[0]}-${g.res[1]}`, won: g.res[0] > g.res[1] } : {}), ...(i === next ? { next: true } : {}) })),
      stats: hs.stats ?? {},
      standing: standingOf(w),
      ...(offersNba() && hs.offers.length ? { table: [...hs.offers].sort((a, b) => SCHOOLS[b.s]!.pr - SCHOOLS[a.s]!.pr).map((o) => ({ name: SCHOOLS[o.s]!.name, ab: SCHOOLS[o.s]!.ab, rec: `Interest ${Math.min(99, 80 + Math.round(o.hot * 12) + { start: 7, rotation: 4, earn: 0 }[o.role])}` })), tableName: "Colleges after you" } : {}),
      depth: [{ name: fullNameOf(p), ovr: Math.round(overall(p)), year: "Sr.", me: true }, ...hs.mates.filter((m) => m.p === p.pos).map((m) => ({ name: m.n, ovr: m.ovr, year: YEAR[m.yr]! }))],
      trust: [{ who: hs.coach, v: Math.round(hs.trust) }],
      awards: [],
    };
  }
  if (w.stage !== "pro" && w.col) {
    const c = w.col;
    const s = SCHOOLS[c.s]!;
    const table = confStandings(c, s.conf);
    const at = table.indexOf(c.s);
    const role = collegeRole(w, p);
    const list = ballot(w, p);
    const place = (l: typeof list, k: "v" | "def" = "v") => (l.some((x) => x.me) ? [...l].sort((a, b) => b[k] - a[k]).findIndex((x) => x.me) + 1 : 0);
    const next = c.games.findIndex((g) => !g.res);
    return {
      schedule: c.games.map((g, i) => ({ when: g.k === "non" || g.k === "conf" ? `Week ${g.wk}` : g.k === "ct" ? "Conf. tournament" : (NT_ROUND[g.rd ?? 0] ?? ""), vs: SCHOOLS[g.opp]!.name, ab: SCHOOLS[g.opp]!.ab, home: g.home, ...(g.res ? { result: `${g.res[0]}-${g.res[1]}`, won: g.res[0] > g.res[1] } : {}), ...(i === next ? { next: true } : {}) })),
      stats: c.stats,
      standing: `${c.w[c.s]}-${c.l[c.s]}, ${c.cw[c.s]}-${c.cl[c.s]} in the ${CONFS[s.conf]!.short}`,
      table: [...new Set([...table.slice(0, 8), ...(at >= 8 ? [c.s] : [])])].map((i) => ({ name: SCHOOLS[i]!.name, ab: SCHOOLS[i]!.ab, rec: `${c.w[i]}-${c.l[i]} (${c.cw[i]}-${c.cl[i]})`, ...(i === c.s ? { me: true } : {}) })),
      depth: role.depth,
      trust: [{ who: `${c.coach.n}, head coach`, v: Math.round(c.tr.hc) }, { who: `${c.pos.n}, works with the ${posCoachWord(c.pos.g)}`, v: Math.round(c.tr.ac) }],
      awards: c.gp < 8 ? [] : [{ name: "National Player of the Year", odds: odds(place(list)) }, { name: `${CONFS[s.conf]!.short} Player of the Year`, odds: odds(place(list.filter((x) => x.conf === s.conf))) }, ...(c.yr === 1 ? [{ name: "National Freshman of the Year", odds: odds(place(list.filter((x) => x.fr))) }] : [])],
    };
  }
  const x = copy(w);
  const save = x.lg;
  const me = byId(save, w.id);
  if (!me || !x.pro || w.stage === "retired") return { schedule: [], stats: {}, standing: "", depth: [], trust: [], awards: [] };
  syncMe(save, p);
  const s = me.s;
  const gl = me.s.gp === 0 && x.pro.glGp > 0;
  const stats = gl ? x.pro.glStats : { min: Math.round(s.min * 10) / 10, pts: s.pts, reb: s.orb + s.drb, orb: s.orb, ast: s.ast, stl: s.stl, blk: s.blk, tov: s.tov, fgm: s.fgm, fga: s.fga, tpm: s.tpm, tpa: s.tpa, ftm: s.ftm, fta: s.fta, pf: s.pf, pm: s.pm };
  if (me.t < 0) return { schedule: [], stats, standing: "Free agent", depth: [], trust: [], awards: [] };
  // (Traded in the summer: the season on this page is the one he played, for the club he played it for.)
  const t = arcadeOn() && save.phase === "off" && x.pro.t >= 0 && me.s.gp > 0 ? x.pro.t : me.t;
  // A rookie in the summer after his draft: the games still on the books are the season before he got here.
  const before = save.phase === "off" && me.exp === 0 && me.s.gp === 0;
  const mine = before ? [] : save.games.filter((g) => g.h === t || g.a === t).sort((a, b) => a.d - b.d);
  const at = mine.findIndex((g) => g.hs === undefined);
  const from = Math.max(0, (at < 0 ? mine.length : at) - 6);
  const rows = confOrder(save, save.teams[t]!.conf);
  const row = standings(save)[t]!;
  const role = proRole(x, p);
  const place = (l: { p: { id: string } }[]) => l.findIndex((r) => r.p.id === me.id) + 1;
  const spot = rows.findIndex((r) => r.t === t) + 1;
  return {
    schedule: mine.slice(from, from + 14).map((g) => {
      const o = save.teams[g.h === t ? g.a : g.h]!;
      const [a, b] = g.h === t ? [g.hs, g.as] : [g.as, g.hs];
      return { when: dateText(save.season, g.d), vs: `${o.city} ${o.n}`, ab: o.ab, home: g.h === t, ...(g.hs !== undefined ? { result: `${a}-${b}`, won: a! > b! } : {}), ...(g === mine[at] ? { next: true } : {}) };
    }),
    stats,
    standing: `${row.w}-${row.l}, ${spot} in the ${CONF_NAME[save.teams[t]!.conf]}`,
    table: rows.slice(0, 10).concat(spot > 10 ? [row] : []).map((r) => ({ name: save.teams[r.t]!.n, ab: save.teams[r.t]!.ab, rec: `${r.w}-${r.l}`, ...(r.t === t ? { me: true } : {}) })),
    depth: role.list.filter((y) => y.p === me.p || y.id === me.id).sort((a, b) => (role.mins[b.id] ?? 0) - (role.mins[a.id] ?? 0) || b.ovr - a.ovr).map((y) => ({ name: y.n, ovr: Math.round(y.ovr), year: y.exp === 0 ? "Rookie" : `Year ${y.exp + 1}`, ...(y.id === me.id ? { me: true } : {}) })),
    trust: [{ who: `${proCoach(w.seed, t, save.fo[t]!.coach)}, head coach`, v: Math.round(x.pro.trust) }],
    awards: s.gp < 10 ? [] : [{ name: "Most Valuable Player", odds: odds(place(mvpRace(save, 25))) }, { name: "Defensive Player of the Year", odds: odds(place(dpoyRace(save, 25))) }, ...(me.exp === 0 ? [{ name: "Rookie of the Year", odds: odds(place(rookieRace(save, 20))) }] : []), ...(s.gs < s.gp / 2 ? [{ name: "Sixth Man of the Year", odds: odds(place(sixthRace(save, 15))) }] : [])],
  };
}

// ---------------------------------------------------------------- the people around him

/**
 * Only the people this world decides. Family, the friend from home, the writer, the talk show and the veteran belong to
 * the story, which names them once per career. Nobody here is ever a real player or coach: scenes put words in their mouths.
 */
function people(w: HoopsWorld): Person[] {
  const named = (k: string) => madeName(makeRng(mixSeed(w.seed, `cast:${k}`)));
  const out: Person[] = [];
  if (w.hs) out.push({ role: "hsCoach", name: w.hs.coach, ...(w.stage === "hs" ? { trust: Math.round(w.hs.trust) } : {}), note: w.hs.school });
  const rival = rivalOf(w);
  out.push({ role: "rival", name: rival.name, note: rival.note });
  if (w.stage === "hs") {
    const m = w.hs!.mates[0];
    if (m) out.push({ role: "teammate", name: m.n, note: `Teammate, ${m.p}` });
  } else if (w.col && (w.stage === "college" || w.stage === "predraft")) {
    const c = w.col;
    const s = SCHOOLS[c.s]!;
    out.push({ role: "coach", name: c.coach.n, trust: Math.round(c.tr.hc), note: `${s.name}, year ${c.coach.yrs + 1}${c.coach.bad ? ". The seat is warm" : ""}` });
    out.push({ role: "posCoach", name: c.pos.n, trust: Math.round(c.tr.ac), note: `Works with the ${posCoachWord(c.pos.g)}` });
    const m = c.squad.filter((x) => !isStar(x.id)).sort((a, b) => Math.abs(a.yr - c.yr) - Math.abs(b.yr - c.yr) || a.id.localeCompare(b.id))[0];
    if (m) out.push({ role: "teammate", name: m.n, note: `Teammate, ${m.p}` });
  }
  const agent = AGENTS.find((a) => a.id === w.pre?.agent);
  if (agent) out.push({ role: "agent", name: w.tale?.chair ? CHAPTER_AGENT : agent.name, note: w.tale?.chair ? "Your agent" : agent.label });
  if (w.stage === "pro") {
    const me = byId(w.lg, w.id)!;
    if (me.t >= 0) {
      const tm = w.lg.teams[me.t]!;
      out.push({ role: "coach", name: proCoach(w.seed, me.t, w.lg.fo[me.t]!.coach), trust: Math.round(w.pro!.trust), note: tm.n });
      out.push({ role: "posCoach", name: named(`pos:${me.t}`), note: `${tm.n} assistant` });
      out.push({ role: "gm", name: named(`gm:${me.t}`), note: `${tm.n} front office` });
      out.push({ role: "owner", name: named(`owner:${me.t}`), note: tm.n });
    }
  }
  return out;
}
/** The man at his spot in his class he's always measured against. */
export function rivalOf(w: HoopsWorld): { name: string; note: string; id?: string } {
  const r = makeRng(mixSeed(w.seed, "rival"));
  const name = w.tale?.bell.name ?? madeName(r);
  const inLg = w.lg.players.find((x) => x.n === name);
  if (inLg) return { name, id: inLg.id, note: inLg.t >= 0 ? `${w.lg.teams[inLg.t]!.n}, ${Math.round(inLg.ovr)} overall` : inLg.pr ? `${inLg.col}. Mocks have him at No. ${inLg.pr.rk}` : "Out of the league" };
  if (w.stage === "hs") return { name, note: "Same spot, same class, more stars" };
  return { name, note: `${rivalSchool(w).name}` };
}
export const rivalSchool = (w: HoopsWorld) => {
  if (w.tale?.bell.s !== undefined) return SCHOOLS[w.tale.bell.s]!;
  const list = SCHOOLS.filter((s) => s.pr >= 78 && s.i !== w.col?.s);
  return list[(mixSeed(w.seed, "rivalS") >>> 0) % list.length]!;
};
/**
 * The rival comes out the year after him: the best prospect at his spot in the next class turns out to be him. (Never
 * in the same draft: a career's first class is the real one, and only he is added to it.)
 */
export function bringRival(w: HoopsWorld, pos: string) {
  const r = rivalOf(w);
  if (r.id) return;
  const x = prospects(w.lg).filter((y) => y.p === pos && y.id !== w.id && y.gen).sort((a, b) => a.pr!.rk - b.pr!.rk)[0];
  if (!x) return;
  x.n = r.name;
  x.col = rivalSchool(w).name;
}
