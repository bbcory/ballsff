/**
 * Career — the new story's engine ("tale"). It looks at where a career stands, plays the moments whose time has come (in the packs' order), fills
 * in their words once and for good, and settles what he answers. A career without `tale` never comes in here. Pure: a save in, a save out.
 *
 * What it keeps for itself in `tale.notes` starts with "base.": the stage it saw last, the games in it, his head coach (college and pro), the last game, the last game it opened.
 */
import { paged } from "../recap";
import type { CareerSave, Stage, WorldKit } from "../contract";
import { apartFrom, theirs } from "../story/namesake";
import { advance } from "../story/engine";
import type { Played, Role, Scene, StoryNow } from "../story/types";
import { ROLES } from "../story/types";
import { gate, inShort, isLed, LED, stepSeason, tookPlace } from "./season";
import type { Moment, TaleEffect, TaleGame, TaleLine, TaleNow, TalePack, TalePerson, TaleState } from "./types";

/** A line as it was said: `id` is who (a person's id, "you", "narrator" or a plain name). */
export type Said = Played["beats"][number] & { id: string; mood?: NonNullable<TaleLine["mood"]>; /** A moment goes by before this is said. */ pause?: true };
/** Written as a line, it is a pause before the next one and never words on the screen. */
export const PAUSE = "A moment.";
/** A moment on its way to the screen. It waits in `save.story.queue` with everybody else's, so the phone and the home page need nothing new. */
export interface TaleShow extends Omit<Played, "beats" | "choices"> {
  beats: Said[];
  choices?: { id: string; t: string; then?: Said[]; /** He goes somewhere else: only who speaks there is in the picture. */ away?: true }[];
  tale: { kind: Moment["kind"]; thread: string; /** He isn't where they are: on the phone with him, or on television. Never both in one picture. */ apart?: "call" | "show"; /** Everybody in it but him, in the order they speak. */ with: string[]; /** Seen and not heard. */ shows?: string[]; /** Seen or skipped: only its last words and the choice are left. */ brief?: true; /** For the game with this todo id. */ before?: string };
}
export const isTale = (p: Played | undefined): p is TaleShow => !!p && "tale" in p;
/**
 * One of today's scenes that only goes on from a moment of the new story he has just been through: its last line and its question are left.
 * (Football: "The table" has him sign, with the pen, his parent and the friend. "Signing day" right after it set the table a second time.)
 */
const GOES_ON: Record<string, string> = { "all.hs.signing": "nfl.friend.the-table" };
export function readsOn<T extends Played>(q: T, save: Pick<CareerSave, "tale">): T {
  const from = GOES_ON[q.id];
  return from && !isTale(q) && save.tale?.seen[from] && q.beats.length > 1 ? { ...q, beats: q.beats.slice(-1) } : q;
}
export type TaleKit = { tale?: TalePack[] | undefined; world: Pick<WorldKit, "now"> & Partial<Pick<WorldKit, "nudge" | "people" | "history">> };

/** What just happened, in the core's words. */
export interface TaleStep {
  /** Games that went by in this step: more than one means he skipped ahead. */
  games?: number;
  last?: TaleGame | undefined;
  /** What the week was called when the step began ("Rivalry night"): what comes of it is headed with that, not with the week after. */
  when?: string | undefined;
  /** His overall now. */
  ovr?: number | undefined;
}

const MOST = 2;
/** So many steps what a moment has told isn't told again by another scene. */
const HUSH = 40;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// ---------------------------------------------------------------- starting one

export function startTale(packs: TalePack[], begun: CareerSave): CareerSave {
  // (Before anybody is named: the chapters' surnames stay theirs.)
  const save = packs.some((k) => k.chapter) ? { ...begun, story: { ...begun.story, cast: apart(packs, begun) } } : begun;
  const people: Record<string, TalePerson> = {};
  for (const k of packs) for (const p of k.people(save)) people[p.id] ??= p;
  const tale: TaleState = { v: 1, people, marks: {}, seen: {}, open: [], threads: {}, notes: { [LED]: true } };
  // Somebody named after a part in today's story is that part: one rival, one friend, one name.
  const cast = { ...save.story.cast };
  for (const r of ROLES) if (people[r]) cast[r] = people[r]!.name;
  return { ...save, tale, story: { ...save.story, cast } };
}

