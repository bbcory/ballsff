/**
 * Dynasty five-year forecast (pure, client-safe; tested in tests/dynasty-forecast.test.ts).
 *
 * For every team in a league it projects the roster season by season: each
 * player's dynasty value moves along his position's age curve, draft picks turn
 * into players the year their class arrives, the best lineup is rebuilt for
 * every season and ranked against the other eleven teams doing the same.
 * Around that projected line sits a best case (young players and picks hit)
 * and a worst case (veterans fall faster, picks miss).
 *
 * It is a projection from today's values and ages, not a prediction of trades,
 * injuries or rookies nobody has drafted yet. Seasons three and later are
 * marked as rough for that reason. The write-ups only state facts computed here.
 */
import { ageCurve } from "./dynasty-rank";
import { nflSlotAccepts, nflSlotBreadth } from "./nfl-slots";
import type { OutlookPick, OutlookPlayer } from "./dynasty-outlook";

export const FORECAST_YEARS = 6; // this season + the next five
const ROOMS = ["QB", "RB", "WR", "TE"] as const;
export type Room = (typeof ROOMS)[number];
const NON_STARTER = new Set(["BN", "IR", "TAXI", "IL"]);
const SELL_AGE: Record<string, number> = { QB: 32, RB: 26, WR: 28, TE: 29 };
const DEPTH = 6;
const DEPTH_WEIGHT = 0.35;
const r0 = (n: number) => Math.round(n);

export type Case = "base" | "best" | "worst";

/** A player's value `years` seasons out. Best case lets young players grow fully; worst case speeds up decline. */
export function valueAt(value: number, position: string, age: number | null, years: number, mode: Case = "base"): number {
  if (!value || years <= 0) return value;
  const key = ROOMS.includes(position as Room) ? position : "WR";
  const a = age && age > 15 ? age : 25;
  const now = Math.max(0.05, ageCurve(key, a));
  const then = ageCurve(key, a + years);
  let ratio: number;
  if (then >= now) {
    // Today's value already prices in some growth: half of the climb counts, all of it in the best case, none in the worst.
    const climb = then / now - 1;
    ratio = 1 + climb * (mode === "best" ? 1 : mode === "worst" ? 0 : 0.5);
    if (mode === "best" && a <= 24) ratio *= 1 + Math.min(0.15, 0.05 * years);
    if (mode === "worst" && a <= 24) ratio *= 1 - Math.min(0.2, 0.06 * years);
  } else {
    ratio = then / now;
    if (mode === "best") ratio = ratio + (1 - ratio) * 0.3;
    if (mode === "worst") ratio = ratio * (1 - Math.min(0.3, 0.1 * years));
  }
  return r0(value * Math.max(0, ratio));
}

/** What a pick is worth as a player once its class arrives (rookies need a year to settle). */
function pickAt(pick: OutlookPick, season: number, mode: Case): number {
  const since = season - pick.season;
  if (since < 0) return 0;
  const settle = since === 0 ? 0.8 : since === 1 ? 0.95 : 1;
  const luck = mode === "best" ? 1.25 : mode === "worst" ? 0.5 : 1;
  return r0(pick.value * settle * luck);
}

interface Asset {
  id: string;
  name: string;
  position: string;
  age: number | null;
  value: number;
  today: number;
  pick: boolean;
}

/** Best lineup for one season. Picks that have arrived take the weakest non-QB starting spot they beat. */
function lineupFor(players: Asset[], picks: Asset[], slots: { slot: string; count: number }[]): { starters: Asset[]; bench: Asset[] } {
  const open = slots.filter((s) => !NON_STARTER.has(s.slot)).flatMap((s) => Array.from({ length: s.count }, () => s.slot)).sort((a, b) => nflSlotBreadth(a) - nflSlotBreadth(b));
  const pool = [...players].sort((a, b) => b.value - a.value);
  const used = new Set<string>();
  const starters: Asset[] = [];
  for (const slot of open) {
    const p = pool.find((x) => !used.has(x.id) && nflSlotAccepts(slot, x.position));
    if (p) { used.add(p.id); starters.push(p); }
  }
  const bench = pool.filter((p) => !used.has(p.id));
  for (const pk of [...picks].sort((a, b) => b.value - a.value)) {
    let worst = -1;
    for (let i = 0; i < starters.length; i++) {
      const s = starters[i]!;
      if (s.position === "QB" || s.position === "K" || s.position === "DEF") continue;
      if (worst === -1 || s.value < starters[worst]!.value) worst = i;
    }
    if (worst >= 0 && pk.value > starters[worst]!.value) {
      const out = starters[worst]!;
      starters[worst] = { ...pk, position: out.position };
      bench.push(out);
    } else {
      bench.push({ ...pk, position: "PICK" });
    }
  }
  bench.sort((a, b) => b.value - a.value);
  return { starters, bench };
}

