/**
 * Career — the new story in the league: what a season is about (BB Players/STORY-LEAGUE.md 5 and 7). At its start three things are chosen from what is true: the chapter that is open
 * now (chapters open by what he did, never by the calendar), one person's story and one of the town's. Their scenes are spread over the season: an opening, a turn in the middle, an
 * end. Never more than three stories at once, nothing twice, and a season he skipped is told in a line or two instead.
 *
 * Only scenes with a `tag` are led by this; everything else in the packs plays as it always did, and takes the place of one that was due. A career from before it has no
 * `notes["league"]`: there the tagged ones never come. What had no scene is written down (`holes`), so that whoever writes sees where one is missing. Pure.
 *
 * What it keeps is one line of text in `tale.notes`: "base.season".
 */
import { mixSeed } from "@/lib/games/rng";
import type { CareerSave, SeasonLine, Stage } from "../contract";
import type { Scene } from "../story/types";
import type { Moment, TalePack, TaleState } from "./types";

// ---------------------------------------------------------------- the chapters

export const CHAPTERS = [
  { id: "before", name: "Before", share: 10 },
  { id: "call", name: "The Call", share: 10 },
  { id: "chair", name: "The Chair by the Door", share: 15 },
  { id: "somebody", name: "Somebody", share: 15 },
  { id: "name", name: "Your Name Up", share: 15 },
  { id: "turn", name: "The Turn", share: 15 },
  { id: "again", name: "The Chair Again", share: 10 },
  { id: "last", name: "The Last One", share: 10 },
] as const;
export type Chapter = (typeof CHAPTERS)[number]["id"];
const LEAGUE: readonly Chapter[] = ["chair", "somebody", "name", "turn", "again", "last"];

// ---------------------------------------------------------------- what a scene says it needs

export type Town = "wall" | "stand" | "barber" | "grounds" | "junie" | "train" | "place";
/** Where in a season: before it, its opening, the turn in the middle, its end, or wherever there is room. */
export type Beat = "summer" | "open" | "turn" | "end" | "any";
export type RoleNow = "star" | "starter" | "bench";
export type TeamNow = "winning" | "even" | "losing";
/** True of this season so far. */
export type Lately = "rookie" | "traded" | "benched" | "hurt" | "new-coach" | "title";
export interface Tag {
  /** Whose story it is: the chapter's own, one person's, or the town's. */
  for: "chapter" | "person" | "town";
  /** Only in these chapters. A chapter's scene must say it; the others may. */
  chapter?: Chapter | readonly Chapter[];
  /** `for: "person"`: whose. (A person may stand in any scene; this is whose story it is.) */
  who?: string;
  /** `for: "town"`: which. */
  town?: Town;
  /** Left out: "any". */
  at?: Beat | readonly Beat[];
  /** Left out: whatever he is. */
  role?: readonly RoleNow[];
  team?: readonly TeamNow[];
  /** All of these are true. */
  is?: readonly Lately[];
  /** Belongs to a day (a trade, the last home game): it comes when that day does, also when its place in the season is taken. At most four a season come on top like that. */
  day?: true;
  /** Goes on with a story that has begun (the game and the scene after it): it comes as soon as its own `if` is true, and takes nobody's place. */
  then?: true;
  /** A small thing kept for a place nothing else can take (spare.ts in each sport): it never comes before anything that could. */
  filler?: true;
  /** At least so many seasons after its thread began: what comes back years later. */
  years?: number;
}
declare module "./types" {
  interface Moment {
    /** Led by the season (season.ts). */
    tag?: Tag;
    /** Ids of today's scenes that tell the same thing: quiet for a while once this one has played. */
    hush?: readonly string[];
    /** What a career ends on: on its last day it is the last thing, and one more than usual may come before it. */
    closes?: true;
  }
  interface TalePack {
    /** How much of the league season has gone by, 0 to 1, also while he can't play. Left out: by his own games. */
    part?: (save: CareerSave) => number | undefined;
    /** One of today's scenes that can't be true now, or belongs to another career: it waits. Left out: none. */
    aside?: (scene: Scene, save: CareerSave) => boolean;
  }
}
const list = <T,>(v: T | readonly T[] | undefined): readonly T[] => (v === undefined ? [] : Array.isArray(v) ? (v as readonly T[]) : [v as T]);

// ---------------------------------------------------------------- what it keeps

