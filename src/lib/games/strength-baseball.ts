/**
 * Baseball team strength (MLB). Hitters are worth runs above the league that
 * season per plate appearance (linear weights: walks, singles, extra bases,
 * homers; steals and caught stealing); pitchers are worth runs saved per out
 * against the league, half from runs they actually allowed and half from what
 * their strikeouts, walks and homers say they should have (FIP). A team's
 * features are runs per game from its hitters, base runners, rotation and
 * bullpen; their weights are fitted offline on every real team-season.
 */
import { row, rowStat, teamSeason, type PackIndex, type PackRow, type StrengthModel } from "./pack";
import { clamp, marginFrom } from "./math";

export const BASEBALL_FEATURES = ["onbase", "power", "speed", "rotation", "bullpen"] as const;
const DIMS = BASEBALL_FEATURES.length;

/** Position bits in the row's "pos" column. */
export const BASE_POS: Record<string, number> = { C: 1, "1B": 2, "2B": 4, "3B": 8, SS: 16, OF: 32, DH: 64, SP: 128, RP: 256 };

/** Per-game volume of one drafted slot: plate appearances for a hitter, outs for a pitcher. */
export const BASE_VOLUME = { pa: 4.2, teamPa: 38, spOuts: 3.4, rpOuts: 1.3, rotationOuts: 16.7, bullpenOuts: 10.3 };

/** wOBA-style weights; dividing by the scale turns them into runs. */
const W = { bb: 0.69, hbp: 0.72, single: 0.89, double: 1.27, triple: 1.62, hr: 2.1, scale: 1.2 };

const singles = (r: PackRow) => rowStat(r, "h") - rowStat(r, "d") - rowStat(r, "t") - rowStat(r, "hr");
const onbaseLw = (r: PackRow) => W.bb * (rowStat(r, "bb") - rowStat(r, "ibb")) + W.hbp * rowStat(r, "hbp") + W.single * singles(r);
const powerLw = (r: PackRow) => W.double * rowStat(r, "d") + W.triple * rowStat(r, "t") + W.hr * rowStat(r, "hr");
const runLw = (r: PackRow) => 0.2 * rowStat(r, "sb") - 0.4 * rowStat(r, "cs");
const fipRaw = (r: PackRow) => 13 * rowStat(r, "phr") + 3 * (rowStat(r, "pbb") + rowStat(r, "phbp")) - 2 * rowStat(r, "pso");

export function isStarter(r: PackRow): boolean {
  return rowStat(r, "gs") >= 0.5 * Math.max(1, rowStat(r, "pg"));
}

export function isPitcherRow(r: PackRow): boolean {
  return rowStat(r, "ipo") > 0 && rowStat(r, "ipo") >= 3 * rowStat(r, "pa");
}

interface SeasonNorms {
  ob: number;
  pw: number;
  run: number;
  /** League runs per out and the FIP constant (per out). */
  raOut: number;
  fipC: number;
}

interface BaseballNorms {
  season: Map<number, SeasonNorms>;
  /** Per row: [onbase, power, speed] runs per PA above league (shrunk). */
  bat: number[][];
  /** Per row: runs saved per out above league (shrunk). */
  pit: number[];
  avail: number[];
}

const cache = new WeakMap<PackIndex, BaseballNorms>();

