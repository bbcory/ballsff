/**
 * Rebuild — coaching staffs, schemes and playbooks. Pure.
 *
 * Every team has a head coach, an offensive coordinator and a defensive
 * coordinator. Real staffs at the start (pack.coaches), generated coaches and
 * former players later. Coordinators bring a scheme and a playbook; a unit that
 * keeps its coordinator gets better at what it runs, a new coordinator starts
 * his players behind. Coaches change games a little and seasons a lot: scheme
 * fit, playbook grades, discipline, 4th-down nerve and player development.
 *
 * The coaching carousel runs right after each season: AI owners fire head
 * coaches who lose, hot coordinators get promoted, and fired coaches go into
 * the pool the user can hire from.
 */
import { pickName } from "@/lib/names/famous";
import { makeRng, mixSeed, type Rng } from "../games/rng";
import { depthOf, rosterOf, type RebuildSave } from "./season";
import type { RebuildPack } from "./pack";
import {
  AREA_MAX,
  AREA_MIN,
  customBook,
  DEF_FOCUS,
  DEF_SCHEMES,
  DEFENSE_POS,
  fitOf,
  OFF_FOCUS,
  OFF_SCHEMES,
  OFFENSE_POS,
  type DefScheme,
  type OffScheme,
  type Playbook,
} from "./schemes";
import type { SideCtx } from "./sim";
import type { Player, Pos } from "./types";

export type CoachRole = "HC" | "OC" | "DC";

/** What a coach is known for. */
export type Strength = "dev" | "qb" | "disc" | "motiv" | "teach" | "call";

export const STRENGTH_LABEL: Record<Strength, string> = {
  dev: "Develops young players",
  qb: "Quarterback teacher",
  disc: "Disciplined",
  motiv: "Motivator",
  teach: "Teaches the playbook",
  call: "Play caller",
};

export const STRENGTH_NOTE: Record<Strength, string> = {
  dev: "Players 25 and under on his team improve faster.",
  qb: "Quarterbacks 28 and under improve faster.",
  disc: "His teams draw fewer penalties.",
  motiv: "A small lift to the whole team on game day.",
  teach: "His playbook grows faster each year.",
  call: "A small boost to the unit he calls plays for.",
};

export interface Coach {
  id: string;
  n: string;
  age: number;
  /** Job he holds now (or last held, for coaches in the pool). */
  role: CoachRole;
  /** Side he coordinates or came up on. */
  side: "off" | "def";
  /** Overall coaching grade 50–95. */
  ovr: number;
  str: Strength[];
  /** Schemes he runs. */
  off: OffScheme;
  def: DefScheme;
  /** 4th-down nerve, −1 cautious … +1 aggressive. */
  aggr: number;
  /** His own playbook for his side (what he brings to a new team). */
  book: number[];
  /** Team, or −1 in the pool. */
  t: number;
  /** League year he took his current job. */
  y: number;
  /** Real coach from the starting staffs; a former player (name from a retired player). */
  real?: 1;
  ex?: 1;
  /** Head-coaching record. */
  rec: { w: number; l: number; po: number; sb: number };
  /** Team that just let him go, and when (that team won't hire him back the same offseason). */
  left?: [number, number];
}

export interface TeamStaff {
  hc: string;
  oc: string;
  /** Equal to hc when the head coach calls the defense himself. */
  dc: string;
  off: OffScheme;
  def: DefScheme;
  book: Playbook;
}

export const ROLE_LABEL: Record<CoachRole, string> = { HC: "Head coach", OC: "Offensive coordinator", DC: "Defensive coordinator" };

const lastNameOf = (n: string) => {
  const parts = n.trim().split(/\s+/).filter((w) => !/^(jr\.?|sr\.?|ii|iii|iv|v)$/i.test(w));
  return parts.length > 1 ? parts.slice(1).join(" ") : (parts[0] ?? n);
};
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const r1 = (x: number) => Math.round(x * 10) / 10;
const ALL_STR: Strength[] = ["dev", "qb", "disc", "motiv", "teach", "call"];

export const coachById = (save: RebuildSave, id: string | undefined) => save.coaches?.find((c) => c.id === id);

