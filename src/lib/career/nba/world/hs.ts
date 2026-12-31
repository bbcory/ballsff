/**
 * Career · Basketball world — senior year of high school: five games with scouts in the gym, a star rating that moves
 * with how he plays, offers from real schools that need his position, visits, a top three and signing day.
 */
import { lifeOn, MADE_UP, schoolFacts, withTiles } from "../../school-life";
import { EARN, earnedOf, earning, roleTonight } from "./minutes";
import { winJobNew } from "./win-job";
import { makeRng, mixSeed } from "@/lib/games/rng";
import { clamp, NPOS, type NPos } from "@/lib/rebuild/nba/types";
import type { CareerPlayer, GameAsk, GameMode, GameResult, Todo } from "../../contract";
import { fullMate, makeMate, madeName, needAt, schoolRoster, STYLE_TEXT, makeCoach, type Mate } from "./people";
import { ceiling, mePlayer, overall } from "./ratings";
import { benched, oppId, oppSeed, seatHs } from "../tale/world";
import { CONFS, near, schoolAb, SCHOOLS } from "./schools";
import { GROWTH } from "../engine/growth";
import { fansFor, nameLine, nameOf, nightOf, OFFERS, offersBy, offersNew, OPEN, poorNight, PROSPECT, starsFrom, type Night } from "../../prospect";
import { type HoopsWorld, type HsState, type Log, type Offer } from "./state";
import { choiceTodo, doChoice, drillDone, drillTodo, fans, goalsFor, roleOn, side, train, trust } from "./week";

/** The shared ids, in this sport's own words. */
export const ORIGINS = [
  { id: "bluechip", name: "Blue-chip kid", note: "Everyone has known your name since eighth grade. Big schools are already here, and they expect a lot." },
  { id: "smalltown", name: "Small-town unknown", note: "One gym, one stoplight, no scouts yet. Every good night counts double." },
  { id: "latebloomer", name: "Late bloomer", note: "You grew late and came from another sport. Fresh legs and a long way to go up." },
  { id: "coachkid", name: "Coach's kid", note: "You grew up in gyms. Coaches trust you from the first day." },
];

/**
 * Where everybody starts who didn't pick one (prospect.ts): some people around here know the name, no list has it. `per`: scouting score for one star.
 * `gap`: how far above the kids around him he plays, the same for everybody and all through school.
 */
export const START = { rs: 32, top: 50, trust: 60, fans: 1_500, per: 23, gap: 6 };
const isOpen = (w: HoopsWorld) => w.origin === OPEN;
/** Basketball's own switch for the new offers, on: its stars go by the box score (football's went on first). */
export const OFFERS_NBA = { on: true };
export const offersNba = (): boolean => OFFERS_NBA.on && offersNew();

const MASCOT = ["Eastfield", "Northgate", "Harlan Ridge", "St. Brendan", "Oakmoor", "Westbury", "Millbrook", "Cedar Point", "Ridgeline", "Fairhaven", "Bishop Doyle", "Stonebrook", "Lakeview", "Carver Prep", "Summit Christian", "Kingsley", "Riverside Tech", "Granger", "Holloway Prep", "Trinity Heights"];
const HUES: [string, string][] = [["#7f1d1d", "#f5f5f4"], ["#1e3a8a", "#fbbf24"], ["#14532d", "#f5f5f4"], ["#4c1d95", "#e5e7eb"], ["#c2410c", "#111827"], ["#0f766e", "#f5f5f4"], ["#111827", "#facc15"], ["#9d174d", "#e5e7eb"]];
const NOTES = ["Home opener. A few coaches in the corner seats.", "Road game in a small, loud gym.", "The best team on the schedule. A row of folding chairs marked for scouts.", "Rivalry night. The line goes around the building.", "Regional final. Win and they hang a banner."];
/** How strong each of the five opponents is, on the ratings scale of its best player. */
const STR = [44, 47, 55, 50, 54];

