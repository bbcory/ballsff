/**
 * Rebuild — what Home (the headquarters screen) knows. Pure: reads a save, changes nothing.
 *
 * Everything here is computed from the save's real data. Sentences name this team, this opponent
 * and these numbers; nothing is filler and nothing is invented. Wording lives here, not in the
 * screen, so it can be tested for every time of year (tests in hq.test.ts).
 */
import { arcadeOn } from "./arcade";
import { whySits } from "./newcomer";
import { fmtMoney, lastSeason } from "./contracts";
import { lineupWarnings } from "./depth";
import { latestNews, type NewsItem } from "./news";
import { ACTIVE_MAX, capSheetNow, injuryLabel, rosterMax } from "./office";
import { goalMet, GOAL_LABEL, securityLabel, type GoalKind } from "./owner";
import { phaseOf, tradeStatus, type Phase } from "./phase";
import { POS_LABEL, STARTERS } from "./positions";
import {
  depthOf,
  divisionTables,
  isPlayed,
  playoffSeeds,
  rankTeams,
  ROUND_NAME,
  rosterOf,
  SEASON_OVER,
  standings,
  teamOverall,
  weekLabel,
  winnerOf,
  type RebuildSave,
  type Standing,
} from "./season";
import type { Player, Pos, ScheduledGame, StatLine } from "./types";

export const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
export const record = (r: { w: number; l: number; ties: number } | undefined) => (r ? (r.ties ? `${r.w}-${r.l}-${r.ties}` : `${r.w}-${r.l}`) : "0-0");

// ---------------------------------------------------------------- ratings and ranks

export interface UnitRanks {
  off: number;
  def: number;
  ovr: number;
  /** 1 = best of the league's teams. */
  offRank: number;
  defRank: number;
  ovrRank: number;
}

/** Every team's unit ratings with its league rank (ties share the better rank). */
export function leagueRanks(save: RebuildSave): UnitRanks[] {
  const all = save.teams.map((_, t) => teamOverall(save, t));
  const rank = (key: "off" | "def" | "ovr", v: number) => 1 + all.filter((x) => x[key] > v).length;
  return all.map((o) => ({ ...o, offRank: rank("off", o.off), defRank: rank("def", o.def), ovrRank: rank("ovr", o.ovr) }));
}

// ---------------------------------------------------------------- where the team stands

export interface Standpoint {
  row: Standing | undefined;
  /** Place in the division (1–4) and the division's name. */
  divPlace: number;
  division: string;
  /** Place in the conference by the real tiebreakers (1–16). */
  confPlace: number;
  /** Playoff seed if the season ended now (or the real seed once the field is set); null outside the field. */
  seed: number | null;
  /** Games behind the last playoff spot (0 when in the field). */
  back: number;
  /** "1st in the AFC North". */
  place: string;
  /** Short form for tight spots: "1st AFC North". */
  placeShort: string;
  /** "3 seed if it ended today", "1.5 games out of a playoff spot", "3 seed", "Missed the playoffs". Empty before any game is played. */
  race: string;
  /** Both on one line: "1st in the AFC North · 3 seed if it ended today". */
  line: string;
  /** Last results, oldest first (up to 5). */
  form: ("W" | "L" | "T")[];
  /** Current run: +3 = won three straight, −2 = lost two. */
  streak: number;
}

function streakOf(form: string[]): number {
  let n = 0;
  for (let i = form.length - 1; i >= 0; i--) {
    const x = form[i];
    if (x === "T") break;
    if (n === 0) n = x === "W" ? 1 : -1;
    else if ((n > 0) === (x === "W")) n += n > 0 ? 1 : -1;
    else break;
  }
  return n;
}

