/**
 * Career · Football world: his guys.
 *
 * The teammates he does the most with, and the ones he stars himself, are followed for the whole career, and so is the
 * rival at his position in college. Playing well with a teammate in high school raises that teammate's stock with
 * recruiters. On signing day (and after a transfer) he can ask each of them to come with him: a chance, from how
 * close they are and whether the school would take him. Those who come are on his roster and in his box scores. The
 * rest have a season somewhere else every year. When he declares, the ones good enough go into the same real draft
 * class, and the league carries them from there like any other player.
 *
 * Pure and seeded. Nothing here reads the clock.
 */
import { fixOn } from "../../fixes";
import { buildAttrs } from "@/lib/rebuild/ratings";
import { archetypeFor, ovrFrom } from "@/lib/rebuild/positions";
import type { RebuildSave } from "@/lib/rebuild/season";
import type { Player, Pos } from "@/lib/rebuild/types";
import { footballStats } from "../../box";
import type { BoxLine, CareerPlayer, DraftPick, Guy, GuysView, Stage, Todo } from "../../contract";
import { depthOrder } from "./college";
import { starLevel } from "./hs";
import { collegeSchedule, scheduleOf, schoolStrengths } from "./league";
import { meId } from "./roster";
import { statLine } from "./run";
import { school, schoolsIn } from "./schools";
import type { ColState, GuyState, NflWorld } from "./state";
import { FRIEND, RIVAL_ID } from "../tale/friend";
import { joinsAs, stays } from "./nums";
import { clamp, rngFor } from "./util";

/** How many he can star himself, and how many the world adds at each level. */
export const MAX_MINE = 3;
const AUTO_AT: Partial<Record<Stage, number>> = { hs: 2, college: 2 };
/** A school this far above a recruit's level doesn't offer him, whoever asks. */
const REACH = 14;
/** The lowest overall the league's scouts bother with. */
const DRAFTABLE = 60;

const OFF = new Set(["QB", "RB", "WR", "TE"]);
const SKILL = new Set(["QB", "RB", "WR", "TE", "EDGE", "LB", "CB", "S", "IDL"]);
const n = (l: { stats: Record<string, number> }, k: string) => l.stats[k] ?? 0;

/**
 * What a teammate did WITH him in one game, about 0 to 15. A quarterback and the men he throws to, a receiver and his
 * quarterback, a defender and the rest of his defense: the plays the two of them made together.
 */
export function linkOf(mePos: string, me: BoxLine | undefined, mate: BoxLine): number {
  if (!me || !SKILL.has(mate.pos)) return 0;
  const meOff = OFF.has(mePos);
  if (meOff !== OFF.has(mate.pos)) return 0;
  if (mePos === "QB") return n(mate, "recyd") / 12 + n(mate, "rec") * 0.4 + n(mate, "rectd") * 3 + n(mate, "ryd") / 40;
  if (meOff) {
    if (mate.pos === "QB") return (n(me, "recyd") + n(me, "ryd") * 0.5) / 12 + (n(me, "rectd") + n(me, "rtd")) * 3;
    return (n(mate, "recyd") + n(mate, "ryd")) / 45 + (n(mate, "rectd") + n(mate, "rtd")) * 0.8;
  }
  const big = (l: BoxLine) => n(l, "tkl") * 0.3 + n(l, "sack") * 2 + n(l, "dint") * 3 + n(l, "pd") * 0.8 + n(l, "tfl") * 0.6;
  return Math.min(big(me), big(mate)) * 0.9 + big(mate) * 0.2;
}

/** A season's numbers in a line, or "" when he has none. */
const lineOf = (stats: Record<string, number>) => (Object.entries(stats).some(([k, v]) => k !== "snaps" && v > 0) ? statLine(stats) : "");

const live = (w: NflWorld) => (w.guys ?? []).filter((g) => !g.done);
const say = (g: GuyState, season: number, t: string) => g.log.push({ season, t });
const half = (x: number) => Math.round(x * 2) / 2;
const starsWord = (x: number) => `${Math.floor(x)}-star`;
// (Half stars are kept inside and shown rounded down, the way his own are.)