export function startHs(w: HoopsWorld, p: CareerPlayer) {
  const rng = makeRng(mixSeed(w.seed, "hs"));
  const town = p.town.split(",")[0]?.trim() || "Union";
  const top = ({ bluechip: 55, smalltown: 45, latebloomer: 48, coachkid: 50, [OPEN]: START.top } as Record<string, number>)[w.origin] ?? 48;
  const taken = new Set<string>([p.num]);
  const spots = rng.shuffle([...NPOS, ...NPOS]).filter((x, i, a) => !(x === p.pos && a.indexOf(x) === i));
  const mates = spots.map((x, i) => makeMate(rng, `h${i}`, x, top - i * 1.5 + rng.normal() * 1.2, i % 3 === 2 ? 3 : 4, taken, 1.6));
  const names = rng.shuffle(MASCOT.filter((m) => !m.startsWith(town)));
  const hue = rng.shuffle(HUES);
  const ovr = overall(p);
  const base = ({ bluechip: 72, smalltown: 26, latebloomer: 34, coachkid: 42 } as Record<string, number>)[w.origin] ?? 40;
  const hs: HsState = {
    school: `${town} High`,
    c: hue[0]![0],
    c2: hue[0]![1],
    games: STR.map((str, i) => ({ opp: names[i]!, ab: names[i]!.replace(/[^A-Z]/gi, "").slice(0, 4).toUpperCase(), c: hue[1 + i]![0], c2: hue[1 + i]![1], str: str + Math.round(rng.normal() * 1.5), home: i !== 1 && i !== 4, note: NOTES[i]! })).filter((_, i) => !w.short || offersNba() || i === 0 || i === STR.length - 1),
    mates,
    coach: madeName(rng),
    trust: w.origin === "coachkid" ? 72 : 60,
    rs: isOpen(w) ? START.rs : clamp(base + (ovr - 57) * 2.2 + (ceiling(p) - 85) * 0.6, 12, 82),
    step: "games",
    offers: [],
    top3: [],
    visits: 0,
    weekDone: {},
  };
  w.hs = hs;
  // Everybody has known his name since eighth grade, so the big programs got there before the season did.
  if (w.origin === "bluechip") recruit(w, p, null, 3);
  w.fans = ({ bluechip: 24_000, smalltown: 600, latebloomer: 1_500, coachkid: 2_200, [OPEN]: START.fans } as Record<string, number>)[w.origin] ?? 1500;
}

/** 2 to 5 stars. */
export const starsOf = (rs: number) => (rs >= 82 ? 5 : rs >= 60 ? 4 : rs >= 36 ? 3 : 2);
/** About where he'd sit in a national list. */
export const rankOf = (rs: number) => Math.max(1, Math.round(rs >= 82 ? 28 - (rs - 82) * 1.5 : rs >= 60 ? 28 + (82 - rs) * 5.5 : rs >= 36 ? 150 + (60 - rs) * 11 : 420 + (36 - rs) * 18));

/** Where the lists have him, in a line. Before his first game nobody who didn't pick is on one. */
export function standingOf(w: HoopsWorld): string {
  const hs = w.hs!, id = w.prospect?.id;
  if (w.origin === OPEN && !w.prospect?.nights.length) return "Not ranked yet. A few people around here know the name.";
  return `${id ? `${PROSPECT[id]}. ` : ""}${starsOf(hs.rs)}-star recruit, about No. ${rankOf(hs.rs)} in the country`;
}

/** A school's coach this season, the same one every time it's asked. */
export const coachAt = (seed: number, s: number, season: number) => makeCoach(makeRng(mixSeed(seed, `coach:${s}:${Math.floor(season / 4)}`)));

