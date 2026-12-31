/**
 * Rebuild NHL — the draft: classes, the lottery, the order and the picks. Pure, seeded.
 *
 * A class has real names at the top where the pack carries a public board, and generated
 * players behind them (names mixed from real first and last names, never a real full name).
 * A prospect's true rating and ceiling are hidden; the board shows a read that narrows as your
 * scouts see more of him, and the computer teams draft from reads of their own, not the truth.
 */
import { pickName } from "@/lib/names/famous";
import { makeRng, mixSeed, type Rng } from "../../games/rng";
import { note, pushNews } from "./news";
import type { RawProspect } from "./pack";
import { fitAttrs, hashId, roleOf, tendFor } from "./ratings";
import { DRAFT_ROUNDS, LOTTERY_MAX_JUMP, LOTTERY_ODDS, LOTTERY_WINS_IN_FIVE, rightsYears } from "./rules";
import { compareRows, playoffFinish, standings, type HSave, type Row } from "./season";
import { potentialRead, prospectTrait } from "./traits";
import { clamp, isF, type HAttrs, type HPick, type HPlayer, type HPos, type HTeam } from "./types";

export interface DraftState {
  year: number;
  /** Team holding each slot of round one after the lottery (index 0 = first pick), by original owner. */
  first: number[];
  /** Original-owner order for rounds two to seven. */
  rest: number[];
  /** What the lottery did: the two winners (original owners) and how far each moved. */
  lottery: { won: [number, number]; moved: [number, number] };
  /** Next pick to be made (0-based overall). */
  at: number;
  log: { n: number; t: number; id: string }[];
  done?: boolean;
}

const CLASS_SIZE = 250;
const NAT_ODDS: [string, number][] = [["CAN", 0.38], ["USA", 0.25], ["SWE", 0.1], ["RUS", 0.09], ["FIN", 0.06], ["CZE", 0.04], ["SVK", 0.02], ["DEU", 0.02], ["CHE", 0.02], ["OTH", 0.02]];
const NAT_LEAGUES: Record<string, string[]> = { CAN: ["OHL", "WHL", "QMJHL", "NCAA"], USA: ["NTDP", "USHL", "NCAA", "OHL"], SWE: ["U20 Nationell", "SHL"], RUS: ["MHL", "KHL"], FIN: ["U20 SM-sarja", "Liiga"], CZE: ["Czechia", "OHL"], SVK: ["Slovakia", "QMJHL"], DEU: ["OHL", "USHL"], CHE: ["NL", "WHL"], OTH: ["USHL", "QMJHL"] };

