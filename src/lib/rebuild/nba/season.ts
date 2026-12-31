/**
 * Rebuild NBA — the calendar. A season runs a day at a time: regular season, the play-in,
 * four playoff rounds, then the offseason (offseason.ts). This file plays the days, moves the
 * phases along and decides when "sim to my next decision" should stop.
 */
import { whole } from "../portions";
import { eachSeat } from "./seats";
import { seasonAwards } from "./awards";
import { dailyEvents } from "./events";
import { confOrder, playGame, setModes, standings } from "./league";
import { dailyOffice } from "./office";
import { seasonReview } from "./people";
import { storySeason } from "./story";
import { proposeVote } from "./votes";
import { isUser, byId, pushInbox, pushNews, type NbaSave, type Playoffs, type SeasonHist, type Series } from "./save";
import { BX, type NGame, type NPlayer } from "./types";

export const isRegular = (g: NGame) => g.k === undefined || g.k === "reg" || g.k === "cup" || g.k === "cupko";
export const todays = (save: NbaSave) => save.games.filter((g) => g.d === save.day && g.hs === undefined);
export const userGameToday = (save: NbaSave) => save.games.find((g) => g.d === save.day && g.hs === undefined && (g.h === save.team || g.a === save.team));
export function nextUserGame(save: NbaSave): NGame | undefined {
  let best: NGame | undefined;
  for (const g of save.games) if (g.hs === undefined && g.d >= save.day && (g.h === save.team || g.a === save.team) && (!best || g.d < best.d)) best = g;
  return best;
}
export const gamesLeft = (save: NbaSave) => save.games.some((g) => g.hs === undefined);

export interface DayReport {
  day: number;
  /** The user's game, if he played. */
  mine?: NGame;
  /** His players hurt today. */
  hurt: NPlayer[];
  /** The phase changed (regular season over, a round ended…). */
  turned?: string;
}

// ---------------------------------------------------------------- playoffs

const HOME_GAMES = [1, 1, 0, 0, 1, 0, 1];
const GAME_GAP = [0, 2, 5, 7, 9, 11, 13];

function addGame(save: NbaSave, g: Omit<NGame, "id">): NGame {
  const game: NGame = { id: save.nid++, ...g };
  save.games.push(game);
  return game;
}

/** The regular season is over: awards, then the play-in (or straight to the bracket). */
export function endRegularSeason(save: NbaSave) {
  save.aw = seasonAwards(save);
  if (save.asg) save.aw.asg = save.asg.teams;
  if (save.aw.mvp) pushNews(save, { k: "award", t: `${save.aw.mvp.n} is the MVP`, x: save.aw.mvp.x, tm: save.aw.mvp.t, p: save.aw.mvp.id });
  const po: Playoffs = { pi: [], seeds: [[], []], series: [] };
  save.po = po;
  const d = save.day + 2;
  if (!save.lg.playIn) {
    for (const conf of [0, 1]) po.seeds[conf] = confOrder(save, conf).slice(0, 8).map((r) => r.t);
    startRound(save, 1, d + 1);
    save.phase = "po";
    return;
  }
  for (const conf of [0, 1]) {
    const order = confOrder(save, conf).map((r) => r.t);
    po.seeds[conf] = order.slice(0, 6);
    const pi = order.slice(6, 10);
    po.pi.push({ teams: pi, out: [] });
    addGame(save, { d, h: pi[0]!, a: pi[1]!, k: "pi", rd: 0, sr: conf * 10 + 1 });
    addGame(save, { d, h: pi[2]!, a: pi[3]!, k: "pi", rd: 0, sr: conf * 10 + 2 });
  }
  save.phase = "playin";
  pushNews(save, { k: "league", t: "The regular season is over. The play-in starts in two days.", x: "Seeds 7 and 8 play for the seventh seed. Seeds 9 and 10 play to stay alive." });
}