export function staffOf(save: RebuildSave, t: number) {
  const s = save.staff?.[t];
  return { s, hc: coachById(save, s?.hc), oc: coachById(save, s?.oc), dc: coachById(save, s?.dc) };
}

// ---------------------------------------------------------------- building coaches

function strengthsFor(rng: Rng, role: CoachRole, side: "off" | "def"): Strength[] {
  const n = rng.next() < 0.35 ? 2 : 1;
  // Quarterback teaching is an offensive coach's strength.
  const pool = role === "HC" ? (side === "off" ? ALL_STR : ALL_STR.filter((k) => k !== "qb")) : side === "off" ? (["dev", "qb", "disc", "teach", "call"] as Strength[]) : (["dev", "disc", "teach", "call"] as Strength[]);
  return rng.shuffle([...pool]).slice(0, n);
}

/** A coordinator's own playbook around a level, leaning on his scheme's focus areas. */
function bookFor(rng: Rng, side: "off" | "def", scheme: OffScheme | DefScheme, level: number): number[] {
  const n = side === "off" ? 10 : 7;
  const focus = side === "off" ? OFF_FOCUS[scheme as OffScheme] : DEF_FOCUS[scheme as DefScheme];
  return Array.from({ length: n }, (_, i) => clamp(Math.round(level + rng.normal() * 4 + (focus.includes(i) ? 6 : -1)), AREA_MIN, AREA_MAX));
}

function newCoach(save: RebuildSave, rng: Rng, o: { n: string; role: CoachRole; side: "off" | "def"; ovr: number; age: number; t: number; y: number; ex?: boolean; real?: boolean }): Coach {
  const off = rng.pick(OFF_SCHEMES.filter((s) => s !== "multi"));
  const def = rng.pick(DEF_SCHEMES.filter((s) => s !== "multi"));
  const c: Coach = {
    id: `c${save.coachSeq = (save.coachSeq ?? 0) + 1}`,
    n: o.n,
    age: o.age,
    role: o.role,
    side: o.side,
    ovr: clamp(Math.round(o.ovr), 50, 95),
    str: strengthsFor(rng, o.role, o.side),
    off,
    def,
    aggr: r1(clamp(rng.normal() * 0.45, -1, 1)),
    book: o.side === "off" ? bookFor(rng, "off", off, 66 + (o.ovr - 70) * 0.4) : bookFor(rng, "def", def, 66 + (o.ovr - 70) * 0.4),
    t: o.t,
    y: o.y,
    rec: { w: 0, l: 0, po: 0, sb: 0 },
  };
  if (o.ex) c.ex = 1;
  if (o.real) c.real = 1;
  return c;
}

/** Names for generated coaches: real first and last names mixed from the league (never a real person's full name). */
function coachName(save: RebuildSave, rng: Rng): string {
  const firsts = save.players.map((p) => p.n.split(" ")[0] ?? "").filter((x) => x.length > 1);
  const lasts = save.players.map((p) => lastNameOf(p.n)).filter((x) => x.length > 1);
  const taken = new Set([...save.players.map((p) => p.n), ...(save.coaches ?? []).map((c) => c.n)]);
  for (let i = 0; i < 30; i++) {
    const n = pickName(rng, firsts, lasts, (x) => taken.has(x));
    if (!taken.has(n)) return n;
  }
  return pickName(rng, firsts, lasts);
}

/** Fill the pool of coaches looking for work up to `n`. */
function fillPool(save: RebuildSave, rng: Rng, n: number) {
  const pool = save.coaches.filter((c) => c.t === -1);
  for (let i = pool.length; i < n; i++) {
    const role: CoachRole = rng.next() < 0.25 ? "HC" : rng.next() < 0.5 ? "OC" : "DC";
    const side: "off" | "def" = role === "OC" ? "off" : role === "DC" ? "def" : rng.next() < 0.55 ? "off" : "def";
    save.coaches.push(newCoach(save, rng, { n: coachName(save, rng), role, side, ovr: 62 + rng.next() * 18, age: 38 + rng.int(22), t: -1, y: save.season }));
  }
}

/** Real coaches' grades: tenure in the job counts (staying hired is the best evidence there is). */
const realGrade = (rng: Rng, role: CoachRole, tenure: number) => clamp(Math.round((role === "HC" ? 74 : 72) + Math.min(tenure, 14) * 1.4 + rng.normal() * 3), 62, 94);

