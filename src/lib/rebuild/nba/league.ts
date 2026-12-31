/**
 * Rebuild NBA — the league: starting a save from the pack, standings, setting up and booking
 * a game, and building a season's schedule. The day-by-day calendar lives in season.ts.
 */
import { youthPlan } from "./youth";
import { makeRng, mixSeed, type Rng } from "../../games/rng";
import { BASE_SEASON, DAY, TWO_WAY_GAMES } from "./cba";
import { creditMinutes, knownOf, leagueMeans, revealNews } from "./dev";
import { NGameSim, type GameResult, type SideInput } from "./engine";
import { genPlayer, namePools, prospectOvr, prospectPot, prospectTrait, type NamePools } from "./gen";
import type { NbaPack, PackPlayer } from "./pack";
import { growthLeft } from "./ratings";
import { buildSide } from "./rotation";
import { assistOf, handsOff, isUser, isHurt, NBA_SAVE_VERSION, NBA_SLOT_BASE, pushNews, type Front, type NbaSave } from "./save";
import { bestSystem, rosterFit, systemOf } from "./systems";
import { addStat, BX, clamp, zeroStat, type NCoach, type NGame, type NPick, type NPlayer, type NPos, type NStat, type NTrait } from "./types";
import { ownSort } from "./own-sort";

// ---------------------------------------------------------------- starting a save

/** Age on February 1 of a season. */
export function ageIn(bd: number, season: number): number {
  const y = Math.floor(bd / 10_000);
  return season - y - (bd % 10_000 > 201 ? 1 : 0);
}

const SHORT = ["Sore knee", "Rolled ankle", "Illness", "Back tightness", "Hip soreness", "Bruised thigh", "Sore hamstring", "Jammed finger"];
const MEDIUM = ["Sprained ankle", "Strained calf", "Groin strain", "Knee soreness", "Sprained wrist", "Hamstring strain", "Bruised knee"];
const LONG = ["Hamstring strain", "Sprained knee", "Broken finger", "Stress reaction in his foot", "Sprained shoulder", "Calf strain", "High ankle sprain"];
const VERY_LONG = ["Broken hand", "Knee surgery", "Broken foot", "Torn meniscus", "Back surgery"];
const SEASON_ENDING = ["Torn Achilles", "Torn knee ligament"];

/** A new injury: how long and what. */
export function rollInjury(rng: Rng): { t: string; d: number } {
  const r = rng.next();
  if (r < 0.5) return { t: rng.pick(SHORT), d: 2 + rng.int(5) };
  if (r < 0.77) return { t: rng.pick(MEDIUM), d: 7 + rng.int(12) };
  if (r < 0.91) return { t: rng.pick(LONG), d: 19 + rng.int(30) };
  if (r < 0.978) return { t: rng.pick(VERY_LONG), d: 50 + rng.int(70) };
  return { t: rng.pick(SEASON_ENDING), d: 999 };
}

function seedDev(p: { age: number; ovr: number; exp: number; dr?: [number, number, number] | undefined }, rng: Rng): { dev: NTrait; pot: number; dk: number } {
  let dev: NTrait = 0;
  const pick = p.dr ? (p.dr[1] - 1) * 30 + p.dr[2] : 48;
  if (p.age <= 23) {
    dev = prospectTrait(pick, rng);
    const ahead = p.ovr - (63 + (p.age - 19) * 2.6);
    if (ahead > 9 && dev < 3 && rng.next() < 0.55) dev = (dev + 1) as NTrait;
    if (ahead > 15 && dev < 2) dev = 2;
  } else if (p.age <= 27) {
    const r = rng.next();
    dev = p.ovr >= 90 ? (r < 0.6 ? 3 : 2) : p.ovr >= 84 ? (r < 0.35 ? 2 : 1) : r < 0.05 ? 2 : r < 0.25 ? 1 : 0;
  } else {
    dev = p.ovr >= 92 ? 3 : p.ovr >= 86 ? 2 : rng.next() < 0.2 ? 1 : 0;
  }
  const grow = growthLeft(p.age) * (0.3 + dev * 0.28 + rng.next() * 0.5);
  let pot = clamp(Math.round(p.ovr + grow), p.ovr, 99);
  // A recent high pick who hasn't shown it yet still has the ceiling he was drafted for.
  if (p.dr && p.exp <= 2 && p.age <= 23) pot = Math.max(pot, prospectPot(pick, p.ovr, rng, dev) - p.exp);
  const dk = p.exp >= 4 ? 100 : clamp(Math.round(22 + p.exp * 20 + rng.next() * 18), 15, 90);
  return { dev, pot, dk };
}