/** Offers follow the stars, the hole at his spot, home, and a little of each coach's own taste. */
/** Nobody picked: the bigger the name his stars can get, the more it says first who calls. */
const NAME = 0.015;
function recruit(w: HoopsWorld, p: CareerPlayer, log: Log | null, early = 0) {
  const hs = w.hs!;
  const pos = p.pos as NPos;
  const level = 16 + hs.rs * 0.86;
  const list: { s: number; v: number; need: number }[] = [];
  for (const s of SCHOOLS) {
    if (hs.offers.some((o) => o.s === s.i)) continue;
    const taste = ((mixSeed(w.seed, `taste:${s.i}`) >>> 0) % 1000) / 1000;
    const reach = s.pr - level;
    if (reach > 13 || reach < -34) continue;
    const need = needAt(schoolRoster(w.seed, s.i, w.season), pos);
    const v = 0.42 * need + 0.3 * near(w.home, s.st) + 0.42 * taste - Math.max(0, reach) * 0.028 - Math.max(0, -reach - 14) * 0.02 + (w.origin === "bluechip" ? 0.004 : isOpen(w) ? NAME : 0.002) * (s.pr - level + 14);
    list.push({ s: s.i, v, need });
  }
  list.sort((a, b) => b.v - a.v);
  const played = hs.games.filter((g) => g.res).length;
  // (The short school's two games bring the calls five did.)
  const due = OFFERS[starsOf(hs.rs) as 2]! * (played > 1 ? 1 : 0.5);
  // (A D or an F brings none: what he held before it stays.)
  const last = w.prospect?.nights.at(-1), poor = poorNight(last);
  const newRule = isOpen(w) && offersNba();
  const goal = newRule ? offersBy(starsOf(hs.rs), w.prospect?.nights.length ?? 0, hs.games.length) : isOpen(w) ? (poor ? Math.min(due, last!.had!) : due) : early || Math.min(14, Math.round((played * (w.short ? 2.5 : 1) + 1) * (0.8 + starsOf(hs.rs) * 0.42)));
  const fresh: Offer[] = [];
  for (const x of list) {
    if (hs.offers.length + fresh.length >= goal || fresh.length >= (newRule ? 12 : isOpen(w) ? 8 : 4) || x.v < (newRule ? 0.3 : 0.42)) break;
    if (hs.pulled?.includes(x.s)) continue;
    fresh.push({ s: x.s, hot: clamp(x.v, 0, 1), need: x.need, role: roleAt(w, p, x.s) });
  }
  // One call a week comes from a school where he'd play right away, so choosing is a real choice: the name or the minutes.
  if (!early && fresh.length && fresh.every((o) => o.role === "earn") && hs.offers.filter((o) => o.role !== "earn").length < 5) {
    const near = list.filter((y) => SCHOOLS[y.s]!.pr < level - 8 && !fresh.some((o) => o.s === y.s));
    const small = [...near].sort((a, b) => SCHOOLS[a.s]!.pr - SCHOOLS[b.s]!.pr);
    for (const x of [...near.slice(0, 10), ...small.slice(0, 6)]) {
      const role = roleAt(w, p, x.s);
      if (role === "earn") continue;
      fresh[fresh.length - 1] = { s: x.s, hot: clamp(x.v, 0, 1), need: x.need, role };
      break;
    }
  }
  // Nobody's career ends before it starts: by the last game somebody close to home has called.
  if (played >= hs.games.length - (poor ? 0 : 1) && !hs.offers.length && !fresh.length) for (const s of [...SCHOOLS].filter((x) => x.pr < 46).sort((a, b) => near(w.home, b.st) - near(w.home, a.st)).slice(0, poor ? 1 : 3)) fresh.push({ s: s.i, hot: 0.5, need: 0.5, role: roleAt(w, p, s.i) });
  for (const o of fresh) {
    hs.offers.push(o);
    log?.fact("offer", SCHOOLS[o.s]!.name, `${SCHOOLS[o.s]!.name} offered a scholarship`);
  }
  if (newRule && log) courtNews(w, hs, list.map((x) => x.s), log);
  if (fresh.length) log?.note(fresh.length === 1 ? `A college wants you: ${SCHOOLS[fresh[0]!.s]!.name} has offered you a place. You choose one on signing day.` : `Colleges want you: ${fresh.slice(0, 4).map((o) => SCHOOLS[o.s]!.name).join(", ")}${fresh.length > 4 ? ` and ${fresh.length - 4} more` : ""} have each offered you a place. You choose one on signing day.`);
}

/** What else is going on with the schools after a game, each said with its reason (new offers rule). */
function courtNews(w: HoopsWorld, hs: HsState, list: number[], log: Log) {
  const played = hs.games.filter((g) => g.res).length, total = hs.games.length;
  const held = (s: number) => hs.offers.some((o) => o.s === s);
  if (played === 2) {
    const two = hs.offers.map((o) => [o.s, SCHOOLS[o.s]!.rival ? schoolAb(SCHOOLS[o.s]!.rival!)?.i : undefined] as const).find(([, r]) => r !== undefined && held(r));
    if (two) log.note(`${SCHOOLS[two[0]]!.name} and ${SCHOOLS[two[1]!]!.name} both offered. They're rivals, and each knows about the other.`);
  }
  if (played === total - 1 && hs.offers.length >= 10) {
    const gone = hs.offers.filter((o) => !o.visited && !o.say && !hs.top3.includes(o.s) && !hs.kept?.includes(o.s)).sort((a, b) => a.hot - b.hot || a.s - b.s)[0];
    if (gone) {
      hs.offers.splice(hs.offers.indexOf(gone), 1);
      (hs.pulled ??= []).push(gone.s);
      log.note(`${SCHOOLS[gone.s]!.name} pulled their offer. Another kid at your spot committed.`);
    }
  }
  if (played < total) {
    const next = list.filter((s) => !held(s) && !hs.pulled?.includes(s)).sort((a, b) => SCHOOLS[b]!.pr - SCHOOLS[a]!.pr)[0];
    if (next !== undefined) log.note(`${SCHOOLS[next]!.name} wants one more look before they offer.`);
  }
}

const nightDone = (p: CareerPlayer, stats: Record<string, number>, won: boolean, str: number, q: number, sim = false): Pick<Night, "did" | "won" | "opp" | "sim"> => ({ did: didLine(p.pos as NPos, stats, won, q, sim), won, opp: str - 52, ...(sim ? { sim: true } : {}) });
/**
 * What a night usually looks like at his spot, [usual, how far nights spread]: points, the share of shots made, assists, boards, steals and
 * blocks, turnovers (326 played and 500 simmed high school careers, Dec 30, 2026). A game played by hand puts up far more than a simmed one.
 */