// ---------------------------------------------------------------- reading

const readGame = (t: TaleState): TaleGame | undefined => {
  const v = t.notes["base.last"];
  return typeof v === "string" ? (JSON.parse(v) as TaleGame) : undefined;
};
export function taleNow(k: TaleKit, pack: TalePack | undefined, save: CareerSave, step = save.story.step): TaleNow {
  const tale = save.tale!;
  const base = readGame(tale);
  const own = pack?.game?.(save);
  const last = base || own ? ({ ...base, ...own } as TaleGame) : undefined;
  return { save, tale, stage: k.world.now(save.world, save.player).stage, step, games: Number(tale.notes["base.games"] ?? 0), ...(last ? { last } : {}) };
}
const packOf = (packs: TalePack[], id: string) => packs.find((k) => k.moments.some((m) => m.id === id));
const momentOf = (packs: TalePack[], id: string) => packOf(packs, id)?.moments.find((m) => m.id === id);
const texts = (m: Moment) => m.kind === "phone";
const mute = (t: TaleState, who: string) => !!t.people[who] && (!!t.people[who]!.silent || t.people[who]!.where === "gone");
/** Everybody in a moment who has a say in it. */
const voices = (m: Moment) => [...new Set([...m.lines, ...(m.choices ?? []).flatMap((c) => c.lines ?? [])].map((l) => l.who))].filter((w) => w !== "you" && w !== "narrator" && !FAR.test(w));
/** A speaker who isn't in the room ("friend.text", "agent.phone"): heard, never stood in the picture. */
export const FAR = /\.(text|phone)$/;

/** Can it play now? Each once in a career, and one at a time in a thread: what comes next remembers what he said to this one. */
export function taleCan(m: Moment, n: TaleNow): boolean {
  const t = n.tale;
  if (t.seen[m.id] || !m.stage.includes(n.stage) || t.threads[m.thread]?.end) return false;
  if (texts(m) && voices(m).some((w) => mute(t, w))) return false;
  return m.if(n) && (!m.choices || m.choices.some((c) => !c.if || c.if(n)));
}

// ---------------------------------------------------------------- words

/** Written in the lines by the name the script gave him; every career has its own: filled in here, so that no line can say it wrong. */
const SCRIPTED: Record<string, string> = { Tay: "tay" };
/** Written in the lines by the name the script gave him; every career has its own: filled in here, so that no line can say it wrong. "Your parent" is Mom or Dad, and the rival is "Bell" in the script: his own surname here, the whole name where the script gives both. */
const called = (t: string, n: TaleNow): string =>
  t.replace(/\b(Marcus )?Bell\b/g, (x, first: string | undefined) => { const own = n.tale.people["bell"]?.name; return !own ? x : first ? own : own.slice(own.lastIndexOf(" ") + 1); })
    .replace(/\bTay\b/g, (x) => n.tale.people[SCRIPTED[x]!]?.name || x).replace(/\b[Yy]our parent\b/g, (x) => n.tale.people["parent"]?.name || x);
/** A line as this career says it: the script's names filled in, and nobody of the story's own sharing the player's name (namesake.ts). */
const written = (raw: string | ((n: TaleNow) => string), n: TaleNow): string =>
  apartFrom(n.save.player, (me) => {
    const as = me === n.save.player ? n : { ...n, save: { ...n.save, player: { ...n.save.player, ...me } } };
    return called(typeof raw === "string" ? raw : raw(as), as);
  });