/** A teammate's stars as scouts see him before any of it: most of a high school roster are two- and three-stars. */
function baseStars(seed: number, id: string): number {
  const r = rngFor(seed, "guy-stars", id).next();
  return r < 0.5 ? 2 : r < 0.82 ? 2.5 : r < 0.95 ? 3 : 3.5;
}

function addGuy(w: NflWorld, line: { id: string; name: string; pos: string }, kind: Guy["kind"], mine: boolean, at: Guy["at"]): GuyState {
  const g: GuyState = { id: `guy-${(w.guys ?? []).length + 1}-${line.id}`, src: line.id, name: line.name, pos: line.pos, kind, bond: mine ? 30 : 40, ...(mine ? { mine: true } : {}), at, log: [], cls: w.start, ...(at.stage === "hs" ? { stars: baseStars(w.seed, line.id) } : {}) };
  (w.guys ??= []).push(g);
  return g;
}

/** "for the Gary Panthers", "at South Carolina". */
const on = (at: Guy["at"]) => (at.stage === "college" ? `at ${at.team}` : `for the ${at.team}`);

const teamNow = (w: NflWorld): Guy["at"] | null =>
  w.stage === "hs" && w.hs ? { stage: "hs", team: w.hs.team.name, ab: w.hs.team.ab, with: true } : w.stage === "college" && w.col ? { stage: "college", team: school(w.col.ab).name, ab: w.col.ab, with: true } : null;

/** The season book of the team he is on now (high school and college). */
const bookNow = (w: NflWorld) => (w.stage === "hs" ? w.hs?.run.mates : w.stage === "college" ? w.col?.run.mates : undefined) ?? {};

// ---------------------------------------------------------------- after a game

/** After one of his games: what he did with each teammate is added up, his guys grow closer, and a new one may be made. */
export function guysAfterGame(w: NflWorld, p: CareerPlayer, box: { us: BoxLine[] } | undefined, grade: number, notes: string[]) {
  const at = teamNow(w);
  if (!box || !at) return;
  const me = box.us.find((l) => l.me);
  if (!me) return;
  const links = (w.links ??= {});
  const season = w.year;
  for (const l of box.us) {
    if (l.me) continue;
    const v = linkOf(p.pos, me, l);
    if (v <= 0) continue;
    links[l.id] = Math.round(((links[l.id] ?? 0) + v) * 10) / 10;
    const g = live(w).find((x) => x.src === l.id && x.at.with);
    if (!g) continue;
    // (How near the new story's friend is, is the story's to say: tale/doors.ts.)
    if (g.id !== FRIEND) g.bond = clamp(Math.round(g.bond + v * 0.7 + (grade - 60) / 20), 0, 100);
    if (g.at.stage === "hs" && g.kind === "mate" && g.id !== FRIEND) {
      // His stock: scouts who came for one of them leave with two names.
      const was = g.stars ?? 2;
      const now = half(clamp(baseStars(w.seed, g.src) + Math.min(1.5, (links[l.id] ?? 0) / 28), 2, 4.5));
      if (now > was) {
        g.stars = now;
        if (Math.floor(now) > Math.floor(was)) {
          say(g, season, `Went from a ${starsWord(was)} to a ${starsWord(now)} recruit playing with you`);
          notes.push(`${g.name} is a ${starsWord(now)} recruit now. Scouts who came for you wrote his name down too.`);
        }
      }
    }
  }
  // The world's own picks: whoever he has done the most with, once there is enough to go on.
  const games = (w.stage === "hs" ? w.hs?.run.games : w.col?.run.games)?.filter((x) => x.res).length ?? 0;
  const autos = live(w).filter((g) => !g.mine && g.kind === "mate" && g.at.stage === at.stage && g.at.ab === at.ab).length;
  if (games >= (at.stage === "hs" ? 2 : 3) && autos < (AUTO_AT[at.stage] ?? 0)) {
    const taken = new Set((w.guys ?? []).map((g) => g.src));
    const best = box.us.filter((l) => !l.me && !taken.has(l.id) && (links[l.id] ?? 0) >= 8).sort((a, b) => (links[b.id] ?? 0) - (links[a.id] ?? 0))[0];
    if (best) {
      const g = addGuy(w, best, "mate", false, at);
      say(g, season, autos ? `Became the other one you look for ${on(at)}` : `You and he became the pair to stop ${on(at)}`);
      notes.push(`${best.name} is one of your guys now. Nobody on the team has done more with you.`);
    }
  }
}