type Line = readonly (readonly [number, number])[];
const BY_HAND: Record<NPos, Line> = {
  PG: [[19.157, 3.941], [0.485, 0.122], [3.097, 1.983], [5.229, 2.342], [2.377, 1.466], [0.306, 0.551]],
  SG: [[18.597, 3.631], [0.5, 0.132], [2.775, 2.034], [7.487, 2.519], [2.163, 1.483], [0.356, 0.616]],
  SF: [[19.97, 4.76], [0.512, 0.125], [2.152, 1.593], [10.248, 2.405], [2.525, 1.671], [0.275, 0.573]],
  PF: [[25.018, 5.592], [0.587, 0.119], [0.938, 0.98], [13.505, 1.898], [3.411, 2.086], [0.294, 0.55]],
  C: [[43.673, 8.435], [0.57, 0.091], [1.662, 1.276], [14.869, 1.921], [4.284, 2.151], [0.749, 0.808]],
};
const SIMMED: Record<NPos, Line> = {
  PG: [[13.112, 5.184], [0.448, 0.162], [2.818, 1.561], [2.812, 1.684], [1.076, 1.007], [1.494, 1.187]],
  SG: [[12.362, 5.303], [0.447, 0.17], [2.364, 1.524], [3.474, 1.856], [1.164, 1.094], [1.654, 1.275]],
  SF: [[12.46, 5.556], [0.457, 0.177], [2.294, 1.495], [4.332, 2.115], [1.576, 1.308], [1.594, 1.241]],
  PF: [[12.936, 5.552], [0.503, 0.172], [2.326, 1.524], [5.204, 2.41], [1.576, 1.251], [1.722, 1.333]],
  C: [[13.358, 5.169], [0.58, 0.179], [1.628, 1.261], [5.484, 2.551], [1.576, 1.27], [1.814, 1.364]],
};
/** How much each of those counts (shooting a bit more, turnovers less), then what winning is worth and the thumb's small push. */
const COUNTS = [1, 1.5, 1, 1, 1, 0.5] as const, WON = 0.15, THUMB = 0.1;
/**
 * One night by what he DID against a usual one at his spot (0 usual): the box score first, no one number past two spreads, the thumb a little.
 * A night nobody played sits in the middle of three stars whatever it says, moved a little by its numbers.
 */
export function didLine(pos: NPos, s: Record<string, number>, won: boolean, q: number, sim: boolean): number {
  const v = (k: string) => s[k] ?? 0, u = (sim ? SIMMED : BY_HAND)[pos];
  const each = [v("pts"), v("fga") ? v("fgm") / v("fga") : u[1]![0], v("ast"), v("reb"), v("stl") + v("blk"), v("tov")];
  const got = each.reduce((n, x, i) => n + COUNTS[i]! * clamp(((i === 5 ? -1 : 1) * (x - u[i]![0])) / u[i]![1], -2, 2), 0) / 6 + (won ? WON : -WON);
  return Math.round((sim ? 0.17 + 0.25 * got : got + THUMB * q) * 1000) / 1000;
}
/** What the scouts say after a night, naming the thing in his box score that counted most (or, on a bad one, what they missed). */
export function scoutLine(pos: NPos, s: Record<string, number>, won: boolean, sim: boolean): string {
  const v = (k: string) => s[k] ?? 0, u = (sim ? SIMMED : BY_HAND)[pos], n = (x: number, one: string) => `${x} ${x === 1 ? one : `${one}s`}`;
  const items: [number, number, string, string][] = [
    [0, v("pts"), n(v("pts"), "point"), "points"],
    [1, v("fga") ? v("fgm") / v("fga") : u[1]![0], `${v("fgm")}-for-${v("fga")} shooting`, "made shots"],
    [2, v("ast"), n(v("ast"), "assist"), "passing"],
    [3, v("reb"), n(v("reb"), "rebound"), "rebounding"],
    [4, v("stl") + v("blk"), n(v("stl") + v("blk"), "stop"), "defense"],
  ];
  const by = items.map(([i, x, said, want]) => ({ z: (COUNTS[i]! * (x - u[i]![0])) / u[i]![1], x, said, want })).sort((a, b) => b.z - a.z);
  const best = by[0]!;
  if (best.z > 0.25 && best.x > 0) return `Scouts liked your ${best.said}.`;
  return won ? "Scouts liked that you won. They'd like to see more of you in the box score." : `Scouts wanted more ${by.at(-1)!.want} from you.`;
}
/**
 * His recruit score from every night so far: from the third on the worst one is forgiven, and the rest are averaged. Under 0.016 is two stars,
 * to 0.304 three, to 0.455 four, above it five (a fifth of played seasons are two, two fifths three, a fifth each four and five). The first
 * nights count for a little less.
 */