export function baseballNorms(index: PackIndex): BaseballNorms {
  const hit = cache.get(index);
  if (hit) return hit;
  const season = new Map<number, SeasonNorms>();
  for (const s of index.seasons) {
    const rows = (index.tsBySeason.get(s) ?? []).flatMap((t) => (index.byTeamSeason[t] ?? []).map((i) => row(index, i)));
    let pa = 0;
    let ob = 0;
    let pw = 0;
    let run = 0;
    let outs = 0;
    let runs = 0;
    let fip = 0;
    for (const r of rows) {
      pa += rowStat(r, "pa");
      ob += onbaseLw(r);
      pw += powerLw(r);
      run += runLw(r);
      outs += rowStat(r, "ipo");
      runs += rowStat(r, "pr");
      fip += fipRaw(r);
    }
    const raOut = outs > 0 ? runs / outs : 0.17;
    // FIP per out = fipRaw / IP / 9 per out… kept per out: fipRaw / outs × 3 / 27 × 9 = fipRaw / outs; the constant lines it up with runs per out.
    const fipC = outs > 0 ? raOut - fip / outs / 9 : 0;
    season.set(s, { ob: pa > 0 ? ob / pa : 0.2, pw: pa > 0 ? pw / pa : 0.1, run: pa > 0 ? run / pa : 0, raOut, fipC });
  }
  const bat: number[][] = [];
  const pit: number[] = [];
  const avail: number[] = [];
  for (const r of index.rows) {
    const t = teamSeason(index, r.ts);
    const ns = season.get(t.s) ?? { ob: 0.2, pw: 0.1, run: 0, raOut: 0.17, fipC: 0 };
    const pa = rowStat(r, "pa");
    const shrinkPa = 200;
    const sh = (v: number, prior: number) => (pa > 0 ? (v * pa + prior * shrinkPa) / (pa + shrinkPa) : prior);
    bat.push([
      sh(pa > 0 ? (onbaseLw(r) / pa - ns.ob) / W.scale : 0, -0.012),
      sh(pa > 0 ? (powerLw(r) / pa - ns.pw) / W.scale : 0, -0.01),
      sh(pa > 0 ? runLw(r) / pa - ns.run : 0, 0),
    ]);
    const outs = rowStat(r, "ipo");
    const ra = outs > 0 ? rowStat(r, "pr") / outs : ns.raOut;
    const fipOut = outs > 0 ? fipRaw(r) / outs / 9 + ns.fipC : ns.raOut;
    const saved = ns.raOut - (0.5 * ra + 0.5 * fipOut);
    pit.push(outs > 0 ? (saved * outs + -0.012 * 150) / (outs + 150) : -0.012);
    const g = Math.max(1, t.g);
    if (isPitcherRow(r)) avail.push(isStarter(r) ? clamp(rowStat(r, "gs") / (g / 5), 0.3, 1) : clamp(rowStat(r, "pg") / (g * 0.42), 0.3, 1));
    else avail.push(clamp(pa / (BASE_VOLUME.pa * g), 0.3, 1));
  }
  const out = { season, bat, pit, avail };
  cache.set(index, out);
  return out;
}

/** Real team-season features: runs per game from every hitter's PAs and every pitcher's outs. */
export function baseballTeamFeatures(index: PackIndex, tsIdx: number): number[] {
  const n = baseballNorms(index);
  const g = Math.max(1, teamSeason(index, tsIdx).g);
  const x = new Array<number>(DIMS).fill(0);
  for (const ri of index.byTeamSeason[tsIdx] ?? []) {
    const r = row(index, ri);
    const pa = rowStat(r, "pa");
    const b = n.bat[ri] ?? [0, 0, 0];
    x[0] = (x[0] ?? 0) + ((b[0] ?? 0) * pa) / g;
    x[1] = (x[1] ?? 0) + ((b[1] ?? 0) * pa) / g;
    x[2] = (x[2] ?? 0) + ((b[2] ?? 0) * pa) / g;
    const outs = rowStat(r, "ipo");
    if (outs > 0) {
      const k = isStarter(r) ? 3 : 4;
      x[k] = (x[k] ?? 0) + ((n.pit[ri] ?? 0) * outs) / g;
    }
  }
  return x;
}

export function baseballAvailability(index: PackIndex, rowIdx: number): number {
  return baseballNorms(index).avail[rowIdx] ?? 1;
}

export type BaseballRole = "bat" | "sp" | "rp";

export function roleOfSlot(slot: string): BaseballRole {
  return slot.startsWith("SP") ? "sp" : slot.startsWith("RP") ? "rp" : "bat";
}

/**
 * Drafted roster features. Each hitter gets a lineup spot's plate appearances,
 * each starter a fifth of the rotation's outs, the closer his share of the
 * bullpen; whatever is left goes to replacement level.
 */
