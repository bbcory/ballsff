/**
 * City · which of their lines the people on Coral Street say (talk-words.ts). Nobody says a line twice in one visit; when he comes back, one he
 * hasn't heard comes first, and each small story goes on by one part. What was heard is kept on this phone only; no career is written.
 */
import { cityKnows, movedOn, stale } from "./city-knows";
import type { CareerSave } from "@/lib/career/contract";
import { TALK, type Hour, type News, type Season } from "./talk-words";

export interface Told { news: News | null; season: Season }
export interface Now { hour: Hour; told: Told | null }
/** Line id → when it was last said (a count, not a clock). */
export interface Heard { n: number; at: Record<string, number> }
export interface Line { id: string; t: string }
export interface Exchange extends Line { to: string; reply: string }

/** The longest line called out in passing; a longer one waits for a tap. */
export const PASS_MAX = 80;
export const nothing = (): Heard => ({ n: 0, at: {} });

export function hourOf(clock: number, night: boolean): Hour {
  const h: Hour = clock >= 6 && clock < 11 ? "morning" : clock >= 11 && clock < 17 ? "day" : clock >= 17 && clock < 21 ? "evening" : "night";
  // (The picture can be asked for the other hour than the clock's.)
  return night && (h === "morning" || h === "day") ? "night" : !night && h === "night" ? "day" : h;
}

const NEWS: Record<string, News> = { "game.win": "won", "game.loss": "lost", "game.big": "big", benched: "sat", trade: "traded", starter: "start" };
/** When several were filed by the same thing, the one people talk about. */
const LOUDEST: readonly News[] = ["traded", "start", "sat", "big", "won", "lost"];

/** The last thing that happened in his games, and where his career is. From the facts alone; story off: nothing. */
export function told(save: (Pick<CareerSave, "facts"> & Partial<Pick<CareerSave, "storyMode">>) | null | undefined): Told | null {
  if (!save || save.storyMode === "off") return null;
  let last: { s: number; at: number } | null = null;
  const did = new Set<News>();
  let drafted: number | null = null, commit = false, latest = 0;
  for (const f of save.facts) {
    latest = Math.max(latest, f.s);
    if (f.k === "commit") commit = true;
    if (f.k === "draft.pick" || f.k === "draft.undrafted") drafted = f.s;
    const k = NEWS[f.k];
    if (!k) continue;
    if (!last || f.s !== last.s || f.at !== last.at) did.clear();
    last = f;
    did.add(k);
  }
  const season: Season = drafted !== null ? (latest <= drafted + 1 ? "rookie" : "vet") : commit ? "college" : "hs";
  return { news: cityKnows() && (!last || stale(save.facts, last as never) || movedOn(save.facts, save.facts.indexOf(last as never) + 1)) ? null : (LOUDEST.find((k) => did.has(k)) ?? null), season };
}

/**
 * What `who` says now, or null when they have nothing left this visit. `own` is a line only the caller knows (what his parent says about the career);
 * it takes the place of the news line. A new line first (the news, then turn about a story, the hour, the season), else the one heard longest ago.
 */
export function pick(who: string, now: Now, heard: Heard, visit: ReadonlySet<string>, pass: boolean, turn: number, own?: string): Line | null {
  const x = TALK[who];
  if (!x) return null;
  const news: Line[] = own ? [{ id: `${who}.own.${own}`, t: own }] : now.told?.news ? [{ id: `${who}.n.${now.told.news}`, t: x.news[now.told.news] }] : [];
  const hour: Line[] = x.hour[now.hour].map((t, i) => ({ id: `${who}.h.${now.hour}.${i}`, t }));
  const season: Line[] = now.told ? [{ id: `${who}.s.${now.told.season}`, t: x.season[now.told.season] }] : [];
  // (Each story: its next part only, and one part a visit. A story told to the end is over.)
  const story: Line[] = x.stories.flatMap((parts, k) => {
    const ids = parts.map((_, i) => `${who}.t.${k}.${i}`);
    const i = ids.findIndex((id) => !(id in heard.at));
    return i < 0 || ids.some((id) => visit.has(id)) ? [] : [{ id: ids[i]!, t: parts[i]! }];
  });
  const fits = (l: Line) => !visit.has(l.id) && (!pass || l.t.length <= PASS_MAX);
  const turns = [story, hour, season];
  const order = [news, ...turns.map((_, i) => turns[(i + turn) % turns.length]!)].map((g) => g.filter(fits));
  for (const g of order) {
    const fresh = g.find((l) => !(l.id in heard.at));
    if (fresh) return fresh;
  }
  return order.flat().sort((a, b) => heard.at[a.id]! - heard.at[b.id]!)[0] ?? null;
}

/** Something to say to somebody standing near, not said this visit; one never heard before any other. */
export function exchange(who: string, near: readonly string[], heard: Heard, visit: ReadonlySet<string>): Exchange | null {
  const all = (TALK[who]?.to ?? []).flatMap(([to, t, reply], i) => (near.includes(to) && !visit.has(`${who}.to.${i}`) ? [{ id: `${who}.to.${i}`, t, to, reply }] : []));
  return all.find((x) => !(x.id in heard.at)) ?? all[0] ?? null;
}

export function said(heard: Heard, visit: Set<string>, id: string): Heard {
  visit.add(id);
  return { n: heard.n + 1, at: { ...heard.at, [id]: heard.n + 1 } };
}

const KEY = "bb.city.talk";
export function recall(): Heard {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) ?? "null") as Heard | null;
    if (x && typeof x.n === "number" && x.at) return x;
  } catch {
    // (Nothing kept is nothing heard.)
  }
  return nothing();
}
export function keep(heard: Heard): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(heard));
  } catch {
    // (A full or closed store: they may repeat themselves next time.)
  }
}