export interface ForecastInputTeam {
  id: string;
  name: string;
  players: OutlookPlayer[];
  picks: OutlookPick[];
}

export type Tier = "favorite" | "contender" | "playoff" | "bubble" | "rebuilding";
export const TIER_LABEL: Record<Tier, string> = { favorite: "Title favorite", contender: "Contender", playoff: "Playoff team", bubble: "On the bubble", rebuilding: "Rebuilding" };

export function tierFor(rank: number, n: number): Tier {
  if (rank <= Math.max(1, Math.round(n / 6))) return "favorite";
  if (rank <= Math.ceil(n / 3)) return "contender";
  if (rank <= Math.ceil(n / 2)) return "playoff";
  if (rank <= n - Math.floor(n / 3)) return "bubble";
  return "rebuilding";
}

export interface ForecastMover { id: string; name: string; position: string; age: number | null; value: number; before: number; pct: number }

export interface ForecastYear {
  season: number;
  /** 0 = this season. */
  offset: number;
  confidence: "now" | "good" | "fair" | "rough";
  strength: number;
  /** Strength as a share of the league average that season (100 = average). */
  index: number;
  rank: number;
  bestRank: number;
  worstRank: number;
  tier: Tier;
  rooms: Array<{ room: Room; rank: number; value: number; starters: Array<{ name: string; age: number | null; value: number }> }>;
  depthRank: number;
  avgStarterAge: number | null;
  starters: Array<{ id: string; name: string; position: string; age: number | null; value: number; pick: boolean }>;
  risers: ForecastMover[];
  fallers: ForecastMover[];
  /** Picks whose class arrives this season. */
  arrivals: Array<{ round: number; value: number; starts: boolean }>;
  headline: string;
  notes: string[];
  action: string;
}

export interface TeamForecast {
  teamId: string;
  name: string;
  years: ForecastYear[];
  peak: { season: number; rank: number };
  /** Seasons projected in the top third. */
  window: number[];
  summary: string;
  /** Rooms that sit in the bottom third for two or more seasons. */
  weakPoints: Array<{ room: Room; from: number; seasons: number; worstRank: number }>;
  /** The assets that carry the team, with their projected value each season. */
  core: Array<{ id: string; name: string; position: string; age: number | null; pick: boolean; values: number[] }>;
  picksBySeason: Array<{ season: number; firsts: number; total: number }>;
}

export interface LeagueForecast {
  seasons: number[];
  teams: TeamForecast[];
}