export function standpoint(save: RebuildSave, t = save.team): Standpoint {
  const rows = standings(save);
  const row = rows[t];
  const team = save.teams[t];
  const div = divisionTables(save).find((d) => d.conf === team?.conf && d.div === team?.div);
  const divPlace = (div?.teams.findIndex((r) => r.t === t) ?? 0) + 1;
  const confTeams = save.teams.map((x, i) => (x.conf === team?.conf ? i : -1)).filter((i) => i >= 0);
  const confOrder = rankTeams(save, rows, confTeams);
  const confPlace = confOrder.indexOf(t) + 1;
  const seeds = team ? playoffSeeds(save)[team.conf] : [];
  const at = seeds.indexOf(t);
  const seed = at >= 0 ? at + 1 : null;
  const lastIn = rows[seeds[seeds.length - 1] ?? -1];
  const back = seed || !lastIn || !row ? 0 : Math.max(0, (lastIn.w - row.w + (row.l - lastIn.l)) / 2);
  const ph = phaseOf(save);
  const division = `${team?.conf ?? ""} ${team?.div ?? ""}`.trim();
  const games = row ? row.w + row.l + row.ties : 0;
  const place = `${ordinal(divPlace)} in the ${division}`;
  let race = "";
  if (ph.kind === "season" && games > 0) race = seed ? `${seed} seed if it ended today` : back > 0 ? `${back % 1 ? back.toFixed(1) : back} ${back === 1 ? "game" : "games"} out of a playoff spot` : `${ordinal(confPlace)} in the ${team?.conf}`;
  else if (ph.kind === "playoffs" || ph.kind === "wrapup") race = seed ? `${seed} seed` : "Missed the playoffs";
  const line = race ? `${place} · ${race}` : place;
  const form = (row?.form ?? []).slice(-5) as ("W" | "L" | "T")[];
  return { row, divPlace, division, confPlace, seed, back, place, placeShort: `${ordinal(divPlace)} ${division}`, race, line, form, streak: streakOf(row?.form ?? []) };
}

const finishText = (f: number) => (f >= 5 ? "Won the Super Bowl" : f === 4 ? "Lost the Super Bowl" : f >= 1 ? `Lost in the ${ROUND_NAME[f]}${f === 3 ? "" : " round"}` : "Missed the playoffs");

/**
 * How the season being played (or just played) ended for a team: "Lost in the Divisional round".
 * Reads the archive once the season is filed, and the played bracket before that (a season is only
 * archived when the offseason opens). Null while that team's season is still going.
 */
export function finishLine(save: RebuildSave, t = save.team): string | null {
  const f = finishNumber(save, t);
  return f == null ? null : finishText(f);
}

/** The owner's goal as it will be judged, before the season is filed: a playoff goal counts the bracket just played. */
export function goalAtEnd(save: RebuildSave, goal: GoalKind, t = save.team): boolean {
  const f = finishNumber(save, t);
  if (f == null || save.history.some((x) => x.s === save.season)) return goalMet(save, goal, t);
  const finish: number[] = [];
  finish[t] = f;
  const now = { s: save.season, finish, rows: standings(save) } as unknown as RebuildSave["history"][number];
  return goalMet({ ...save, history: [...save.history, now] }, goal, t);
}

function finishNumber(save: RebuildSave, t: number): number | null {
  const h = save.history.find((x) => x.s === save.season);
  if (h) return h.finish[t] ?? 0;
  if (save.week < 19) return null;
  let won = 0;
  let pending = false;
  for (const g of save.schedule) {
    if (!g.po || (g.h !== t && g.a !== t)) continue;
    if (!isPlayed(g)) pending = true;
    else if (winnerOf(g) === t) won = Math.max(won, g.po);
    else return g.po;
  }
  if (won === 4) return 5;
  if (pending || won > 0) return null;
  // No playoff game at all: out, once the field is set.
  return playoffSeeds(save)[save.teams[t]?.conf ?? "AFC"].includes(t) && save.week < SEASON_OVER ? null : 0;
}

/** The newest archived season and how it ended for a team: { season: 2026, text: "Lost in the Wild Card round", record: "11-6" }. */
export function priorSeason(save: RebuildSave, t = save.team): { season: number; text: string; record: string } | null {
  const h = save.history[save.history.length - 1];
  if (!h) return null;
  return { season: h.s, text: finishText(h.finish[t] ?? 0), record: record(h.rows.find((r) => r.t === t)) };
}

// ---------------------------------------------------------------- the next game