function fromPack(pp: PackPlayer, season: number, seed: number): NPlayer {
  const rng = makeRng(mixSeed(seed, `p:${pp.id}`));
  const age = ageIn(pp.bd, season);
  const { dev, pot, dk } = seedDev({ age, ovr: pp.ovr, exp: pp.exp, dr: pp.dr }, rng);
  const { mpg, out: _out, ...rest } = pp;
  const p: NPlayer = {
    ...rest,
    a: { ...pp.a },
    td: { ...pp.td },
    s: { ...pp.s },
    cs: { ...pp.cs },
    age,
    pot,
    dev,
    dk,
    ft: clamp(Math.round(pp.cs.gp * 0.5 + pp.s.gp), 0, 400),
    mo: clamp(Math.round(62 + rng.normal() * 8 + (mpg >= 28 ? 6 : 0)), 35, 92),
    want: mpg >= 8 ? Math.round(mpg) : wantFor(pp.ovr),
  };
  if (pp.c) p.c = { ...pp.c, y: [...pp.c.y] };
  if (pp.yrs) p.yrs = pp.yrs.map((y) => [...y] as typeof y);
  return p;
}

/** Minutes a player of this rating expects. */
export function wantFor(ovr: number): number {
  return ovr >= 88 ? 34 : ovr >= 82 ? 31 : ovr >= 78 ? 27 : ovr >= 74 ? 21 : ovr >= 70 ? 15 : ovr >= 66 ? 9 : 4;
}

const COACH_FIRST = ["Mike", "Steve", "Chris", "David", "James", "Mark", "Kevin", "Darvin", "Will", "Jamahl", "Quin", "Tyronn", "Nate", "Monty", "Adrian", "Sam", "Jordan", "Micah", "Chauncey", "Dan"];

export function makeCoach(rng: Rng, n: string, exp: number, season: number, pl?: NamePools): NCoach {
  const base = 66 + Math.min(12, exp) * 0.7;
  const r = () => clamp(Math.round(base + rng.normal() * 6.5), 50, 94);
  const name = n || (pl ? `${rng.pick(COACH_FIRST)} ${rng.pick(pl.last)}` : "Head Coach");
  void season;
  return { n: name, age: clamp(Math.round(44 + exp * 0.9 + rng.normal() * 5), 33, 72), off: r(), def: r(), dev: r(), ppl: r(), sys: "balanced", yrs: Math.min(exp, 1 + rng.int(4)), left: 1 + rng.int(4), sal: 4000 + Math.round(exp * 550 + rng.next() * 2500), w: 0, l: 0 };
}

const OVERSEAS = ["Real Madrid", "Barcelona", "Fenerbahce", "Olympiacos", "Panathinaikos", "Anadolu Efes", "Maccabi Tel Aviv", "Partizan", "Monaco", "Bayern Munich", "Virtus Bologna", "Olimpia Milano", "Zalgiris", "Melbourne United", "Sydney Kings", "Guangdong", "Paris Basketball", "Crvena Zvezda"];
const POS_CYCLE: NPos[] = ["PG", "SG", "SF", "PF", "C"];

export interface NewSaveOptions {
  slot: number;
  team: number;
  seed: number;
  /** "today" keeps the real results so far; "opening" replays the season from opening night. */
  start?: "today" | "opening";
}