// ---------------------------------------------------------------- starring one, letting one go

/**
 * His latest season as it is shown: with its year, and where it was if he has moved since ("2029 at Army: 201 car, 925 yds, 9 TD"). His numbers
 * change once a year, so without the year last season's stood under this season's team.
 */
export function lastLine(g: Pick<Guy, "at" | "line" | "log" | "draft">, mine: string): string | undefined {
  if (!g.line) return undefined;
  const last = [...g.log].reverse().find((l) => l.t.startsWith(`${l.season}: `));
  if (!last) return g.line;
  const school = / at ([^,]+)$/.exec(last.t)?.[1] ?? mine;
  const moved = g.at.stage === "pro" && last.season < (g.draft?.year ?? 0);
  return `${last.season}${moved && school ? ` at ${school}` : ""}: ${g.line.replace(/^D/, "d").replace(/^O/, "o")}`;
}

export function guysView(w: NflWorld, p: CareerPlayer): GuysView {
  const mine = w.col ? school(w.col.ab).name : "";
  const guys = (w.guys ?? []).map(({ src: _s, cls: _c, asked: _a, bound: _b, line: _l, ...g }, i) => {
    const line = lastLine((w.guys ?? [])[i]!, mine);
    return { ...g, ...(line ? { line } : {}), log: [...g.log] };
  });
  const room = Math.max(0, MAX_MINE - live(w).filter((g) => g.mine).length);
  const taken = new Set(live(w).map((g) => g.src));
  const links = w.links ?? {};
  const me = meId(p);
  const add = Object.entries(bookNow(w))
    .filter(([id, r]) => id !== me && !taken.has(id) && SKILL.has(r.p))
    .sort((a, b) => (links[b[0]] ?? 0) - (links[a[0]] ?? 0) || b[1].gp - a[1].gp)
    .slice(0, 14)
    .map(([id, r]) => ({ id, name: r.n, pos: r.p, note: statLine(r.s) || `${r.gp} game${r.gp === 1 ? "" : "s"}` }));
  return { guys, add: room > 0 ? add : [], room };
}

export function starGuy(w: NflWorld, p: CareerPlayer, id: string | undefined, notes: string[]) {
  const at = teamNow(w);
  const row = id ? bookNow(w)[id] : undefined;
  if (!at || !id || !row || id === meId(p)) return;
  if (live(w).some((g) => g.src === id) || live(w).filter((g) => g.mine).length >= MAX_MINE) return;
  const g = addGuy(w, { id, name: row.n, pos: row.p }, "mate", true, at);
  g.bond = clamp(Math.round(30 + (w.links?.[id] ?? 0) * 0.5), 30, 70);
  say(g, w.year, `You picked him out ${on(at)}`);
  notes.push(`${row.n} is one of your guys. You'll hear how he does from here on.`);
}

export function dropGuy(w: NflWorld, id: string | undefined) {
  w.guys = (w.guys ?? []).filter((g) => g.id !== id || g.kind === "rival" || g.id === FRIEND);
}

// ---------------------------------------------------------------- signing day: who comes with him

/** Where a recruit signs if nobody talks him into anything: a program at his own level. Seeded. */
function boundFor(w: NflWorld, g: GuyState): string {
  const lvl = starLevel(g.stars ?? 2);
  const rng = rngFor(w.seed, "guy-bound", g.src);
  const near = [...schoolsIn(w.start + 1)].sort((a, b) => Math.abs(a.p - lvl) - Math.abs(b.p - lvl) || a.ab.localeCompare(b.ab)).slice(0, 8);
  return (near[rng.int(near.length)] ?? near[0])?.ab ?? "";
}