function speak(lines: TaleLine[], n: TaleNow): Said[] {
  const out: Said[] = [], had = new Set<string>();
  let waits = false;
  for (const l of lines) {
    if (l.group && had.has(l.group)) continue;
    if (l.if && !l.if(n)) continue;
    const t = written(l.t, n);
    if (!t) continue;
    if (l.group) had.add(l.group);
    if (l.who === "narrator" && t.trim() === PAUSE) {
      waits = out.length > 0;
      continue;
    }
    const pause = waits;
    waits = false;
    out.push({ ...(pause ? { pause: true as const } : {}), who: l.who === "you" ? "me" : l.who === "narrator" ? "narrator" : "anon", name: l.who === "you" ? n.save.player.first : l.who === "narrator" ? "" : nameOf(l.who, n), t, id: l.who, ...(l.mood ? { mood: l.mood } : {}) });
  }
  return out;
}
function nameOf(who: string, n: TaleNow): string {
  const at = who.replace(FAR, ""), name = theirs(n.tale.people[at]?.name ?? at, n.save.player);
  return who.endsWith(".text") ? `${name} (text)` : who.endsWith(".phone") ? `${name} (on the phone)` : name;
}
const KIND: Record<Moment["kind"], Played["kind"]> = { talk: "scene", faceoff: "scene", moment: "scene", phone: "text", headline: "headline" };
export function show(m: Moment, n: TaleNow, when: string): TaleShow {
  const beats = speak(m.lines, n);
  const who = voices(m);
  const title = written(m.title ?? "", n);
  const choices = m.choices?.filter((c) => !c.if || c.if(n)).map((c) => ({ id: c.id, t: written(c.t, n), ...(c.lines ? { then: speak(c.lines, n) } : {}), ...(c.away ? { away: true as const } : {}) }));
  // (Whoever speaks first, now or in an answer to him. Somebody who would have said something in another career isn't whose message this is.)
  const from = [...beats, ...(choices ?? []).flatMap((c) => c.then ?? [])].find((b) => b.who === "anon")?.name ?? "";
  return { id: m.id, kind: KIND[m.kind], from: "anon", name: from, ...(m.place ? { place: m.place } : {}), ...(title ? { title } : {}), at: n.step, when: m.date ?? when, beats, ...(choices?.length ? { choices } : {}), tale: { kind: m.kind, thread: m.thread, ...(m.shows ? { shows: m.shows } : {}), with: who.filter((w) => beats.some((b) => b.id === w) || !beats.length).concat(who.filter((w) => !beats.some((b) => b.id === w) && beats.length)) } };
}

// ---------------------------------------------------------------- what it does

export function effects(k: TaleKit, pack: TalePack | undefined, save: CareerSave, list: TaleEffect[] | undefined, step = save.story.step): CareerSave {
  let s = save;
  const person = (id: string, f: (p: TalePerson) => TalePerson) => {
    const p = s.tale!.people[id];
    if (p) s = { ...s, tale: { ...s.tale!, people: { ...s.tale!.people, [id]: f(p) } } };
  };
  for (const e of list ?? []) {
    if ("close" in e) person(e.close, (p) => ({ ...p, close: clamp(p.close + e.by, -100, 100) }));
    else if ("respect" in e) person(e.respect, (p) => ({ ...p, respect: clamp(p.respect + e.by, -100, 100) }));
    else if ("silent" in e) person(e.silent, (p) => ({ ...p, silent: e.is }));
    else if ("mark" in e) s = { ...s, tale: { ...s.tale!, marks: { ...s.tale!.marks, [e.mark]: { at: step } } } };
    else if ("followers" in e) s = { ...s, story: { ...s.story, followers: Math.max(50, Math.round(s.story.followers * (1 + e.followers / 100))) } };
    // (A world moves a coach by a third of what it is told: nudge() in the contract.)
    else if ("trust" in e) s = { ...s, world: k.world.nudge?.(s.world, "coach", clamp(e.trust, -5, 5) * 3) ?? s.world };
    else s = pack?.world?.(s, e.world, e.value) ?? s;
  }
  return s;
}
/** It has played: its thread is on (or over), and what it does whatever he says is done. */
function played(k: TaleKit, pack: TalePack, save: CareerSave, m: Moment, step: number): CareerSave {
  const t = save.tale!;
  const thread = { at: t.threads[m.thread]?.at ?? step, ...(m.end ? { end: m.end } : {}) };
  return effects(k, pack, tookPlace({ ...save, tale: { ...t, seen: { ...t.seen, [m.id]: { at: step } }, threads: { ...t.threads, [m.thread]: thread } } }, m), m.do, step);
}
const log = (s: CareerSave, p: Played): CareerSave => ({ ...s, story: { ...s.story, log: [...s.story.log, { ...p, read: true }].slice(-160) } });
/** What stays on his phone afterwards. A look across the floor doesn't. */
const kept = (p: TaleShow) => ["talk", "phone", "headline"].includes(p.tale.kind);