export function newSave(pack: NbaPack, o: NewSaveOptions): NbaSave {
  const season = pack.season;
  const seed = o.seed >>> 0;
  const rng = makeRng(mixSeed(seed, "new"));
  const opening = o.start === "opening";
  const players: NPlayer[] = pack.players.map((pp) => {
    const p = fromPack(pp, season, seed);
    if (pp.out) {
      const never = pp.s.gp === 0;
      if (!opening || never) {
        const inj = never ? { t: rng.pick(VERY_LONG), d: opening ? 60 + rng.int(90) : 20 + rng.int(90) } : rollInjury(rng);
        if (inj.d < 999 && !never) inj.d = Math.max(2, Math.round(inj.d * 0.7));
        p.inj = inj;
      }
    }
    if (opening) p.s = zeroStat();
    return p;
  });
  const pools = namePools(players);
  let nid = 1;
  // The fringe: G League regulars and players overseas who could help a roster.
  pack.teams.forEach((_, t) => {
    for (let k = 0; k < 3; k++) {
      const p = genPlayer(pools, seed, { id: `g${nid++}`, pos: POS_CYCLE[(t + k * 2) % 5]!, ovr: 57 + rng.int(10), pot: 0, age: 21 + rng.int(6), season });
      p.pot = clamp(p.ovr + Math.round(growthLeft(p.age) * rng.next() * 0.9), p.ovr, 82);
      p.exp = rng.int(3);
      p.col = `${p.col}`;
      p.from = pack.teams[t]!.gl;
      players.push(p);
    }
  });
  for (let k = 0; k < 26; k++) {
    const p = genPlayer(pools, seed, { id: `g${nid++}`, pos: POS_CYCLE[k % 5]!, ovr: 62 + rng.int(12), pot: 0, age: 22 + rng.int(9), season, col: rng.pick(OVERSEAS) });
    p.pot = clamp(p.ovr + Math.round(growthLeft(p.age) * rng.next()), p.ovr, 86);
    p.from = "Overseas";
    players.push(p);
  }
  // The draft class from the real board.
  for (const pr of pack.prospects) {
    const prng = makeRng(mixSeed(seed, `pr:${pr.rk}:${pr.n}`));
    const dev = prospectTrait(pr.rk, prng);
    const intl = /^\d{4}$/.test(pr.cl);
    const age = intl ? season - Number(pr.cl) - 1 : ({ "Fr.": 19, "So.": 20, "Jr.": 21, "Sr.": 22 }[pr.cl] ?? 20);
    const ovr = clamp(Math.round(prospectOvr(pr.rk) + prng.normal() * 3.2 + (age - 19) * 0.5), 48, 82);
    const p = genPlayer(pools, seed, { id: pr.id ? `c${pr.id}` : `d${season}-${pr.rk}`, name: pr.n, pos: pr.p, ovr, pot: 0, age, season, dev, ht: pr.ht, wt: pr.wt, col: pr.col, ...(pr.p2 ? { p2: pr.p2 } : {}) });
    delete p.gen;
    p.pot = prospectPot(pr.rk, p.ovr, prng, dev);
    p.t = -2;
    p.pr = { rk: pr.rk, cl: intl ? "Intl" : pr.cl, kn: clamp(Math.round(34 - pr.rk * 0.18 + prng.next() * 10), 8, 45), line: pr.line ? { ...pr.line } : zeroStat(), y: season };
    if (intl) p.pr.intl = 1;
    const fr = prng.next();
    if (fr < 0.07) p.pr.flag = "red";
    else if (fr < 0.14 && pr.rk > 20) p.pr.flag = "gem";
    if (p.pr.flag === "gem") p.pot = clamp(p.pot + 5, p.ovr, 99);
    if (p.pr.flag === "red") p.pot = clamp(p.pot - 5, p.ovr, 99);
    players.push(p);
  }
  // Picks: every team's own first and second for the next seven drafts, then the real trades.
  const picks: NPick[] = [];
  for (let y = season; y <= season + 7; y++) for (let t = 0; t < pack.teams.length; t++) for (const r of [1, 2] as const) picks.push({ y, r, o: t, t });
  for (const [y, orig, owner, pr, sw] of pack.picks) {
    if (sw) {
      picks.push({ y, r: 1, o: orig, t: owner, sw: 1 });
      continue;
    }
    const pk = picks.find((p) => p.y === y && p.r === 1 && p.o === orig);
    if (pk) {
      pk.t = owner;
      if (pr) pk.pr = pr;
    }
  }
  const games: NGame[] = pack.games.map((g) => {
    const out: NGame = { id: g[0], d: g[1], h: g[2], a: g[3] };
    if (!opening && g[4] !== undefined) {
      out.hs = g[4];
      out.as = g[5]!;
      if (g[6]) out.ot = g[6];
    }
    return out;
  });
  const day = opening ? Math.min(...games.map((g) => g.d)) : pack.day;
  const fo: Front[] = pack.teams.map((t, i) => {
    const crng = makeRng(mixSeed(seed, `fo:${i}`));
    const c = pack.coaches[i];
    const coach = makeCoach(crng, c?.n ?? "", c?.exp ?? 0, season, pools);
    coach.real = 1;
    const roster = players.filter((p) => p.t === i);
    coach.sys = crng.next() < 0.7 ? bestSystem(roster) : "balanced";
    const sys = systemOf(coach.sys);
    const last = Math.max(-9, ...games.filter((g) => g.hs !== undefined && (g.h === i || g.a === i)).map((g) => g.d));
    return {
      coach,
      mode: "middle",
      hard: 0,
      mle: 0,
      bae: 0,
      dead: [],
      taxed: [],
      owner: { spend: clamp(Math.round(22 + t.mk * 12 + crng.normal() * 12), 5, 98), patience: clamp(Math.round(55 + crng.normal() * 18), 15, 95), goal: "playoffs" },
      pace: sys.pace,
      three: sys.three,
      gm: crng.next(),
      last,
    };
  });
  const save: NbaSave = {
    v: NBA_SAVE_VERSION,
    ...(pack.v >= 2 ? { ratings: 2 as const } : {}),
    sport: "nba",
    slot: o.slot,
    seed,
    created: Date.now(),
    updated: Date.now(),
    team: o.team,
    season,
    day,
    phase: "reg",
    cap: pack.cap,
    first: season,
    teams: pack.teams.map((t) => ({ ...t })),
    players,
    fo,
    games,
    box: {},
    picks,
    news: [],
    hist: [],
    inbox: [],
    offers: [],
    assist: { rotation: true, roster: false, scout: false, resign: false, fa: false, draft: false, gleague: true },
    settings: { diff: 1, keyStop: true, inj: true, fire: true },
    norm: players
      .filter((p) => p.t >= -1)
      .map((p) => p.ovr)
      .sort((a, b) => b - a)
      .slice(0, 560),
    normA: leagueMeans(players),
    nid: Math.max(nid, 1000),
    scout: 12,
    lg: { votes: [], lottery: "321", playIn: true, cupOn: true },
    rec: {},
    job: { since: season, trust: 60 },
    hof: [],
    ret: [],
  };
  // Public rosters can list more than 15 standard deals: the lowest-rated minimum player goes back to the pool.
  save.teams.forEach((_, t) => {
    let std = save.players.filter((p) => p.t === t && p.r !== "tw");
    while (std.length > 15) {
      const cut = [...std].sort((a, b) => (a.c?.y[0] ?? 0) + a.ovr * 40 - ((b.c?.y[0] ?? 0) + b.ovr * 40))[0]!;
      cut.t = -1;
      delete cut.c;
      delete cut.r;
      cut.bird = 0;
      std = std.filter((p) => p !== cut);
    }
  });
  setModes(save);
  return save;
}