/** A player's season in a few words, by what his position is judged on. Null when he has no stats yet. */
export function statBlurb(p: Player, l: StatLine | undefined): string | null {
  if (!l || !l.gp) return null;
  const n = (v: number | undefined) => (v ?? 0).toLocaleString();
  switch (p.p) {
    case "QB":
      return `${n(l.py)} yds, ${l.ptd ?? 0} TD, ${l.int ?? 0} INT`;
    case "RB":
      return `${n(l.ry)} rush yds, ${(l.rtd ?? 0) + (l.wtd ?? 0)} TD`;
    case "WR":
    case "TE":
      return `${l.rc ?? 0} catches, ${n(l.wy)} yds, ${l.wtd ?? 0} TD`;
    case "EDGE":
    case "IDL":
      return `${l.sks ?? 0} sacks, ${l.tfl ?? 0} TFL`;
    case "LB":
      return `${l.tk ?? 0} tackles, ${l.sks ?? 0} sacks`;
    case "CB":
    case "S":
      return `${l.dint ?? 0} INT, ${l.pd ?? 0} passes defended`;
    case "K":
      return l.fga ? `${l.fgm ?? 0}/${l.fga} FG` : null;
    default:
      return null;
  }
}

export interface Matchup {
  g: ScheduledGame;
  opp: number;
  home: boolean;
  /** "Week 14", "Wild Card". */
  when: string;
  /** "vs" at home, "at" on the road, "vs" on a neutral field. */
  where: "vs" | "at";
  mine: UnitRanks;
  theirs: UnitRanks;
  oppStand: Standpoint;
  /** Their best healthy player and what he's done. */
  threat: { p: Player; blurb: string | null } | null;
  /** Their best healthy starter who is out, if a big one is. */
  missing: Player | null;
  /** Two or three sentences about this game, from the numbers. */
  read: string[];
  /** Rating edge, mine minus theirs. */
  edge: number;
}

const healthy = (p: Player) => p.st === "act" && !(p.inj && p.inj.w > 0) && !p.ho;

export function matchup(save: RebuildSave, g: ScheduledGame): Matchup {
  const me = save.team;
  const home = g.h === me;
  const opp = home ? g.a : g.h;
  const ranks = leagueRanks(save);
  const mine = ranks[me] as UnitRanks;
  const theirs = ranks[opp] as UnitRanks;
  const oppStand = standpoint(save, opp);
  const oppTeam = save.teams[opp];
  const roster = rosterOf(save, opp);
  const top = [...roster].filter((p) => p.p !== "K" && p.p !== "P").sort((a, b) => b.ovr - a.ovr);
  const best = top.find(healthy) ?? null;
  const out = top.slice(0, 5).find((p) => p.st !== "ps" && p.inj && p.inj.w > 0) ?? null;
  const read: string[] = [];
  const nick = oppTeam?.nick ?? "They";
  // What kind of game: strength against strength, or a mismatch.
  const offEdge = mine.off - theirs.def;
  const defEdge = mine.def - theirs.off;
  if (offEdge >= 4) read.push(`Your offense (${ordinal(mine.offRank)}) should move the ball on the ${nick} defense (${ordinal(theirs.defRank)}).`);
  else if (offEdge <= -4) read.push(`The ${nick} defense (${ordinal(theirs.defRank)}) is better than your offense (${ordinal(mine.offRank)}): points will be hard to come by.`);
  if (defEdge >= 4) read.push(`Your defense (${ordinal(mine.defRank)}) has the edge on their offense (${ordinal(theirs.offRank)}).`);
  else if (defEdge <= -4) read.push(`Their offense (${ordinal(theirs.offRank)}) is a problem for your defense (${ordinal(mine.defRank)}).`);
  if (!read.length) read.push(`Close on paper: you're ${ordinal(mine.ovrRank)} overall, the ${nick} are ${ordinal(theirs.ovrRank)}.`);
  const st = oppStand.streak;
  if (st <= -3) read.push(`The ${nick} have lost ${-st} straight.`);
  else if (st >= 3) read.push(`The ${nick} have won ${st} in a row.`);
  if (out && out.ovr >= 85) read.push(`${out.n} (${out.ovr}) is out for them.`);
  return {
    g,
    opp,
    home,
    when: g.po ? (ROUND_NAME[g.po] ?? weekLabel(g.week)) : weekLabel(g.week),
    where: home || g.po === 4 ? "vs" : "at",
    mine,
    theirs,
    oppStand,
    threat: best ? { p: best, blurb: statBlurb(best, save.stats[best.id]) } : null,
    missing: out && out.ovr >= 85 ? out : null,
    read,
    edge: mine.ovr - theirs.ovr,
  };
}

