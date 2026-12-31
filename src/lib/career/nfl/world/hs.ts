/**
 * Career · Football world — Part 2: senior year of high school.
 *
 * Five games, scouts watching. A star rating (2 to 5) moves with how he plays. Real schools offer from what
 * they see (his stars against how strong the program is) and from what each school needs at his position
 * this year. Two official visits, a top three, signing day. About an hour.
 */
import { lifeOn, MADE_UP, schoolFacts, withTiles } from "../../school-life";
import type { CareerPlayer, Fact, Todo } from "../../contract";
import { overallNow } from "./roster";
import { rivalOf, school, schoolsIn } from "./schools";
import { newRun, otherHs, hsTeam, weekOptions, castName, setPerson } from "./run";
import type { HsState, NflWorld, SchedGame } from "./state";
import { doneWith } from "../tale/friend";
import { clamp, rngFor } from "./util";
import { didOf, OFFERS, offersBy, offerSwing, offersNew, OPEN, poorNight, starsOver, type Night } from "../../prospect";
import { STARTERS_AT, promisedAt, spotAt } from "./college";
import { HS_GAMES, SHORT_HS_GAMES } from "./hs-games";

export { HS_GAMES, SHORT_HS_GAMES };

const nth = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;



export const MAX_VISITS = 2;

export interface Origin {
  id: string;
  name: string;
  note: string;
  stars: number;
  team: number;
  /** The small edge: coach trust to start, extra training points, followers. */
  trust: number;
  points: number;
  fans: number;
}

export const ORIGINS: Origin[] = [
  { id: "bluechip", name: "Blue-chip kid at a powerhouse", note: "Starts as a four-star on a stacked team. Everyone is watching, from the first snap.", stars: 3.6, team: 57, trust: 60, points: 0, fans: 6000 },
  { id: "smalltown", name: "Small-town unknown", note: "A two-star nobody has heard of, on a team that wins a few. Starts with an extra work edge.", stars: 2.3, team: 46, trust: 62, points: 4, fans: 300 },
  { id: "latebloomer", name: "Late bloomer from another sport", note: "Grew into football late. Raw, quick to grow, and the scouts are only starting to look.", stars: 2.6, team: 50, trust: 55, points: 3, fans: 900 },
  { id: "coachkid", name: "Coach's kid", note: "Grew up in film rooms. Coaches trust you from day one.", stars: 2.9, team: 52, trust: 72, points: 1, fans: 1200 },
];

/** Where everybody starts who didn't pick one (prospect.ts): some people around here know the name, no list has it. The same for everybody, whatever he is made of. */
export const START: Origin = { id: OPEN, name: "", note: "", stars: 2.3, team: 52, trust: 61, points: 2, fans: 1200 };
/** Nobody picked: how far above the field he plays, all through school. */
export const START_GAP = 6;

export const originOf = (id: string) => id === OPEN ? START : ORIGINS.find((o) => o.id === id) ?? (ORIGINS[1] as Origin);

/** What each school needs at each position this cycle, 0…1. Seeded by school and year. */
export function needAt(seed: number, ab: string, pos: string, year: number): number {
  return Math.round(rngFor(seed, "need", ab, pos, year).next() * 100) / 100;
}

/** The program level his star rating plays at (a three-star fits a pull-60 school). */
export const starLevel = (stars: number) => 45 + (stars - 2) * 16;

/**
 * How much a school wants him, 0…100. A program well above his level barely looks; one at his level
 * or below wants him if it needs his position.
 */
export function interestOf(seed: number, ab: string, pos: string, year: number, stars: number, bump = 0): number {
  const s = school(ab);
  const lvl = starLevel(stars);
  const need = needAt(seed, ab, pos, year);
  const gap = s.p - lvl;
  // Above his level a program barely looks; at his level it's keen; far below, it doesn't waste an offer it can't land.
  // The better he is, the further down the ladder schools still take their shot.
  const band = 4 + (stars - 2) * 11;
  const base = gap > 0 ? BASE - gap * 2.6 : gap >= -band ? BASE : BASE + (gap + band) * 3;
  const noise = (rngFor(seed, "int", ab, year).next() - 0.5) * 10;
  return Math.round(clamp(base + (need - 0.5) * NEED_W + noise + bump, 0, 100));
}