// ---------------------------------------------------------------- schemes from rosters

/** The best players a team would line up on one side. */
function startersFor(save: RebuildSave, t: number, side: "off" | "def"): Player[] {
  const depth = depthOf(save, t);
  const roster = new Map(rosterOf(save, t).map((p) => [p.id, p]));
  const n: Partial<Record<Pos, number>> = side === "off" ? { QB: 1, RB: 1, WR: 3, TE: 1, OT: 2, IOL: 3 } : { EDGE: 2, IDL: 2, LB: 2, CB: 3, S: 2 };
  const out: Player[] = [];
  for (const [pos, k] of Object.entries(n) as [Pos, number][]) {
    for (const id of (depth[pos] ?? []).slice(0, k)) {
      const p = roster.get(id);
      if (p) out.push(p);
    }
  }
  return out;
}

/** Total scheme fit of a team's starters. */
export function schemeFit(save: RebuildSave, t: number, side: "off" | "def", scheme: OffScheme | DefScheme): number {
  return startersFor(save, t, side).reduce((s, p) => s + fitOf(p, scheme, side), 0);
}

/** Schemes ranked for a team: roster fit plus what its playbook already does well. */
export function rankSchemes(save: RebuildSave, t: number, side: "off" | "def", book?: number[]): { scheme: OffScheme | DefScheme; fit: number; score: number }[] {
  const list = side === "off" ? OFF_SCHEMES : DEF_SCHEMES;
  return list
    .map((scheme) => {
      const fit = schemeFit(save, t, side, scheme);
      const focus = side === "off" ? OFF_FOCUS[scheme as OffScheme] : DEF_FOCUS[scheme as DefScheme];
      const identity = book ? focus.reduce((s, i) => s + ((book[i] ?? 75) - 75), 0) * 0.15 : 0;
      // "Multiple" fits everyone a little; it should win only when nothing else does.
      const score = fit + identity - (scheme === "multi" ? 6 : 0);
      return { scheme, fit, score };
    })
    .sort((a, b) => b.score - a.score);
}

// ---------------------------------------------------------------- new saves

/** Staffs for a new save: the real coaches from the pack, schemes picked from each roster. */
export function initStaff(save: RebuildSave, pack: RebuildPack) {
  const rng = makeRng(mixSeed(save.seed, "staff"));
  save.coaches = [];
  save.coachSeq = 0;
  save.staff = save.teams.map((_, t) => {
    const src = pack.coaches?.[t];
    const pb = pack.playbooks?.[t] ?? { off: Array(10).fill(75), def: Array(7).fill(75) };
    const book: Playbook = { off: [...pb.off], def: [...pb.def] };
    const off = rankSchemes(save, t, "off", book.off)[0]?.scheme as OffScheme;
    const def = rankSchemes(save, t, "def", book.def)[0]?.scheme as DefScheme;
    const mk = (n: string, y: number, role: CoachRole) => {
      const c = newCoach(save, rng, { n: n || coachName(save, rng), role, side: role === "DC" ? "def" : "off", ovr: realGrade(rng, role, save.season - (y || save.season)), age: 42 + rng.int(20), t, y: y || save.season, real: !!n });
      c.off = off;
      c.def = def;
      c.book = role === "DC" ? [...book.def] : [...book.off];
      save.coaches.push(c);
      return c;
    };
    const hc = mk(src?.hc.n ?? "", src?.hc.y ?? 0, "HC");
    const oc = src && src.oc.n === src.hc.n ? hc : mk(src?.oc.n ?? "", src?.oc.y ?? 0, "OC");
    const dcSame = src && src.dc.n === src.hc.n;
    if (dcSame) hc.side = "def";
    const dc = dcSame ? hc : mk(src?.dc.n ?? "", src?.dc.y ?? 0, "DC");
    if (dcSame) hc.book = [...book.def];
    // Head coaches' records start at zero: the save counts what happens from here.
    return { hc: hc.id, oc: oc.id, dc: dc.id, off, def, book };
  });
  fillPool(save, rng, 36);
}

// ---------------------------------------------------------------- game day