type Kind = Tag["for"];
interface Slot { at: number; beat: Exclude<Beat, "any">; kind: Kind; /** The moment that took it; "-" = nothing had one. */ by?: string }
export interface Hole { season: number; year: number; beat: Slot["beat"]; kind: Kind; chapter: Chapter; what: string; role: RoleNow; team: TeamNow; is: Lately[] }
export interface Season {
  /** The league's year, and which of his seasons it is. */
  y: number;
  n: number;
  ch: Chapter;
  /** The season this chapter opened in, and how many of its own moments he has been through. */
  since: number;
  got: number;
  who?: string | undefined;
  town?: Town | undefined;
  slots: Slot[];
  /** Games of it so far, those he skipped, and how it goes: his team's wins and his starts, the last ones counting most. */
  g: number;
  /** How much of the season has gone by, by the calendar, when that is more than his games say (weeks out hurt). */
  p?: number;
  /** The story's step at its first game. */
  from?: number;
  skip: number;
  won: number;
  st: number;
  best: number;
  ovr: number;
  /** Of a day, on top of the places. */
  extra?: number;
  /** The season each story began in. */
  th: Record<string, number>;
  /** Whose turn it was last. */
  had: Record<string, number>;
  /** The last finished season: how many moments it had, what was missing. */
  was?: { y: number; n: number; ch: Chapter; came: number; holes: Hole[]; skipped: boolean };
}
export const KEY = "base.season";
/** Careers made since the league has a story: set as one begins. */
export const LED = "base.league";
export const isLed = (t: TaleState | undefined) => t?.notes[LED] === true;
export function seasonOf(t: TaleState | undefined): Season | null {
  const v = t?.notes[KEY];
  return typeof v === "string" ? (JSON.parse(v) as Season) : null;
}
const keep = (s: CareerSave, d: Season): CareerSave => ({ ...s, tale: { ...s.tale!, notes: { ...s.tale!.notes, [KEY]: JSON.stringify(d) } } });

/** The season's places, by how much of it is played. The chapter opens it, turns it and ends it. (The summer, from draft night on, has two: the chapter's and the town's; so has June.) */
const PLACES: readonly Omit<Slot, "by">[] = [
  { at: 0, beat: "summer", kind: "chapter" },
  { at: 0.001, beat: "summer", kind: "town" },
  { at: 0.03, beat: "open", kind: "chapter" },
  { at: 0.18, beat: "open", kind: "person" },
  { at: 0.34, beat: "turn", kind: "town" },
  { at: 0.5, beat: "turn", kind: "chapter" },
  { at: 0.66, beat: "turn", kind: "person" },
  { at: 0.84, beat: "end", kind: "chapter" },
  // (Over, and in the books: June.)
  { at: 1, beat: "end", kind: "town" },
  { at: 1.001, beat: "end", kind: "chapter" },
];
const GAMES = { nba: 82, nfl: 17 } as const;
export const AT_ONCE = 3;

// ---------------------------------------------------------------- what is true

const said = (s: CareerSave, y: number, ...k: string[]) => s.facts.some((f) => f.s === y && k.includes(f.k));
/** Has this season ended? Basketball files last season's "season.over" under the new year, so only one from after its first game counts. */
const ended = (s: CareerSave, d: Season) => d.from !== undefined && s.facts.some((f) => f.k === "season.over" && f.s === d.y && f.at > d.from!);
export function truth(s: CareerSave, d: Season): { role: RoleNow; team: TeamNow; is: Lately[] } {
  const star = d.ovr >= STAR || [d.y, d.y - 1].some((y) => said(s, y, "allstar", "allpro", "mvp"));
  // (Off the bench is what he is told last; with nothing said, how he has been starting.)
  const spot = [...s.facts].reverse().find((f) => f.s === d.y && (f.k === "benched" || f.k === "starter"))?.k, starts = spot ? spot === "starter" : d.st >= 0.5;
  const is: Lately[] = [];
  if (d.n === 1) is.push("rookie");
  if (said(s, d.y, "trade")) is.push("traded");
  if (spot === "benched") is.push("benched");
  if (said(s, d.y, "injury")) is.push("hurt");
  if (said(s, d.y, "coach.new", "coach.fired")) is.push("new-coach");
  if (said(s, d.y, "title") || (d.g < 5 && said(s, d.y - 1, "title"))) is.push("title");
  return { role: star && starts ? "star" : starts ? "starter" : "bench", team: d.won >= 0.58 ? "winning" : d.won <= 0.42 ? "losing" : "even", is };
}
const STAR = 88;