export const OFFER_AT = 62;
/** Nobody picked where he comes from: how many schools have offered by now (prospect.ts), from those that want him most. None before his first game, half of them after it; a camp can bring one more. */
const offersDue = (w: NflWorld, hs: HsState, pos: string) => {
  if (!w.prospect) return 0;
  if (offersNew()) return offersBy(starsShown(hs.stars), w.prospect.nights.length, hs.run.games.length, offerSwing(starsShown(hs.stars), w.prospect.nights, rngFor(w.seed, `offer-room:${pos}`).next())) + (hs.camps?.length ?? 0);
  const all = hs.run.games.every((g) => g.res), camps = hs.camps?.length ?? 0, last = w.prospect.nights.at(-1);
  const due = Math.round(OFFERS[starsShown(hs.stars) as 2]! * (all ? 1 : 0.5)) + camps;
  // (A D or an F brings none: what he held before it stays. Nobody is left without one at the end.)
  return poorNight(last) ? Math.min(due, Math.max(last!.had! + camps, all ? 1 : 0)) : due;
};
/** A school that isn't interested at all doesn't offer because the number says so. */
const SOME = 35;
/** Interest at his own level, and how far below it schools still offer (program-pull points). */
const BASE = 46;
/** How much a school's need at his position moves its interest: most schools that offer need the spot. */
const NEED_W = 40;

/** New careers: does an earlier opponent have this nickname, or this town (its letters)? */
const nickOf = (name: string) => name.slice(name.lastIndexOf(" ") + 1);
const alike = (vs: SchedGame["vs"], games: SchedGame[]) => games.some((g) => g.vs.ab === vs.ab || nickOf(g.vs.name) === nickOf(vs.name));

export function createHs(w: NflWorld, p: CareerPlayer): HsState {
  const o = originOf(w.origin);
  const rng = rngFor(w.seed, "hs");
  const team = hsTeam(rng, p.town || "Central");
  const str = o.team;
  const games: SchedGame[] = [];
  const count = w.short && !offersNew() ? SHORT_HS_GAMES : HS_GAMES;
  for (let i = 0; i < count; i++) {
    // (Nobody twice in a season; in the short one no town twice either: the Oak Grove Wildcats one week and the Oak Grove Spartans the next read as one school.)
    let vs = otherHs(rng, p.town, w.apart ? team.name : undefined);
    for (let k = 0; k < (w.apart ? 30 : 8) && ((w.apart && alike(vs, games)) || vs.name === team.name || games.some((g) => g.vs.name === vs.name) || (w.short && (vs.ab === team.ab || games.some((g) => g.vs.ab === vs.ab)))); k++) vs = otherHs(rng, p.town, w.apart ? team.name : undefined);
    const last = i === count - 1;
    games.push({ id: `g:${w.start}:hs:${i + 1}`, when: last ? "Rivalry night" : `Week ${i + 1}`, vs, str: Math.round(str - 5 + rng.next() * 10), home: i % 2 === 0, kind: "reg", ...(last ? { name: "Rivalry night" } : {}) });
  }
  // Stars start from how good he is now (most seniors sit 57 to 63): a five-star has to be earned on the field.
  const stars = o === START ? o.stars : clamp(o.stars + (overallNow(p) - 60) / 6, 2, 4.6);
  const hs: HsState = { team, str, stars, starsLine: [round1(stars)], interest: {}, offers: [], visits: [], top3: null, signed: null, promise: {}, coach: { name: castName(w.seed, "hsCoach"), trust: o.trust, yrs: 3 }, run: newRun(w.start, games) };
  refreshInterest(w, hs, p, []);
  return hs;
}

const round1 = (x: number) => Math.round(x * 10) / 10;