/** Fit of every player on a team in its schemes, by id. */
export function fitMap(save: RebuildSave, t: number): Record<string, number> {
  const s = save.staff?.[t];
  const out: Record<string, number> = {};
  if (!s) return out;
  for (const p of rosterOf(save, t)) {
    if (OFFENSE_POS.includes(p.p)) out[p.id] = fitOf(p, s.off, "off");
    else if (DEFENSE_POS.includes(p.p)) out[p.id] = fitOf(p, s.def, "def");
  }
  return out;
}

/** How much each defensive scheme plays man coverage (the rest is zone). */
const MAN_LEAN: Partial<Record<DefScheme, number>> = { c3press: 0.6, manblitz: 0.7, nickel: 0.5, "34one": 0.45, "43over": 0.35, "43under": 0.35, "34two": 0.35, quarters: 0.3, tampa: 0.2, multi: 0.4 };

/** What a team brings to a game besides its players (sim.ts SideCtx). */
export function sideCtx(save: RebuildSave, t: number): SideCtx | undefined {
  const { s, hc, oc, dc } = staffOf(save, t);
  if (!s || !hc || !oc || !dc) return undefined;
  const motiv = hc.str.includes("motiv") ? 0.4 : 0;
  const unit = (c: Coach) => (c.ovr - 75) * 0.06 + (c.str.includes("call") ? 0.5 : 0);
  return {
    off: s.book.off,
    def: s.book.def,
    fit: fitMap(save, t),
    unitOff: r1(unit(oc) + motiv),
    unitDef: r1(unit(dc) + motiv),
    aggr: hc.aggr,
    pen: hc.str.includes("disc") ? 0.8 : clamp(1 + (75 - hc.ovr) * 0.006, 0.88, 1.12),
    iq: dc.ovr,
    man: MAN_LEAN[s.def] ?? 0.4,
    plan: t === save.team ? save.plan : undefined,
  };
}

/** Extra yearly development from a player's coaches (−0…+2), used by progression. */
export function coachDev(save: RebuildSave, p: Player, rng: Rng): number {
  if (p.t < 0 || !save.staff) return 0;
  const { hc, oc, dc } = staffOf(save, p.t);
  let x = 0;
  const coord = OFFENSE_POS.includes(p.p) ? oc : dc;
  if (p.age <= 25) {
    if (hc?.str.includes("dev")) x += 0.6;
    if (coord && coord !== hc && coord.str.includes("dev")) x += 0.5;
  }
  if (p.p === "QB" && p.age <= 28 && (hc?.str.includes("qb") || oc?.str.includes("qb"))) x += 0.8;
  return Math.floor(x + rng.next());
}

// ---------------------------------------------------------------- yearly growth

/** One year under the same coordinator: +2 in the scheme's focus areas (+3 with a teacher), the rest drift toward 72. */
export function yearBook(book: number[], focus: number[], teach: boolean): number[] {
  return book.map((v, i) => {
    if (focus.includes(i)) return clamp(Math.round(v + (teach ? 3 : 2)), AREA_MIN, AREA_MAX);
    return clamp(Math.round(v > 72 ? v - 1 : v < 72 ? v + 1 : v), AREA_MIN, AREA_MAX);
  });
}

/** New league year: playbooks grow, coaches age, a few retire. */
export function staffNewYear(save: RebuildSave) {
  if (!save.staff) return;
  const rng = makeRng(mixSeed(save.seed, `staff-year:${save.season}`));
  save.staff.forEach((s, t) => {
    const { oc, dc } = staffOf(save, t);
    if (oc && oc.y < save.season) s.book.off = yearBook(s.book.off, OFF_FOCUS[s.off], oc.str.includes("teach"));
    if (dc && dc.y < save.season) s.book.def = yearBook(s.book.def, DEF_FOCUS[s.def], dc.str.includes("teach"));
    if (oc) oc.book = [...s.book.off];
    if (dc) dc.book = [...s.book.def];
  });
  for (const c of save.coaches) {
    c.age += 1;
    if (c.age <= 50) c.ovr = clamp(c.ovr + rng.int(3), 50, 95);
    else if (c.age >= 64) c.ovr = clamp(c.ovr - rng.int(3), 50, 95);
  }
  // Old coaches in the pool retire; the pool stays a manageable size.
  save.coaches = save.coaches.filter((c) => c.t >= 0 || (c.age < 70 && !(c.age >= 64 && rng.next() < 0.3)));
  const pool = save.coaches.filter((c) => c.t === -1).sort((a, b) => b.ovr - a.ovr);
  if (pool.length > 60) {
    const drop = new Set(pool.slice(60).map((c) => c.id));
    save.coaches = save.coaches.filter((c) => !drop.has(c.id));
  }
}