/** Does the chapter he is in give way to the next? By what he did; and when nothing of the kind happens for years, all the same, or a quiet career would never go on. */
export function opensNext(s: CareerSave, d: Season): boolean {
  // (Seasons of it that are over.)
  const long = d.n - d.since + 1, facts = (...k: string[]) => s.facts.some((f) => k.includes(f.k) && (f.s ?? 0) > d.y - long && (f.s ?? 0) <= d.y), old = s.player.age, nfl = s.sport === "nfl";
  switch (d.ch) {
    // (That one is the rookie season.)
    case "chair": return true;
    // One of the best, or a ring.
    case "somebody": return long >= 2 && (d.ovr >= STAR || facts("allstar", "allpro", "mvp", "title") || long >= 3);
    // A trade, an injury, his place gone, a step lost.
    case "name": return facts("trade", "cut") || (long >= 2 && (facts("benched") || d.ovr <= d.best - 2)) || long >= (facts("injury") ? 3 : 4);
    // Past his best, and never before his seventh season.
    case "turn": return long >= 2 && d.n >= 6 && (d.ovr <= d.best - 2 || old >= (nfl ? 30 : 31) || long >= 3);
    case "again": return long >= 2 && (old >= (nfl ? 33 : 35) || d.ovr <= d.best - 6 || long >= 4);
    default: return false;
  }
}

// ---------------------------------------------------------------- choosing

type Tagged = Moment & { tag: Tag };
const had = new WeakMap<TalePack["moments"], Tagged[]>();
const tagged = (packs: readonly TalePack[]): Tagged[] =>
  packs.flatMap((k) => {
    let l = had.get(k.moments);
    if (!l) had.set(k.moments, (l = k.moments.filter((m): m is Tagged => !!m.tag)));
    return l;
  });
/** Is he, and is his team, what this one says it needs? */
const suits = (m: Tagged, t: ReturnType<typeof truth>) => (!m.tag.role || m.tag.role.includes(t.role)) && (!m.tag.team || m.tag.team.includes(t.team)) && (!m.tag.is || m.tag.is.every((x) => t.is.includes(x)));
/** Said without looking at the game: is this one of this season's? (Its own `if`, and whether it has been, is the engine's to ask.) */
function fits(m: Moment & { tag: Tag }, s: CareerSave, d: Season, beat: Slot["beat"] | null, t = truth(s, d), anybody = false): boolean {
  const g = m.tag;
  if (g.filler) return false;
  // (To keep a season from staying empty, what the chapter before it left untold may still come.)
  if (g.chapter !== undefined && !list(g.chapter).includes(d.ch) && !(anybody && list(g.chapter).includes(LEAGUE[LEAGUE.indexOf(d.ch) - 1] ?? d.ch))) return false;
  // (A day comes when it comes: it doesn't ask whose season it is.)
  if (!g.day && !anybody && g.for === "person" && g.who !== d.who) return false;
  if (!g.day && !anybody && g.for === "town" && g.town !== d.town) return false;
  if (g.role && !g.role.includes(t.role)) return false;
  if (g.team && !g.team.includes(t.team)) return false;
  if (g.is && !g.is.every((x) => t.is.includes(x))) return false;
  if (g.years !== undefined && (d.th[m.thread] === undefined || d.n - d.th[m.thread]! < g.years)) return false;
  const at = list(g.at);
  // (Before the season only what is meant for it; and what is meant for it at no other time.)
  return beat === null || (beat === "summer" ? at.includes("summer") : !at.length ? true : at.includes("any") || at.includes(beat));
}
/** So many steps after its last word a story only waits (for a trade, for another year): it doesn't count among those going on. */
const RESTS = 25;
/** Stories that are going on: begun, not told to an end, something of them left, and heard of lately. */
function open(packs: readonly TalePack[], s: CareerSave, d: Season): string[] {
  const all = tagged(packs), t = s.tale!, going = new Set<string>(), left = new Set<string>();
  for (const m of all) {
    const x = t.seen[m.id];
    if (x ? s.story.step - x.at < RESTS : false) going.add(m.thread);
    if (!x && m.tag.then) left.add(m.thread);
  }
  return Object.keys(d.th).filter((id) => !t.threads[id]?.end && left.has(id) && going.has(id));
}
/** Of these, the one whose turn it is: with something left to tell, not the one from last year, whoever is closest or furthest from him first. */
function pick(s: CareerSave, d: Season, of: Map<string, number>, near: (id: string) => number): string | undefined {
  const score = (id: string) => Math.min(3, of.get(id)!) * 2 + near(id) + Math.min(6, d.n - (d.had[id] ?? -4)) + ((hash(`${s.seed}:${d.y}:${id}`) % 100) / 100) * 3;
  return [...of.keys()].sort((a, b) => score(b) - score(a) || (a < b ? -1 : 1))[0];
}
const hash = (x: string) => { let h = 2166136261; for (let i = 0; i < x.length; i++) h = Math.imul(h ^ x.charCodeAt(i), 16777619); return h >>> 0; };