/** Recompute every school's interest; new offers come out as facts. */
export function refreshInterest(w: NflWorld, hs: HsState, p: CareerPlayer, facts: Fact[], bump: Record<string, number> = {}): string[] {
  const fresh: string[] = [];
  // Schools that play FBS the fall he arrives.
  for (const s of schoolsIn(w.start + 1)) {
    const v = interestOf(w.seed, s.ab, p.pos, w.start, hs.stars, (bump[s.ab] ?? 0) + (hs.visits.includes(s.ab) ? 12 : 0) + (hs.camps?.includes(s.ab) ? CAMP : 0) + hs.run.grades.length * 1.5);
    // (The new story: a school that gave his Saturday to somebody else doesn't come back this year.)
    if (doneWith(w, s.ab)) {
      hs.interest[s.ab] = 0;
      continue;
    }
    hs.interest[s.ab] = v;
    if (hs.pulled?.includes(s.ab)) continue;
    if (w.origin !== OPEN && v >= OFFER_AT && !hs.offers.includes(s.ab)) {
      hs.offers.push(s.ab);
      fresh.push(s.ab);
    }
  }
  // (The biggest names his stars can get call first.)
  const lead = ([ab, v]: [string, number]) => v + Math.min(0, school(ab).p - starLevel(hs.stars)) * 0.6;
  if (w.origin === OPEN)
    for (const [ab, v] of Object.entries(hs.interest).filter(([ab]) => !hs.offers.includes(ab) && !hs.pulled?.includes(ab)).sort((a, b) => lead(b) - lead(a) || a[0].localeCompare(b[0]))) {
      if (hs.offers.length >= offersDue(w, hs, p.pos)) break;
      if (v < SOME) continue;
      hs.offers.push(ab);
      fresh.push(ab);
    }
  // Where he'd stand at each school that has offered, as he is today.
  for (const ab of hs.offers) (hs.spot ??= {})[ab] = spotAt(w.seed, ab, p, w.start + 1).place;
  if (offersNew()) hs.pos = p.pos;
  // (A school that has offered wants him, and reads like it: 80 and up, most where he'd play soonest.)
  if (offersNew()) for (const ab of hs.offers) hs.interest[ab] = Math.min(99, 80 + Math.round((hs.interest[ab] ?? 0) * 0.12) + ([0, 7, 4, 2][hs.spot![ab]!] ?? 0));
  // Best programs first.
  hs.offers.sort((a, b) => school(b).p - school(a).p || a.localeCompare(b));
  for (const ab of fresh.sort((a, b) => school(b).p - school(a).p)) facts.push({ k: "offer", v: ab, t: `${school(ab).name} offered` });
  return fresh;
}

/**
 * What else is going on with the schools after a game, each said with its reason (new offers rule): a rival of one he holds
 * comes in, one is still making up its mind, and late in the year one gives his spot to somebody else.
 */
export function courtNews(w: NflWorld, hs: HsState): string[] {
  if (!offersNew()) return [];
  const out: string[] = [], played = hs.run.games.filter((g) => g.res).length, total = hs.run.games.length;
  const last = hs.offers.map((ab, i) => [ab, hs.offers.slice(0, i).find((x) => rivalOf(ab, x))] as const).find(([, r]) => r);
  if (played === 2 && last) out.push(`${school(last[0]).name} and ${school(last[1]!).name} both offered. They're rivals, and each knows about the other.`);
  if (played === total - 1 && hs.offers.length >= 10) {
    const held = new Set([...hs.visits, ...(hs.top3 ?? []), ...(hs.kept ?? [])]);
    const gone = hs.offers.filter((ab) => !held.has(ab)).sort((a, b) => (hs.interest[a] ?? 0) - (hs.interest[b] ?? 0) || a.localeCompare(b))[0];
    if (gone) {
      hs.offers.splice(hs.offers.indexOf(gone), 1);
      (hs.pulled ??= []).push(gone);
      out.push(`${school(gone).name} pulled their offer. Another kid at your spot committed.`);
    }
  }
  if (played < total) {
    const next = Object.entries(hs.interest).filter(([ab, v]) => v >= SOME && !hs.offers.includes(ab) && !hs.pulled?.includes(ab)).sort((a, b) => school(b[0]).p - school(a[0]).p || a[0].localeCompare(b[0]))[0];
    if (next) out.push(`${school(next[0]).name} wants one more look before they offer.`);
  }
  return out;
}

/**
 * A high school career already under way, not signed, taken onto the new rule as it is opened: the games he didn't have are added,
 * and the ones he played are judged again from their box scores, which the save keeps. His stars and offers only go up.
 */