function playInStep(save: NbaSave): boolean {
  const po = save.po!;
  let allDone = true;
  for (const conf of [0, 1]) {
    const pi = po.pi[conf]!;
    if (pi.eight !== undefined) continue;
    const g1 = save.games.find((g) => g.k === "pi" && g.sr === conf * 10 + 1);
    const g2 = save.games.find((g) => g.k === "pi" && g.sr === conf * 10 + 2);
    const g3 = save.games.find((g) => g.k === "pi" && g.sr === conf * 10 + 3);
    if (!g1 || !g2 || g1.hs === undefined || g2.hs === undefined) {
      allDone = false;
      continue;
    }
    const w1 = g1.hs > g1.as! ? g1.h : g1.a;
    const l1 = w1 === g1.h ? g1.a : g1.h;
    const w2 = g2.hs > g2.as! ? g2.h : g2.a;
    const l2 = w2 === g2.h ? g2.a : g2.h;
    pi.seven = w1;
    if (!pi.out.includes(l2)) pi.out.push(l2);
    if (!g3) {
      addGame(save, { d: save.day + 2, h: l1, a: w2, k: "pi", rd: 0, sr: conf * 10 + 3 });
      allDone = false;
      continue;
    }
    if (g3.hs === undefined) {
      allDone = false;
      continue;
    }
    pi.eight = g3.hs > g3.as! ? g3.h : g3.a;
    pi.out.push(pi.eight === g3.h ? g3.a : g3.h);
    po.seeds[conf] = [...po.seeds[conf]!.slice(0, 6), pi.seven, pi.eight];
  }
  return allDone;
}

function startRound(save: NbaSave, rd: number, d0: number) {
  const po = save.po!;
  const rows = standings(save);
  const mk = (conf: number, sr: number, a: number, b: number, sa: number, sb: number) => {
    // Home court: the better seed; in the Finals, the better record.
    let hi = a;
    let lo = b;
    let sh = sa;
    let sl = sb;
    const flip = conf === 2 ? rows[b]!.pct > rows[a]!.pct || (rows[b]!.pct === rows[a]!.pct && rows[b]!.pf - rows[b]!.pa > rows[a]!.pf - rows[a]!.pa) : sb < sa;
    if (flip) {
      hi = b;
      lo = a;
      sh = sb;
      sl = sa;
    }
    const s: Series = { rd, conf, sr, hi, lo, sh, sl, w: [0, 0], d0 };
    po.series.push(s);
    addGame(save, { d: d0, h: hi, a: lo, k: "po", rd, sr: conf * 10 + sr });
  };
  if (rd === 1) {
    for (const conf of [0, 1]) {
      const s = po.seeds[conf]!;
      [
        [0, 7],
        [3, 4],
        [2, 5],
        [1, 6],
      ].forEach(([a, b], sr) => mk(conf, sr, s[a!]!, s[b!]!, a! + 1, b! + 1));
    }
    return;
  }
  const prev = po.series.filter((s) => s.rd === rd - 1);
  const winner = (s: Series) => (s.w[0] === 4 ? { t: s.hi, seed: s.sh } : { t: s.lo, seed: s.sl });
  if (rd === 4) {
    const e = winner(prev.find((s) => s.conf === 0)!);
    const w = winner(prev.find((s) => s.conf === 1)!);
    mk(2, 0, e.t, w.t, e.seed, w.seed);
    return;
  }
  for (const conf of [0, 1]) {
    const list = prev.filter((s) => s.conf === conf).sort((a, b) => a.sr - b.sr);
    for (let i = 0; i < list.length; i += 2) {
      const a = winner(list[i]!);
      const b = winner(list[i + 1]!);
      mk(conf, i / 2, a.t, b.t, a.seed, b.seed);
    }
  }
}

export const ROUND_NAME = ["Play-in", "First round", "Conference semifinals", "Conference finals", "The Finals"];
export const seriesOf = (save: NbaSave, g: NGame) => save.po?.series.find((s) => s.rd === g.rd && s.conf * 10 + s.sr === g.sr);
export const seriesText = (save: NbaSave, s: Series) => {
  const [a, b] = s.w;
  const hi = save.teams[s.hi]!.ab;
  const lo = save.teams[s.lo]!.ab;
  if (a === b) return a === 0 ? "Series starts" : `Series tied ${a}-${b}`;
  const lead = a > b ? hi : lo;
  const top = Math.max(a, b);
  return `${lead} ${top === 4 ? "win" : "lead"} ${top}-${Math.min(a, b)}`;
};