export function rsNights(nights: readonly Night[]): number {
  if (!nights.length) return 24;
  const all = nights.map((n) => n.did ?? 0).sort((a, b) => b - a), best = all.length >= 3 ? all.slice(0, -1) : all;
  const mean = 0.16 + (best.reduce((a, b) => a + b, 0) / best.length - 0.16) * Math.min(1, 0.6 + 0.1 * all.length);
  const rs = mean < 0.016 ? 35 + (mean - 0.016) * 30 : mean < 0.304 ? 36 + ((mean - 0.016) / 0.288) * 23.9 : mean < 0.455 ? 60 + ((mean - 0.304) / 0.151) * 21.9 : 82 + (mean - 0.455) * 20;
  return clamp(rs, 8, 99);
}

/**
 * A high school career already under way, not signed, taken onto the new rule as it is opened: a short season gets its missing games,
 * and the ones he played are judged again. The save keeps his totals, not each box score, so each old night is judged on his average.
 * His stars and offers only go up.
 */
export function moreGames(w: HoopsWorld, p: CareerPlayer) {
  const hs = w.hs;
  if (!offersNba() || w.stage !== "hs" || !hs || !isOpen(w) || hs.step === "signed") return;
  const nights = w.prospect?.nights ?? [], short = hs.games.length < STR.length;
  // (Already on the new rule: every night he has was judged by it, so nothing is counted a second time.)
  if (!short && nights.every((n) => n.did !== undefined)) return;
  if (short) addGames(w, hs);
  hs.kept = hs.offers.map((o) => o.s);
  if (!nights.length) return;
  const line = Object.fromEntries(Object.entries(hs.stats ?? {}).map(([k, v]) => [k, v / Math.max(1, hs.gp ?? 1)]));
  // (Which kind of game they were isn't kept: a scoring line under halfway between the two is a simmed one.)
  const sim = (line["pts"] ?? 0) < (BY_HAND[p.pos as NPos][0]![0] + SIMMED[p.pos as NPos][0]![0]) / 2;
  hs.games.filter((g) => g.res).forEach((g, i) => nights[i] && Object.assign(nights[i]!, nightDone(p, line, g.res![0] > g.res![1], g.str, nights[i]!.q, sim)));
  delete w.prospect!.id;
  hs.rs = hs.floor = Math.max(hs.rs, rsNights(nights));
  // (A season already over: the calls the new stars bring come now.)
  if (hs.games.every((g) => g.res)) recruit(w, p, null);
}

/** The nights a short season didn't have. */
function addGames(w: HoopsWorld, hs: HsState) {
  const rng = makeRng(mixSeed(w.seed, "more-hs"));
  const used = new Set(hs.games.map((g) => g.opp));
  const names = rng.shuffle(MASCOT.filter((m) => !used.has(m)));
  const hue = rng.shuffle(HUES);
  const more: HsState["games"] = STR.slice(1, -1).map((str, i) => ({ opp: names[i]!, ab: names[i]!.replace(/[^A-Z]/gi, "").slice(0, 4).toUpperCase(), c: hue[i]![0], c2: hue[i]![1], str: str + Math.round(rng.normal() * 1.5), home: i !== 0, note: NOTES[i + 1]! }));
  // (The regional final stays last: the new nights go in ahead of it, or after it once it is played.)
  const after = hs.games.every((g) => g.res) ? hs.games.length : hs.games.length - 1;
  hs.games.splice(after, 0, ...more);
  if (hs.step !== "games") (hs.step = "games"), (hs.top3 = []);
}

/**
 * Where he'd really stand there next fall: his rating, with some summer growth, in that school's own rotation. What a
 * coach says up front is true. What he promises on a visit is another matter.
 */
export function roleAt(w: HoopsWorld, p: CareerPlayer, s: number, season = w.season + 1): Offer["role"] {
  const r = roleOn(p, schoolRoster(w.seed, s, season).map((m) => fullMate(w.seed, m)), { trust: 50, edge: 0.8 });
  return r.starter ? "start" : r.share * 40 >= 13 ? "rotation" : "earn";
}