export function moreGames(w: NflWorld, p: CareerPlayer) {
  const hs = w.hs;
  if (!offersNew() || w.stage !== "hs" || !hs || hs.signed || w.origin !== OPEN || hs.run.games.length >= HS_GAMES) return;
  const rng = rngFor(w.seed, "more-hs"), games = hs.run.games, had = games.length;
  // (The last one stays rivalry night: the new weeks go in ahead of it, or after it once it is played.)
  const after = games.every((g) => g.res) ? had : had - 1;
  const more: SchedGame[] = [];
  for (let i = 0; i < HS_GAMES - had; i++) {
    let vs = otherHs(rng, p.town, w.apart ? hs.team.name : undefined);
    for (let k = 0; k < (w.apart ? 30 : 12) && ((w.apart && alike(vs, [...games, ...more])) || vs.name === hs.team.name || [...games, ...more].some((g) => g.vs.ab === vs.ab || g.vs.name === vs.name)); k++) vs = otherHs(rng, p.town, w.apart ? hs.team.name : undefined);
    more.push({ id: `g:${w.start}:hs:${had + i + 1}`, when: after === had ? `Playoff week ${i + 1}` : `Week ${had + i}`, vs, str: Math.round(hs.str - 5 + rng.next() * 10), home: i % 2 === 0, kind: "reg" });
  }
  games.splice(after, 0, ...more);
  hs.kept = [...hs.offers];
  // (A top three named out of the few he had is asked again once there are more.)
  hs.top3 = null;
  const nights = w.prospect?.nights ?? [];
  games.filter((g) => g.res).forEach((g, i) => {
    const n = nights[i];
    // (The box score where the save has it; a game without one is judged on his average over the season's totals.)
    const line = hs.run.boxes?.[g.id]?.us.find((x) => x.me)?.stats ?? (hs.run.gp ? Object.fromEntries(Object.entries(hs.run.stats).map(([k, v]) => [k, v / hs.run.gp])) : undefined);
    if (n && line) Object.assign(n, nightDone(p, line, g), g.res!.mode === "sim" ? { sim: true } : {});
  });
  if (!nights.length) return;
  delete w.prospect!.id;
  hs.stars = Math.max(hs.stars, starsOver(nights));
  refreshInterest(w, hs, p, []);
}

/** The parts of a night the new rule adds: what he did, whether they won, and how much better the other side was. */
export function nightDone(p: CareerPlayer, stats: Record<string, number>, g: SchedGame): Pick<Night, "did" | "won" | "opp"> {
  return { did: didOf("nfl", p.pos, stats), won: !!g.res?.won, opp: g.str - 52 };
}

/** How much more a school wants him once its coaches have seen him at a camp. */
const CAMP = 9;
/** A weekend camp: the school nearest to an offer that hasn't made one sees him up close. It offers then and there, or it is close now. */
export function campSeen(w: NflWorld, hs: HsState, p: CareerPlayer, facts: Fact[]): string | null {
  const next = Object.entries(hs.interest).filter(([ab]) => !hs.offers.includes(ab) && !hs.camps?.includes(ab)).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  if (!next) return null;
  (hs.camps ??= []).push(next[0]);
  const fresh = refreshInterest(w, hs, p, facts);
  return `${school(next[0]).name} saw you up close${fresh.includes(next[0]) ? " and offered" : " and is watching you now"}.`;
}

/** Stars after a game: a big night moves the needle, a bad one pulls it back. */
export function starsAfter(stars: number, grade: number, short = false): number {
  // (Two games say what five did: each counts for more.)
  return clamp(stars + clamp((grade - 60) / 110, -0.14, 0.24) * (short ? 2.5 : 1), 2, 5);
}

export const starsShown = (stars: number) => clamp(Math.round(stars), 2, 5);

