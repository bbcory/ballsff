/**
 * About to Go Nuclear (social/templates/go-nuclear): a 5-to-1 countdown of non-stud players set up for a
 * huge week. Nuclear Score (0-100) = where the player sits among everyone playing this week on a mix of
 * matchup (points his opponent allows to the position), hot streak (last 3 vs season) and ceiling.
 * It is a ranking, never a promise: no odds, no "lock".
 */
import type { LabPlayer } from "@/lib/lab";
import type { BuildInput, BuildResult } from "./shared";
import { eyebrow, healthy, mean, ordinal, pick, round1, seeded, weeks } from "./shared";

export const id = "go-nuclear";
export const offseason = false;

/** Position-rank band that counts as "a guy you might actually have" (outside the studs, still startable). */
const BAND: Record<string, [number, number]> = { QB: [7, 22], RB: [11, 34], WR: [13, 42], TE: [5, 18] };

export function build(input: BuildInput): BuildResult {
  const { pool, intel, recent, extra } = input;
  const rand = seeded(input.seed);
  const code = (s: string | null) => (s ?? "").replace(/[^A-Z]/gi, "").toUpperCase();
  // Opponent rank: 1 = allows the most PPR points per game to that position.
  const allowRank = new Map<string, number>();
  const allowVal = new Map<string, number>();
  for (const pos of Object.keys(BAND)) {
    const rows = intel.allowed.filter((a) => a.pos === pos && a.season !== null).sort((a, b) => b.season! - a.season!);
    rows.forEach((a, i) => { allowRank.set(`${a.team}:${pos}`, i + 1); allowVal.set(`${a.team}:${pos}`, a.season!); });
  }
  const playing = pool.players.filter((p) => BAND[p.pos] && p.week > 0 && healthy(p) && p.opp && p.games >= 4);
  const stat = (p: LabPlayer) => {
    const w = weeks(intel, p.id);
    const l3 = w.length >= 3 ? mean(w.slice(-3).map((x) => x.ppr)) : p.ppg;
    const high = w.length ? Math.max(...w.map((x) => x.ppr)) : p.ceiling;
    const opp = code(p.opp);
    const ar = allowRank.get(`${opp}:${p.pos}`) ?? 16;
    return { l3: round1(l3), high: round1(high), opp, ar, raw: (33 - ar) / 32 * 0.4 + Math.max(-0.5, Math.min(1, (l3 - p.ppg) / Math.max(4, p.ppg))) * 0.35 + Math.min(1.5, high / Math.max(6, p.ppg) / 2.5) * 0.25 };
  };
  const all = playing.map((p) => ({ p, s: stat(p) }));
  const raws = all.map((x) => x.s.raw).sort((a, b) => a - b);
  const pct = (r: number) => Math.round((100 * raws.filter((x) => x <= r).length) / raws.length);
  const pool5 = all.filter(({ p }) => {
    const [lo, hi] = BAND[p.pos]!;
    return (p.posRank ?? 0) >= lo && (p.posRank ?? 99) <= hi && !recent.has(p.id);
  }).sort((a, b) => b.s.raw - a.s.raw);
  if (pool5.length < 5) return { fail: "Not enough mid-tier players this week." };
  // Take the top 8 and keep 5 by seed so back-to-back weeks don't read the same.
  const top = pool5.slice(0, 8);
  const keep: typeof top = [];
  while (keep.length < 5) { const x = pick(top.filter((y) => !keep.includes(y)), rand)!; keep.push(x); }
  keep.sort((a, b) => a.s.raw - b.s.raw);   // countdown: 5 first, 1 last
  const players = keep.map(({ p, s }, i) => {
    const n = (extra?.jerseys?.[p.id] ?? "").replace(/\D/g, "");
    const chips = [
      s.ar <= 10 ? `Opponent: ${ordinal(s.ar)}-most pts to ${p.pos}s` : null,
      s.l3 > p.ppg + 1 ? `Last 3: ${s.l3} a game (${round1(p.ppg)} season)` : null,
      `Season high: ${s.high}`,
    ].filter((x): x is string => !!x);
    return { rank: 5 - i, id: p.id, name: p.name, team: p.team, pos: p.pos, ...(n ? { number: Number(n) } : {}), opp: `${/^@/.test(p.opp ?? "") ? "at" : "vs"} ${s.opp}`, proj: round1(p.week), ceiling: round1(p.ceiling), meter: Math.min(99, pct(s.raw)), chips };
  });
  const data = {
    episode: input.episode, eyebrow: eyebrow(`WEEK ${pool.week}`), title_top: "ABOUT TO", title_gold: "GO NUCLEAR",
    sub: "Not the studs. Guys you might actually have.",
    players: players.map(({ id: _i, ...x }) => x), meter_label: "NUCLEAR SCORE",
    cta: "Who's going nuclear for you?", footnote: "Score: matchup + hot streak + ceiling, vs everyone this week.",
  };
  const facts = {
    ids: players.map((p) => p.id), week: pool.week,
    players: players.map((p) => ({ rank: p.rank, name: p.name, team: p.team, pos: p.pos, opponent: p.opp, projection: p.proj, ceiling: p.ceiling, nuclearScore: p.meter, chips: p.chips })),
    scoreMeans: "percentile among every player with a game this week on matchup, last-3 trend and ceiling",
  };
  return {
    data, facts,
    ask: `This is "About to Go Nuclear", a Week ${pool.week} TikTok counting down 5 mid-tier players set up for a big game (Nuclear Score 0-100). Number 1 is ${players[4]!.name}. It's a ranking, not a promise: never say lock or guarantee.
caption: the TikTok caption, max 300 characters, builds the countdown without ever naming number 1 (it's the reveal) and asks viewers who's going nuclear for them, up to three hashtags at the end.`,
  };
}

export function onScreen(data: Record<string, unknown>): string[] {
  const d = data as { players: Array<{ proj: number; ceiling: number; meter: number; chips: string[] }> };
  return d.players.flatMap((p) => [`${p.proj} ${p.ceiling} ${p.meter}`, ...p.chips]);
}