export const slotKey = (slot: number) => NBA_SLOT_BASE + slot;

// ---------------------------------------------------------------- rosters and strength

/** Players who can dress tonight. */
export function available(save: NbaSave, t: number): NPlayer[] {
  const playoffs = save.phase === "po" || save.phase === "playin";
  const out: NPlayer[] = [];
  const b2b = save.fo[t]?.last === save.day - 1;
  // Coaches rest older players on the second night of a back-to-back; the user's coach does too unless he sets the rotation himself.
  const rests = !playoffs && (!isUser(save, t) || assistOf(save, t).rotation);
  for (const p of save.players) {
    if (p.t !== t || isHurt(p) || p.r === "gl") continue;
    if (p.r === "tw" && (playoffs || (p.twg ?? 0) >= TWO_WAY_GAMES)) continue;
    if (!playoffs && save.phase === "reg") {
      // A night off: illness or personal reasons for anyone, rest for veterans on a back-to-back.
      const roll = ((mixSeed(save.seed, `off:${save.season}:${save.day}:${p.id}`) >>> 0) % 10_000) / 10_000;
      const rest = rests && b2b && p.ovr >= 76 ? (p.age >= 34 ? 0.6 : p.age >= 31 ? 0.3 : (p.fat ?? 0) > 70 ? 0.15 : 0.03) : 0;
      if (roll < 0.011 + rest) continue;
    }
    out.push(p);
  }
  // A team can't go under eight: emergency call-ups from its two-ways and G League assignees.
  if (out.length < 8) for (const p of save.players) if (p.t === t && !isHurt(p) && !out.includes(p)) out.push(p);
  return out;
}

/** A team's strength right now: its best eight healthy players, starters weighted most. */
export function teamStrength(save: Pick<NbaSave, "players">, t: number, healthyOnly = false): number {
  const top = save.players
    .filter((p) => p.t === t && p.r !== "gl" && (!healthyOnly || !isHurt(p) || (p.inj?.d ?? 0) < 12))
    .map((p) => p.ovr)
    .sort((a, b) => b - a)
    .slice(0, 9);
  const w = [1.7, 1.5, 1.3, 1.15, 1, 0.75, 0.6, 0.45, 0.3];
  let s = 0;
  let ws = 0;
  top.forEach((v, i) => {
    s += v * w[i]!;
    ws += w[i]!;
  });
  return ws ? s / ws : 60;
}

/** Each computer team's direction from where it stands: its talent, its record and its age. */
export function setModes(save: NbaSave) {
  const str = save.teams.map((_, t) => teamStrength(save, t));
  const order = [...str].sort((a, b) => b - a);
  const rows = standings(save);
  save.teams.forEach((_, t) => {
    const rank = order.indexOf(str[t]!) + 1;
    const r = rows[t]!;
    const gp = r.w + r.l;
    const pct = gp >= 15 ? r.w / gp : 0.5;
    const score = (save.teams.length + 1 - rank) / save.teams.length + (gp >= 15 ? (pct - 0.5) * 1.2 : 0);
    const fo = save.fo[t]!;
    fo.mode = score >= 0.72 ? "contend" : score <= 0.36 ? "rebuild" : "middle";
    fo.owner.goal = rank <= 4 ? "title" : rank <= 10 ? "contend" : rank <= 18 ? "playoffs" : rank <= 23 ? "playin" : "develop";
  });
}

// ---------------------------------------------------------------- standings

export interface Row {
  t: number;
  w: number;
  l: number;
  pct: number;
  hw: number;
  hl: number;
  aw: number;
  al: number;
  cw: number;
  cl: number;
  dw: number;
  dl: number;
  pf: number;
  pa: number;
  /** Streak: positive = wins in a row, negative = losses. */
  strk: number;
  /** Last ten: results newest last (1 = win). */
  last: number[];
  /** Games behind the conference leader and seed in the conference (1 = top). */
  gb: number;
  seed: number;
}