/** The todos of high school, first = the next thing to do. */
export function hsTodos(w: NflWorld): Todo[] {
  const hs = w.hs as HsState;
  const run = hs.run;
  const i = run.games.findIndex((g) => !g.res);
  if (i >= 0) {
    const g = run.games[i] as SchedGame;
    const out: Todo[] = [];
    // Official visits sit between games 3 and 5 (the short school: between its two).
    const open = w.short ? i : i - 2;
    if (hs.visits.length < Math.min(MAX_VISITS, open) && (w.short || i >= 3) && hs.offers.some((ab) => !hs.visits.includes(ab))) out.push(visitTodo(hs));
    if (!run.chose.includes(i)) out.push({ id: `hs:choice:${i}`, kind: "choice", title: "This week, off the field", options: weekOptions("hs", w.followers) });
    // (Five games now: the rest of them can go by in one tap. The game itself stays first.)
    const skip: Todo | null = offersNew() && w.short ? { id: "skip", kind: "choice", title: "Skip ahead", note: "Games are simmed from your ratings.", options: [{ id: "season", label: `Sim the rest of the season`, note: `${run.games.length - i} game${run.games.length - i === 1 ? "" : "s"} left` }] } : null;
    out.push({ id: g.id, kind: "game", title: `${g.when}: ${g.home ? "vs" : "at"} ${g.vs.name}`, note: scoutsLine(hs) });
    if (skip) out.push(skip);
    return out;
  }
  if (!hs.top3 || hs.top3.length < 3) {
    // (The ones he went to see come first: they are the ones he is most likely to name.)
    const seen = (ab: string) => (hs.visits.includes(ab) ? 0 : 1);
    const left = hs.offers.filter((ab) => !(hs.top3 ?? []).includes(ab)).sort((a, b) => seen(a) - seen(b));
    if (left.length && (hs.top3?.length ?? 0) < Math.min(3, hs.offers.length)) {
      const n = (hs.top3?.length ?? 0) + 1, more = Math.min(3, hs.offers.length) - (n - 1);
      return [{ id: "hs:top3", kind: "decision", title: more > 1 && n === 1 ? (offersNew() && more < 3 ? "Name your top two" : "Name your top three") : `Your top three: pick number ${n}`, note: `Schools in your top three keep recruiting you hard.${lifeOn(w) ? ` ${MADE_UP}` : ""}`, ...(more > 1 ? { many: { n: more, go: "These are my three" } } : {}), options: lifeTiles(w, left.slice(0, offersNew() ? undefined : 12).map((ab) => ({ id: ab, label: school(ab).name, c: school(ab).c, note: offerNote(w, hs, ab) }))) }];
    }
  }
  if (!hs.signed) {
    const list = hs.top3?.length ? hs.top3 : hs.offers.slice(0, 3);
    if (!list.length) return [{ id: "hs:walkon", kind: "decision", title: "Signing day", note: "No offers came. A program will take you as a walk-on.", options: walkOnOptions(w).map((ab) => ({ id: ab, label: `Walk on at ${school(ab).name}`, c: school(ab).c })) }];
    return [{ id: "hs:sign", kind: "decision", title: "Signing day", note: `Pick your school. This one is for good.${lifeOn(w) ? ` ${MADE_UP}` : ""}`, options: lifeTiles(w, list.map((ab) => ({ id: ab, label: school(ab).name, c: school(ab).c, note: offerNote(w, hs, ab) }))) }];
  }
  return [{ id: "hs:campus", kind: "advance", title: `Head to ${school(hs.signed).name}`, note: "Summer camp starts. Freshman year." }];
}

/** How much a school wants him, in words (new offers rule: a bare number read as a low one). One with an offer never reads below "Wants you". */
export function wordOf(hs: HsState, ab: string): string {
  if (hs.pulled?.includes(ab)) return "Pulled out";
  if (!hs.offers.includes(ab)) return "Watching";
  // ("All in" only where he'd get on the field: beside "may not play" it read as two different schools.)
  if (mayNotPlay(hs.pos, hs.spot?.[ab])) return "Wants you";
  return hs.visits.includes(ab) || hs.promise[ab] || (hs.interest[ab] ?? 0) >= ALL_IN ? "All in on you" : "Wants you";
}
const ALL_IN = 92;

/** "Colleges after you": every offer, the keenest first, then the schools still looking. */
export function boardOf(hs: HsState, pos: string): { name: string; c: string; offer: boolean; word: string; sub?: string; me?: boolean }[] {
  const keen = (a: string, b: string) => (hs.interest[b] ?? 0) - (hs.interest[a] ?? 0) || school(b).p - school(a).p || a.localeCompare(b);
  const row = (ab: string) => {
    const offer = hs.offers.includes(ab), place = hs.spot?.[ab];
    // (The board's own short form: 28 rows of the whole sentence were slow to run an eye down.)
    const sub = !offer ? "" : mayNotPlay(pos, place) ? `${nth(place!)} on the chart, may not play` : chartLine(pos, place);
    return { name: school(ab).name, c: school(ab).c, offer, word: wordOf(hs, ab), ...(sub ? { sub } : {}), ...(hs.signed === ab ? { me: true } : {}) };
  };
  const all = [...hs.offers].sort((a, b) => Number(wordOf(hs, b) === "All in on you") - Number(wordOf(hs, a) === "All in on you") || keen(a, b));
  const looking = Object.keys(hs.interest).filter((ab) => !hs.offers.includes(ab) && !hs.pulled?.includes(ab) && (hs.interest[ab] ?? 0) >= SOME).sort(keen).slice(0, 6);
  return [...all, ...looking, ...(hs.pulled ?? [])].map(row);
}