// ---------------------------------------------------------------- a step

type When = Moment["when"];
/**
 * The first moment of each thread that can play now, in the packs' order. Nothing from a thread that still waits for him: an answer he put off holds back its own thread and no
 * other. A moment that `must` comes first of all, and though its thread waits: what a stretch of the story ends on is never lost behind a call he hasn't answered.
 */
function next(packs: TalePack[], k: TaleKit, s: CareerSave, step: number, when: When[], skip: Set<string>, not?: (m: Moment) => boolean): { pack: TalePack; m: Moment; n: TaleNow } | null {
  // (A paced story is the main thread: its own moments are asked for first.)
  const order = [...packs].sort((a, b) => Number(!!b.pace) - Number(!!a.pace));
  const nows = new Map<TalePack, TaleNow>(), look = (p: TalePack) => { let n = nows.get(p); if (!n) nows.set(p, (n = taleNow(k, p, s, step))); return n; };
  // (A short school plays some moments at another time of the week.)
  const now = (m: Moment) => when.includes(m.short && (s.world as { short?: true }).short ? m.short : m.when) && (!!m.must || !skip.has(m.thread));
  const lets = gate(packs, s, (m) => { const p = now(m) ? packs.find((x) => x.moments.includes(m)) : undefined; return !!p && taleCan(m, look(p)); });
  for (const must of [true, false])
    for (const pack of order) {
      const n = look(pack);
      for (const m of pack.moments) if (!!m.must === must && now(m) && lets(m) && taleCan(m, n) && !not?.(m)) return { pack, m, n };
    }
  return null;
}

/** Keeps count: the stage he is in, how many games he has played in it, and the last one. */
function count(k: TaleKit, s: CareerSave, o: TaleStep): CareerSave {
  const t = s.tale!, stage: Stage = k.world.now(s.world, s.player).stage;
  const same = t.notes["base.stage"] === stage;
  // (The stage's last game is part of it, and the next stage starts at none.)
  const games = same || t.notes["base.stage"] === undefined ? Number(t.notes["base.games"] ?? 0) + (o.games ?? 0) : 0;
  const coach = k.world.people?.(s.world).find((p) => p.role === "coach")?.name;
  return { ...s, tale: { ...t, notes: { ...t.notes, ...(coach ? { "base.coach": coach } : {}), "base.stage": stage, "base.games": games, ...(o.last ? { "base.last": JSON.stringify(o.last) } : {}) } } };
}

/** What has come since the last game (or since the summer, camp or season began): a paced story counts it. */
function window(k: TaleKit, s: CareerSave, games: number) {
  const n = s.tale!.notes, now = k.world.now(s.world, s.player);
  const key = `${now.stage}:${now.season}:${/^[A-Z][a-z]{2} \d/.test(now.when) ? "season" : now.when}`;
  const same = !games && n["base.window"] === key;
  return { key, came: same ? Number(n["base.came"] ?? 0) : 0, asked: same ? Number(n["base.asked"] ?? 0) : 0 };
}

/** The queue without what he put off and can't happen any more (`drops`). */
function inTime(packs: TalePack[], s: CareerSave): CareerSave {
  if (!s.tale) return s;
  const late = new Set(Object.keys(s.tale.seen).flatMap((id) => momentOf(packs, id)?.drops ?? []));
  const gone = new Set(s.story.queue.filter((q) => isTale(q) && q.tale.brief && late.has(q.id)).map((q) => q.id));
  if (!gone.size) return s;
  return { ...s, tale: { ...s.tale, open: s.tale.open.filter((id) => !gone.has(id)) }, story: { ...s.story, queue: s.story.queue.filter((q) => !gone.has(q.id)) } };
}