/**
 * The friend's own school (the new story): one at his level that would take him, and if there is one on the player's schedule the fall after
 * next, that one, so that one day they stand across from each other.
 */
export function friendSchool(w: NflWorld, g: GuyState, mine: string): string {
  const lvl = starLevel(g.stars ?? 2);
  const near = (xs: string[]) => xs.filter((ab) => ab !== mine && school(ab).p - lvl <= REACH).sort((a, b) => Math.abs(school(a).p - lvl) - Math.abs(school(b).p - lvl) || a.localeCompare(b));
  const met = near(scheduleOf(collegeSchedule(w.seed, w.start + 2), mine).flatMap((x) => (x ? [x.vs] : [])));
  return met[0] ?? near(schoolsIn(w.start + 1).map((s) => s.ab))[0] ?? boundFor(w, g);
}

/** The chance he comes, 0…1, or null when the school won't take him. */
export function pitchChance(w: NflWorld, g: GuyState, ab: string): number | null {
  const gap = g.at.stage === "hs" ? school(ab).p - starLevel(g.stars ?? 2) : ((schoolStrengths(w.seed, w.year)[ab] ?? 60) - (g.ovr ?? 55) - 4) * 2;
  if (gap > REACH) return null;
  return clamp(0.12 + g.bond * 0.0065 + (gap <= 0 ? 0.12 : -gap * 0.018), 0.05, 0.92);
}

const askable = (w: NflWorld) => live(w).filter((g) => g.kind === "mate" && !g.asked && !(g.id === FRIEND && (w.stage === "hs" || w.tale?.road === "stopped")) && (w.stage === "hs" ? g.at.stage === "hs" : g.at.stage === "college" && g.at.ab !== w.pitch));

/** "Bring one of your guys?": shown once he has signed (or transferred), until he has asked everyone or says he's done. */
export function pitchTodo(w: NflWorld): Todo | null {
  const ab = w.pitch;
  const list = ab ? askable(w) : [];
  // Nobody left he could ask (the school won't take the rest): nothing to decide.
  if (!ab || !list.some((g) => pitchChance(w, g, ab) !== null)) return null;
  return {
    id: "guy:pitch",
    kind: "decision",
    title: `Bring a teammate to ${school(ab).name}?`,
    note: "It's his call. How close you two are and whether they'd take him decide it. You can ask each of them once.",
    options: [
      ...list.map((g) => {
        const c = pitchChance(w, g, ab);
        const what = g.at.stage === "hs" ? `${starsWord(g.stars ?? 2)} ${g.pos}` : `${g.pos} at ${g.at.team}`;
        return { id: g.id, label: g.name, note: c === null ? what : `${what} · about ${Math.round(c * 100)} in 100 he comes`, ...(c === null ? { locked: `${school(ab).name} won't offer him` } : {}) };
      }),
      { id: "done", label: "Go as you are" },
    ],
  };
}

export function pitchAct(w: NflWorld, opt: string | undefined, notes: string[]) {
  const ab = w.pitch;
  if (!ab) return;
  const g = askable(w).find((x) => x.id === opt);
  if (!g) {
    delete w.pitch;
    return;
  }
  g.asked = true;
  const c = pitchChance(w, g, ab);
  const yes = c !== null && rngFor(w.seed, "guy-pitch", g.id, ab).next() < c;
  if (yes) {
    g.bound = ab;
    g.bond = clamp(g.bond + 8, 0, 100);
    say(g, w.year, g.at.stage === "hs" ? `Committed to ${school(ab).name} to keep playing with you` : `Followed you to ${school(ab).name}`);
    notes.push(`${g.name} is coming to ${school(ab).name} with you.`);
    if (g.at.stage === "college") g.at = { stage: "college", team: school(ab).name, ab, with: true };
  } else {
    notes.push(g.at.stage === "hs" ? `${g.name} thought about it and is going his own way.` : `${g.name} is staying where he is.`);
  }
  if (!askable(w).length) delete w.pitch;
}

