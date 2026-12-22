/**
 * Rebuild NHL — your Assistant GM, what needs you, which nights are worth watching, and simming to
 * the next decision. Pure.
 *
 * stepDay() is the one way the screens move a season on: it runs the league day with the jobs you
 * handed off, then the room, the news and other teams' offers.
 */
import { race, nightNews, weekStars } from "./awards";
import { advanceDay, morning, type DayHooks, type DayReport } from "./flow";
import { HockeySim, type BenchPlan, type Box } from "./engine";
import { autoLines, dressedSkaters, lineProblems } from "./lines";
import { note, pushNews } from "./news";
import { capHit, capSheet, clauseOf } from "./office";
import { openRequests, peopleWeek, room, trackPromises } from "./people";
import { hashId } from "./ratings";
import { ROSTER_MAX } from "./rules";
import { activeOf, commitGame, dayText, gameOpts, gamesOn, leagueOrder, playerOf, playoffField, rosterOf, ROUND_NAME, standings, type GameReport, type HSave } from "./season";
import { hardBlocks, shopPlayer, teamMode } from "./trade";
import { isF, type HGame, type HPlayer, type HTeam } from "./types";

export type AssistJob = "roster" | "lines" | "resign" | "draft" | "market" | "camp";
export const JOBS: { k: AssistJob; label: string; note: string }[] = [
  { k: "roster", label: "Daily roster moves", note: "Injured reserve, call-ups and send-downs. You can still make any move yourself." },
  { k: "lines", label: "The line sheet", note: "Your coach resets the lines before every game." },
  { k: "resign", label: "Expiring deals", note: "Qualifying offers and re-signings before July 1." },
  { k: "draft", label: "The draft", note: "Your scouts make every pick." },
  { k: "market", label: "Free agency", note: "Signs players who fit a need and the cap." },
  { k: "camp", label: "Training camp", note: "Signs prospects who are ready and sets the opening roster." },
];
export const hands = (save: HSave, k: AssistJob) => !!save.assist?.[k];

// ---------------------------------------------------------------- is the roster legal tonight?

/** What stops your team from playing tonight, in a sentence (null = nothing). Healed players are only a problem once there's no room for them. */
export function rosterProblem(save: HSave): string | null {
  if (save.phase === "offseason") return null;
  const nhl = activeOf(save, save.team);
  const ok = nhl.filter((p) => !p.inj);
  if (save.phase === "season" && save.day <= save.deadline && nhl.length > ROSTER_MAX) return `You have ${nhl.length} players. The limit is ${ROSTER_MAX}.`;
  if (ok.filter((p) => p.p === "G").length < 2) return "You need two healthy goalies.";
  if (ok.filter((p) => p.p === "D").length < 6) return "You need six healthy defensemen.";
  if (ok.filter((p) => isF(p.p)).length < 12) return "You need twelve healthy forwards.";
  const s = capSheet(save, save.team);
  if (save.phase === "season" && s.space < 0) return "You're on pace to finish over the cap.";
  if (save.phase === "playoffs") {
    const l = save.lines;
    const dressed = [...dressedSkaters(l), ...l.g].reduce((n, id) => n + capHit(playerOf(save, id) ?? ({} as HPlayer), save.season), 0);
    if (dressed > save.cap) return "The 20 players you dress must fit under the cap in the playoffs.";
  }
  return null;
}
export const linesProblem = (save: HSave) => lineProblems(save.lines, activeOf(save, save.team))[0] ?? null;

// ---------------------------------------------------------------- nights worth watching