// ---------------------------------------------------------------- hiring and firing

export interface StaffMove {
  t: number;
  txt: string;
  kind: "fired" | "hired" | "promoted" | "retired";
  coach: string;
}

function vacate(save: RebuildSave, c: Coach) {
  const s = save.staff[c.t];
  if (s) {
    if (s.hc === c.id) s.hc = "";
    if (s.oc === c.id) s.oc = "";
    if (s.dc === c.id) s.dc = "";
  }
  if (c.t >= 0) c.left = [c.t, save.season];
  c.t = -1;
}

/** Put a coach into a team's open job. A new coordinator brings his scheme and playbook (players start behind on it). */
export function placeCoach(save: RebuildSave, c: Coach, t: number, role: CoachRole) {
  if (c.t >= 0) vacate(save, c);
  const s = save.staff[t] as TeamStaff;
  c.t = t;
  c.y = save.season;
  c.role = role;
  if (role === "HC") s.hc = c.id;
  if (role === "OC") {
    s.oc = c.id;
    c.side = "off";
    s.off = c.off;
    s.book.off = c.book.length === 10 ? c.book.map((v) => clamp(v - 5, AREA_MIN, AREA_MAX)) : s.book.off;
  }
  if (role === "DC") {
    s.dc = c.id;
    c.side = "def";
    s.def = c.def;
    s.book.def = c.book.length === 7 ? c.book.map((v) => clamp(v - 5, AREA_MIN, AREA_MAX)) : s.book.def;
  }
}

/** A coordinator's book when he takes a side he didn't carry one for. */
function ensureBook(rng: Rng, c: Coach, side: "off" | "def") {
  const n = side === "off" ? 10 : 7;
  if (c.book.length !== n) c.book = bookFor(rng, side, side === "off" ? c.off : c.def, 66 + (c.ovr - 70) * 0.4);
}

/** The best available coach for a job (pool, plus other teams' coordinators for head jobs). */
function bestFor(save: RebuildSave, rng: Rng, t: number, role: CoachRole): Coach | undefined {
  const side = role === "OC" ? "off" : role === "DC" ? "def" : null;
  const cands = save.coaches.filter((c) => {
    if (c.t === t || (c.left && c.left[0] === t && c.left[1] === save.season)) return false;
    if (c.t >= 0) {
      // Other teams' coordinators are only taken for head jobs (a promotion).
      if (role !== "HC" || c.role === "HC") return false;
      return c.ovr >= 78;
    }
    return side ? c.side === side || c.role === "HC" : true;
  });
  let best: Coach | undefined;
  let bestS = -1e9;
  for (const c of cands) {
    const s = c.ovr + rng.next() * 4 + (c.t >= 0 ? 2 : 0) - (c.age >= 64 ? 3 : 0);
    if (s > bestS) {
      bestS = s;
      best = c;
    }
  }
  return best;
}

