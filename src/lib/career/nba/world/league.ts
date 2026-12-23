/**
 * Career · Basketball world — the pro league that runs behind a career from the first day of high school, one slice at
 * a time, so by the time he's drafted the rosters, records and needs are the league's own and not made up on the night.
 */
import "@/lib/rebuild/nba/wire";
import { prospectOvr } from "@/lib/rebuild/nba/gen";
import { prospects } from "@/lib/rebuild/nba/draft";
import { newSave } from "@/lib/rebuild/nba/league";
import { advanceOffseason } from "@/lib/rebuild/nba/offseason";
import { nbaPackUrl, type NbaPack } from "@/lib/rebuild/nba/pack";
import { byId, type NbaSave } from "@/lib/rebuild/nba/save";
import { simDay } from "@/lib/rebuild/nba/season";
import { clamp, NPOS, type NPlayer, type NPos } from "@/lib/rebuild/nba/types";
import { makeRng, mixSeed } from "@/lib/games/rng";
import type { CareerPlayer } from "../../contract";
import { madeName, makeMate } from "./people";
import { SCHOOLS } from "./schools";
import { ceiling, fullNameOf, meId, overall, tendOf, toN } from "./ratings";

let pack: NbaPack | null = null;
/** Fetch the league file once. The screens call `ready()` before the first world function; tests hand the file over. */
export async function loadPack(): Promise<void> {
  if (pack) return;
  const res = await fetch(nbaPackUrl());
  if (!res.ok) throw new Error("The league file didn't load. Check your connection and try again.");
  pack = (await res.json()) as NbaPack;
}
export const givePack = (p: NbaPack) => (pack = p);
export const hasPack = () => pack !== null;

const ALL = { rotation: true, roster: true, scout: true, resign: true, fa: true, draft: true, gleague: true };

/**
 * Careers take place today: the league is the one in the pack, on the day it was built, with its real players, records
 * and its real draft class. Years are never moved. He finished high school last spring and is a college freshman this
 * season, so the first draft he can enter is this season's.
 */
export function startLeague(seed: number): NbaSave {
  if (!pack) throw new Error("The league hasn't loaded yet. Try again in a moment.");
  const save = newSave(pack, { slot: 0, team: 0, seed, start: "today" });
  save.watch = 1;
  // Coaches talk to him in this mode, so a career's coaches are made up. Their ratings and systems stay.
  const r = makeRng(mixSeed(seed, "coaches"));
  const had = new Set<string>();
  const rename = (c: { n: string }) => {
    let n = madeName(r);
    while (had.has(n)) n = madeName(r);
    had.add(n);
    c.n = n;
  };
  save.fo.forEach((f) => rename(f.coach));
  save.coaches?.forEach(rename);
  save.assist = { ...ALL };
  save.settings = { ...save.settings, fire: false, keyStop: false };
  save.created = save.updated = 0;
  return save;
}

/** Send a made-up class to its schools: the better he is, the bigger the school tends to be. The real class is left exactly as it is. */
export function place(save: NbaSave) {
  const ranked = [...SCHOOLS].sort((a, b) => b.pr - a.pr);
  const used = new Map<string, number>();
  const taken = new Set(save.players.map((p) => p.n));
  for (const p of prospects(save).filter((x) => x.gen).sort((a, b) => a.pr!.rk - b.pr!.rk)) {
    // Their names come from the career's own lists, never mixed from real players' names.
    const r = makeRng(mixSeed(save.seed, `name:${p.id}`));
    let n = madeName(r);
    while (taken.has(n)) n = madeName(r);
    taken.add(n);
    p.n = n;
    if (p.pr!.intl) continue;
    let i = Math.floor(r.next() ** 1.7 * (24 + p.pr!.rk * 1.6));
    while ((used.get(ranked[i]!.name) ?? 0) >= 3) i++;
    p.col = ranked[i]!.name;
    used.set(p.col, (used.get(p.col) ?? 0) + 1);
  }
}

/** One of the country's best college players this season. */
export interface Star { id: string; n: string; p: NPos; ovr: number; ht: number; yr: number; school: string; x?: NPlayer }
const CLS = ["", "Fr.", "So.", "Jr.", "Sr."];
let memo: { key: string; list: Star[] } | null = null;
/**
 * Who the country is watching. In a made-up year they are the draft prospects themselves. While the draft class is the
 * real one, real college players never take the floor in a career, so made-up standouts play in their place.
 */