export interface Interest {
  score: number;
  why: string;
}
/** How much tonight's game matters, and the reason to say so. 60 and up is flagged. */
export function gameInterest(save: HSave, g: HGame, rows = standings(save)): Interest {
  const me = save.team;
  const them = g.h === me ? g.a : g.h;
  const T = save.teams[them] as HTeam;
  const mine = save.teams[me] as HTeam;
  if (g.po) {
    const s = save.po?.rounds[g.po - 1]?.find((x) => (x.hi === g.h || x.lo === g.h) && (x.hi === g.a || x.lo === g.a));
    const w = s ? (s.hi === me ? s.w : [s.w[1], s.w[0]]) : [0, 0];
    const why = w[0] === 3 && w[1] === 3 ? "Game 7." : w[0] === 3 ? "Win and you're through." : w[1] === 3 ? "Lose and your season is over." : `${ROUND_NAME[g.po - 1]}, game ${g.gn}.`;
    return { score: w[0] === 3 || w[1] === 3 ? 100 : 80, why };
  }
  const list: Interest[] = [];
  const a = rows[me];
  const b = rows[them];
  if (a && b) {
    const order = leagueOrder(rows).map((r) => r.t);
    const left = 84 - a.gp;
    const near = Math.abs(a.pts - b.pts);
    if (left <= 25 && mine.conf === T.conf) {
      const { field, divs } = playoffField(save, mine.conf, rows);
      const inn = field.includes(me);
      const line = [...rows].filter((r) => (save.teams[r.t] as HTeam).conf === mine.conf).sort((x, y) => y.pts - x.pts)[7]?.pts ?? 0;
      if (Math.abs(a.pts - line) <= 6 && near <= 8) list.push({ score: 78, why: `${T.nick} are ${near === 0 ? "level with you" : `${near} point${near === 1 ? "" : "s"} ${b.pts > a.pts ? "ahead of" : "behind"} you`} in the playoff race.` });
      else if (inn && mine.div === T.div && (divs[mine.div] ?? [])[0] !== undefined && near <= 5) list.push({ score: 70, why: `First place in the ${mine.div} is on the line.` });
    }
    if (a.gp >= 15 && order.indexOf(them) < 3) list.push({ score: 64, why: `${T.nick} have one of the three best records in the league.` });
    if (a.gp >= 15 && mine.div === T.div && near <= 4 && order.indexOf(me) < 20) list.push({ score: a.gp >= 45 && near <= 2 ? 62 : 52, why: `${near === 0 ? "Level on points" : `${near} point${near === 1 ? "" : "s"} apart`} in the ${mine.div}.` });
  }
  // Someone of yours is close to a round number.
  for (const p of rosterOf(save, me)) {
    if (p.p === "G" || p.inj) continue;
    const c = (save.pre[p.id]?.g ?? 0) + (save.car[p.id] ?? []).reduce((n, x) => n + (x[2].g ?? 0), 0) + (save.stats[p.id]?.g ?? 0);
    const next = [300, 400, 500, 600, 700, 800, 900, 1000].find((x) => x > c);
    if (next && next - c === 1) list.push({ score: 72, why: `${p.n} is one goal from ${next} in his career.` });
  }
  const gone = save.tradeLog?.filter((r) => r.s === save.season && save.day - r.d < 60 && ((r.a === me && r.b === them) || (r.b === me && r.a === them)))[0];
  if (gone) list.push({ score: 62, why: `First look at ${T.nick} since the trade.` });
  if (save.day === 0 || (a && a.gp === 0)) list.push({ score: 75, why: "Opening night." });
  const top = list.sort((x, y) => y.score - x.score)[0];
  return top ?? { score: 30, why: mine.div === T.div ? "Division game." : "" };
}
export const isKeyNight = (save: HSave, g: HGame | undefined) => !!g && gameInterest(save, g).score >= 60;

// ---------------------------------------------------------------- what needs you