const counts = (g: NGame) => g.k === undefined || g.k === "reg" || g.k === "cup" || g.k === "cupko";
const stamps = new WeakMap<NbaSave, { n: number; rows: Row[] }>();

export function standings(save: NbaSave): Row[] {
  let n = 0;
  for (const g of save.games) if (g.hs !== undefined && counts(g)) n++;
  const hit = stamps.get(save);
  if (hit && hit.n === n && hit.rows.length === save.teams.length) return hit.rows;
  const rows: Row[] = save.teams.map((_, t) => ({ t, w: 0, l: 0, pct: 0, hw: 0, hl: 0, aw: 0, al: 0, cw: 0, cl: 0, dw: 0, dl: 0, pf: 0, pa: 0, strk: 0, last: [], gb: 0, seed: 0 }));
  const h2h = new Map<number, number>();
  for (const g of save.games) {
    if (g.hs === undefined || !counts(g)) continue;
    const hw = g.hs > g.as!;
    const H = rows[g.h]!;
    const A = rows[g.a]!;
    const th = save.teams[g.h]!;
    const ta = save.teams[g.a]!;
    H.pf += g.hs;
    H.pa += g.as!;
    A.pf += g.as!;
    A.pa += g.hs;
    const W = hw ? H : A;
    const L = hw ? A : H;
    W.w++;
    L.l++;
    if (hw) {
      H.hw++;
      A.al++;
    } else {
      A.aw++;
      H.hl++;
    }
    if (th.conf === ta.conf) {
      W.cw++;
      L.cl++;
      if (th.div === ta.div) {
        W.dw++;
        L.dl++;
      }
    }
    W.strk = W.strk > 0 ? W.strk + 1 : 1;
    L.strk = L.strk < 0 ? L.strk - 1 : -1;
    W.last.push(1);
    L.last.push(0);
    if (W.last.length > 10) W.last.shift();
    if (L.last.length > 10) L.last.shift();
    const key = W.t * 64 + L.t;
    h2h.set(key, (h2h.get(key) ?? 0) + 1);
  }
  for (const r of rows) r.pct = r.w + r.l ? r.w / (r.w + r.l) : 0;
  for (const conf of [0, 1]) {
    const list = rows.filter((r) => save.teams[r.t]!.conf === conf);
    ownSort(list, (a, b) => {
      if (Math.abs(b.pct - a.pct) > 1e-9) return b.pct - a.pct;
      const ab = (h2h.get(a.t * 64 + b.t) ?? 0) - (h2h.get(b.t * 64 + a.t) ?? 0);
      if (ab) return -ab;
      const ca = a.cw + a.cl ? a.cw / (a.cw + a.cl) : 0;
      const cb = b.cw + b.cl ? b.cw / (b.cw + b.cl) : 0;
      if (Math.abs(cb - ca) > 1e-9) return cb - ca;
      return b.pf - b.pa - (a.pf - a.pa) || a.t - b.t;
    });
    const top = list[0];
    list.forEach((r, i) => {
      r.seed = i + 1;
      r.gb = top ? (top.w - r.w + (r.l - top.l)) / 2 : 0;
    });
  }
  stamps.set(save, { n, rows });
  return rows;
}

/** A conference's teams in seed order. */
export function confOrder(save: NbaSave, conf: number): Row[] {
  return standings(save)
    .filter((r) => save.teams[r.t]!.conf === conf)
    .sort((a, b) => a.seed - b.seed);
}
export const recordOf = (save: NbaSave, t: number) => {
  const r = standings(save)[t];
  return r ? `${r.w}-${r.l}` : "0-0";
};

// ---------------------------------------------------------------- playing a game

export interface GameSetup {
  home: SideInput;
  away: SideInput;
  seed: number;
}

export function coachLift(save: NbaSave, t: number): { off: number; def: number } {
  const fo = save.fo[t]!;
  const fit = rosterFit(
    save.players.filter((p) => p.t === t),
    fo.coach.sys,
  );
  // A coach running somebody else's system is a half step behind.
  const off = fo.coach.nat && fo.coach.nat !== fo.coach.sys ? 0.0014 : 0;
  return { off: (fo.coach.off - 70) * 0.00032 + fit * 0.0035 - off, def: (fo.coach.def - 70) * 0.00032 + fit * 0.0015 };
}

export function sideFor(save: NbaSave, t: number, g: NGame): SideInput {
  const fo = save.fo[t]!;
  const avail = available(save, t);
  const idx = new Map<NPlayer, number>();
  save.players.forEach((p, i) => {
    if (p.t === t) idx.set(p, i);
  });
  const lift = coachLift(save, t);
  const own = handsOff(save, t, "rotation") ? fo.plan : null;
  const usePlan = save.youth && !own && !isUser(save, t) && fo.mode === "rebuild" ? youthPlan(avail) : own;
  const side = buildSide(t, avail, (p) => idx.get(p) ?? -1, usePlan, { pace: fo.pace, three: fo.three, offB: lift.off + (save.eraK?.off ?? 0), defB: lift.def, b2b: fo.last === g.d - 1 });
  if (save.eraK) side.slow = save.eraK.slow;
  return side;
}

