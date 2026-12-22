/**
 * Rebuild NHL — next season's schedule. Pure, seeded.
 * 84 games: four against each division rival, three against the other division in the
 * conference, two against everyone in the other conference. Spread over the season's days with
 * no team playing three days running, and nothing during the All-Star break.
 */
import { makeRng, mixSeed } from "../../games/rng";
import { DEADLINE_BEFORE_END, SEASON_DAYS, seasonStartDate } from "./rules";
import type { HGame, HTeam } from "./types";

export interface SeasonDates {
  start: string;
  end: number;
  deadline: number;
  allStar: [number, number];
}
export function datesFor(season: number): SeasonDates {
  const start = seasonStartDate(season);
  const end = SEASON_DAYS - 1;
  // The break falls on the first weekend of February.
  const first = Date.parse(start + "T00:00:00Z");
  let d = Math.round((Date.UTC(season, 1, 1) - first) / 86400000);
  while (new Date(first + d * 86400000).getUTCDay() !== 5) d++;
  return { start, end, deadline: end - DEADLINE_BEFORE_END, allStar: [d, d + 1] };
}

export function buildSchedule(teams: HTeam[], season: number, seed: number): HGame[] {
  const rng = makeRng(mixSeed(seed, `sched:${season}`));
  const dates = datesFor(season);
  const pairs: [number, number][] = [];
  // Place within the division, so the odd third game against the other division splits evenly: 42 home, 42 away.
  const seat = teams.map((t, i) => teams.slice(0, i).filter((x) => x.div === t.div).length);
  for (let i = 0; i < teams.length; i++)
    for (let j = i + 1; j < teams.length; j++) {
      const a = teams[i] as HTeam;
      const b = teams[j] as HTeam;
      const flip = ((seat[i] as number) + (seat[j] as number) + season) % 2 === 0;
      if (a.div === b.div) pairs.push([i, j], [i, j], [j, i], [j, i]);
      else if (a.conf === b.conf) pairs.push([i, j], [j, i], flip ? [i, j] : [j, i]);
      else pairs.push([i, j], [j, i]);
    }
  const games = rng.shuffle(pairs);
  const left = teams.map(() => 0);
  for (const [h, a] of games) {
    left[h] = (left[h] as number) + 1;
    left[a] = (left[a] as number) + 1;
  }
  const last = teams.map(() => -9);
  const prev = teams.map(() => -9);
  const out: HGame[] = [];
  const start = Date.parse(dates.start + "T00:00:00Z");
  let pool = games;
  let n = 0;
  for (let day = 0; day <= dates.end + 14 && pool.length; day++) {
    if (day >= dates.allStar[0] - 1 && day <= dates.allStar[1] + 1) continue;
    const dow = new Date(start + day * 86400000).getUTCDay();
    const daysLeft = Math.max(1, dates.end - day + 1 - (day < dates.allStar[0] ? 4 : 0));
    const weight = dow === 6 ? 1.6 : dow === 2 || dow === 4 ? 1.35 : dow === 1 || dow === 3 ? 0.6 : 0.95;
    const target = day >= dates.end ? 16 : Math.min(16, Math.max(1, Math.round((pool.length / daysLeft) * weight)));
    const busy = new Set<number>();
    // Teams furthest behind their pace go first.
    const order = [...pool].sort((x, y) => Math.max(left[y[0]] as number, left[y[1]] as number) - Math.max(left[x[0]] as number, left[x[1]] as number));
    const today: [number, number][] = [];
    for (const g of order) {
      if (today.length >= target) break;
      const [h, a] = g;
      if (busy.has(h) || busy.has(a)) continue;
      const tired = (t: number) => last[t] === day - 1 && prev[t] === day - 2;
      if (tired(h) || tired(a)) continue;
      today.push(g);
      busy.add(h);
      busy.add(a);
    }
    const done = new Set(today);
    pool = pool.filter((g) => !done.has(g));
    for (const [h, a] of today) {
      out.push({ id: `${season}-${String(++n).padStart(4, "0")}`, d: Math.min(day, dates.end), h, a });
      for (const t of [h, a]) {
        prev[t] = last[t] as number;
        last[t] = day;
        left[t] = (left[t] as number) - 1;
      }
    }
  }
  return out.sort((x, y) => x.d - y.d || x.id.localeCompare(y.id));
}