/** The user's last played game as a line: result, score, opponent. */
/** Your game this week, when it is already final (you or the coordinators played it) and the rest of the week isn't. Not a bye. */
export const playedThisWeek = (save: RebuildSave) => save.schedule.find((x) => x.week === save.week && (x.h === save.team || x.a === save.team) && isPlayed(x));

export function lastResult(save: RebuildSave): { g: ScheduledGame; won: boolean; tied: boolean; text: string } | null {
  const me = save.team;
  const g = [...save.schedule].filter((x) => (x.h === me || x.a === me) && isPlayed(x)).sort((a, b) => b.week - a.week)[0];
  if (!g) return null;
  const home = g.h === me;
  const us = home ? (g.hs ?? 0) : (g.as ?? 0);
  const them = home ? (g.as ?? 0) : (g.hs ?? 0);
  const opp = save.teams[home ? g.a : g.h];
  return { g, won: us > them, tied: us === them, text: `${us > them ? "Won" : us < them ? "Lost" : "Tied"} ${us}-${them} ${home ? "vs" : "at"} ${opp?.nick ?? ""}${g.ot ? " in overtime" : ""}` };
}

// ---------------------------------------------------------------- what needs the user

export type Go = { tab: "team" | "office" | "league" | "draft"; view?: string } | { player: string };

export interface Attention {
  key: string;
  tone: "bad" | "warn" | "team" | undefined;
  kind: "cap" | "roster" | "injury" | "depth" | "deadline" | "waivers" | "contracts" | "owner" | "scout" | "staff";
  title: string;
  detail?: string;
  go: Go;
}

function starterIds(save: RebuildSave, t: number): Map<string, Pos> {
  const depth = depthOf(save, t);
  const out = new Map<string, Pos>();
  for (const pos of Object.keys(STARTERS) as Pos[]) for (const id of (depth[pos] ?? []).slice(0, STARTERS[pos])) out.set(id, pos);
  return out;
}