function begin(packs: readonly TalePack[], s: CareerSave, d: Season): Season {
  const t = s.tale!, left = { person: new Map<string, number>(), town: new Map<string, number>() };
  for (const m of tagged(packs)) {
    const g = m.tag, id = g.for === "person" ? g.who : g.for === "town" ? g.town : undefined;
    if (!id || g.for === "chapter" || t.seen[m.id] || t.threads[m.thread]?.end || (g.chapter !== undefined && !list(g.chapter).includes(d.ch))) continue;
    if (g.for === "person" && t.people[id]?.where === "gone") continue;
    left[g.for].set(id, (left[g.for].get(id) ?? 0) + 1);
  }
  const who = pick(s, d, left.person, (id) => Math.min(4, Math.abs(t.people[id]?.close ?? 0) * 0.6)), town = pick(s, d, left.town, () => 0) as Town | undefined;
  return { ...d, who, town, had: { ...d.had, ...(who ? { [who]: d.n } : {}), ...(town ? { [town]: d.n } : {}) }, slots: PLACES.map((x) => ({ ...x })) };
}

/** What was missing in it, for whoever writes. */
function holesOf(s: CareerSave, d: Season): Hole[] {
  const t = truth(s, d);
  return d.slots.filter((x) => (!x.by || x.by === "-") && x.beat !== "summer").map((x) => ({ season: d.n, year: d.y, beat: x.beat, kind: x.kind, chapter: d.ch, what: x.kind === "person" ? (d.who ?? "nobody") : x.kind === "town" ? (d.town ?? "nothing") : d.ch, ...t }));
}

/**
 * After every step in the league, before the engine looks for what to play: counts the game, opens a season when a new one has begun. `over`: the season that has just ended, if he
 * skipped most of it: it is told in a line or two.
 */
export function stepSeason(packs: readonly TalePack[], save: CareerSave, now: { stage: Stage; season: number }, o: { games?: number | undefined; won?: boolean | undefined; started?: boolean | undefined; ovr?: number | undefined }): { save: CareerSave; over?: Season } {
  if (!save.tale || !isLed(save.tale) || now.stage !== "pro") return { save };
  let s = save, d = seasonOf(save.tale), over: Season | undefined;
  if (!d || d.y !== now.season) {
    const was = d;
    // (The calendar turned before he had played a game of it: draft night and the summer after it are the same season as what follows, and what was told in them stays told.)
    if (was && !was.g && !said(s, was.y, "season.over")) d = { ...was, y: now.season };
    else if (was) {
      const skipped = was.g > 0 && was.skip >= was.g * 0.6;
      if (skipped) over = was;
      const next = { ...was, ovr: o.ovr ?? was.ovr }, go = opensNext(s, next), ch = go ? LEAGUE[Math.min(LEAGUE.length - 1, LEAGUE.indexOf(was.ch) + 1)]! : was.ch;
      d = { ...next, y: now.season, n: was.n + 1, ch, since: go && ch !== was.ch ? was.n + 1 : was.since, got: go && ch !== was.ch ? 0 : was.got, slots: [], g: 0, p: 0, skip: 0, extra: 0, was: { y: was.y, n: was.n, ch: was.ch, came: was.slots.filter((x) => x.by && x.by !== "-").length, holes: skipped ? [] : holesOf(s, was), skipped } };
      delete d.from;
    } else d = { y: now.season, n: 1, ch: "chair", since: 1, got: 0, slots: [], g: 0, skip: 0, won: 0.5, st: 0.5, best: o.ovr ?? 0, ovr: o.ovr ?? 0, th: {}, had: {} };
    if (!d.slots.length) d = begin(packs, s, d);
  }
  const games = o.games ?? 0;
  if (games) {
    const k = 1 - Math.pow(s.sport === "nfl" ? 0.8 : 0.93, games);
    d = { ...d, from: d.from ?? s.story.step, g: d.g + games, skip: d.skip + (games > 1 ? games : 0), won: d.won + ((o.won ? 1 : 0) - d.won) * k, st: d.st + ((o.started ? 1 : 0) - d.st) * k };
  }
  const part = packs.map((k) => k.part?.(s)).find((x) => x !== undefined);
  if (part) d = { ...d, p: Math.round(part * 1000) / 1000 };
  if (o.ovr) d = { ...d, ovr: o.ovr, best: Math.max(d.best, o.ovr) };
  s = keep(s, d);
  return { save: s, ...(over ? { over } : {}) };
}