function fillJobs(save: RebuildSave, rng: Rng, t: number, moves: StaffMove[]) {
  const s = save.staff[t] as TeamStaff;
  const team = save.teams[t]?.nick ?? "";
  if (!s.hc) {
    const c = bestFor(save, rng, t, "HC");
    if (c) {
      const from = c.t;
      const was = c.role;
      placeCoach(save, c, t, "HC");
      moves.push({ t, kind: from >= 0 ? "promoted" : "hired", coach: c.id, txt: from >= 0 ? `The ${team} hire ${save.teams[from]?.nick ?? ""} ${was === "OC" ? "offensive" : "defensive"} coordinator ${c.n} as head coach.` : `The ${team} hire ${c.n} as head coach.` });
      if (from >= 0) fillJobs(save, rng, from, moves);
      // A new head coach brings his own coordinators about half the time.
      if (s.oc && rng.next() < 0.5) {
        const oc = coachById(save, s.oc);
        if (oc && oc.id !== c.id) {
          vacate(save, oc);
          moves.push({ t, kind: "fired", coach: oc.id, txt: `${c.n} replaces offensive coordinator ${oc.n}.` });
        }
      }
      if (s.dc && s.dc !== s.hc && rng.next() < 0.5) {
        const dc = coachById(save, s.dc);
        if (dc) {
          vacate(save, dc);
          moves.push({ t, kind: "fired", coach: dc.id, txt: `${c.n} replaces defensive coordinator ${dc.n}.` });
        }
      }
    }
  }
  for (const role of ["OC", "DC"] as const) {
    const key = role === "OC" ? "oc" : "dc";
    if (s[key]) continue;
    const c = bestFor(save, rng, t, role);
    if (!c) continue;
    ensureBook(rng, c, role === "OC" ? "off" : "def");
    placeCoach(save, c, t, role);
    moves.push({ t, kind: "hired", coach: c.id, txt: `The ${team} name ${c.n} ${role === "OC" ? "offensive" : "defensive"} coordinator.` });
  }
}

/**
 * The coaching carousel, right after the season. AI owners fire head coaches
 * who keep losing (never a champion), old coaches retire, hot coordinators get
 * head jobs. `skip` = the user's team (−1: the user's staff is run like an AI's).
 */
export function coachingCarousel(save: RebuildSave, skip: number): StaffMove[] {
  if (!save.staff) return [];
  const rng = makeRng(mixSeed(save.seed, `carousel:${save.season}`));
  const moves: StaffMove[] = [];
  const last = save.history[save.history.length - 1];
  const prev = save.history[save.history.length - 2];
  const pct = (h: typeof last, t: number) => {
    const r = h?.rows.find((x) => x.t === t);
    return r ? (r.w + r.ties * 0.5) / Math.max(1, r.w + r.l + r.ties) : 0.5;
  };
  // Head coaches' records.
  save.staff.forEach((s, t) => {
    const hc = coachById(save, s.hc);
    const r = last?.rows.find((x) => x.t === t);
    if (!hc || !r) return;
    hc.rec.w += r.w;
    hc.rec.l += r.l;
    const fin = last?.finish[t] ?? 0;
    if (fin >= 1) hc.rec.po += 1;
    if (fin === 5) hc.rec.sb += 1;
  });
  for (let t = 0; t < save.teams.length; t++) {
    if (t === skip) continue;
    const s = save.staff[t] as TeamStaff;
    const hc = coachById(save, s.hc);
    if (!hc) continue;
    const tenure = save.season - hc.y + 1;
    const p1 = pct(last, t);
    const p2 = prev ? pct(prev, t) : 0.5;
    const champ = (last?.finish[t] ?? 0) === 5;
    let out = false;
    let why = "";
    if (!champ && tenure >= 2 && p1 < 0.3) {
      out = rng.next() < 0.8;
      why = "after a losing season";
    } else if (!champ && tenure >= 3 && p1 < 0.45 && p2 < 0.45) {
      out = rng.next() < 0.55;
      why = "after back-to-back losing seasons";
    } else if (hc.age >= 67 && rng.next() < 0.35) {
      out = true;
      why = "retire";
    }
    if (!out) continue;
    vacate(save, hc);
    if (why === "retire") {
      save.coaches = save.coaches.filter((c) => c.id !== hc.id);
      moves.push({ t, kind: "retired", coach: hc.id, txt: `${hc.n} retires as head coach of the ${save.teams[t]?.nick}.` });
    } else moves.push({ t, kind: "fired", coach: hc.id, txt: `The ${save.teams[t]?.nick} fire head coach ${hc.n} ${why}.` });
    // A head coach who called his own defense leaves that job open too.
    if (s.dc === hc.id) s.dc = "";
    if (s.oc === hc.id) s.oc = "";
  }
  // Coordinators of bad units sometimes go too.
  for (let t = 0; t < save.teams.length; t++) {
    if (t === skip) continue;
    const s = save.staff[t] as TeamStaff;
    const r = last?.rows.find((x) => x.t === t);
    if (!r) continue;
    const ppg = r.pf / Math.max(1, r.w + r.l + r.ties);
    const papg = r.pa / Math.max(1, r.w + r.l + r.ties);
    const oc = coachById(save, s.oc);
    const dc = coachById(save, s.dc);
    if (oc && oc.id !== s.hc && ppg < 18 && save.season - oc.y >= 1 && rng.next() < 0.5) {
      vacate(save, oc);
      moves.push({ t, kind: "fired", coach: oc.id, txt: `The ${save.teams[t]?.nick} fire offensive coordinator ${oc.n}.` });
    }
    if (dc && dc.id !== s.hc && papg > 26 && save.season - dc.y >= 1 && rng.next() < 0.5) {
      vacate(save, dc);
      moves.push({ t, kind: "fired", coach: dc.id, txt: `The ${save.teams[t]?.nick} fire defensive coordinator ${dc.n}.` });
    }
  }
  fillPool(save, rng, 30);
  for (let t = 0; t < save.teams.length; t++) if (t !== skip) fillJobs(save, rng, t, moves);
  // The user's open jobs stay open: they hire from the pool (or an AI fills them when the season starts).
  return moves;
}