export function hsTodos(w: HoopsWorld, p: CareerPlayer): Todo[] {
  const hs = w.hs!;
  const i = hs.games.findIndex((g) => !g.res);
  if (hs.step === "games" && i >= 0) {
    const g = hs.games[i]!;
    const out: Todo[] = [];
    if (!hs.weekDone.drill) out.push(drillTodo(w, p, i));
    if (!hs.weekDone.choice && i > 0) out.push(choiceTodo(w, p, i));
    out.push({ id: `game:${i}`, kind: "game", title: `${g.home ? "vs" : "at"} ${g.opp}`, note: g.note });
    // (Five games now: the rest of them can go by in one tap. The game itself stays first.)
    if (isOpen(w) && offersNba()) out.push({ id: "skip", kind: "choice", title: "Skip ahead", note: "Games are simmed from your ratings.", options: [{ id: "season", label: "Sim the rest of the season", note: `${hs.games.length - i} game${hs.games.length - i === 1 ? "" : "s"} left` }] });
    return out;
  }
  if (hs.step === "visits") {
    // (Never more visits than there are schools still to see: one offer is one visit.)
    const open = sorted(hs).filter((o) => !o.visited);
    const left = Math.min(3 - hs.visits, open.length);
    return [
      {
        id: "visit",
        kind: "choice",
        title: !hs.visits ? "Take your visits" : `${left} visit${left === 1 ? "" : "s"} left`,
        note: left > 1 ? `See a campus, meet the coach, hear where you'd stand. Tap up to ${left}.` : "See a campus, meet the coach, hear where you'd stand.",
        ...(left > 1 ? { many: { n: left, go: "Go and visit", also: "done" } } : {}),
        options: lifeTiles(w, [...open.slice(0, offersNba() ? undefined : 12).map((o) => ({ id: String(o.s), label: SCHOOLS[o.s]!.name, c: SCHOOLS[o.s]!.c, note: offerLine(w, o) })), { id: "done", label: "I've seen enough", note: "Go to your top three" }]),
      },
    ];
  }
  if (hs.step === "signed") return [{ id: "campus", kind: "advance", title: `Leave for ${SCHOOLS[hs.going!]!.name}`, note: "One summer, two bags, and a room you share with somebody you haven't met." }];
  if (hs.step === "top3") return [{ id: "top", kind: "decision", title: hs.top3.length ? `Your top three: pick ${3 - hs.top3.length} more` : "Name your top three", note: `The rest hear it from a post.${lifeOn(w) ? ` ${MADE_UP}` : ""}`, ...(Math.min(3, hs.offers.length) - hs.top3.length > 1 ? { many: { n: Math.min(3, hs.offers.length) - hs.top3.length, go: "These are my three" } } : {}), options: lifeTiles(w, sorted(hs).filter((o) => !hs.top3.includes(o.s)).sort((a, b) => (b.visited ?? 0) - (a.visited ?? 0)).map((o) => ({ id: String(o.s), label: SCHOOLS[o.s]!.name, c: SCHOOLS[o.s]!.c, note: offerLine(w, o) }))) }];
  return [{ id: "sign", kind: "decision", title: "Signing day", note: `One hat on the table. Everybody's watching.${lifeOn(w) ? ` ${MADE_UP}` : ""}`, options: lifeTiles(w, hs.top3.map((s) => hs.offers.find((o) => o.s === s)!).map((o) => ({ id: String(o.s), label: SCHOOLS[o.s]!.name, c: SCHOOLS[o.s]!.c, note: offerLine(w, o) }))) }];
}
const sorted = (hs: HsState) => [...hs.offers].sort((a, b) => SCHOOLS[b.s]!.pr - SCHOOLS[a.s]!.pr);
const SAY = { start: "promised you a starting spot", minutes: "promised you minutes from day one", develop: "promised to build your game before the wins" };
/** The four numbers on each school, for careers that have them. */
const lifeTiles = <T extends { id: string }>(w: HoopsWorld, options: T[]) => (lifeOn(w) ? withTiles(options, (id) => (SCHOOLS[Number(id)] ? schoolFacts("nba", w.seed, SCHOOLS[Number(id)]!.ab, SCHOOLS[Number(id)]!.pr) : undefined)) : options);
export function offerLine(w: HoopsWorld, o: Offer): string {
  const role = { start: "You'd start", rotation: "You'd be in the rotation", earn: "You'd have to win minutes" }[o.role];
  const c = coachAt(w.seed, o.s, w.season + 1);
  // (A coach who promised him minutes or a start: "You'd have to win minutes" beside it would say the opposite.)
  const lead = o.role === "earn" && (o.say === "minutes" || o.say === "start") ? "" : `${role}. `;
  const note = `${lead}${CONFS[SCHOOLS[o.s]!.conf]!.short}. ${o.say ? `${c.n} ${SAY[o.say]}.` : STYLE_TEXT[c.style]}`;
  return note;
}

/**
 * How far above the kids around him he plays, by his stars. High school is built around him (the same as football's): a
 * recruit is the best player in most gyms he walks into, more so the more stars he has. His own team is a step closer
 * to him than the other one, and how good either is still varies by school.
 */
const gapOf = (rs: number, open = false) => open ? START.gap : clamp(6 + (starsOf(rs) - 3) * 2.5, 3, 11);

/** What is left of his usual minutes when he plays hurt. */
const LIMIT = 0.55;

/** Can the last game still be a regional final? Not for a team that would have a losing record even if it won it. */
export function inRegional(hs: HsState): boolean {
  const past = hs.games.slice(0, -1).filter((g) => g.res);
  const won = past.filter((g) => g.res![0] > g.res![1]).length;
  return won + 1 >= past.length - won;
}