export function stars(save: NbaSave): Star[] {
  const made = prospects(save).filter((x) => x.gen && !x.id.startsWith("me-"));
  if (made.length) return made.filter((x) => !x.pr!.intl).map((x) => ({ id: x.id, n: x.n, p: x.p, ovr: x.ovr, ht: x.ht, yr: Math.max(1, CLS.indexOf(x.pr!.cl)), school: x.col, x }));
  const key = `${save.seed}:${save.season}`;
  if (memo?.key === key) return memo.list;
  const r = makeRng(mixSeed(save.seed, `stars:${save.season}`));
  const ranked = [...SCHOOLS].sort((a, b) => b.pr - a.pr);
  const used = new Map<string, number>();
  const list = Array.from({ length: 46 }, (_, k): Star => {
    const p = r.pick(NPOS);
    const m = makeMate(r, `x${save.season}-${k}`, p, prospectOvr(k + 1) + r.normal() * 1.5, 1 + Math.floor(r.next() ** 1.5 * 4), new Set());
    let i = Math.floor(r.next() ** 1.7 * (24 + k * 1.6));
    while ((used.get(ranked[i]!.name) ?? 0) >= 2) i++;
    used.set(ranked[i]!.name, (used.get(ranked[i]!.name) ?? 0) + 1);
    return { id: m.id, n: m.n, p, ovr: m.ovr, ht: m.ht, yr: m.yr, school: ranked[i]!.name };
  });
  memo = { key, list };
  return list;
}
export const starsAt = (save: NbaSave, name: string) => stars(save).filter((x) => x.school === name);
/** Made-up standouts carry these letters in front of their ids. */
export const isStar = (id: string) => /^[dx]\d/.test(id);

/** Trim what a career never reads, so the save stays small. */
function tidy(save: NbaSave) {
  save.box = Object.fromEntries(Object.entries(save.box).filter(([, b]) => save.phase === "po" && (b.h === save.team || b.a === save.team || save.po?.series.some((s) => s.rd === 4)))) as NbaSave["box"];
  if (save.news.length > 90) save.news.length = 90;
  if (save.ret.length > 40) save.ret = save.ret.slice(-40);
  save.inbox = [];
  save.offers = [];
}

/** Run the league up to a day of a season. `most` caps the work in one go (days, or offseason steps at 25 days each). */
export function runLeague(save: NbaSave, season: number, day: number, most = 9999) {
  let left = most;
  // The year turns over before free agency, so "this season" can still be waiting on camp.
  const early = () => save.phase === "off" && ["fa", "summer", "camp"].includes(save.off!.step);
  while (left > 0 && (save.season < season || (save.season === season && (early() || (save.phase !== "off" && save.day < day))))) {
    if (save.phase === "off") {
      summerStep(save);
      left -= 25;
    } else {
      simDay(save);
      left--;
    }
  }
  tidy(save);
}
/** One step of the summer, with the new class sent to its schools when the year turns over. */
export function summerStep(save: NbaSave) {
  const step = save.off?.step;
  advanceOffseason(save, { auto: true });
  if (step === "options") place(save);
}
/** Run to the end of the season (the offseason's first step). */
export function runToSummer(save: NbaSave) {
  while (save.phase !== "off") simDay(save);
  tidy(save);
}

/** Him as a league player. Ratings always come from the career, never from the league's own growth. */
export function syncMe(save: NbaSave, p: CareerPlayer): NPlayer | undefined {
  const me = byId(save, meId(p));
  if (!me) return undefined;
  const pos = p.pos as NPos;
  me.n = fullNameOf(p);
  me.a = toN(p.now, pos);
  me.ovr = overall(p);
  me.td = tendOf(p.now, pos);
  me.pot = Math.max(me.ovr, Math.round(me.ovr + (ceiling(p) - me.ovr) * 0.6));
  me.age = p.age;
  me.ht = p.body.ht;
  me.wt = p.body.wt;
  if (p.num) me.j = p.num;
  return me;
}
export const inLeague = (save: NbaSave, p: Pick<CareerPlayer, "id">) => byId(save, meId(p));

export const teamView = (save: NbaSave, t: number) => {
  const x = save.teams[t]!;
  return { name: `${x.city} ${x.n}`, ab: x.ab, c: x.c, c2: x.c2 };
};
export const safe = (v: number, lo: number, hi: number) => clamp(Number.isFinite(v) ? v : lo, lo, hi);