/** Points a game by player id in the current playoff series, for one team. */
export function seriesScoring(save: NbaSave, g: Pick<NGame, "k" | "rd" | "sr">, t: number): { id: string; n: string; ppg: number; games: number }[] {
  if (g.k !== "po") return [];
  const tot = new Map<string, { n: string; pts: number; g: number }>();
  for (const x of save.games) {
    if (x.k !== "po" || x.rd !== g.rd || x.sr !== g.sr || x.hs === undefined) continue;
    const box = save.box[x.id];
    if (!box) continue;
    for (const ln of box.h === t ? box.hl : box.al) {
      const p = save.players[ln[BX.i]!];
      if (!p) continue;
      const cur = tot.get(p.id) ?? { n: p.n, pts: 0, g: 0 };
      cur.pts += ln[BX.pts]!;
      cur.g++;
      tot.set(p.id, cur);
    }
  }
  return [...tot].map(([id, v]) => ({ id, n: v.n, ppg: v.pts / v.g, games: v.g })).sort((a, b) => b.ppg - a.ppg);
}

/** Who a computer team decides to double in a series: a star who's been killing them. */
export function seriesDouble(save: NbaSave, g: NGame, t: number): string | null {
  const top = seriesScoring(save, g, t === g.h ? g.a : g.h)[0];
  return top && top.ppg >= 27 ? top.id : null;
}

function plans(save: NbaSave, g: NGame, me: SideInput, them: SideInput) {
  const at = (s: SideInput, id: string | null | undefined) => (id ? s.pl.findIndex((p) => p.id === id) : -1);
  const mine = isUser(save, me.t);
  const gp = me.t === save.team ? save.gp : save.league?.seats?.[me.t]?.gp;
  const feed = mine ? at(me, gp?.feed) : -1;
  const dbl = at(them, mine ? gp?.dbl : g.k === "po" ? seriesDouble(save, g, me.t) : null);
  if (feed >= 0) me.feed = feed;
  if (dbl >= 0) me.dbl = dbl;
}

export function setupGame(save: NbaSave, g: NGame): GameSetup {
  const home = sideFor(save, g.h, g);
  const away = sideFor(save, g.a, g);
  plans(save, g, home, away);
  plans(save, g, away, home);
  return { home, away, seed: mixSeed(save.seed, `g:${save.season}:${g.id}`) };
}

const BOX_KEYS: [keyof NStat, number][] = [
  ["min", BX.min],
  ["pts", BX.pts],
  ["fgm", BX.fgm],
  ["fga", BX.fga],
  ["tpm", BX.tpm],
  ["tpa", BX.tpa],
  ["ftm", BX.ftm],
  ["fta", BX.fta],
  ["orb", BX.orb],
  ["drb", BX.drb],
  ["ast", BX.ast],
  ["stl", BX.stl],
  ["blk", BX.blk],
  ["tov", BX.tov],
  ["pf", BX.pf],
  ["pm", BX.pm],
];

/** How likely a player is to get hurt in a game, from his minutes, age, tired legs and his own body. */
function injuryChance(p: NPlayer, min: number, seed: number): number {
  const body = 0.6 + ((mixSeed(seed, `dur:${p.id}`) >>> 0) % 1000) / 1000;
  const age = p.age >= 33 ? 1.45 : p.age >= 30 ? 1.2 : p.age <= 22 ? 0.85 : 1;
  return (min / 36) * 0.034 * body * age * (1 + (p.fat ?? 0) / 160);
}

export interface Applied {
  /** Injuries from this game (player ids). */
  hurt: string[];
  /** Notable lines worth a headline. */
  big: { p: NPlayer; pts: number; reb: number; ast: number; t: number }[];
}