/** So many steps of a career with nothing told: two or three weeks of football, or of basketball. */
const DRY = { nfl: 7, nba: 12 } as const;
const EXTRA = 4;
/** How far it is, and has it begun. */
const gone = (s: CareerSave, d: Season) => Math.max(d.p ?? 0, d.g / GAMES[s.sport]);
/** The places whose time has come. */
function come(s: CareerSave, d: Season): Slot[] {
  // (Basketball can end a season without saying so under its own year: there the last game of the schedule opens June.)
  const over = ended(s, d) || (s.sport === "nba" && gone(s, d) >= 1), part = over ? 2 : Math.min(0.999, gone(s, d)), on = d.g > 0 || (d.p ?? 0) > 0.02;
  return d.slots.filter((x) => (x.beat === "summer" ? !on : on && part >= x.at));
}
/** The place that is due now: the newest one. Older ones that stayed empty are given up (they are holes); of the two in summer, and in June, either. */
function due(s: CareerSave, d: Season): Slot | null {
  const all = come(s, d), last = all.at(-1);
  if (!last) return null;
  const two = last.beat === "summer" ? all : last.at >= 1 ? all.filter((x) => x.at >= 1) : [last];
  return two.find((x) => !x.by) ?? null;
}
/** How far the time of the place that is due has gone by, 0 to 1. The summer and June are one look each: gone by at once. */
function waited(s: CareerSave, d: Season, x: Slot): number {
  if (x.beat === "summer" || x.at >= 1) return 1;
  const to = d.slots.find((y) => y.at > x.at)?.at ?? 1;
  return (gone(s, d) - x.at) / (to - x.at);
}
/** From then on a place takes what was meant for another one; and, in a season with too little in it, what belongs to somebody else's season. */
const LENDS = 0.25, OPENS = 0.4, LEAST = 4, THIN = 3;
/**
 * What the season lets play now: asked once by the engine, each time it looks for the next moment, then told of every moment. `ready`: could this one play at once, if it may?
 * (Its own `if`, and its time of day.) A place first waits for what it is for; then, rather than stay empty, it takes what there is.
 */
