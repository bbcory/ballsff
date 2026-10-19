/** Pure math over real injury history: recovery ranges and similar cases. */
import { injuryByKey, type BodyRegion } from "./injury-library";

export interface Stint {
  sport: string;
  athleteId: string;
  name: string;
  position: string;
  teamCode: string;
  injuryKey: string | null;
  region: string | null;
  startedOn: string;
  returnedOn: string | null;
  worstLevel: string;
}

export interface Recovery {
  cases: number;
  medianWeeks: number;
  lowWeeks: number;
  highWeeks: number;
  playedThroughPct: number | null;
}

const DAY = 86_400_000;
function days(s: Stint) {
  if (!s.returnedOn) return null;
  const d = (Date.parse(s.returnedOn) - Date.parse(s.startedOn)) / DAY;
  return Number.isFinite(d) && d >= 0 ? d : null;
}

function pct(sorted: number[], p: number) {
  const i = (sorted.length - 1) * p;
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (i - lo);
}

const MIN_CASES = 3;

/** Null when fewer than three finished cases — no guessing. */
export function recoveryRange(stints: Stint[], injuryKey: string, position?: string): Recovery | null {
  const pool = stints.filter((s) => s.injuryKey === injuryKey);
  const atPos = position ? pool.filter((s) => s.position === position) : [];
  const use = atPos.filter((s) => days(s) !== null).length >= MIN_CASES ? atPos : pool;
  const durations = use.map(days).filter((d): d is number => d !== null).sort((a, b) => a - b);
  if (durations.length < MIN_CASES) return null;
  const wk = (d: number) => Math.round((d / 7) * 10) / 10;
  const done = use.filter((s) => s.returnedOn);
  return {
    cases: durations.length,
    medianWeeks: wk(pct(durations, 0.5)),
    lowWeeks: wk(pct(durations, 0.25)),
    highWeeks: wk(pct(durations, 0.75)),
    playedThroughPct: done.length ? Math.round((done.filter((s) => s.worstLevel !== "out").length / done.length) * 100) : null,
  };
}

export interface SimilarCase {
  stint: Stint;
  match: number;
  weeksMissed: number | null;
  playedThrough: boolean | null;
  outcome: string;
}

export function similarCases(
  stints: Stint[],
  target: { athleteId: string; injuryKey: string | null; region: BodyRegion | null; position: string },
  limit = 5,
): SimilarCase[] {
  const related = new Set(injuryByKey(target.injuryKey)?.related ?? []);
  const scored: SimilarCase[] = [];
  for (const s of stints) {
    if (s.athleteId === target.athleteId) continue;
    let match = 0;
    if (target.injuryKey && s.injuryKey === target.injuryKey) match += 3;
    else if (s.injuryKey && related.has(s.injuryKey)) match += 2;
    else if (target.region && s.region === target.region) match += 1;
    else continue;
    if (s.position && s.position === target.position) match += 2;
    const d = days(s);
    scored.push({
      stint: s,
      match,
      weeksMissed: d === null ? null : Math.round((d / 7) * 10) / 10,
      playedThrough: s.returnedOn ? s.worstLevel !== "out" : null,
      outcome: outcomeFor(s, stints),
    });
  }
  return scored
    .sort((a, b) => b.match - a.match || b.stint.startedOn.localeCompare(a.stint.startedOn))
    .slice(0, limit);
}

/** Reinjury = same player, same body region, again within 60 days of returning. */
export function outcomeFor(s: Stint, all: Stint[]) {
  if (!s.returnedOn) return "Still on the report";
  const back = Date.parse(s.returnedOn);
  const again = all.some(
    (o) => o.athleteId === s.athleteId && o.sport === s.sport && o.region === s.region && o.startedOn > s.startedOn &&
      Date.parse(o.startedOn) - back <= 60 * DAY,
  );
  return again ? "Reinjured soon after returning" : "Returned to action";
}
