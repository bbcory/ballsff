/**
 * Quiet lineup edits (site admin): after a hidden after-lock lineup change, the matchup's
 * win-chance timeline is rewritten so it reads as if the new lineup had been set all week.
 * Without this, the "what moved it" list would say "X moved into Team's lineup" and the line
 * would jump at the moment of the edit.
 *
 * For every earlier reading of the edited team's matchup:
 * - the players taken out drop off that side's lineup and the players put in join it
 *   (with their current projection and points, the only values we have for them);
 * - that side's projected total and points move by the same amounts;
 * - the win chance is re-read on the same curve the reading used (its spread is worked back
 *   out from the stored chance and margin), so the line shifts smoothly instead of jumping.
 */
import { normalCdf } from "./win-probability";

export type HistoryMark = [string, string, number, number, string];

export interface HistoryRow {
  id: string;
  home_team_id: string;
  away_team_id: string;
  home_win_pct: number;
  home_actual: number;
  away_actual: number;
  home_projected: number;
  away_projected: number;
  lineup: { h: HistoryMark[]; a: HistoryMark[] } | null;
}

export type HistoryPatch = Pick<HistoryRow, "id" | "home_win_pct" | "home_actual" | "away_actual" | "home_projected" | "away_projected" | "lineup">;

/** Inverse of the standard normal CDF (Acklam's approximation), for p in (0, 1). */
function normalInv(p: number) {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const lo = 0.02425;
  if (p < lo) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0]! * q + c[1]!) * q + c[2]!) * q + c[3]!) * q + c[4]!) * q + c[5]!) / ((((d[0]! * q + d[1]!) * q + d[2]!) * q + d[3]!) * q + 1);
  }
  if (p > 1 - lo) {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    return -(((((c[0]! * q + c[1]!) * q + c[2]!) * q + c[3]!) * q + c[4]!) * q + c[5]!) / ((((d[0]! * q + d[1]!) * q + d[2]!) * q + d[3]!) * q + 1);
  }
  const q = p - 0.5;
  const r = q * q;
  return ((((((a[0]! * r + a[1]!) * r + a[2]!) * r + a[3]!) * r + a[4]!) * r + a[5]!) * q) / (((((b[0]! * r + b[1]!) * r + b[2]!) * r + b[3]!) * r + b[4]!) * r + 1);
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** The spread a reading used, worked back out of its chance and margin; null when it can't be told. */
export function spreadOf(pct: number, margin: number): number | null {
  if (pct <= 2 || pct >= 98 || pct === 50 || Math.abs(margin) < 1) return null;
  const z = normalInv(pct / 100);
  if (!Number.isFinite(z) || Math.abs(z) < 0.03) return null;
  const sd = margin / z;
  return sd > 0 && Number.isFinite(sd) ? sd : null;
}

/**
 * Rewrite a matchup's earlier readings for a quiet edit to `teamId`.
 * `removed` = starters taken out; `added` = the marks of starters put in (current values).
 * Returns only the rows that change.
 */
export function rewriteForQuietEdit(rows: HistoryRow[], teamId: string, removed: string[], added: HistoryMark[], fallbackSpread = 25): HistoryPatch[] {
  const gone = new Set(removed);
  const addIds = new Set(added.map((m) => m[0]));
  // Spreads we can read off the readings themselves, used to fill readings we can't.
  const spreads = rows.map((r) => spreadOf(Number(r.home_win_pct), Number(r.home_projected) - Number(r.away_projected)));
  const nearest = (i: number) => {
    for (let k = 1; k < rows.length; k++) {
      const s = spreads[i - k] ?? spreads[i + k];
      if (s != null) return s;
    }
    return fallbackSpread;
  };

  const out: HistoryPatch[] = [];
  rows.forEach((r, i) => {
    const home = r.home_team_id === teamId;
    if (!home && r.away_team_id !== teamId) return;
    const side = r.lineup ? (home ? r.lineup.h : r.lineup.a) : null;
    let dProj = 0;
    let dPts = 0;
    let nextSide: HistoryMark[] | null = null;
    if (side) {
      const kept: HistoryMark[] = [];
      for (const m of side) {
        if (gone.has(m[0])) { dProj -= m[2]; dPts -= m[3]; } else kept.push(m);
      }
      const have = new Set(kept.map((m) => m[0]));
      for (const m of added) {
        if (have.has(m[0])) continue;
        kept.push(m);
        dProj += m[2];
        dPts += m[3];
      }
      nextSide = kept;
    } else {
      // No stored lineup on this reading: nothing to swap and nothing to measure by.
      return;
    }
    const changedLineup = nextSide.length !== side.length || nextSide.some((m) => !side.some((x) => x[0] === m[0])) || [...addIds].some((id) => !side.some((x) => x[0] === id));
    if (!changedLineup && Math.abs(dProj) < 0.05 && Math.abs(dPts) < 0.05) return;

    const hp = Number(r.home_projected) + (home ? dProj : 0);
    const ap = Number(r.away_projected) + (home ? 0 : dProj);
    const ha = Number(r.home_actual) + (home ? dPts : 0);
    const aa = Number(r.away_actual) + (home ? 0 : dPts);
    const oldPct = Number(r.home_win_pct);
    let pct = oldPct;
    // A decided reading (0/50/100 with nothing left) follows the points; otherwise re-read the curve.
    if (oldPct === 0 || oldPct === 100) {
      pct = ha > aa ? 100 : ha < aa ? 0 : 50;
    } else {
      const sd = spreads[i] ?? nearest(i);
      pct = Math.min(99, Math.max(1, Math.round(normalCdf(r1(hp - ap) / sd) * 100)));
    }
    out.push({
      id: r.id,
      home_win_pct: pct,
      home_projected: r1(hp),
      away_projected: r1(ap),
      home_actual: r1(ha),
      away_actual: r1(aa),
      lineup: home ? { h: nextSide, a: r.lineup!.a } : { h: r.lineup!.h, a: nextSide },
    });
  });
  return out;
}