export interface Decision {
  k: "roster" | "lines" | "request" | "offer" | "deadline" | "key" | "stage";
  t: string;
  /** Player it's about. */
  id?: string;
}
export function decisions(save: HSave): Decision[] {
  const out: Decision[] = [];
  if (save.phase === "offseason") return out;
  const bad = hands(save, "roster") && !rosterProblem(save)?.includes("cap") ? null : rosterProblem(save);
  if (bad) out.push({ k: "roster", t: bad });
  for (const p of openRequests(save)) out.push({ k: "request", t: `${p.n} has asked for a trade.`, id: p.id });
  const n = liveOffers(save).length;
  if (n) out.push({ k: "offer", t: n === 1 ? "A team has made you a trade offer." : `${n} teams have made you trade offers.` });
  if (save.phase === "season" && save.day <= save.deadline && save.deadline - save.day <= 3) out.push({ k: "deadline", t: save.deadline === save.day ? "The trade deadline is today." : `The trade deadline is in ${save.deadline - save.day} day${save.deadline - save.day === 1 ? "" : "s"}.` });
  return out;
}

export const liveOffers = (save: HSave) => room(save).offers.filter((x) => save.day - x.d <= 6 && !hardBlocks(save, x.o).length);

/** Now and then a team calls about one of your players. Sellers get calls about veterans, everyone else about depth. */
function maybeOffer(save: HSave): boolean {
  if (save.phase !== "season" || save.day > save.deadline || save.day < 12) return false;
  const st = room(save);
  st.offers = st.offers.filter((x) => save.day - x.d <= 6);
  if (st.offers.length >= 2) return false;
  const near = save.deadline - save.day <= 14;
  if (hashId(`${save.seed}:call:${save.season}:${save.day}`) % 100 >= (near ? 24 : 6)) return false;
  const selling = teamMode(save, save.team) === "sell";
  const pool = activeOf(save, save.team).filter((p) => !p.inj && p.ovr >= 73 && clauseOf(p, save.season) !== "NMC" && (selling ? p.age >= 27 : p.ovr <= 82) && (p.at ?? -99) < save.day - 20);
  const p = pool[hashId(`${save.seed}:who:${save.season}:${save.day}`) % Math.max(1, pool.length)];
  if (!p) return false;
  const best = shopPlayer(save, p.id)[0];
  if (!best) return false;
  st.offers.push({ o: best.offer, why: best.why, d: save.day });
  pushNews(save, note(save, "you", `The ${(save.teams[best.t] as HTeam).nick} called about ${p.n}. Their offer is on your desk.`, save.team, p.id));
  return true;
}

// ---------------------------------------------------------------- moving the season

const hooksFor = (save: HSave): DayHooks => ({
  upkeepMine: () => hands(save, "roster"),
  watch: (s) => s.watch ?? [],
  beforeGames: (s) => {
    if (hands(s, "lines")) s.lines = autoLines(activeOf(s, s.team), s.coaches[s.team]);
  },
});

/** After any set of games is booked: records and milestones, and whether promises are being kept. */
function afterNight(save: HSave, reports: GameReport[]) {
  nightNews(save, reports);
  if (reports.some((r) => r.g.h === save.team || r.g.a === save.team)) trackPromises(save, new Set([...dressedSkaters(save.lines), ...save.lines.g.slice(0, 1)]));
}

export interface Step extends DayReport {
  /** Players of yours who were hurt today and will miss two weeks or more. */
  hurt: HPlayer[];
  requests: HPlayer[];
  offer: boolean;
}
/** One day of the league, with everything around it. */
export function stepDay(save: HSave): Step {
  const was = save.phase;
  const before = new Set(activeOf(save, save.team).filter((p) => p.inj).map((p) => p.id));
  let hurt: HPlayer[] = [];
  const h = hooksFor(save);
  const report = advanceDay(save, {
    ...h,
    afterGames: (s, r) => {
      afterNight(s, r.games);
      hurt = activeOf(s, s.team).filter((p) => p.inj && p.inj.d >= 14 && !before.has(p.id));
    },
  });
  let requests: HPlayer[] = [];
  let offer = false;
  if (was === "season" && save.phase === "season") {
    if (save.day % 7 === 0) {
      requests = peopleWeek(save);
      weekStars(save);
    }
    offer = maybeOffer(save);
    if (save.day === save.allStar[0]) allStars(save);
  } else if (was === "playoffs" && save.phase === "playoffs" && save.day % 7 === 0) peopleWeek(save);
  return { ...report, hurt, requests, offer };
}