export function hsAsk(w: HoopsWorld, p: CareerPlayer, i: number, mode: GameMode, earn = false): GameAsk {
  const hs = w.hs!;
  const g = hs.games[i]!;
  const rng = makeRng(mixSeed(w.seed, oppSeed(w, i, g.opp)));
  const taken = new Set<string>();
  const mine = overall(p);
  const best = hs.mates.reduce((n, m) => Math.max(n, m.ovr), 0);
  const foe = mine - gapOf(hs.rs, isOpen(w)) + 2.5 + (g.str - 50) * 0.6;
  // (A well-known school has better teammates for him than a small town does.)
  const lift = mine - gapOf(hs.rs, isOpen(w)) + 4 + (best - 50) * 0.35 - best;
  const mates = hs.mates.map((m) => ({ ...m, ovr: Math.round(clamp(m.ovr + lift, 36, 84)) }));
  const them: Mate[] = seatHs(w, i, mine, rng.shuffle([...NPOS]).concat(rng.shuffle([...NPOS])).map((x, k) => makeMate(rng, oppId(w, i, k), x, foe - k * 1.6 + rng.normal(), 4, taken, 1.4)));
  // Nobody on the other bench shares his coach's surname: two Womacks in one night reads as one man. (Names from a die of their own, so nothing else about the night moves.)
  const last = (n: string) => n.split(" ").slice(1).join(" ");
  const names = makeRng(mixSeed(w.seed, `hsopp-name:${i}`));
  for (const m of them) for (let k = 0; k < 8 && m.id !== "bell" && last(m.n) === last(hs.coach); k++) m.n = madeName(names);
  const share = clamp(0.72 + (hs.trust - 50) * 0.003, 0.6, 0.88);
  // (Earned minutes: his rating against the others at his spot, not only what the coach thinks of him.)
  const base = earn ? roleOn(p, mates.map((m) => fullMate(w.seed, m)), { trust: hs.trust, edge: earnedOf(w) * EARN.rating, floor: 0.25 }) : null;
  const rest = benched(w, i, base ? roleTonight(w, p, "hs", base, base.depth, 0.25) : { starter: true, share });
  const { late } = rest;
  // (Hurt in the last one: he dresses, on a minutes limit.)
  const hurt = earn ? hs.hurt : undefined;
  const role = hurt ? { ...rest.role, share: rest.role.share * LIMIT, ...(rest.role.mins ? { mins: Math.round(rest.role.mins * LIMIT) } : {}) } : rest.role;
  const us = side(hs.school, hs.school.slice(0, 4).toUpperCase(), hs.c, hs.c2, [mePlayer(p), ...mates.map((m) => fullMate(w.seed, m))]);
  const seed = mixSeed(w.seed, `hsg:${i}`);
  return { sport: "nba", mode, level: "hs", ...(earn ? { five: true as const } : {}), seed, player: p, us, them: side(g.opp, g.ab, g.c, g.c2, them.map((m) => fullMate(w.seed, m))), home: g.home, role, trust: hs.trust, chem: 55, stakes: hurt ? `${hurt}: the coach has you on a minutes limit.` : earn && i === hs.games.length - 1 && !inRegional(hs) ? "Last game of the season. Too many losses for a regional: play it for the scouts." : g.note, ...(i >= 3 ? { big: true } : {}), goals: goalsFor(p, late ? role.share : share, 32, seed), ...(late ? { late } : {}) };
}

export const goingTo = (hs: HsState) => hs.offers.find((x) => x.s === hs.going)!;
export function hsAct(w: HoopsWorld, p: CareerPlayer, todo: string, input: { option?: string; score?: number }, log: Log): boolean {
  const hs = w.hs!;
  if (todo.startsWith("drill:")) {
    hs.weekDone.drill = 1;
    trust(w, drillDone(w, log, input.score ?? 60));
    return true;
  }
  if (todo === "choice:week") {
    hs.weekDone.choice = 1;
    doChoice(w, p, input.option, log);
    return true;
  }
  if (todo === "campus" && hs.going !== undefined) {
    hs.step = "done";
    return true;
  }
  const o = hs.offers.find((x) => String(x.s) === input.option);
  if (todo === "visit") {
    if (input.option === "done") {
      hs.step = "top3";
      if (hs.offers.length <= 3) {
        hs.top3 = hs.offers.map((x) => x.s);
        hs.step = "sign";
      }
      return true;
    }
    if (!o) return false;
    o.visited = 1;
    hs.visits++;
    const c = coachAt(w.seed, o.s, w.season + 1);
    const r = makeRng(mixSeed(w.seed, `visit:${o.s}`)).next();
    if (o.role === "start" || (o.role === "rotation" && r < 0.22)) o.say = "start";
    else if (r < 0.62) o.say = "minutes";
    else o.say = "develop";
    log.note(`${SCHOOLS[o.s]!.name}: ${c.n} ${SAY[o.say]}. ${STYLE_TEXT[c.style]}`);
    if (hs.visits >= 3 || hs.offers.every((o) => o.visited)) hs.step = "top3";
    if (hs.step === "top3" && hs.offers.length <= 3) {
      hs.top3 = hs.offers.map((x) => x.s);
      hs.step = "sign";
    }
    return true;
  }
  if (todo === "top" && o) {
    hs.top3.push(o.s);
    if (hs.top3.length >= Math.min(3, hs.offers.length)) hs.step = "sign";
    return true;
  }
  if (todo === "sign" && o) {
    hs.step = "signed";
    hs.going = o.s;
    if (winJobNew()) w.job = true;
    log.fact("commit", SCHOOLS[o.s]!.name, `Signed with ${SCHOOLS[o.s]!.name}`);
    log.note(`You're going to ${SCHOOLS[o.s]!.name}.`);
    fans(w, log, 1.1 + SCHOOLS[o.s]!.pr / 160);
    return true;
  }
  return false;
}