/** Book a finished game: score, stats, tired legs, injuries, the box score. */
export function applyResult(save: NbaSave, g: NGame, res: GameResult, opts: { keepBox?: boolean; notes?: string[] } = {}): Applied {
  g.hs = res.hs;
  g.as = res.as;
  if (res.ot) g.ot = res.ot;
  const kind = g.k ?? "reg";
  const post = kind === "po" || kind === "pi";
  const real = kind === "reg" || kind === "cup" || kind === "cupko" || post;
  const out: Applied = { hurt: [], big: [] };
  const rng = makeRng(mixSeed(save.seed, `after:${save.season}:${g.id}`));
  const book = (lines: number[][], t: number, won: boolean) => {
    for (const ln of lines) {
      const p = save.players[ln[BX.i]!];
      if (!p) continue;
      const min = ln[BX.min]!;
      if (real) {
        const s = post ? (p.ps ??= zeroStat()) : p.s;
        s.gp++;
        s.gs += ln[BX.gs]!;
        for (const [k, i] of BOX_KEYS) s[k] += ln[i]!;
        if (p.r === "tw" && !post) p.twg = (p.twg ?? 0) + 1;
        p.fat = clamp((p.fat ?? 0) + min * 0.42, 0, 100);
        if (min >= 12) p.ft = (p.ft ?? 0) + 1;
        if ((p.dk ?? 100) < 100) {
          const before = knownOf(p);
          creditMinutes(p, min);
          revealNews(save, p, before);
        }
        if (save.settings.inj && rng.next() < injuryChance(p, min, save.seed)) {
          p.inj = rollInjury(rng);
          out.hurt.push(p.id);
        }
      }
      const reb = ln[BX.orb]! + ln[BX.drb]!;
      const pts = ln[BX.pts]!;
      const ast = ln[BX.ast]!;
      if (real && (pts >= 45 || (pts >= 10 && reb >= 10 && ast >= 10) || reb >= 22 || ast >= 18)) out.big.push({ p, pts, reb, ast, t });
      if (real) {
        const mark = (key: string, v: number) => {
          const cur = save.rec[key];
          if (!cur || v > cur[0]) save.rec[key] = [v, p.n, t, save.season];
        };
        if (pts >= 50) mark("g:pts", pts);
        if (reb >= 22) mark("g:reb", reb);
        if (ast >= 18) mark("g:ast", ast);
        if (ln[BX.tpm]! >= 10) mark("g:tpm", ln[BX.tpm]!);
        if (ln[BX.blk]! >= 8) mark("g:blk", ln[BX.blk]!);
        if (ln[BX.stl]! >= 7) mark("g:stl", ln[BX.stl]!);
      }
    }
    void won;
  };
  book(res.hl, g.h, res.hs > res.as);
  book(res.al, g.a, res.as > res.hs);
  if (real) {
    save.fo[g.h]!.last = g.d;
    save.fo[g.a]!.last = g.d;
    const hc = save.fo[g.h]!.coach;
    const ac = save.fo[g.a]!.coach;
    if (res.hs > res.as) {
      hc.w++;
      ac.l++;
    } else {
      ac.w++;
      hc.l++;
    }
  }
  if (opts.keepBox || post || isUser(save, g.h) || isUser(save, g.a) || kind === "asg" || kind === "cupf") {
    save.box[g.id] = { id: g.id, h: g.h, a: g.a, q: res.q, hl: res.hl, al: res.al, ...(opts.notes ? { notes: opts.notes } : {}) };
  }
  // Headlines: every big night on the user's team, only the huge ones elsewhere.
  for (const b of out.big) {
    const mine = b.t === save.team;
    const triple = b.pts >= 10 && b.reb >= 10 && b.ast >= 10;
    if (!mine && b.pts < 55 && !(triple && b.pts >= 40)) continue;
    const opp = save.teams[b.t === g.h ? g.a : g.h]!;
    const what = triple && b.pts < 45 ? `a triple-double (${b.pts} points, ${b.reb} rebounds, ${b.ast} assists)` : `${b.pts} points`;
    pushNews(save, { k: "game", t: `${b.p.n} puts up ${what} against ${opp.n}`, tm: b.t, p: b.p.id });
  }
  return out;
}

/** Sim one game start to finish and book it. */
export function playGame(save: NbaSave, g: NGame): Applied {
  const s = setupGame(save, g);
  const sim = new NGameSim(s.home, s.away, s.seed, { neutral: g.k === "cupf" || g.k === "asg", ...(save.blk2 ? { blk2: true } : {}), ...(save.ft2 ? { ft2: true } : {}) });
  return applyResult(save, g, sim.runAll());
}

// ---------------------------------------------------------------- schedule

/**
 * A season's schedule for any number of teams: four games against division rivals, three or four
 * against the rest of the conference, two against the other conference, spread from late October
 * to mid-April with the All-Star break off and back-to-backs kept down.
 */