export function gate(packs: readonly TalePack[], s: CareerSave, ready: (m: Moment) => boolean = () => true): (m: Moment) => boolean {
  const all = tagged(packs);
  if (!all.length) return () => true;
  const d = isLed(s.tale) ? seasonOf(s.tale) : null;
  if (!d) return (m) => !m.tag;
  const slot = due(s, d), now = come(s, d).at(-1)?.beat, t = truth(s, d), full = open(packs, s, d).length >= AT_ONCE;
  const free = (m: Tagged) => !m.tag.then && !(full && d.th[m.thread] === undefined) && !s.tale!.seen[m.id] && !s.tale!.threads[m.thread]?.end;
  const day = (m: Tagged) => !!m.tag.day && !!now && (d.extra ?? 0) < EXTRA && free(m) && fits(m, s, d, now, t);
  const mine = new Set<string>();
  if (slot) {
    const late = waited(s, d, slot), few = d.slots.filter((x) => x.by && x.by !== "-").length + (d.extra ?? 0) < LEAST;
    const could = all.filter((m) => free(m) && ready(m)), of = (l: Tagged[]) => (l.length ? l : null);
    const strict = could.filter((m) => fits(m, s, d, slot.beat, t));
    const take = of(strict.filter((m) => m.tag.for === slot.kind)) ?? (late >= LENDS ? of(strict) : null) ?? (late >= OPENS && few ? of(could.filter((m) => fits(m, s, d, slot.beat, t, true))) : null);
    // Nothing at all for this place, and its time half gone: one of the spares. They are few and each comes once, so they are kept for a season that is running thin:
    // never the first, not before a third of it, and two at the most.
    const thin = d.n > 1 && slot.at >= 0.34 && d.slots.filter((x) => x.by && x.by !== "-").length + (d.extra ?? 0) < THIN && d.slots.filter((x) => x.by?.includes(".spare.")).length < 2;
    const spare = !take && late >= OPENS && thin ? all.filter((m) => m.tag.filler && !m.tag.then && !s.tale!.seen[m.id] && ready(m) && suits(m, t)) : [];
    for (const m of take ?? spare) mine.add(m.id);
  }
  // Weeks of a season with nothing in them: when nothing else could take a place just now, one of the spares (spare.ts). The arcade look's only: the old one has none.
  if (!mine.size && d.g > 0 && gone(s, d) < 1 && !ended(s, d)) {
    const last = Math.max(0, ...Object.values(s.tale!.seen).map((x) => x.at), ...Object.values(s.story.seen).map((x) => x.at));
    if (s.story.step - last >= DRY[s.sport]) {
      // Each career meets them in an order of its own.
      const could1 = all.filter((m) => m.tag.filler && !m.tag.then && !s.tale!.seen[m.id] && ready(m) && suits(m, t));
      const spare = could1.sort((x, y) => mixSeed(s.seed, x.id) - mixSeed(s.seed, y.id))[0];
      if (spare) mine.add(spare.id);
    }
  }
  return (m) => {
    if (!m.tag) return true;
    const g = m as Tagged, from = d.th[m.thread];
    if (g.tag.then) return from !== undefined && (g.tag.years === undefined || d.n - from >= g.tag.years);
    return day(g) || mine.has(m.id);
  };
}
/** It has played: its place is taken. One without a tag takes the place that was due as well, so that nothing comes on top of it. */
export function tookPlace(s: CareerSave, m: Moment): CareerSave {
  const d = seasonOf(s.tale);
  if (!d || !isLed(s.tale) || !m.stage.includes("pro")) return s;
  // (What only settles something and says nothing takes nobody's place.)
  if (!m.lines.length && !m.choices) return s;
  const slot = m.tag?.then ? null : due(s, d);
  return keep(s, { ...d, ...(!slot && m.tag?.day ? { extra: (d.extra ?? 0) + 1 } : {}), slots: d.slots.map((x) => (slot && x.at === slot.at ? { ...x, by: m.id } : x)), got: d.got + (m.tag?.for === "chapter" ? 1 : 0), th: m.tag && d.th[m.thread] === undefined ? { ...d.th, [m.thread]: d.n } : d.th });
}

// ---------------------------------------------------------------- a season he skipped, and the bar

/** A season in a line or two, out of what the league wrote down. */
export function inShort(l: SeasonLine | undefined, d: Pick<Season, "n">): string[] {
  if (!l) return [`Season ${d.n} went by.`];
  // (The card it is on is titled "Season N" already.)
  const first = `${l.gp} ${l.gp === 1 ? "game" : "games"} for the ${l.team}, ${l.gs > l.gp / 2 ? "most of them as a starter" : "most of them off the bench"}. They finished ${l.record}${l.finish ? `. ${l.finish}` : ""}.`;
  return [first.replace(/\.\.$/, "."), ...(l.awards.length ? [`${l.awards.slice(0, 2).join(", ")}.`] : [])];
}

/** How many moments of its own a chapter has before the bar has gone all the way through it. */
const FULL = 6;
/** The MAIN STORY bar. `part`: how far through that chapter, 0 to 1. It moves by story, never by games. */
export function barAt(ch: Chapter, part: number): { chapter: Chapter; name: string; n: number; pct: number } {
  const i = CHAPTERS.findIndex((c) => c.id === ch), c = CHAPTERS[i]!;
  return { chapter: ch, name: c.name, n: i, pct: Math.round(CHAPTERS.slice(0, i).reduce((a, x) => a + x.share, 0) + c.share * Math.max(0, Math.min(1, part))) };
}
/** Where the league's story stands. Null: he isn't in the league yet, or it is a career from before this. */
export function barOf(s: Pick<CareerSave, "tale">, over = false): ReturnType<typeof barAt> | null {
  const d = isLed(s.tale) ? seasonOf(s.tale) : null;
  return d ? (over ? barAt("last", 1) : barAt(d.ch, Math.min(0.95, d.got / FULL))) : null;
}