/** After a step of the career: the moments that belong here now, put in the queue. How many came is what today's scenes leave room for. */
export function taleStep(packs: TalePack[], k: TaleKit, save: CareerSave, o: TaleStep = {}): { save: CareerSave; came: number } {
  packs = ofThis(packs, save);
  let s = count(k, save, o);
  if (s.storyMode === "off") return { save: s, came: 0 };
  // What waited for an answer and can't any longer answers itself, before anything that follows from it is picked.
  const stage = k.world.now(s.world, s.player).stage;
  for (const q of s.story.queue.filter(isTale)) {
    const m = momentOf(packs, q.id);
    const pick = m?.lapses && !m.stage.includes(stage) ? m.lapses.find((id) => q.choices?.some((c) => c.id === id)) : undefined;
    if (pick) s = answerTale(packs, k, s, q.id, pick);
  }
  const step = s.story.step + 1, light = s.storyMode === "light", ahead = (o.games ?? 0) > 1;
  // (Once he has retired, what is told is headed so, not with the week he did it in.)
  const here = k.world.now(s.world, s.player);
  const label = here.stage === "retired" ? here.when : (o.when ?? here.when);
  // The league: what this season is about, and one he skipped told short.
  const led = stepSeason(packs, s, k.world.now(s.world, s.player), { games: o.games, won: o.last?.won, started: o.last?.started, ovr: o.ovr });
  s = led.save;
  if (led.over && !paged(s, led.over.y)) {
    const line = k.world.history?.(s.world).find((l) => l.stage === "pro" && l.season === led.over!.y), says = inShort(line, led.over);
    s = { ...s, story: { ...s.story, queue: [...s.story.queue, { id: `season.${led.over.y}`, kind: "headline", from: "anon", name: line?.team ?? "Your season", title: `Season ${led.over.n}`, at: step, when: label, beats: says.map((t) => ({ who: "narrator", name: "", t, id: "narrator" })), tale: { kind: "headline", thread: "season", with: [], brief: true } } as unknown as TaleShow] } };
  }
  const when: When[] = o.games ? ["after-game", "event"] : ["event", "between"];
  // Skipping ahead: what would have been said between games is caught up on too.
  if (ahead) when.push("between");
  // (The short school has one gap between its two games, and four games' worth of things to say in it: what was written for after a game waits for that gap.)
  if (!o.games && stage === "hs" && (s.world as { short?: true }).short && s.tale!.notes["base.games"] === 1) when.push("after-game");
  const busy = new Set(s.story.queue.filter(isTale).map((q) => q.tale.thread));
  const add = (q: TaleShow) => (s = { ...s, story: { ...s.story, queue: [...s.story.queue, q] } });
  /** What went by in each thread while he skipped ahead, said in a line each. */
  const missed = new Map<string, { said: Said[]; q: TaleShow }>();
  let came = 0;
  // (The day a career is over is its last: football's goodbye has three things for it, and the vote, when he is in, takes the place of one.)
  const most = stage === "retired" && packs.some((p) => p.moments.some((m) => m.closes)) ? (s.facts.some((f) => f.k === "hof" && f.v === "in") ? 2 : 3) : MOST;
  // (After the last game nothing waits for the next one.)
  const pace = stage !== "retired" && packs.some((p) => p.pace) ? window(k, s, o.games ?? 0) : null;
  // (The count is only a stop for a pack that would never end.)
  for (let i = 0; i < 60; i++) {
    // Paced: what doesn't fit between these two games waits, or falls away. A story night's own halves always come.
    const x = next(packs, k, s, step, when, busy, pace && !ahead ? (m) => !(m.must && m.when !== "between") && (pace.came >= (m.turn ? 3 : 2) || (pace.asked > 0 && !m.turn && !!m.choices)) : undefined);
    // (Two after one game, the sport's own first. What must come isn't counted out.)
    if (!x || (!x.m.must && came >= (ahead ? 60 : most))) break;
    const { pack, m, n } = x;
    const q = show(m, n, label);
    s = played(k, pack, s, m, step);
    const asks = !!q.choices;
    // Nothing to say and nothing to ask: it only happens.
    if (!asks && !q.beats.length) continue;
    if (ahead) {
      const said = [...(missed.get(m.thread)?.said ?? []), ...q.beats.slice(-1)];
      missed.set(m.thread, { said, q });
      const over = asks || !!m.end;
      if (!over && said.length < 3) {
        if (kept(q)) s = log(s, q);
        continue;
      }
      // One thing a thread to look at: a line for each that went by, the newest whole enough to be answered.
      missed.delete(m.thread);
      busy.add(m.thread);
      came++;
      add({ ...q, beats: [...said.slice(0, -1).slice(-1), ...q.beats.slice(-2)], tale: { ...q.tale, brief: true } });
      if (asks) s = { ...s, tale: { ...s.tale!, open: [...s.tale!.open, m.id] } };
      continue;
    }
    // Light: what asks nothing and ends nothing happened too, he just isn't stopped for it.
    if (light && !asks && !m.end && !m.must) {
      if (kept(q)) s = log(s, q);
      continue;
    }
    busy.add(m.thread);
    came++;
    if (pace) pace.came++, (pace.asked += asks ? 1 : 0);
    add(q);
  }
  if (pace) s = { ...s, tale: { ...s.tale!, notes: { ...s.tale!.notes, "base.window": pace.key, "base.came": pace.came, "base.asked": pace.asked } } };
  if (stage === "retired") {
    const ends = (q: { id: string }) => Number(!!momentOf(packs, q.id)?.closes);
    if (s.story.queue.some(ends)) s = { ...s, story: { ...s.story, queue: [...s.story.queue].sort((a, b) => ends(a) - ends(b)) } };
  }
  // Threads that went on without asking anything: a line or two each. (On light they are only in his phone.)
  if (!light) for (const { said, q } of missed.values()) if (said.length) add({ ...q, beats: said, tale: { ...q.tale, brief: true } });
  return { save: inTime(packs, s), came };
}