function visitTodo(hs: HsState): Todo {
  return {
    id: "hs:visit",
    kind: "choice",
    title: "Take an official visit",
    note: `${hs.visits.length} of ${MAX_VISITS} visits used.`,
    options: hs.offers.filter((ab) => !hs.visits.includes(ab)).slice(0, offersNew() ? undefined : 10).map((ab) => ({ id: ab, label: school(ab).name, c: school(ab).c, note: offersNew() ? wordOf(hs, ab) : `Interest ${hs.interest[ab] ?? 0}` })),
  };
}

/** The four numbers on each school, for careers that have them. */
const lifeTiles = <T extends { id: string }>(w: NflWorld, options: T[]) => (lifeOn(w) ? withTiles(options, (ab) => schoolFacts("nfl", w.seed, ab, school(ab).p)) : options);
function offerNote(_w: NflWorld, hs: HsState, ab: string): string {
  const s = school(ab);
  const place = hs.spot?.[ab];
  return [s.nick, offersNew() ? wordOf(hs, ab) : `Interest ${hs.interest[ab] ?? 0}`, chartLine(hs.pos, place), hs.promise[ab] ?? ""].filter(Boolean).join(" · ");
}

const mayNotPlay = (pos: string | undefined, place: number | undefined): boolean => offersNew() && !!pos && !!place && place > (STARTERS_AT[pos] ?? 1) + 1;

/** Where he'd stand, said straight before he signs: two or more behind the last starter may well sit (new offers rule). */
export function chartLine(pos: string | undefined, place: number | undefined): string {
  if (!place) return "";
  if (mayNotPlay(pos, place)) return `You'd start ${nth(place)}. You may not play this year.`;
  return `You'd be ${nth(place)} on the chart`;
}

function scoutsLine(hs: HsState): string {
  const n = clamp(Math.round(hs.offers.length * 0.6 + hs.stars * 2), 1, 30);
  return `Scouts from ${n} school${n === 1 ? "" : "s"} in the stands`;
}

/** The weakest programs that would always take a walk-on. */
function walkOnOptions(w: NflWorld): string[] {
  return [...schoolsIn(w.start + 1)].sort((a, b) => a.p - b.p || a.ab.localeCompare(b.ab)).slice(0, 3).map((s) => s.ab);
}

/** A visit: interest goes up, and a school short at his spot makes a promise. */
export function doVisit(w: NflWorld, hs: HsState, p: CareerPlayer, ab: string, facts: Fact[]): string[] {
  hs.visits.push(ab);
  const notes: string[] = [`Visited ${school(ab).name}.`];
  // What they tell him is what their room at his position says (college.ts `spotAt`), not a sales line.
  const spot = spotAt(w.seed, ab, p, w.start + 1);
  (hs.spot ??= {})[ab] = spot.place;
  if (promisedAt(p.pos, spot.place)) {
    hs.promise[ab] = spot.place <= (STARTERS_AT[p.pos] ?? 1) ? "Promised the starting job is yours to lose" : "Promised a real shot to start as a freshman";
    const first = spot.place <= (STARTERS_AT[p.pos] ?? 1);
    notes.push(`${school(ab).name}'s coaches showed you the depth chart: you'd be ${nth(spot.place)} of ${spot.of} at ${p.pos}. ${first ? "They told you the job is yours to lose." : "They told you you'd compete to start right away."}`);
  } else {
    delete hs.promise[ab];
    notes.push(`${school(ab).name}'s coaches were straight with you: you'd be ${nth(spot.place)} of ${spot.of} at ${p.pos} as a freshman. You'd have to wait or win it.`);
  }
  facts.push({ k: "visit", v: ab, t: `Took an official visit to ${school(ab).name}` });
  refreshInterest(w, hs, p, facts);
  return notes;
}

export function hsCast(w: NflWorld, hs: HsState) {
  setPerson(w.cast, { role: "hsCoach", name: hs.coach.name, trust: hs.coach.trust, note: `Head coach, ${hs.team.name}` });
}