function finalsMvp(save: NbaSave, champ: number, finals: Series): NPlayer | undefined {
  const tot = new Map<number, number>();
  for (const g of save.games) {
    if (g.k !== "po" || g.rd !== 4) continue;
    const box = save.box[g.id];
    if (!box) continue;
    for (const ln of g.h === champ ? box.hl : box.al) tot.set(ln[BX.i]!, (tot.get(ln[BX.i]!) ?? 0) + ln[BX.pts]! + (ln[BX.orb]! + ln[BX.drb]!) * 0.8 + ln[BX.ast]! * 1.1 + ln[BX.stl]! * 1.5 + ln[BX.blk]! * 1.5);
  }
  void finals;
  const top = [...tot].sort((a, b) => b[1] - a[1])[0];
  return top ? save.players[top[0]] : undefined;
}

/** How far each team went, for the history book (0 missed, 1 play-in, 2 first round … 5 lost the Finals, 6 champion). */
function finishes(save: NbaSave): number[] {
  const po = save.po!;
  const out = save.teams.map(() => 0);
  for (const pi of po.pi) for (const t of pi.teams) out[t] = 1;
  for (const s of po.series) {
    out[s.hi] = Math.max(out[s.hi]!, s.rd + 1);
    out[s.lo] = Math.max(out[s.lo]!, s.rd + 1);
  }
  if (po.champ !== undefined) out[po.champ] = 6;
  return out;
}

function playoffStep(save: NbaSave): string | undefined {
  const po = save.po!;
  let turned: string | undefined;
  // Book today's results into their series and line up the next game.
  for (const g of save.games) {
    if (g.k !== "po" || g.d !== save.day || g.hs === undefined) continue;
    const s = seriesOf(save, g);
    if (!s) continue;
    const won = g.hs > g.as! ? g.h : g.a;
    s.w[won === s.hi ? 0 : 1]++;
    const played = s.w[0] + s.w[1];
    if (s.w[0] < 4 && s.w[1] < 4) {
      const home = HOME_GAMES[played] ? s.hi : s.lo;
      addGame(save, { d: s.d0 + GAME_GAP[played]!, h: home, a: home === s.hi ? s.lo : s.hi, k: "po", rd: s.rd, sr: g.sr! });
    } else {
      const w = save.teams[won]!;
      const lost = save.teams[won === s.hi ? s.lo : s.hi]!;
      if (s.rd < 4) pushNews(save, { k: "league", t: `${w.n} knock out the ${lost.n}, 4-${Math.min(s.w[0], s.w[1])}`, x: `${ROUND_NAME[s.rd]} · ${save.teams[won]!.conf === 0 ? "East" : "West"}`, tm: won });
      if (lost === save.teams[save.team]) turned = "out";
    }
  }
  const round = Math.max(0, ...po.series.map((s) => s.rd));
  const open = po.series.filter((s) => s.rd === round && s.w[0] < 4 && s.w[1] < 4);
  if (round > 0 && !open.length && po.champ === undefined) {
    if (round === 4) {
      const f = po.series.find((s) => s.rd === 4)!;
      const champ = f.w[0] === 4 ? f.hi : f.lo;
      po.champ = champ;
      const mvp = finalsMvp(save, champ, f);
      if (mvp) {
        po.fmvp = mvp.id;
        (mvp.hon ??= []).push(`${save.season} Finals MVP`);
        if (save.aw) save.aw.fmvp = { id: mvp.id, n: mvp.n, t: champ, x: "Best player in the Finals" };
      }
      for (const p of save.players) if (p.t === champ) (p.hon ??= []).push(`${save.season} Champion`);
      pushNews(save, { k: "league", t: `${save.teams[champ]!.city} ${save.teams[champ]!.n} are the champions`, x: `They beat the ${save.teams[champ === f.hi ? f.lo : f.hi]!.n} 4-${Math.min(f.w[0], f.w[1])}.${mvp ? ` Finals MVP: ${mvp.n}.` : ""}`, tm: champ });
      closeSeason(save);
      return "champion";
    }
    startRound(save, round + 1, save.day + 3);
    turned = turned ?? "round";
  }
  return turned;
}