/** Before a game: at most one moment for it. Called when he is about to go and play, so it is on screen before the game is. */
export function taleBefore(packs: TalePack[], k: TaleKit, save: CareerSave, todo: string): CareerSave {
  packs = ofThis(packs, save);
  const t = save.tale;
  if (!t || save.storyMode === "off") return save;
  const key = `${save.story.step}:${todo}`;
  if (t.notes["base.before"] === key) return save;
  let s: CareerSave = { ...save, tale: { ...t, notes: { ...t.notes, "base.before": key } } };
  const busy = new Set(s.story.queue.filter(isTale).map((q) => q.tale.thread));
  const label = k.world.now(s.world, s.player).when;
  for (let i = 0; i < 20; i++) {
    const x = next(packs, k, s, s.story.step, ["before-game"], busy);
    if (!x) break;
    const q = show(x.m, x.n, label);
    s = played(k, x.pack, s, x.m, s.story.step);
    if (s.storyMode === "light" && !q.choices && !x.m.end) continue;
    // In front: this game is next.
    const front: TaleShow = { ...q, tale: { ...q.tale, before: todo } };
    return { ...s, story: { ...s.story, queue: [front, ...s.story.queue] } };
  }
  return s;
}

// ---------------------------------------------------------------- an answer

/**
 * He has been through a moment. With a choice in it and no answer, nothing is lost: it stays, down to its last words and the choice, behind
 * whoever else is waiting.
 */
export function answerTale(packs: TalePack[], k: TaleKit, save: CareerSave, id: string, pick?: string): CareerSave {
  const q = save.story.queue.find((x) => x.id === id);
  if (!isTale(q) || !save.tale) return save;
  const rest = save.story.queue.filter((x) => x !== q);
  const said = q.choices?.find((c) => c.id === pick);
  if (q.choices && !said) {
    const open = save.tale.open.includes(id) ? save.tale.open : [...save.tale.open, id];
    const waits: TaleShow = { ...q, tale: { ...q.tale, brief: true } };
    return inTime(packs, { ...save, tale: { ...save.tale, open }, story: { ...save.story, queue: [...rest, waits] } });
  }
  const pack = packOf(packs, id), m = momentOf(packs, id);
  let s: CareerSave = { ...save, story: { ...save.story, queue: rest } };
  if (kept(q)) s = log(s, { ...q, ...(pick ? { pick } : {}) } as Played);
  const t = s.tale!;
  // (What he did stays with everybody who was there.)
  const people = { ...t.people };
  if (pick) for (const w of q.tale.with) if (people[w]) people[w] = { ...people[w]!, memory: [...people[w]!.memory, { at: s.story.step, did: `${id}:${pick}` }] };
  s = { ...s, tale: { ...t, people, open: t.open.filter((x) => x !== id), seen: { ...t.seen, [id]: { at: t.seen[id]?.at ?? s.story.step, ...(pick ? { pick } : {}) } } } };
  return effects(k, pack, s, m?.choices?.find((c) => c.id === pick)?.do);
}

// ---------------------------------------------------------------- next to today's story