/** Former players become coaching candidates a few years after they retire. */
export function addFormerPlayers(save: RebuildSave, retired: { n: string; p: Pos; exp: number; age: number }[]) {
  if (!save.coaches) return;
  const rng = makeRng(mixSeed(save.seed, `ex-players:${save.season}`));
  for (const r of retired) {
    if (r.exp < 8 || rng.next() > 0.12) continue;
    const off = OFFENSE_POS.includes(r.p);
    const role: CoachRole = off ? "OC" : "DC";
    const c = newCoach(save, rng, { n: r.n, role, side: off ? "off" : "def", ovr: 60 + rng.next() * 14, age: Math.max(r.age + 1, 33), t: -1, y: save.season, ex: true });
    if (r.p === "QB" && rng.next() < 0.5 && !c.str.includes("qb")) c.str = ["qb"];
    save.coaches.push(c);
  }
}

// ---------------------------------------------------------------- the user's staff

export type Result = { ok: true; note?: string | undefined } | { ok: false; why: string };

export const staffChangesOpen = (save: RebuildSave) => save.week === 0 || !!save.off || save.week <= 1;

/** Fire one of the user's coaches (the job opens; hire from the pool). */
export function fireCoach(save: RebuildSave, role: CoachRole): Result {
  if (!staffChangesOpen(save)) return { ok: false, why: "Coaching changes happen in the offseason." };
  const s = save.staff[save.team] as TeamStaff;
  const id = role === "HC" ? s.hc : role === "OC" ? s.oc : s.dc;
  const c = coachById(save, id);
  if (!c) return { ok: false, why: "That job is already open." };
  vacate(save, c);
  if (role === "HC") {
    if (s.dc === c.id) s.dc = "";
    if (s.oc === c.id) s.oc = "";
  }
  log(save, `You fire ${ROLE_LABEL[role].toLowerCase()} ${c.n}.`);
  return { ok: true };
}

/** Will a coach take the user's job? The best ones want a team that can win (or a big role). */
export function willJoin(save: RebuildSave, c: Coach, role: CoachRole): boolean {
  if (c.ovr < 82) return true;
  const last = save.history[save.history.length - 1]?.rows.find((r) => r.t === save.team);
  const sec = save.job?.sec ?? 60;
  // A great coordinator jumps at a head job; a great head coach wants a team that won or an owner who's patient.
  if (role === "HC" && c.role !== "HC") return true;
  return (last ? last.w >= 8 : true) || sec >= 60;
}

