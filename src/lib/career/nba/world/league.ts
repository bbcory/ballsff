/**
 * Career · Basketball world — the pro league that runs behind a career from the first day of high school, one slice at
 * a time, so by the time he's drafted the rosters, records and needs are the league's own and not made up on the night.
 */
import "@/lib/rebuild/nba/wire";
import { genClass, prospects } from "@/lib/rebuild/nba/draft";
import { newSave } from "@/lib/rebuild/nba/league";
import { advanceOffseason } from "@/lib/rebuild/nba/offseason";
import { nbaPackUrl, type NbaPack } from "@/lib/rebuild/nba/pack";
import { byId, type NbaSave } from "@/lib/rebuild/nba/save";
import { simDay } from "@/lib/rebuild/nba/season";
import { clamp, type NPlayer, type NPos } from "@/lib/rebuild/nba/types";
import { makeRng, mixSeed } from "@/lib/games/rng";
import type { CareerPlayer } from "../../contract";
import { madeName } from "./people";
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

export function startLeague(seed: number): NbaSave {
  if (!pack) throw new Error("The league hasn't loaded yet. Try again in a moment.");
  // The real draft board is left out: nobody in a career's school years is a real college player.
  const save = newSave({ ...pack, prospects: [] }, { slot: 0, team: 0, seed, start: "today" });
  save.watch = 1;
  save.assist = { ...ALL };
  save.settings = { ...save.settings, fire: false, keyStop: false };
  save.created = save.updated = 0;
  genClass(save, save.season);
  place(save);
  return save;
}

/** Put this season's draft prospects at real schools: the better he is, the bigger the school tends to be. */
export function place(save: NbaSave) {
  const ranked = [...SCHOOLS].sort((a, b) => b.pr - a.pr);
  const used = new Map<string, number>();
  const taken = new Set(save.players.map((p) => p.n));
  for (const p of prospects(save)) {
    // Career classes get their names from the career's own lists, never mixed from real players' names.
    const r = makeRng(mixSeed(save.seed, `name:${p.id}`));
    let n = madeName(r);
    while (taken.has(n)) n = madeName(r);
    taken.add(n);
    p.n = n;
  }
  for (const p of [...prospects(save)].sort((a, b) => a.pr!.rk - b.pr!.rk)) {
    if (p.pr!.intl) continue;
    const h = (mixSeed(save.seed, `place:${p.id}`) >>> 0) / 2 ** 32;
    let i = Math.floor(h ** 1.7 * (24 + p.pr!.rk * 1.6));
    while ((used.get(ranked[i]!.name) ?? 0) >= 3) i++;
    p.col = ranked[i]!.name;
    used.set(p.col, (used.get(p.col) ?? 0) + 1);
  }
}
/** The draft prospects playing at a school this season. */
export const starsAt = (save: NbaSave, name: string) => prospects(save).filter((p) => p.col === name && !p.pr!.intl);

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