/** He leaves for campus: every guy from high school signs somewhere, and the ones coming with him are on his roster. */
export function guysToCollege(w: NflWorld, col: ColState, notes: string[]) {
  delete w.pitch;
  delete w.links;
  const year = col.run.year;
  for (const g of live(w)) {
    if (g.at.stage !== "hs") continue;
    const ab = g.bound ?? boundFor(w, g);
    const rng = rngFor(w.seed, "guy-col", g.src);
    g.ovr = Math.round(clamp(49 + ((g.stars ?? 2) - 2) * 6 + rng.normal(), 46, 72));
    g.at = { stage: "college", team: school(ab).name, ab, with: ab === col.ab };
    g.src = g.id;
    delete g.asked;
    delete g.bound;
    if (ab !== col.ab) {
      say(g, year, `Signed with ${school(ab).name}`);
      notes.push(`${g.name} signed with ${school(ab).name}.`);
    }
  }
  followRival(w, col);
}

/** The man he fights for the job at this school: followed like the rest. (Also picks him up in a career begun before guys existed, and at a new school.) */
function followRival(w: NflWorld, col: ColState) {
  const rival = col.roster.find((x) => x.id === col.rival);
  if (!rival || (w.guys ?? []).some((g) => g.kind === "rival" && g.src === rival.id)) return;
  // (The new story: at his first school the man at his spot is the story's rival, under the story's name.)
  const tull = !!w.tale && !(w.guys ?? []).some((g) => g.id === RIVAL_ID);
  if (tull) rival.n = w.tale!.names.rival.name;
  const g = addGuy(w, { id: rival.id, name: rival.n, pos: rival.p }, "rival", false, { stage: "college", team: school(col.ab).name, ab: col.ab, with: true });
  g.id = tull ? RIVAL_ID : `guy-rival-${col.ab}`;
  g.ovr = rival.ovr;
  g.bond = 20;
  say(g, col.run.year, `Same position, same school: ${school(col.ab).name}`);
}

/** His guys who are at his school are on its roster (the same man every year, a year better). Call after `collegeYear`. */
export function seatGuys(w: NflWorld, p: CareerPlayer, col: ColState) {
  let any = false;
  // (With teammates coming back, one of his who has since moved on would still be in last year's room.)
  if (fixOn("mates")) col.roster = col.roster.filter((x) => !live(w).some((g) => g.id === x.id && g.at.ab !== col.ab));
  for (const g of live(w)) {
    if (g.at.stage !== "college" || g.kind !== "mate") continue;
    g.at.with = g.at.ab === col.ab;
    if (!g.at.with || col.roster.some((x) => x.id === g.id)) continue;
    const pos = g.pos as Pos;
    const a = buildAttrs(pos, g.ovr ?? 55, {}, rngFor(w.seed, "guy-attrs", g.id).int(2 ** 31));
    const exp = clamp(col.run.year - (g.cls + 1), 0, 4);
    const pl: Player = { id: g.id, n: g.name, p: pos, t: 0, j: joinsAs(g.id, pos, "college", new Set([p.num, ...col.roster.filter((x) => stays(x.id)).map((x) => x.j)]), w.seed, g.id === FRIEND ? w.tale?.num : undefined), age: 18 + exp, ht: 73, wt: 205, col: "", exp, dy: 0, dr: 0, dp: 0, h: "", e: "", ovr: ovrFrom(pos, a), pot: ovrFrom(pos, a) + 8, dev: 2, arch: archetypeFor(pos, a), a, st: "act" };
    col.roster.push(pl);
    any = true;
  }
  for (const g of live(w)) if (g.kind === "rival") g.at.with = g.at.ab === col.ab;
  followRival(w, col);
  if (any) col.depth = depthOrder(w, p, col);
}

/** He transfers: the guys at his old school can be asked to follow. */
export function guysOnTransfer(w: NflWorld, to: string) {
  delete w.links;
  for (const g of live(w)) if (g.at.stage === "college") delete g.asked;
  if (live(w).some((g) => g.kind === "mate" && g.at.stage === "college" && g.at.ab !== to)) w.pitch = to;
}

// ---------------------------------------------------------------- a season goes by