function allStars(save: HSave) {
  const pick = [...race(save, "hart", 26), ...race(save, "norris", 8), ...race(save, "vezina", 4)].map((x) => x.p);
  const mine = [...new Set(pick.filter((p) => p.t === save.team).map((p) => p.n))];
  pushNews(save, note(save, "award", mine.length ? `All-Star weekend: ${mine.join(", ")} represent${mine.length === 1 ? "s" : ""} your team.` : "All-Star weekend. Nobody from your team made it this year.", save.team));
}

/** Why a sim should stop after this step (null = carry on). `key` = also stop on nights worth watching. */
export function stopFor(save: HSave, step: Step, key: boolean): string | null {
  if (save.phase === "offseason") return "The season is over.";
  const p = step.requests[0];
  if (p) return `${p.n} has asked for a trade.`;
  if (step.offer) return "A team has made you a trade offer.";
  const star = step.hurt.sort((a, b) => b.ovr - a.ovr)[0];
  if (star && star.ovr >= 80) return `${star.n} is hurt (${star.inj?.t.toLowerCase()}): ${(star.inj?.d ?? 0) >= 900 ? "out for the season" : `about ${Math.round((star.inj?.d ?? 0) / 7)} weeks`}.`;
  const d = decisions(save).find((x) => x.k === "roster");
  if (d) return d.t;
  if (save.phase === "season" && save.day === save.deadline - 3) return "Three days to the trade deadline.";
  if (save.phase === "season" && save.day === save.deadline) return "Trade deadline day.";
  if (key) {
    const g = gamesOn(save, save.day).find((x) => x.h === save.team || x.a === save.team);
    if (g && isKeyNight(save, g)) return `${dayText(save, save.day)}: ${gameInterest(save, g).why}`;
  }
  return null;
}

// ---------------------------------------------------------------- behind the bench

/** Get behind the bench for tonight's game. The day's league business runs first so the lineups are final. */
export function startLive(save: HSave): HGame | null {
  const g = gamesOn(save, save.day).find((x) => x.h === save.team || x.a === save.team);
  if (!g || rosterProblem(save)) return null;
  const h = hooksFor(save);
  morning(save, h);
  h.beforeGames?.(save);
  save.live = g.id;
  save.call[g.id] ??= [];
  return g;
}
export const liveGame = (save: HSave): HGame | undefined => (save.live ? [...save.schedule.filter((g) => g.d === save.day), ...(save.po?.games ?? [])].find((g) => g.id === save.live && g.hs == null) : undefined);

/** The game as it stands after the periods you've already sent out (rebuilt from your saved plans, so it's always the same game). */
export function liveSim(save: HSave, g: HGame): HockeySim {
  const sim = new HockeySim(gameOpts(save, g));
  const side = g.h === save.team ? 0 : 1;
  for (const plan of save.call[g.id] ?? []) {
    if (sim.done) break;
    sim.setPlan(side, plan);
    if (sim.period < 3) sim.playPeriod();
    else sim.overtime();
  }
  return sim;
}
/** Send the next period out with this plan. The plan is saved before the period is played. */
export function playNext(save: HSave, g: HGame, plan: BenchPlan): HockeySim {
  (save.call[g.id] ??= []).push(plan);
  return liveSim(save, g);
}
/** Finish the game you're coaching (the bench runs any periods left the usual way) and book it. */
export function finishLive(save: HSave): Box | null {
  const g = liveGame(save);
  delete save.live;
  if (!g) return null;
  const sim = liveSim(save, g);
  const side = g.h === save.team ? 0 : 1;
  let guard = 0;
  while (!sim.done && guard++ < 12) {
    sim.setPlan(side, undefined);
    if (sim.period < 3) sim.playPeriod();
    else sim.overtime();
  }
  const box = sim.box();
  const r = commitGame(save, g, box);
  pushNews(save, r.news.filter((n) => n.tm === save.team || n.t.includes("for the season")));
  afterNight(save, [r]);
  return box;
}