export function hsPlayed(w: HoopsWorld, p: CareerPlayer, i: number, r: GameResult, log: Log) {
  const hs = w.hs!;
  const g = hs.games[i]!;
  g.res = r.score;
  log.game(r, { name: g.opp, ab: g.ab });
  hs.weekDone = {};
  const was = starsOf(hs.rs);
  // A big night against the best team on the schedule moves scouts the most; a quiet one against anybody moves them down.
  const stage = 0.75 + (g.str - 44) * 0.05;
  const loud = w.origin === "smalltown" ? 1.35 : w.origin === "bluechip" ? 0.85 : 1;
  // (Shots fall easier for a good thumb than they do in a simulated game, so a night played by hand is held to more.)
  const par = r.mode === "sim" ? [58, 16] : [66, 27];
  const scout = (r.grade - par[0]!) * 0.2 + clamp((r.stats["pts"] ?? 0) - par[1]!, -8, 22) * 0.24 + (r.won ? 1 : -0.5);
  if (isOpen(w) && offersNba()) {
    const seen = nightOf("nba", p.pos, r, GROWTH.hand);
    const night: Night = { ...seen, ...nightDone(p, r.stats, r.won, g.str, seen.q, r.mode === "sim") };
    const nights = (w.prospect ??= { nights: [] }).nights;
    nights.push(p.scouts ? { ...night, g: r.grade, had: hs.offers.length } : night);
    hs.rs = Math.max(hs.floor ?? 0, rsNights(nights));
    log.note(scoutLine(p.pos as NPos, r.stats, r.won, r.mode === "sim"));
  } else if (isOpen(w)) {
    const night = nightOf("nba", p.pos, r, GROWTH.hand);
    (w.prospect ??= { nights: [] }).nights.push(p.scouts ? { ...night, g: r.grade, had: hs.offers.length } : night);
    hs.rs = clamp(hs.rs + starsFrom(night) * START.per, 8, 99);
  } else hs.rs = clamp(hs.rs + scout * (scout > 0 ? stage * loud : 1) * (w.short ? 2.5 : 1), 8, 99);
  const now = starsOf(hs.rs);
  if (now !== was) {
    log.fact("stars", now, `Now a ${now}-star recruit`);
    log.note(now > was ? `You're a ${now}-star now. About No. ${rankOf(hs.rs)} in the country.` : `You slipped to ${now} stars.`);
  }
  trust(w, (r.grade - 58) * 0.06);
  fans(w, log, 1 + clamp((r.grade - 50) / 220, 0, 0.3));
  train(w, log, 0.15);
  if (earning(w)) {
    delete hs.hurt;
    if (r.injury && i < hs.games.length - 1) {
      hs.hurt = r.injury.what;
      log.fact("injury", r.injury.what, `${r.injury.what}, on a minutes limit`);
      log.note(`${r.injury.what}. You'll dress for the next one, on a minutes limit.`);
    }
  }
  recruit(w, p, log);
  if (i === hs.games.length - 1) {
    if (!earning(w) || inRegional(hs)) log.fact("regional", r.won ? "win" : "loss", r.won ? "Won the regional final" : "Lost the regional final");
    hs.step = "visits";
    if (isOpen(w)) {
      const stars = starsOf(hs.rs), id = nameOf(w.prospect!.nights, stars);
      w.prospect!.id = log.origin = id;
      log.fans = fansFor(stars);
      fans(w, log, log.fans);
      log.fact("prospect", id, PROSPECT[id]);
      log.note(nameLine(id, stars, w.prospect!.nights, was));
    }
    log.note(`${hs.offers.length} offer${hs.offers.length === 1 ? "" : "s"} on the table. Visits next.`);
  }
}