/** A season somewhere else, from how good he is for the level: the numbers a man like that puts up. Seeded. */
export function awayLine(seed: number, g: { id: string; pos: string; ovr?: number }, year: number, str: number): Record<string, number> {
  const rng = rngFor(seed, "guy-season", g.id, year);
  const ovr = g.ovr ?? 55;
  // How much he plays (a starter at 1) and how well, against his own team's level.
  const role = clamp((ovr - (str - 9)) / 9, 0.08, 1);
  const q = clamp(1 + (ovr - str) / 40, 0.7, 1.35);
  const v = (x: number) => Math.max(0, Math.round(x * role * (0.85 + rng.next() * 0.3)));
  switch (g.pos) {
    case "QB": {
      const att = v(360);
      const cmp = Math.round(att * clamp(0.58 + (q - 1) * 0.25, 0.5, 0.72));
      return { att, cmp, pyd: Math.round(cmp * 11.8 * q), ptd: Math.round(att * 0.055 * q), int: Math.round(att * 0.026 / q) };
    }
    case "RB": {
      const car = v(185);
      return { car, ryd: Math.round(car * 4.6 * q), rtd: Math.round(car * 0.045 * q), rec: v(22), recyd: v(170) };
    }
    case "WR": {
      const rec = v(52);
      return { rec, tgt: Math.round(rec * 1.6), recyd: Math.round(rec * 13.4 * q), rectd: Math.round(rec * 0.1 * q) };
    }
    case "TE": {
      const rec = v(32);
      return { rec, tgt: Math.round(rec * 1.5), recyd: Math.round(rec * 11 * q), rectd: Math.round(rec * 0.1 * q) };
    }
    case "EDGE":
    case "IDL":
      return { tkl: v(38), tfl: v(9 * q), sack: v(6 * q) };
    case "LB":
      return { tkl: v(88), tfl: v(7 * q), sack: v(2.5 * q), dint: v(1.2) };
    default:
      return { tkl: v(52), pd: v(8 * q), dint: v(2.4 * q) };
  }
}

/** A college season ends: each guy's year in a line, and a year better. Call before the season's book is cleared. */
export function guysCollegeSeason(w: NflWorld, col: ColState, notes: string[]) {
  const year = col.run.year;
  const book = col.run.mates ?? {};
  for (const g of live(w)) {
    if (g.at.stage !== "college") continue;
    const stats = g.at.with ? (book[g.src]?.s ?? {}) : awayLine(w.seed, g, year, col.strength[g.at.ab] ?? 60);
    const line = lineOf(stats);
    g.line = line || "Didn't see the field";
    say(g, year, `${year}: ${g.line}${g.at.with ? "" : ` at ${g.at.team}`}`);
    // A year better; a pair that plays well together pulls each other up.
    const rng = rngFor(w.seed, "guy-grow", g.id, year);
    const lift = g.at.with ? Math.min(2, (w.links?.[g.src] ?? 0) / 60) : 0;
    // (His rival at the same school is on the roster, which grows him itself: college.ts `grownRival`.)
    const onRoster = g.kind === "rival" && g.at.with ? col.roster.find((x) => x.id === g.src) : undefined;
    if (onRoster) {
      g.ovr = onRoster.ovr;
      // Another year in the same room.
      g.bond = clamp(g.bond + 10, 0, 100);
    }
    // (The new story's friend is the one nobody came to see: he gets better, not that much better.)
    else if (g.id === FRIEND) g.ovr = Math.round(clamp((g.ovr ?? 55) + 1 + rng.int(3) + lift, 40, 84));
    else g.ovr = Math.round(clamp((g.ovr ?? 55) + (g.at.with ? 3 : 2) + rng.int(4) + lift, 40, 84));
    if (!g.at.with && line && g.kind === "mate") notes.push(`${g.name} at ${g.at.team}: ${line}.`);
  }
  delete w.links;
}

// ---------------------------------------------------------------- the draft