/** Everything that needs a decision right now, most urgent first. Empty when nothing does. */
export function attention(save: RebuildSave): Attention[] {
  const me = save.team;
  const ph = phaseOf(save);
  const out: Attention[] = [];
  const roster = rosterOf(save, me);
  const sheet = capSheetNow(save, me);
  const playing = ph.kind === "season" || ph.kind === "preseason" || (ph.kind === "playoffs" && ph.alive);

  if (sheet.space < 0)
    out.push({
      key: "cap",
      kind: "cap",
      tone: "bad",
      title: `Over the ${sheet.year} cap by ${fmtMoney(-sheet.space)}`,
      detail: ph.wrap ? "You'll have to clear it once the league year opens: restructures first, then releases." : "No signings or added salary until you're under. The Cap Doctor lists the moves.",
      go: { tab: "office", view: "cap" },
    });

  const max = rosterMax(save);
  if (sheet.active > max) out.push({ key: "over53", kind: "roster", tone: "bad", title: `${sheet.active} on the active roster: ${sheet.active - max} over the limit`, detail: `Cut or move players to get to ${max} before you can play on.`, go: { tab: "team", view: "roster" } });
  else if (playing && sheet.active < ACTIVE_MAX) out.push({ key: "short", kind: "roster", tone: "warn", title: `${ACTIVE_MAX - sheet.active} open ${ACTIVE_MAX - sheet.active === 1 ? "spot" : "spots"} on the 53`, detail: `${fmtMoney(Math.max(0, sheet.space))} of room to fill ${ACTIVE_MAX - sheet.active === 1 ? "it" : "them"}.`, go: { tab: "office", view: "agents" } });

  if (playing) {
    // Starters who can't play, and who steps in.
    const starters = starterIds(save, me);
    const depth = depthOf(save, me);
    // Only players on the 53: someone already on injured reserve isn't a decision.
    const hurt = roster.filter((p) => p.st === "act" && p.inj && p.inj.w > 0).sort((a, b) => b.ovr - a.ovr);
    const key = hurt.filter((p) => starters.has(p.id) || p.ovr >= 80).slice(0, 3);
    for (const p of key) {
      const next = (depth[p.p] ?? []).map((id) => roster.find((x) => x.id === id)).find((x) => x && x.id !== p.id && healthy(x));
      out.push({ key: `inj-${p.id}`, kind: "injury", tone: "bad", title: `${p.n} · ${injuryLabel(p) ?? "injured"}`, detail: next ? `${next.n} (${next.ovr}) is next up at ${POS_LABEL[p.p].toLowerCase()}.` : `Nobody healthy behind him at ${POS_LABEL[p.p].toLowerCase()}.`, go: { player: p.id } });
    }
    const rest = hurt.length - key.length;
    if (rest > 0) out.push({ key: "inj-more", kind: "injury", tone: undefined, title: key.length ? `${rest} more injured on the 53` : `${rest} injured on the 53, none of them starters`, detail: "An injured player holds a roster spot until he's back or moved to injured reserve.", go: { tab: "team", view: "roster" } });

    for (const w of lineupWarnings(depth, roster).slice(0, 2))
      out.push({ key: `depth-${w.pos}-${w.starter.id}`, kind: "depth", tone: "warn", title: `${w.better.n} (${w.better.ovr}) sits behind ${w.starter.n} (${w.starter.ovr})`, detail: `Your ${POS_LABEL[w.pos].toLowerCase()} depth chart has the lower-rated player starting.${arcadeOn() ? ` ${whySits(save, w.pos, w.better.id)}` : ""}`, go: { tab: "team", view: "depth" } });
  }

  const ts = tradeStatus(save);
  if (ph.kind === "season" && ts.open) {
    const left = save.deadline - save.week + 1;
    if (left <= 2) out.push({ key: "deadline", kind: "deadline", tone: "team", title: left <= 1 ? `Trade deadline: this is the last week` : `Trade deadline in ${left} weeks`, detail: `Trading closes once ${weekLabel(save.deadline)} is played and stays closed until the ${ph.played + 1} league year.`, go: { tab: "office", view: "trade" } });
  }

  if (save.waivers.length > 0 && playing) out.push({ key: "waivers", kind: "waivers", tone: undefined, title: `${save.waivers.length} ${save.waivers.length === 1 ? "player is" : "players are"} on waivers this week`, detail: "Claims are settled when the week is played, worst record first.", go: { tab: "office", view: "agents" } });

  // Contracts: only while something can be done about them, or to plan for it.
  if (ph.kind === "season" && save.week >= 10) {
    const up = roster.filter((p) => p.k && lastSeason(p.k) === ph.played && p.ovr >= 78 && p.st !== "ps").sort((a, b) => b.ovr - a.ovr);
    if (up.length) out.push({ key: "walk", kind: "contracts", tone: undefined, title: `${up.length} key ${up.length === 1 ? "deal ends" : "deals end"} after this season`, detail: `${up.slice(0, 3).map((p) => `${p.n} (${p.ovr})`).join(", ")}${up.length > 3 ? ` and ${up.length - 3} more` : ""}. The re-sign window opens in the ${ph.played + 1} offseason.`, go: { tab: "office", view: "cap" } });
  }

  const job = save.job;
  if (job && !job.fired && save.settings.firing && !save.settings.sandbox) {
    const first = ph.played <= job.since && ph.kind !== "wrapup" && ph.kind !== "offseason";
    const games = standings(save)[me];
    const played = games ? games.w + games.l + games.ties : 0;
    if (!first && job.sec < 30) out.push({ key: "seat", kind: "owner", tone: "bad", title: `Job security ${job.sec}: ${securityLabel(job.sec).toLowerCase()}`, detail: `The owner wants: ${GOAL_LABEL[job.goal].toLowerCase()}. Below 15 after a season and you're fired.`, go: { tab: "league", view: "standings" } });
    else if (ph.kind === "season" && played >= 9 && !goalMet(save, job.goal) && (job.goal === "po" || job.goal === "div" || job.goal === "conf" || job.goal === "sb") && !standpoint(save).seed)
      out.push({ key: "goal", kind: "owner", tone: "warn", title: `Owner's goal at risk: ${GOAL_LABEL[job.goal].toLowerCase()}`, detail: `You're outside the playoff field with ${Math.max(0, 17 - played)} games left.`, go: { tab: "league", view: "standings" } });
  }

  const order = { bad: 0, warn: 1, team: 2 } as const;
  return out.sort((a, b) => (a.tone ? order[a.tone] : 3) - (b.tone ? order[b.tone] : 3));
}