/** Write the season into the history book and open the offseason. */
export function closeSeason(save: NbaSave) {
  const po = save.po!;
  const rows = standings(save);
  const fin = finishes(save);
  const f = po.series.find((s) => s.rd === 4);
  const champ = po.champ ?? 0;
  const top = (k: string, fn: (p: NPlayer) => number) => {
    const list = save.players.filter((p) => p.t >= 0 && p.s.gp >= 58).sort((a, b) => fn(b) - fn(a));
    const p = list[0];
    return p ? { k, n: p.n, t: p.t, v: Math.round(fn(p) * 10) / 10 } : null;
  };
  const hist: SeasonHist = {
    s: save.season,
    champ,
    runner: f ? (champ === f.hi ? f.lo : f.hi) : 0,
    rec: rows.map((r, t) => [r.w, r.l, fin[t]!]),
    aw: save.aw ?? { all: [], def: [], rook: [] },
    team: save.team,
    lead: [top("Points", (p) => p.s.pts / p.s.gp), top("Rebounds", (p) => (p.s.orb + p.s.drb) / p.s.gp), top("Assists", (p) => p.s.ast / p.s.gp)].filter((x): x is NonNullable<typeof x> => !!x),
  };
  save.hist.push(hist);
  seasonReview(save);
  const clear = (s: NbaSave) => {
    s.offers = [];
    s.inbox = s.inbox.filter((i) => !i.done && i.k !== "injury" && i.k !== "offer" && i.k !== "deadline" && i.k !== "key").slice(0, 10);
  };
  eachSeat(save, (s) => {
    seasonReview(s);
    clear(s);
  });
  storySeason(save);
  proposeVote(save);
  save.phase = "off";
  save.off = { step: "recap" };
  clear(save);
}

// ---------------------------------------------------------------- a day

/** Play today's games (all of them, or all but the user's when he's playing his own) and run the day's business. */
export function simDay(save: NbaSave, opts: { skipMine?: boolean; mine?: { g: NGame; hurt: string[] } } = {}): DayReport {
  const rep: DayReport = { day: save.day, hurt: [] };
  if (save.phase === "off") return rep;
  // The user's game was already played live: book its injuries with the rest of the day.
  if (opts.mine) {
    rep.mine = opts.mine.g;
    for (const id of opts.mine.hurt) {
      const p = byId(save, id);
      if (p && p.t === save.team) rep.hurt.push(p);
    }
  }
  dailyOffice(save);
  for (const g of todays(save)) {
    const mine = g.h === save.team || g.a === save.team;
    if (mine && opts.skipMine) continue;
    const res = playGame(save, g);
    if (mine) {
      rep.mine = g;
      for (const id of res.hurt) {
        const p = byId(save, id);
        if (p && p.t === save.team) rep.hurt.push(p);
      }
    }
    // In a friends league every GM hears about his own injuries.
    if (save.league)
      for (const id of res.hurt) {
        const p = byId(save, id);
        if (p && p.t !== save.team && isUser(save, p.t)) rep.hurt.push(p);
      }
  }
  finishDay(save, rep);
  return rep;
}