/** His guys go into the same real class he does, each as scouts see him. The ones nobody would draft go home. */
export function guysEnterClass(w: NflWorld, save: RebuildSave) {
  const y = save.draft?.y ?? save.season;
  for (const g of live(w)) {
    if (g.at.stage !== "college") continue;
    save.prospects = save.prospects.filter((x) => x.id !== g.id);
    const ovr = g.ovr ?? 55;
    if (ovr < DRAFTABLE) continue;
    const pos = g.pos as Pos;
    const rng = rngFor(w.seed, "guy-draft", g.id);
    const a = buildAttrs(pos, ovr, {}, rngFor(w.seed, "guy-attrs", g.id).int(2 ** 31));
    const real = ovrFrom(pos, a);
    const pot = Math.round(real + 3 + rng.next() * 8);
    const lean = rng.normal() * 2;
    save.prospects.push({ id: g.id, n: g.name, p: pos, t: -1, j: "", age: 22, ht: 73, wt: 210, col: g.at.team, exp: 0, dy: 0, dr: 0, dp: 0, h: "", e: "", ovr: real, pot, dev: 2, arch: archetypeFor(pos, a), a, st: "fa", pr: { y, rk: 0, kn: 30, seen: Math.round(real + lean), seenPot: Math.round(pot + lean) } });
  }
}

/** After draft night: who took each of them. */
export function guysAfterDraft(w: NflWorld, save: RebuildSave, picks: DraftPick[], myTeam: number | null, notes: string[]) {
  const year = save.draft?.y ?? save.season;
  for (const g of live(w)) {
    if (g.at.stage !== "college") continue;
    const pl = save.players.find((x) => x.id === g.id);
    if (pl && pl.t >= 0) {
      const tm = save.teams[pl.t];
      const pk = picks.find((x) => x.name === g.name && x.pos === g.pos && x.ab === tm?.ab);
      g.draft = { year, round: pk?.round ?? null, pick: pk?.pick ?? null, team: tm?.n ?? "" };
      g.at = { stage: "pro", team: tm?.n ?? "", ab: tm?.ab ?? "", with: pl.t === myTeam };
      g.ovr = pl.ovr;
      const t = pk ? `Drafted in round ${pk.round}, pick ${pk.pick}, by the ${tm?.n ?? "league"}` : `Signed with the ${tm?.n ?? "league"}`;
      say(g, year, t);
      notes.push(`${g.name}: ${t.charAt(0).toLowerCase()}${t.slice(1)}${pl.t === myTeam ? ". Same team as you" : ""}.`);
    } else {
      save.prospects = save.prospects.filter((x) => x.id !== g.id);
      g.draft = { year, round: null, pick: null, team: "" };
      g.done = true;
      g.at = { ...g.at, with: false };
      say(g, year, (g.ovr ?? 0) >= DRAFTABLE ? "Went undrafted. No team called" : "His football ended with college");
      notes.push((g.ovr ?? 0) >= DRAFTABLE ? `${g.name} went undrafted.` : `${g.name}'s football ended with college.`);
    }
  }
}

/** A pro season ends: where each of them is and what he did. Call before the offseason moves anyone. */
export function guysProSeason(w: NflWorld, save: RebuildSave, myTeam: number | null) {
  const year = save.season;
  for (const g of live(w)) {
    if (g.at.stage !== "pro" || g.log.some((l) => l.season === year && l.t.startsWith(`${year}:`))) continue;
    const pl = save.players.find((x) => x.id === g.id);
    if (!pl || pl.t < 0) {
      // Cut and not picked up by the end of the year: if nobody has him next year either, that is the end.
      if (g.line === "Out of the league") {
        g.done = true;
        say(g, year, "Out of football");
      } else {
        g.line = "Out of the league";
        say(g, year, `${year}: Without a team`);
      }
      g.at = { ...g.at, with: false };
      continue;
    }
    const tm = save.teams[pl.t];
    const line = lineOf(footballStats(save.stats[pl.id]));
    g.at = { stage: "pro", team: tm?.n ?? "", ab: tm?.ab ?? "", with: pl.t === myTeam };
    g.ovr = pl.ovr;
    g.line = line || "Didn't play";
    say(g, year, `${year}: ${g.line}, ${tm?.n ?? ""}`);
    if (g.at.with && g.id !== FRIEND) g.bond = clamp(g.bond + 3, 0, 100);
  }
}