/** Hire a coach from the pool into an open job on the user's staff. */
export function hireCoach(save: RebuildSave, id: string, role: CoachRole): Result {
  if (!staffChangesOpen(save)) return { ok: false, why: "Coaching changes happen in the offseason." };
  const s = save.staff[save.team] as TeamStaff;
  const open = role === "HC" ? !s.hc : role === "OC" ? !s.oc : !s.dc;
  if (!open) return { ok: false, why: `Your ${ROLE_LABEL[role].toLowerCase()} job isn't open. Fire him first.` };
  const c = coachById(save, id);
  if (!c || c.t !== -1) return { ok: false, why: "He isn't available." };
  if (!willJoin(save, c, role)) return { ok: false, why: `${c.n} wants a team coming off a winning season.` };
  const rng = makeRng(mixSeed(save.seed, `hire:${id}:${save.season}`));
  if (role !== "HC") ensureBook(rng, c, role === "OC" ? "off" : "def");
  placeCoach(save, c, save.team, role);
  log(save, `You hire ${c.n} as ${ROLE_LABEL[role].toLowerCase()}.`);
  return { ok: true, note: role === "HC" ? undefined : "His playbook comes with him. Your players start a few points behind on it and catch up as the years go." };
}

/** Make the head coach call one side himself (saves hiring a coordinator). */
export function hcCallsSide(save: RebuildSave, side: "off" | "def"): Result {
  const s = save.staff[save.team] as TeamStaff;
  const hc = coachById(save, s.hc);
  if (!hc) return { ok: false, why: "Hire a head coach first." };
  if ((side === "off" ? s.oc : s.dc) !== "") return { ok: false, why: "That job isn't open." };
  const rng = makeRng(mixSeed(save.seed, `hc-calls:${hc.id}`));
  ensureBook(rng, hc, side);
  if (side === "off") {
    s.oc = hc.id;
    s.off = hc.off;
  } else {
    s.dc = hc.id;
    s.def = hc.def;
  }
  return { ok: true };
}

/** Fill one team's open jobs now (the Assistant GM uses it for yours). */
export function fillTeamJobs(save: RebuildSave, t: number): StaffMove[] {
  if (!save.staff?.[t]) return [];
  const rng = makeRng(mixSeed(save.seed, `fill-team:${t}:${save.season}:${save.week}`));
  const moves: StaffMove[] = [];
  fillJobs(save, rng, t, moves);
  return moves;
}

/** Before the season starts, any job still open is filled with the best coach left. */
export function fillOpenJobs(save: RebuildSave) {
  if (!save.staff) return;
  const rng = makeRng(mixSeed(save.seed, `fill-jobs:${save.season}`));
  const moves: StaffMove[] = [];
  for (let t = 0; t < save.teams.length; t++) fillJobs(save, rng, t, moves);
  return moves;
}

/** Change the scheme your coordinator runs. Players lose a little on the playbook while they learn it. */
export function setScheme(save: RebuildSave, side: "off" | "def", scheme: OffScheme | DefScheme): Result {
  if (!staffChangesOpen(save)) return { ok: false, why: "Scheme changes happen in the offseason." };
  const s = save.staff[save.team] as TeamStaff;
  if ((side === "off" ? s.off : s.def) === scheme) return { ok: true };
  const c = coachById(save, side === "off" ? s.oc : s.dc);
  if (side === "off") {
    s.off = scheme as OffScheme;
    s.book.off = s.book.off.map((v) => clamp(v - 3, AREA_MIN, AREA_MAX));
    if (c) c.off = scheme as OffScheme;
  } else {
    s.def = scheme as DefScheme;
    s.book.def = s.book.def.map((v) => clamp(v - 3, AREA_MIN, AREA_MAX));
    if (c) c.def = scheme as DefScheme;
  }
  return { ok: true, note: "Every playbook area drops 3 points this year while your players learn the new scheme." };
}

/** Custom playbook: move points between areas (same total, each 50–95). Offseason only. */
export function setBook(save: RebuildSave, side: "off" | "def", next: number[]): Result {
  if (!staffChangesOpen(save)) return { ok: false, why: "Playbook changes happen in the offseason." };
  const s = save.staff[save.team] as TeamStaff;
  const done = customBook(side === "off" ? s.book.off : s.book.def, next);
  if (!done) return { ok: false, why: "Each area must stay between 50 and 95, and the total can't go up." };
  if (side === "off") s.book.off = done;
  else s.book.def = done;
  return { ok: true };
}

function log(save: RebuildSave, txt: string) {
  save.tx.push({ s: save.season, w: save.week, t: [save.team], k: "coach", txt });
}

/** Team overall of a coach's grade, for lists. */
export const coachGrade = (c: Coach | undefined) => c?.ovr ?? 0;