/** The public view of a slot: how good he is today and how good he could be. */
const interp = (pts: [number, number][], x: number) => {
  for (let i = 1; i < pts.length; i++) {
    const [x1, y1] = pts[i] as [number, number];
    const [x0, y0] = pts[i - 1] as [number, number];
    if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return (pts[pts.length - 1] as [number, number])[1];
};
/** A first pick can usually play right away; by the end of round one a player is two or three years off. */
const nowAt = (rk: number) => interp([[1, 79], [2, 75.5], [3, 73.5], [5, 70.5], [10, 66.5], [20, 62.5], [32, 59.5], [64, 55.5], [100, 52.5], [160, 49.5], [250, 46.5]], rk);
const ceilingAt = (rk: number) => interp([[1, 93], [3, 90], [10, 86], [32, 81], [64, 77], [100, 74], [160, 71], [224, 69], [400, 65]], rk);

function shapeAttrs(pos: HPos, ovr: number, rng: Rng): HAttrs {
  const j = () => Math.round(rng.normal() * 3.5);
  if (pos === "G") return fitAttrs(pos, { gre: ovr + j(), gpo: ovr + j(), grb: ovr + j(), gco: ovr + j(), gst: 55 + Math.round(rng.next() * 15) }, ovr);
  // Shaped like the real league's players: defense a little ahead of offense for most, size near the overall.
  const tilt = Math.round(rng.normal() * 5);
  const phy = clamp(Math.round(ovr - 2 + rng.normal() * 9), 35, 95);
  const base: HAttrs =
    pos === "D"
      ? { dfs: ovr + 3 + j(), skt: ovr - 1 + j(), pas: ovr - 1 + j() + tilt, ofs: ovr - 1 + tilt, hnd: ovr - 1 + j(), sht: ovr - 2 + j(), phy, fo: 35, dis: 60 + Math.round(rng.next() * 30), end: 58 + Math.round(rng.next() * 16) }
      : { sht: ovr + tilt + j(), pas: ovr - tilt + j(), skt: ovr - 1 + j(), hnd: ovr + j(), ofs: ovr + j(), dfs: ovr + 2 + j(), phy, fo: pos === "C" ? 50 + Math.round(rng.next() * 18) : 40 + Math.round(rng.next() * 8), dis: 60 + Math.round(rng.next() * 30), end: 56 + Math.round(rng.next() * 16) };
  return fitAttrs(pos, base, ovr);
}

/** Build the class eligible for `year`'s draft and add it to the save (status "dp"). */
export function makeClass(save: HSave, year: number, raw: RawProspect[] = []) {
  if (save.players.some((p) => p.st === "dp" && p.dr?.[0] === year)) return;
  const rng = makeRng(mixSeed(save.seed, `class:${year}`));
  const real = new Set(save.players.map((p) => p.n));
  for (const r of raw) real.add(r.n);
  const made: HPlayer[] = [];
  for (let rk = 1; rk <= CLASS_SIZE; rk++) {
    const rawRow = raw.find((r) => r.rk === rk);
    const u = rng.next();
    let nat = "CAN";
    let acc = 0;
    for (const [n, w] of NAT_ODDS) {
      acc += w;
      if (u < acc) {
        nat = n;
        break;
      }
    }
    const pu = rng.next();
    const pos: HPos = rawRow?.p ?? (pu < 0.3 ? "C" : pu < 0.47 ? "L" : pu < 0.63 ? "R" : pu < 0.93 ? "D" : "G");
    let name = rawRow?.n ?? "";
    if (!name) {
      const pool = save.names[nat] ?? save.names["CAN"] ?? { f: ["Alex"], l: ["Smith"] };
      for (let tries = 0; tries < 8; tries++) {
        name = pickName(rng, pool.f, pool.l);
        if (!real.has(name)) break;
      }
      real.add(name);
    }
    const leagues = NAT_LEAGUES[nat] ?? ["USHL"];
    const lg = rawRow?.lg || (leagues[Math.floor(rng.next() * rng.next() * leagues.length)] as string);
    const clubList = save.clubs[lg] ?? [];
    const club = rawRow?.club || (clubList.length ? (rng.pick(clubList) as string) : lg);
    const age = rng.next() < 0.82 ? 17 : 18;
    // The truth sits near the public view of his slot, with real spread: boards are wrong about people.
    const ovr = Math.round(clamp(nowAt(rk) + rng.normal() * 2.6 + (age === 18 ? 1.5 : 0), 40, 80));
    const a = shapeAttrs(pos, ovr, rng);
    const role = roleOf(pos, a, ovr);
    const p: HPlayer = {
      id: `d${year}-${rk}`,
      n: name,
      p: pos,
      sh: rng.next() < 0.63 ? "L" : "R",
      t: -1,
      st: "dp",
      j: "",
      bd: (year - 1 - age) * 10000 + (1 + Math.floor(rng.next() * 12)) * 100 + 1 + Math.floor(rng.next() * 27),
      age,
      ht: pos === "G" ? 73 + Math.floor(rng.next() * 5) : 69 + Math.floor(rng.next() * 8),
      wt: 165 + Math.floor(rng.next() * 45),
      nat: nat === "OTH" ? "" : nat,
      exp: 0,
      pro: 0,
      gpn: 0,
      dr: [year, 0, 0],
      ovr,
      pot: Math.round(clamp(ceilingAt(rk) + rng.normal() * 3.2, ovr + 2, 97)),
      a,
      td: tendFor(pos, role, a),
      role,
      h: "",
      lg,
      club,
      rk,
      kn: rk <= 32 ? 22 : rk <= 100 ? 10 : 4,
      ...(rawRow ? { real: 1 as const } : {}),
    };
    prospectTrait(save.seed, p, rk);
    p.dk = 0;
    p.ft = 0;
    made.push(p);
  }
  save.players.push(...made);
}

/** The class still on the board, by public rank. */
export const board = (save: HSave, year: number) => save.players.filter((p) => p.st === "dp" && p.dr?.[0] === year).sort((a, b) => (a.rk ?? 999) - (b.rk ?? 999));

/** Your scouts see more of the class as the season goes on; players on your watch list get more of their time. */
export function scoutWeek(save: HSave, year: number, watch: string[] = []) {
  for (const p of save.players) {
    if (p.st !== "dp" || p.dr?.[0] !== year) continue;
    p.kn = Math.min(100, (p.kn ?? 0) + (watch.includes(p.id) ? 5 : (p.rk ?? 300) <= 64 ? 1.6 : 0.8));
  }
}

// ---------------------------------------------------------------- the lottery and the order

/** Draw the lottery and set the order. Call when the regular season is over and the playoffs are decided. */
export function setDraftOrder(save: HSave, year: number): DraftState {
  const rows = standings(save);
  const finish = playoffFinish(save);
  const out = rows.filter((r) => (finish[r.t] ?? 0) === 0).sort((a, b) => compareRows(b, a));
  // Playoff teams pick by how far they went, then by record (the champion last).
  const inn = rows.filter((r) => (finish[r.t] ?? 0) > 0).sort((a, b) => (finish[a.t] as number) - (finish[b.t] as number) || compareRows(b, a));
  const lotteryTeams = out.map((r) => r.t);
  const rng = makeRng(mixSeed(save.seed, `lottery:${year}`));
  const recent = (save.lotto ?? []).filter(([s]) => s > year - 5);
  const order = [...lotteryTeams];
  const won: number[] = [];
  const moved: number[] = [];
  for (let draw = 0; draw < 2; draw++) {
    // Draw by the listed odds among teams that haven't already won this year (and aren't over the five-year limit).
    const pool = lotteryTeams.map((t, i) => ({ t, w: (LOTTERY_ODDS[i] ?? 0.5) * (won.includes(t) ? 0 : 1) * (recent.filter(([, x]) => x === t).length >= LOTTERY_WINS_IN_FIVE ? 0 : 1) }));
    const total = pool.reduce((s, x) => s + x.w, 0);
    if (total <= 0) break;
    let x = rng.next() * total;
    let winner = pool[0]?.t ?? -1;
    for (const c of pool) {
      x -= c.w;
      if (x < 0) {
        winner = c.t;
        break;
      }
    }
    const from = order.indexOf(winner);
    const to = Math.max(draw, from - LOTTERY_MAX_JUMP);
    order.splice(from, 1);
    order.splice(to, 0, winner);
    won.push(winner);
    moved.push(from - to);
    if (from - to > 0) (save.lotto ??= []).push([year, winner]);
  }
  const first = [...order, ...inn.map((r) => r.t)];
  const rest = [...lotteryTeams, ...inn.map((r) => r.t)];
  // Stamp every pick of this draft with its slot.
  for (const pk of save.picks) {
    if (pk.y !== year) continue;
    const ix = (pk.r === 1 ? first : rest).indexOf(pk.o);
    pk.n = (pk.r - 1) * first.length + ix + 1;
  }
  const state: DraftState = { year, first, rest, lottery: { won: [won[0] ?? -1, won[1] ?? -1], moved: [moved[0] ?? 0, moved[1] ?? 0] }, at: 0, log: [] };
  save.draft = state;
  return state;
}

export const draftOf = (save: HSave) => save.draft;
export const picksInOrder = (save: HSave, year: number): HPick[] => save.picks.filter((p) => p.y === year && p.n != null).sort((a, b) => (a.n as number) - (b.n as number));
/** The pick on the clock. */
export function onClock(save: HSave): HPick | undefined {
  const d = draftOf(save);
  if (!d || d.done) return undefined;
  return picksInOrder(save, d.year)[d.at];
}

/** How a team sees a prospect: its own read of his ceiling and how he is today, with its own blind spots. */
export function teamView(save: HSave, t: number, p: HPlayer): number {
  const read = potentialRead(save, p);
  const bias = ((hashId(`${save.seed}:${t}:${p.id}:view`) % 1000) / 1000 - 0.5) * (read.hi - read.lo) * 0.8;
  const pot = clamp(read.mid + bias, read.lo, read.hi);
  return pot * 0.72 + p.ovr * 0.28 - (p.p === "G" ? 2.5 : 0);
}

/** A computer team's pick: best player on its board, with need as a tiebreak. */
export function aiChoice(save: HSave, t: number, year: number, round: number): HPlayer | undefined {
  const pool = board(save, year);
  if (!pool.length) return undefined;
  const mine = save.players.filter((p) => p.t === t && p.age <= 24);
  const have = (f: (p: HPlayer) => boolean) => mine.filter(f).length;
  let best: HPlayer | undefined;
  let bestScore = -1;
  for (const p of pool.slice(0, 60 + round * 10)) {
    let score = teamView(save, t, p);
    // Need counts lightly, and only between players it grades about the same.
    const thin = p.p === "G" ? have((q) => q.p === "G") < 2 : p.p === "D" ? have((q) => q.p === "D") < 5 : have((q) => isF(q.p)) < 8;
    if (thin) score += 0.8;
    if (p.p === "G" && round === 1) score -= 3;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

/** Make the pick on the clock. Returns the player taken. */
export function makePick(save: HSave, id: string): HPlayer | null {
  const d = draftOf(save);
  const pk = onClock(save);
  if (!d || !pk) return null;
  const p = save.players.find((q) => q.id === id && q.st === "dp");
  if (!p) return null;
  p.t = pk.t;
  p.st = "out";
  p.dr = [d.year, pk.r, pk.n as number];
  p.rt = p.lg === "NCAA" ? d.year + 4 : d.year + rightsYears(p.age);
  d.log.push({ n: pk.n as number, t: pk.t, id: p.id });
  d.at++;
  if (pk.r === 1 || pk.t === save.team) pushNews(save, note(save, "draft", `The ${(save.teams[pk.t] as HTeam).nick} take ${p.n} (${p.p === "D" ? "D" : p.p === "G" ? "G" : p.p === "C" ? "C" : "W"}, ${p.club ?? ""}) with pick ${pk.n}.`, pk.t, p.id));
  const total = picksInOrder(save, d.year).length;
  if (d.at >= total) finishDraft(save);
  return p;
}

/** Let the computer teams pick until it's your turn (or the draft ends). `auto` picks for you too. */
export function simDraft(save: HSave, auto = false): void {
  const d = draftOf(save);
  if (!d) return;
  let guard = 0;
  while (!d.done && guard++ < DRAFT_ROUNDS * 34) {
    const pk = onClock(save);
    if (!pk) break;
    if (pk.t === save.team && !auto) break;
    const choice = aiChoice(save, pk.t, d.year, pk.r);
    if (!choice) {
      d.at++;
      continue;
    }
    makePick(save, choice.id);
  }
  if (!onClock(save) && !d.done) finishDraft(save);
}

function finishDraft(save: HSave) {
  const d = draftOf(save);
  if (!d || d.done) return;
  d.done = true;
  // Whoever wasn't taken is gone from the board; this year's picks are used up.
  save.players = save.players.filter((p) => !(p.st === "dp" && p.dr?.[0] === d.year));
  save.picks = save.picks.filter((p) => p.y !== d.year);
}

/** Add the picks for a draft three years out, one per round per team. */
export function addFuturePicks(save: HSave, year: number) {
  if (save.picks.some((p) => p.y === year)) return;
  for (let r = 1; r <= DRAFT_ROUNDS; r++) for (let o = 0; o < save.teams.length; o++) save.picks.push({ y: year, r, o, t: o });
}

/** Lottery standing for the screen: each team's seed, odds for the first pick, and where it can land. */
export function lotteryTable(rows: Row[], finish: number[]): { t: number; seed: number; odds: number }[] {
  const out = rows.filter((r) => (finish[r.t] ?? 0) === 0).sort((a, b) => compareRows(b, a));
  return out.map((r, i) => ({ t: r.t, seed: i + 1, odds: i < 11 ? (LOTTERY_ODDS[i] ?? 0) : 0 }));
}