export function baseballRosterFeatures(index: PackIndex, model: StrengthModel, roster: ReadonlyArray<{ slot: string; row: number }>, present: readonly number[]): number[] {
  const n = baseballNorms(index);
  const repl = model.replacement;
  const bat = repl["bat"] ?? [-0.012, -0.01, 0, 0, 0];
  const sp = repl["sp"]?.[3] ?? -0.015;
  const rp = repl["rp"]?.[4] ?? -0.015;
  const x = new Array<number>(DIMS).fill(0);
  let pa = 0;
  let spOuts = 0;
  let rpOuts = 0;
  roster.forEach((d, i) => {
    const a = present[i] ?? 1;
    const role = roleOfSlot(d.slot);
    if (role === "bat") {
      const v = BASE_VOLUME.pa * a;
      pa += v;
      const b = n.bat[d.row] ?? [0, 0, 0];
      for (let k = 0; k < 3; k++) x[k] = (x[k] ?? 0) + v * (b[k] ?? 0);
    } else if (role === "sp") {
      const v = BASE_VOLUME.spOuts * a;
      spOuts += v;
      x[3] = (x[3] ?? 0) + v * (n.pit[d.row] ?? 0);
    } else {
      const v = BASE_VOLUME.rpOuts * a;
      rpOuts += v;
      x[4] = (x[4] ?? 0) + v * (n.pit[d.row] ?? 0);
    }
  });
  const restPa = Math.max(0, BASE_VOLUME.teamPa - pa);
  for (let k = 0; k < 3; k++) x[k] = (x[k] ?? 0) + restPa * (bat[k] ?? 0);
  x[3] = (x[3] ?? 0) + Math.max(0, BASE_VOLUME.rotationOuts - spOuts) * sp;
  x[4] = (x[4] ?? 0) + Math.max(0, BASE_VOLUME.bullpenOuts - rpOuts) * rp;
  return x;
}

/** Natural slot for a row: a pitcher's role, else a hitter. */
export function naturalSlot(index: PackIndex, rowIdx: number): string {
  const r = row(index, rowIdx);
  if (!isPitcherRow(r)) return "C";
  return isStarter(r) ? "SP1" : "RP";
}

export function baseballPlayerValue(index: PackIndex, rowIdx: number, healthy: boolean, slot?: string): number {
  const model = index.pack.model;
  const s = slot ?? naturalSlot(index, rowIdx);
  const empty = marginFrom(model, baseballRosterFeatures(index, model, [], []));
  const one = marginFrom(model, baseballRosterFeatures(index, model, [{ slot: s, row: rowIdx }], [healthy ? 1 : baseballAvailability(index, rowIdx)]));
  return one - empty;
}

function quantile(values: number[], q: number): number {
  const s = [...values].sort((a, b) => a - b);
  if (!s.length) return 0;
  const pos = (s.length - 1) * q;
  const i = Math.floor(pos);
  return (s[i] ?? 0) + ((s[Math.min(s.length - 1, i + 1)] ?? 0) - (s[i] ?? 0)) * (pos - i);
}

/**
 * Fill-in levels (per PA / per out). One lineup spot goes to a solid depth bat
 * (30th percentile of regulars); the rest of the staff (three more starters and
 * most of the bullpen) is a typical staff, the median of regulars.
 */
export function baseballReplacement(index: PackIndex): Record<string, number[]> {
  const n = baseballNorms(index);
  const done = index.rows.filter((r) => teamSeason(index, r.ts).s !== index.live);
  const hitters = done.filter((r) => rowStat(r, "pa") >= 300);
  const sps = done.filter((r) => isStarter(r) && rowStat(r, "ipo") >= 300);
  const rps = done.filter((r) => !isStarter(r) && rowStat(r, "ipo") >= 120 && isPitcherRow(r));
  const r4 = (v: number) => Math.round(v * 100000) / 100000;
  const bat = [0, 1, 2].map((k) => r4(quantile(hitters.map((r) => n.bat[r.i]?.[k] ?? 0), 0.3)));
  const sp = new Array<number>(DIMS).fill(0);
  sp[3] = r4(quantile(sps.map((r) => n.pit[r.i] ?? 0), 0.5));
  const rp = new Array<number>(DIMS).fill(0);
  rp[4] = r4(quantile(rps.map((r) => n.pit[r.i] ?? 0), 0.5));
  return { bat: [...bat, 0, 0], sp, rp };
}