/** Everything after the day's games: injuries to report, the day's business, the phase, tomorrow. */
export function finishDay(save: NbaSave, rep: DayReport) {
  for (const p of rep.hurt) {
    const mine = p.t === save.team;
    const d = p.inj?.d ?? 0;
    const long = d >= 999 ? "He's out for the season." : d ? `Out about ${d <= 6 ? "a few days" : d <= 10 ? "a week" : d <= 17 ? "two weeks" : d <= 45 ? `${Math.round(d / 7)} weeks` : Math.round(d / 30) <= 1 ? "a month" : `${Math.round(d / 30)} months`}.` : "";
    pushNews(save, { k: "inj", t: `${p.n}: ${p.inj?.t ?? "injured"}`, x: long, tm: mine ? save.team : p.t, p: p.id });
    if (p.inj && p.inj.d >= 8 && ((p.want ?? 0) >= 18 || p.ovr >= 78)) pushInbox(save, { k: "injury", t: `${p.n} is hurt`, x: `${p.inj?.t ?? "Injured"}. ${long}`, ref: p.id }, p.t);
  }
  if (save.phase === "reg") {
    dailyEvents(save);
    if (!save.games.some((g) => isRegular(g) && g.hs === undefined) && !save.games.some((g) => g.hs === undefined)) {
      endRegularSeason(save);
      rep.turned = "regular";
    }
  } else if (save.phase === "playin") {
    if (playInStep(save)) {
      startRound(save, 1, save.day + 2);
      save.phase = "po";
      rep.turned = "playin";
    }
  } else if (save.phase === "po") {
    const t = playoffStep(save);
    if (t) rep.turned = t;
  }
  if (save.phase !== "off") {
    save.day++;
    // Skip days with nothing on (the gap before the playoffs, between rounds).
    if (save.phase !== "reg") {
      const next = Math.min(...save.games.filter((g) => g.hs === undefined).map((g) => g.d));
      // Days off still heal.
      while (Number.isFinite(next) && next > save.day) {
        save.day++;
        if (save.day < next) dailyOffice(save);
      }
    }
    if (save.day % 14 === 0 && save.phase === "reg") setModes(save);
  }
}

/** Is the user's team still playing (in the play-in or alive in the bracket)? */
export function stillAlive(save: NbaSave): boolean {
  if (save.phase === "reg") return true;
  const po = save.po;
  if (!po) return false;
  const t = save.team;
  if (save.phase === "playin") return po.seeds.some((s) => s.includes(t)) || po.pi.some((p) => p.teams.includes(t) && !p.out.includes(t));
  if (!po.seeds.some((s) => s.includes(t))) return false;
  return !po.series.some((s) => (s.hi === t && s.w[1] === 4) || (s.lo === t && s.w[0] === 4));
}

export type StopWhy = "game" | "key" | "inbox" | "phase" | "season" | "limit";

/**
 * Sim ahead until something needs the user: a key night (if he wants those), a new item in
 * his inbox, the trade deadline, the end of the regular season, his playoff game, the offseason.
 */
export function simToDecision(save: NbaSave, opts: { maxDays?: number; stopAtGame?: boolean; keyOf?: (g: NGame) => string | null } = {}): { why: StopWhy; days: number; note?: string } {
  return whole(decisionSteps(save, opts));
}

/** The same days with a stop after each one, for a screen that has to go on painting. */
export function* decisionSteps(save: NbaSave, opts: { maxDays?: number; stopAtGame?: boolean; keyOf?: (g: NGame) => string | null } = {}): Generator<void, { why: StopWhy; days: number; note?: string }> {
  let days = 0;
  const max = opts.maxDays ?? 400;
  const seen = new Set(save.inbox.filter((i) => !i.done).map((i) => i.id));
  while (save.phase !== "off" && days < max) {
    const mine = userGameToday(save);
    if (mine && days > 0) {
      if (opts.stopAtGame) return { why: "game", days };
      if (save.phase !== "reg" && stillAlive(save)) return { why: "game", days, note: "Playoff game" };
      const key = save.settings.keyStop && opts.keyOf ? opts.keyOf(mine) : null;
      if (key) return { why: "key", days, note: key };
    }
    const rep = simDay(save);
    days++;
    if (rep.turned) return { why: rep.turned === "champion" ? "season" : "phase", days, note: rep.turned };
    const fresh = save.inbox.find((i) => !i.done && !seen.has(i.id));
    if (fresh) return { why: "inbox", days, note: fresh.t };
    yield;
  }
  return { why: save.phase === "off" ? "season" : "limit", days };
}

/** Sim one day, or to the user's next game day (stopping the morning of it). */
export function simToNextGame(save: NbaSave): number {
  return whole(nextGameSteps(save));
}

export function* nextGameSteps(save: NbaSave): Generator<void, number> {
  let days = 0;
  if (userGameToday(save)) {
    simDay(save);
    return 1;
  }
  while (save.phase !== "off" && !userGameToday(save) && days < 30) {
    simDay(save);
    days++;
    yield;
  }
  return days;
}