export function makeSchedule(save: Pick<NbaSave, "teams" | "seed">, season: number, perTeam = 82, blackout: [number, number][] = [], firstId = 1): NGame[] {
  const n = save.teams.length;
  const rng = makeRng(mixSeed(save.seed, `sched:${season}`));
  const count: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  const total = new Array<number>(n).fill(0);
  for (let a = 0; a < n; a++) {
    for (let b = a + 1; b < n; b++) {
      const ta = save.teams[a]!;
      const tb = save.teams[b]!;
      const c = ta.conf !== tb.conf ? 2 : ta.div === tb.div ? 4 : 3;
      count[a]![b] = c;
      total[a]! += c;
      total[b]! += c;
    }
  }
  // Even every team out to the same number by adding or trimming games inside the conference (then anywhere, if stuck).
  for (let guard = 0; guard < 6000; guard++) {
    const under = total.map((v, i) => (v < perTeam ? i : -1)).filter((i) => i >= 0);
    const over = total.map((v, i) => (v > perTeam ? i : -1)).filter((i) => i >= 0);
    if (!under.length && !over.length) break;
    const pool = under.length ? under : over;
    const dir = under.length ? 1 : -1;
    const a = rng.pick(pool);
    const strict = guard < 4000;
    const mates = pool.filter((b) => {
      if (b === a) return false;
      const lo = Math.min(a, b);
      const hi = Math.max(a, b);
      const same = save.teams[a]!.conf === save.teams[b]!.conf;
      const c = count[lo]![hi]!;
      if (strict && (!same || save.teams[a]!.div === save.teams[b]!.div)) return false;
      return dir > 0 ? c < (same ? 4 : 3) + (strict ? 0 : 1) : c > 2;
    });
    if (!mates.length) {
      // Pair with any team and fix the knock-on later.
      const any = rng.int(n);
      if (any === a) continue;
      const lo = Math.min(a, any);
      const hi = Math.max(a, any);
      if (dir > 0 && count[lo]![hi]! >= 5) continue;
      if (dir < 0 && count[lo]![hi]! <= 1) continue;
      if (strict) continue;
      count[lo]![hi]! += dir;
      total[a]! += dir;
      total[any]! += dir;
      continue;
    }
    const b = rng.pick(mates);
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    count[lo]![hi]! += dir;
    total[a]! += dir;
    total[b]! += dir;
  }
  // Every meeting as [home, away], homes split evenly.
  const pairs: [number, number][] = [];
  for (let a = 0; a < n; a++) {
    for (let b = a + 1; b < n; b++) {
      const c = count[a]![b]!;
      const flip = rng.next() < 0.5;
      for (let k = 0; k < c; k++) pairs.push((k % 2 === 0) !== flip ? [a, b] : [b, a]);
    }
  }
  // Even out home games: flip meetings between a team with too many home dates and one with too few.
  {
    const homes = new Array<number>(n).fill(0);
    for (const [h] of pairs) homes[h]!++;
    const half = perTeam / 2;
    for (let pass = 0; pass < 4; pass++) {
      for (const pr of pairs) {
        const [h, a] = pr;
        if (homes[h]! > half && homes[a]! < half) {
          pr[0] = a;
          pr[1] = h;
          homes[h]!--;
          homes[a]!++;
        }
      }
    }
  }
  const order = rng.shuffle(pairs);
  const blocked = (d: number) => (d >= DAY.asgFrom && d <= DAY.asgTo) || d === 85 || blackout.some(([x, y]) => d >= x && d <= y);
  const days: number[] = [];
  for (let d = DAY.open; d <= DAY.close; d++) if (!blocked(d)) days.push(d);
  const last = new Array<number>(n).fill(-9);
  const played = new Array<number>(n).fill(0);
  const b2b = new Array<number>(n).fill(0);
  const left = order.map((p, i) => ({ p, i }));
  const games: NGame[] = [];
  let id = firstId;
  days.forEach((d, di) => {
    const remainingDays = days.length - di;
    const want = Math.ceil((left.length / remainingDays) * (0.72 + rng.next() * 0.6));
    const busy = new Set<number>();
    let made = 0;
    const pace = (t: number) => played[t]! - (perTeam * di) / days.length;
    // Teams furthest behind schedule go first.
    left.sort((x, y) => pace(x.p[0]) + pace(x.p[1]) - (pace(y.p[0]) + pace(y.p[1])) || x.i - y.i);
    for (let k = 0; k < left.length && made < want; k++) {
      const [h, a] = left[k]!.p;
      if (busy.has(h) || busy.has(a)) continue;
      const tight = remainingDays < 12;
      const hb = last[h] === d - 1;
      const ab = last[a] === d - 1;
      if ((hb && (b2b[h]! >= 15 || last[h] === d - 1 && played[h]! > 0 && pace(h) > 1.5)) && !tight) continue;
      if ((ab && (b2b[a]! >= 15 || pace(a) > 1.5)) && !tight) continue;
      if ((hb || ab) && rng.next() < 0.55 && !tight) continue;
      games.push({ id: id++, d, h, a });
      busy.add(h);
      busy.add(a);
      if (hb) b2b[h]!++;
      if (ab) b2b[a]!++;
      last[h] = d;
      last[a] = d;
      played[h]!++;
      played[a]!++;
      left.splice(k, 1);
      k--;
      made++;
    }
  });
  // Anything left over goes on the last open day both teams have.
  for (const { p } of left) {
    const [h, a] = p;
    for (let di = days.length - 1; di >= 0; di--) {
      const d = days[di]!;
      if (games.some((g) => g.d === d && (g.h === h || g.a === h || g.h === a || g.a === a))) continue;
      games.push({ id: id++, d, h, a });
      break;
    }
  }
  games.sort((x, y) => x.d - y.d || x.id - y.id);
  return games;
}

export { BASE_SEASON };