/** The feeling today's scenes should see where the new story knows better. */
export const feelings = (packs: TalePack[], t: TaleState): Partial<Record<Role, number>> => Object.assign({}, ...packs.map((k) => k.feeling?.(t) ?? {})) as Partial<Record<Role, number>>;

const SPARE = ["Okonkwo", "Villanueva", "Marchetti", "Sato", "Dlamini", "Kowalczyk"];
const SPARE_FIRST = ["Rashad", "Everett", "Luis", "Priya", "Owen"];
/** The later chapters are for careers begun with them. */
const ofThis = (packs: TalePack[], s: CareerSave): TalePack[] => (isLed(s.tale) ? packs : packs.filter((k) => !k.chapter));

/** Nobody today's story brought along shares a surname with a person of the new one: two Reyes read as one family. */
export function apart(packs: readonly TalePack[], save: CareerSave): CareerSave["story"]["cast"] {
  const cast = save.story.cast;
  const last = (n: string) => n.slice(n.lastIndexOf(" ") + 1);
  // (A person who is one of the cast is no clash with himself.)
  const mine = new Set(Object.values(cast)), taken = new Set(packs.flatMap((p) => p.people(save).filter((x) => !mine.has(x.name)).map((x) => last(x.name))));
  const spare = SPARE.filter((x) => !Object.values(cast).some((n) => last(n) === x));
  // (Nor a first name: a second Eli reads as Eli.)
  const firstOf = (n: string) => n.split(" ")[0]!, called = new Set([...packs.flatMap((p) => p.people(save).map((x) => firstOf(x.name))), firstOf(cast.friend ?? "")]);
  const firsts = SPARE_FIRST.filter((x) => !called.has(x) && !Object.values(cast).some((n) => firstOf(n) === x));
  return Object.fromEntries(Object.entries(cast).map(([r, n]) => {
    if (!n.includes(" ")) return [r, n];
    const head = r !== "friend" && r !== "rival" && r !== "parent" && called.has(firstOf(n)) ? `${firsts.shift() ?? firstOf(n)}${n.slice(firstOf(n).length)}` : n;
    return [r, taken.has(last(head)) ? `${head.slice(0, head.lastIndexOf(" "))} ${spare.shift() ?? last(head)}` : head];
  })) as typeof cast;
}

/** One step told whole: the new story first, today's scenes in the room it leaves, the quiet ones not at all. */
export function tell(packs: TalePack[], k: TaleKit & { scenes: Scene[] }, save: CareerSave, now: StoryNow, one: boolean, o: TaleStep): CareerSave {
  packs = ofThis(packs, save);
  const { save: told, came } = taleStep(packs, k, save, { ...o, ovr: now.ovr });
  const s = { ...told, story: { ...told.story, cast: told.story.cast } };
  const quiet = new Set(packs.flatMap((x) => [...x.quiet, ...x.moments.flatMap((m) => (m.hush && s.tale?.seen[m.id] && s.story.step - s.tale.seen[m.id]!.at < HUSH ? m.hush : []))]));
  const own = s.story.queue.filter((q) => !isTale(q));
  const paced = !!s.tale && packs.some((x) => x.pace);
  const room = !paced ? MOST - came : packs.some((x) => x.hush?.(s)) ? 0 : Math.max(0, 2 - Number(s.tale!.notes["base.came"] ?? 0));
  const story = advance(k.scenes.filter((x) => !quiet.has(x.id) && !packs.some((p) => p.aside?.(x, s))), { ...s, story: { ...s.story, queue: own, rel: { ...s.story.rel, ...feelings(packs, s.tale!) } } }, now, one, room);
  let more = story.queue.slice(own.length);
  if (!paced) return { ...s, story: { ...story, rel: s.story.rel, queue: [...s.story.queue, ...more] } };
  let asked = Number(s.tale!.notes["base.asked"] ?? 0);
  more = more.filter((q) => !q.choices || asked++ === 0);
  const notes = { ...s.tale!.notes, "base.came": Number(s.tale!.notes["base.came"] ?? 0) + more.length, "base.asked": asked };
  return { ...s, tale: { ...s.tale!, notes }, story: { ...story, rel: s.story.rel, queue: [...s.story.queue, ...more] } };
}