// ---------------------------------------------------------------- around the league

/** The newest stories that matter, biggest first, never the same line twice. */
export function headlines(save: RebuildSave, n = 4): NewsItem[] {
  const big = latestNews(save, n, (x) => !!x.big);
  const rest = latestNews(save, n * 3, (x) => !x.big && x.k !== "injury");
  const seen = new Set<string>();
  const out: NewsItem[] = [];
  for (const x of [...big, ...rest]) {
    if (seen.has(x.txt)) continue;
    seen.add(x.txt);
    out.push(x);
    if (out.length >= n) break;
  }
  return out;
}

/** The phase and everything Home leads with, in one call. */
export function hqView(save: RebuildSave): { phase: Phase; stand: Standpoint; ranks: UnitRanks; trade: ReturnType<typeof tradeStatus> } {
  return { phase: phaseOf(save), stand: standpoint(save), ranks: leagueRanks(save)[save.team] as UnitRanks, trade: tradeStatus(save) };
}

// ---------------------------------------------------------------- the race and the road

export interface RaceRow {
  t: number;
  /** 1–7 inside the field, 8+ outside it. */
  spot: number;
  /** Games behind the last spot in the field (0 for teams in it). */
  back: number;
}

/** A conference's playoff picture: the seven in, then the next `hunt` teams chasing with games back. */
export function playoffRace(save: RebuildSave, conf: "AFC" | "NFC", hunt = 3): RaceRow[] {
  const rows = standings(save);
  const seeds = playoffSeeds(save)[conf];
  const lastIn = rows[seeds[seeds.length - 1] ?? -1];
  const confTeams = save.teams.map((x, i) => (x.conf === conf ? i : -1)).filter((i) => i >= 0);
  const outside = rankTeams(save, rows, confTeams).filter((t) => !seeds.includes(t));
  const back = (t: number) => {
    const r = rows[t];
    return r && lastIn ? Math.max(0, (lastIn.w - r.w + (r.l - lastIn.l)) / 2) : 0;
  };
  return [...seeds.map((t, i) => ({ t, spot: i + 1, back: 0 })), ...outside.slice(0, hunt).map((t, i) => ({ t, spot: seeds.length + i + 1, back: back(t) }))];
}

export interface RoadStop {
  week: number;
  /** Null on a bye. */
  opp: number | null;
  home: boolean;
  /** The opponent's overall rating and league rank (1 = best). */
  ovr: number;
  rank: number;
}

/** The regular-season games after this week's: who, where, and how good they are. Byes included. */
export function roadAhead(save: RebuildSave, n = 4, after = save.week): RoadStop[] {
  if (save.week >= 18 || save.week < 1) return [];
  const ranks = leagueRanks(save);
  const out: RoadStop[] = [];
  for (let w = Math.max(after, save.week) + 1; w <= 18 && out.length < n; w++) {
    const g = save.schedule.find((x) => x.week === w && !x.po && (x.h === save.team || x.a === save.team));
    if (!g) {
      out.push({ week: w, opp: null, home: false, ovr: 0, rank: 0 });
      continue;
    }
    const home = g.h === save.team;
    const opp = home ? g.a : g.h;
    out.push({ week: w, opp, home, ovr: ranks[opp]?.ovr ?? 0, rank: ranks[opp]?.ovrRank ?? 0 });
  }
  return out;
}