const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
const last = (name: string) => { const parts = name.trim().split(/\s+/); return parts.length > 1 ? parts.slice(1).join(" ") : name; };
const pctTxt = (p: number) => `${Math.abs(Math.round(p * 100))}%`;
function hash(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const pick = <T,>(seed: string, list: readonly T[]): T => list[hash(seed) % list.length]!;
const list = (xs: string[]) => {
  // Two identical picks read better as "both 2027 1st-round picks".
  if (xs.length === 2 && xs[0] === xs[1] && /pick$/.test(xs[0]!)) return `both ${xs[0]!.replace(/^the /, "")}s`;
  return xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
};

interface Snap {
  starters: Asset[];
  bench: Asset[];
  strength: number;
  rooms: Record<Room, number>;
  depth: number;
}

function snapshot(team: ForecastInputTeam, slots: { slot: string; count: number }[], base: number, offset: number, mode: Case, firstClass: number): Snap {
  const season = base + offset;
  const players: Asset[] = team.players.filter((p) => p.value > 0).map((p) => ({ id: p.id, name: p.name, position: p.position, age: p.age == null ? null : p.age + offset, value: valueAt(p.value, p.position, p.age, offset, mode), today: p.value, pick: false }));
  const picks: Asset[] = team.picks.filter((pk) => pk.season <= season && pk.season >= firstClass).map((pk, i) => ({ id: `pk:${pk.season}:${pk.round}:${i}`, name: `${pk.season} ${ord(pk.round)}-round pick`, position: "PICK", age: 22 + (season - pk.season), value: pickAt(pk, season, mode), today: pk.value, pick: true }));
  const { starters, bench } = lineupFor(players, picks, slots);
  const depth = bench.slice(0, DEPTH).reduce((n, p) => n + p.value, 0);
  const rooms: Record<Room, number> = { QB: 0, RB: 0, WR: 0, TE: 0 };
  for (const s of starters) if (s.position in rooms) rooms[s.position as Room] += s.value;
  return { starters, bench, strength: r0(starters.reduce((n, p) => n + p.value, 0) + depth * DEPTH_WEIGHT), rooms, depth: r0(depth) };
}

const rankOf = (mine: number, all: number[]) => 1 + all.filter((v) => v > mine).length;

/**
 * Forecast every team in the league. `baseSeason` is the season being played
 * (or about to be played); picks are labelled by the class they belong to.
 * `firstClass` is the next rookie class to arrive: baseSeason + 1 while a season
 * runs, baseSeason itself in the offseason before the rookie draft.
 */
export function leagueForecast(teams: ForecastInputTeam[], slots: { slot: string; count: number }[], baseSeason: number, years = FORECAST_YEARS, firstClass = baseSeason + 1): LeagueForecast {
  const n = teams.length;
  const offsets = Array.from({ length: years }, (_, i) => i);
  const base = teams.map((t) => offsets.map((o) => snapshot(t, slots, baseSeason, o, "base", firstClass)));
  const third = Math.ceil(n / 3);
  const bottomFrom = n - Math.floor(n / 3) + 1;
  const out: TeamForecast[] = teams.map((team, ti) => {
    const mine = base[ti]!;
    const ranks = offsets.map((o) => rankOf(mine[o]!.strength, base.map((b) => b[o]!.strength)));
    const peakAt = ranks.reduce((best, r, i) => (r < ranks[best]! ? i : best), 0);
    const yearsOut: ForecastYear[] = offsets.map((o) => {
      const s = mine[o]!;
      const others = base.map((b) => b[o]!);
      const league = others.map((x) => x.strength);
      const avg = league.reduce((a, b) => a + b, 0) / Math.max(1, n);
      const rank = ranks[o]!;
      const others2 = league.filter((_, i) => i !== ti);
      const bestRank = o === 0 ? rank : rankOf(snapshot(team, slots, baseSeason, o, "best", firstClass).strength, others2);
      const worstRank = o === 0 ? rank : rankOf(snapshot(team, slots, baseSeason, o, "worst", firstClass).strength, others2);
      const rooms = ROOMS.map((room) => ({
        room,
        rank: rankOf(s.rooms[room], others.map((x) => x.rooms[room])),
        value: r0(s.rooms[room]),
        starters: s.starters.filter((p) => p.position === room).map((p) => ({ name: p.name, age: p.age, value: p.value })),
      }));
      const prev = o > 0 ? mine[o - 1]! : null;
      const prevVal = new Map((prev ? [...prev.starters, ...prev.bench] : []).map((p) => [p.id, p.value]));
      const movers: ForecastMover[] = prev
        ? [...s.starters, ...s.bench.slice(0, DEPTH)].filter((p) => !p.pick && prevVal.has(p.id) && (prevVal.get(p.id) ?? 0) >= 1200).map((p) => {
            const before = prevVal.get(p.id) ?? 0;
            return { id: p.id, name: p.name, position: p.position, age: p.age, value: p.value, before, pct: before ? p.value / before - 1 : 0 };
          })
        : [];
      const aged = s.starters.filter((p) => p.age != null && !p.pick);
      return {
        season: baseSeason + o,
        offset: o,
        confidence: o === 0 ? "now" : o === 1 ? "good" : o === 2 ? "fair" : "rough",
        strength: s.strength,
        index: avg ? Math.round((s.strength / avg) * 100) : 100,
        rank,
        bestRank: Math.min(bestRank, rank),
        worstRank: Math.max(worstRank, rank),
        tier: tierFor(rank, n),
        rooms,
        depthRank: rankOf(s.depth, others.map((x) => x.depth)),
        avgStarterAge: aged.length ? Math.round((aged.reduce((a, p) => a + (p.age ?? 0), 0) / aged.length) * 10) / 10 : null,
        starters: s.starters.map((p) => ({ id: p.id, name: p.name, position: p.position, age: p.age, value: p.value, pick: p.pick })),
        risers: movers.filter((m) => m.pct >= 0.04).sort((a, b) => b.value - b.before - (a.value - a.before)).slice(0, 3),
        fallers: movers.filter((m) => m.pct <= -0.12).sort((a, b) => a.value - a.before - (b.value - b.before)).slice(0, 4),
        arrivals: team.picks.filter((pk) => pk.season === baseSeason + o && pk.season >= firstClass).sort((a, b) => a.round - b.round).map((pk) => ({ round: pk.round, value: pk.value, starts: s.starters.some((p) => p.pick && p.name.startsWith(`${pk.season} ${ord(pk.round)}`)) })),
        headline: "",
        notes: [],
        action: "",
      };
    });

    // Assets that matter over the whole stretch.
    const ids = new Map<string, { id: string; name: string; position: string; age: number | null; pick: boolean; values: number[] }>();
    offsets.forEach((o) => {
      for (const p of [...mine[o]!.starters, ...mine[o]!.bench.slice(0, 4)]) {
        const row = ids.get(p.id) ?? { id: p.id, name: p.name, position: p.position === "PICK" ? "PICK" : p.position, age: p.age == null ? null : p.age - o, pick: p.pick, values: offsets.map(() => 0) };
        row.values[o] = p.value;
        if (p.position !== "PICK") row.position = p.pick ? "PICK" : p.position;
        ids.set(p.id, row);
      }
    });
    const core = [...ids.values()].sort((a, b) => b.values.reduce((x, y) => x + y, 0) - a.values.reduce((x, y) => x + y, 0)).slice(0, 10);

    const weakPoints = ROOMS.map((room) => {
      const bad = yearsOut.filter((y) => (y.rooms.find((r) => r.room === room)?.rank ?? 1) >= bottomFrom);
      return { room, from: bad[0]?.season ?? 0, seasons: bad.length, worstRank: Math.max(0, ...bad.map((y) => y.rooms.find((r) => r.room === room)?.rank ?? 0)) };
    }).filter((w) => w.seasons >= 2).sort((a, b) => b.seasons - a.seasons || a.from - b.from);

    const window = yearsOut.filter((y) => y.rank <= third).map((y) => y.season);
    const picksBySeason = [...new Set(team.picks.map((p) => p.season))].sort().map((season) => ({ season, firsts: team.picks.filter((p) => p.season === season && p.round === 1).length, total: team.picks.filter((p) => p.season === season).length }));
    const firstsLeft = (from: number) => team.picks.filter((p) => p.round === 1 && p.season > from).length;

    // ---------- write-ups: only facts computed above ----------
    yearsOut.forEach((y, i) => {
      const seed = `${team.id}:${y.season}`;
      const prev = i > 0 ? yearsOut[i - 1]! : null;
      const next = yearsOut[i + 1] ?? null;
      const range = y.offset === 0 || y.bestRank === y.worstRank ? "" : ` (best case ${ord(y.bestRank)}, worst case ${ord(y.worstRank)})`;
      const move = !prev ? "" : y.rank < prev.rank ? `, up ${prev.rank - y.rank} from ${prev.season}` : y.rank > prev.rank ? `, down ${y.rank - prev.rank} from ${prev.season}` : `, same as ${prev.season}`;
      y.headline = y.offset === 0 ? `${ord(y.rank)} of ${n} by roster value right now.` : `Projected ${ord(y.rank)} of ${n}${move}${range}.`;

      const notes: string[] = [];
      const who = (p: { name: string; position?: string; age: number | null; pick?: boolean }, pos = false) => (p.pick || /pick$/.test(p.name) ? `the ${p.name}` : `${last(p.name)}${pos || p.age ? ` (${[pos ? p.position : "", p.age ?? ""].filter(Boolean).join(", ")})` : ""}`);
      const gap = (ix: number) => (ix === 100 ? "level with the league average" : `${Math.abs(ix - 100)}% ${ix > 100 ? "above" : "below"} the league average`);
      notes.push(prev && prev.index !== y.index ? `Lineup and depth come to ${gap(y.index)} (${gap(prev.index).replace(" the league average", "")} in ${prev.season}).` : `Lineup and depth come to ${gap(y.index)}.`);

      const top = [...y.starters].sort((a, b) => b.value - a.value).slice(0, 2);
      const prevTop = prev ? [...prev.starters].sort((a, b) => b.value - a.value).slice(0, 2).map((p) => p.id).sort().join() : "";
      const lineupValue = y.starters.reduce((a, p) => a + p.value, 0) || 1;
      if (top.length === 2 && top.map((p) => p.id).sort().join() !== prevTop) {
        const share = (top[0]!.value + top[1]!.value) / lineupValue;
        const names = top.map((p) => who(p, true));
        notes.push(pick(`${seed}:carry`, prev
          ? [`The lineup now leans on ${names[0]} and ${names[1]}: ${pctTxt(share)} of its value.`, `${names[0]} and ${names[1]} take over as the two most valuable starters (${pctTxt(share)} of the lineup).`]
          : [`${names[0]} and ${names[1]} are ${pctTxt(share)} of the lineup's value.`, `The lineup runs through ${names[0]} and ${names[1]}: ${pctTxt(share)} of its value between them.`]));
      }
      const byRank = [...y.rooms].sort((a, b) => a.rank - b.rank);
      const roomBefore = (room: Room) => prev?.rooms.find((r) => r.room === room)?.rank ?? null;
      const bestRoom = byRank[0]!;
      const prevBest = prev ? [...prev.rooms].sort((a, b) => a.rank - b.rank)[0]! : null;
      if (bestRoom.rank <= third && bestRoom.starters.length && (!prevBest || prevBest.room !== bestRoom.room || prevBest.rank !== bestRoom.rank)) {
        notes.push(`Best room: ${bestRoom.room}, ${ord(bestRoom.rank)} in the league behind ${list(bestRoom.starters.slice(0, 2).map((p) => who(p)))}${prevBest && prevBest.room === bestRoom.room ? ` (${ord(prevBest.rank)} in ${prev!.season})` : ""}.`);
      }
      const still: string[] = [];
      for (const weak of byRank.filter((r) => r.rank >= bottomFrom).reverse().slice(0, 3)) {
        const before = roomBefore(weak.room);
        if (before !== null && before >= bottomFrom) { still.push(`${weak.room} (${ord(weak.rank)})`); continue; }
        const st = weak.starters[0];
        const lead = before === null ? "Weak spot:" : `${weak.room} turns into a problem in ${y.season}:`;
        const where = before === null ? `${weak.room} is ${ord(weak.rank)} of ${n}` : `${ord(weak.rank)} of ${n}, from ${ord(before)}`;
        notes.push(st
          ? `${lead} ${where}. ${st.name.endsWith("pick") ? `The ${st.name}` : last(st.name)}${st.age ? `, ${st.age}${y.offset ? " by then" : ""},` : ""} is the best you start there.`
          : `${lead} ${where}, with nobody on the roster projected to start there.`);
      }
      for (const r of y.rooms) {
        const before = roomBefore(r.room);
        if (before !== null && before >= bottomFrom && r.rank <= Math.ceil(n / 2) && r.starters.length) notes.push(`${r.room} stops being a weak spot: ${ord(r.rank)}, from ${ord(before)}, with ${list(r.starters.slice(0, 2).map((p) => who(p)))} starting.`);
      }
      for (const f of y.fallers.slice(0, 2)) {
        const stillStarts = y.starters.some((p) => p.id === f.id);
        const past = f.age != null && f.age >= (SELL_AGE[f.position] ?? 30);
        notes.push(`${last(f.name)}${f.age ? ` turns ${f.age} and` : ""} loses ${pctTxt(f.pct)} of his value from ${y.season - 1}${past ? `, past the age ${f.position}s usually hold up` : ""}${stillStarts ? "." : "; he falls out of your lineup."}`);
      }
      const riser = y.risers[0];
      if (riser) notes.push(`${last(riser.name)}${riser.age ? ` (${riser.age})` : ""} is still climbing: up ${pctTxt(riser.pct)} on the age curve.`);
      if (y.arrivals.length) {
        const starts = y.arrivals.filter((a) => a.starts);
        const rounds = [...new Set(y.arrivals.map((a) => a.round))].map((r) => { const c = y.arrivals.filter((a) => a.round === r).length; return `${c === 1 ? "a" : ["", "", "two", "three", "four"][c] ?? c} ${ord(r)}${c === 1 ? "" : "s"}`; });
        notes.push(`The ${y.season} rookie class brings you ${list(rounds)}${starts.length ? `; ${starts.length === y.arrivals.length && starts.length > 1 ? "all of them project into the lineup as rookies" : starts.length === 1 ? "one projects into the lineup as a rookie" : `${starts.length} project into the lineup as rookies`}` : "; none project to start as rookies"}.`);
      }
      const depthBad = y.depthRank >= bottomFrom;
      if (depthBad && prev && prev.depthRank >= bottomFrom) still.push(`bench depth (${ord(y.depthRank)})`);
      else if (depthBad) notes.push(`Bench depth is ${ord(y.depthRank)} of ${n}, so an injury to a starter costs more here than on most teams.`);
      if (still.length) notes.push(`Still in the bottom third: ${list(still)}.`);
      const oldNow = y.avgStarterAge != null && y.avgStarterAge >= 28.5;
      const youngNow = y.avgStarterAge != null && y.avgStarterAge <= 24.5;
      const wasOld = prev?.avgStarterAge != null && prev.avgStarterAge >= 28.5;
      const wasYoung = prev?.avgStarterAge != null && prev.avgStarterAge <= 24.5;
      if ((oldNow && !wasOld) || (youngNow && !wasYoung)) notes.push(`Starters average ${y.avgStarterAge!.toFixed(1)} years old${oldNow ? ", old for a lineup you want to keep together" : ", with most of them still short of their best seasons"}.`);
      if (y.offset === 3) notes.push(`From here on read it loosely: it can't see trades, injuries or rookie classes after ${Math.max(...team.picks.map((p) => p.season), baseSeason)}, for you or anyone else.`);
      y.notes = notes;

      // What to do about it.
      const weakNow = byRank.filter((r) => r.rank >= bottomFrom).pop() ?? null;
      const softest = byRank[byRank.length - 1]!;
      const sellable = y.starters.filter((p) => !p.pick && p.age != null && p.age >= (SELL_AGE[p.position] ?? 30) - 1 && p.value >= 1500).sort((a, b) => b.value - a.value)[0] ?? null;
      const firsts = firstsLeft(y.season);
      const peak = yearsOut[peakAt]!;
      const top3 = y.rank <= third;
      const bottom = y.rank >= bottomFrom;
      if (y.confidence === "rough") {
        const today = new Set(yearsOut[0]!.starters.map((p) => p.id));
        const kept = y.starters.filter((p) => today.has(p.id));
        const young = y.starters.filter((p) => !p.pick && p.age != null && p.age <= 27).sort((a, b) => b.value - a.value).slice(0, 3);
        const fromPicks = y.starters.filter((p) => p.pick).length;
        if (y.offset === 3) {
          y.action = young.length
            ? `Don't trade for ${y.season} yet. What it does tell you: ${list(young.map((p) => last(p.name)))} would be 27 or younger and starting. That's the part of the roster to protect in any deal you make before then.`
            : `Don't trade for ${y.season} yet. Nobody on the roster projects to be under 28 and starting, so that team has to come from picks and trades made between now and then.`;
        } else if (y.offset === 4) {
          y.action = `${kept.length} of today's ${yearsOut[0]!.starters.length} starters still project to start in ${y.season}${fromPicks ? `, with ${fromPicks} lineup spot${fromPicks === 1 ? "" : "s"} filled by picks you already own` : ""}. ${kept.length <= 3 ? "Most of this lineup isn't on your roster yet, so keep adding picks and players under 25." : bottom ? `They'd all be ${y.offset} years older and the lineup ranks ${ord(y.rank)}: keeping this group together that long isn't a plan. Turn the oldest of them into younger players before then.` : "That's a core worth building around: add to it, don't break it up."}`;
        } else {
          const softRoom = byRank[byRank.length - 1]!;
          y.action = `The furthest look. If it holds, ${softRoom.room} (${ord(softRoom.rank)}) is the room you'd be fixing in ${y.season}. Rookie classes in ${softRoom.room === "RB" ? "the next two or three drafts" : "the years before it"} are the cheapest way to get ahead of that.`;
        }
      } else if (top3 && weakNow) {
        y.action = firsts > 0
          ? `You're good enough to win in ${y.season} and ${weakNow.room} is the hole. Spend for a starter there: you hold ${firsts} first${firsts === 1 ? "" : "s"} after this class to pay with.`
          : `You're good enough to win in ${y.season} and ${weakNow.room} is the hole. You have no firsts left to deal, so the price is a young bench piece, not a pick.`;
      } else if (top3) {
        y.action = next && next.rank > y.rank + 1 && sellable
          ? `Push in ${y.season}: this is a better team than the ${next.season} one. ${last(sellable.name)} is the reason, so plan to move him right after the season, before his value drops.`
          : `No room is in the bottom third. Keep your firsts unless a clear upgrade at ${softest.room} (your lowest room at ${ord(softest.rank)}) comes up.`;
      } else if (bottom) {
        y.action = sellable
          ? `Not a contending year. ${last(sellable.name)}${sellable.age ? ` (${sellable.age})` : ""} is worth more to a contender than to you: sell him for ${Math.max(y.season + 1, baseSeason + 1)} picks or a younger player. Your best projected year is ${peak.season} (${ord(peak.rank)}).`
          : `Not a contending year, and there's no aging starter worth selling. Hold the young players, add picks where you can and let ${peak.season} (${ord(peak.rank)}) come to you.`;
      } else if (next && next.rank < y.rank) {
        y.action = `Middle of the pack in ${y.season}, better in ${next.season} (${ord(next.rank)}). Don't trade future picks for a push this year${sellable ? `; if a contender pays up for ${last(sellable.name)}, take it` : ""}.`;
      } else if (next && next.rank > y.rank && sellable) {
        y.action = `This is the best this group gets before ${last(sellable.name)} ages out. Pick a lane by the trade deadline: add a ${softest.room} and go for it, or sell him while he still has value.`;
      } else {
        y.action = `A middle year either way. The cheapest gain is at ${softest.room} (${ord(softest.rank)}); look for a buy-low there instead of paying for a star.`;
      }
    });

    // The same advice two seasons running is noise: say it once, then say what moves.
    yearsOut.forEach((y, i) => {
      const prev = i > 0 ? yearsOut[i - 1]! : null;
      if (!prev || y.confidence === "rough") return;
      const strip = (t: string) => t.replace(/\d{4}/g, "#");
      if (strip(y.action) !== strip(prev.action)) return;
      const d = y.index - prev.index;
      y.action = `Same plan as ${prev.season}. What changes is the gap: ${d === 0 ? "none yet" : `${Math.abs(d)} points ${d > 0 ? "closer to" : "further from"} the league average`}${y.arrivals.length ? `, and the ${y.season} rookies are the first real help` : ""}.`;
    });

    const peak = { season: yearsOut[peakAt]!.season, rank: ranks[peakAt]! };
    const span = window.length ? (window.length === 1 ? `${window[0]}` : window.every((s, i) => i === 0 || s === window[i - 1]! + 1) ? `${window[0]} to ${window[window.length - 1]}` : window.join(", ")) : "";
    const risk = weakPoints[0];
    const anchor = core.find((c) => !c.pick && c.values[Math.min(3, years - 1)]! >= 2000) ?? core[0];
    const summary = [
      peak.season === baseSeason ? `Your best projected year is this one (${ord(peak.rank)} of ${n}).` : `Your best projected year is ${peak.season} (${ord(peak.rank)} of ${n}).`,
      span ? `Top-third seasons: ${span}.` : `No season projects in the top third as the roster stands.`,
      risk ? `Biggest lasting weakness: ${risk.room}, bottom third in ${risk.seasons} of the ${years} seasons starting ${risk.from}.` : `No position room sits in the bottom third for more than one season.`,
      anchor ? `${anchor.pick ? `The ${anchor.name}` : anchor.name} is the asset that holds value longest.` : "",
    ].filter(Boolean).join(" ");

    return { teamId: team.id, name: team.name, years: yearsOut, peak, window, summary, weakPoints, core, picksBySeason };
  });
  return { seasons: offsets.map((o) => baseSeason + o), teams: out };
}
