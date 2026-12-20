/**
 * Points Replay (social/templates/points-replay): one big fantasy day rebuilt touch by touch on a drawn field,
 * the score ticking up with each play. Needs extra.plays (that week's touches from game_plays) for the week's
 * top scorers; the plays must add up to his recorded PPR total or nothing is made.
 */
import type { BuildInput, BuildResult, ReplayPlay } from "./shared";
import { eyebrow, pick, round1, seeded, timingOf, weekPts, weeks } from "./shared";
import { gameState, recapWeek } from "../post-agent-timing";

export const id = "points-replay";
export const offseason = false;
const MAX_PLAYS = 14;

/** Merge the two smallest neighbouring non-scoring plays until it fits the field. */
export function squeeze(plays: ReplayPlay[], max = MAX_PLAYS): Array<ReplayPlay & { merged?: number }> {
  const out: Array<ReplayPlay & { merged?: number }> = plays.map((p) => ({ ...p }));
  while (out.length > max) {
    let best = -1, low = Infinity;
    for (let i = 0; i < out.length - 1; i++) {
      const a = out[i]!, b = out[i + 1]!;
      if (a.td || b.td) continue;
      if (a.pts + b.pts < low) { low = a.pts + b.pts; best = i; }
    }
    if (best < 0) break;
    const a = out[best]!, b = out[best + 1]!;
    const { text: _t, ...rest } = a;
    out.splice(best, 2, { ...rest, yards: a.yards + b.yards, pts: round1(a.pts + b.pts), merged: (a.merged ?? 1) + (b.merged ?? 1) });
  }
  return out;
}

const describe = (p: ReplayPlay & { merged?: number }) => {
  if (p.merged) return `${p.merged} touches, ${p.yards} yds`;
  if (p.text) return p.text;
  const what = p.kind === "rush" ? "run" : p.kind === "pass" ? "throw" : "catch";
  return `${p.yards}-yd ${what}${p.td ? ", TD" : ""}`;
};

export function build(input: BuildInput): BuildResult {
  const { pool, intel, recent, extra } = input;
  // The weekend that just happened: this week's games once most are over (Monday), last week before any
  // of this week is played. In between, last week's best game is old news.
  const W = recapWeek(pool, intel);
  if (W === null) return { fail: "This week's games aren't far enough along for a replay, and last week's is old news." };
  const timing = timingOf(input);
  if (!extra?.plays) return { fail: "Points Replay needs last week's plays (extra.plays)." };
  const rand = seeded(input.seed);
  const cands = pool.players
    .filter((p) => !recent.has(p.id) && ["RB", "WR", "TE", "QB"].includes(p.pos) && extra.plays?.[p.id] && (W !== pool.week || gameState(p, timing) === "done"))
    .map((p) => ({ p, pts: weekPts(intel, p.id, W) ?? 0, log: extra.plays![p.id]! }))
    .filter((x) => x.pts >= 25 && x.log.plays.length >= 4)
    // The plays must explain his total (PPR: catch point included in each catch's pts).
    .filter((x) => Math.abs(x.log.plays.reduce((s, y) => s + y.pts, 0) - x.pts) <= 1.5)
    .sort((a, b) => b.pts - a.pts).slice(0, 3);
  if (!cands.length) return { fail: `No Week ${W} 25-point game with a full play log.` };
  const c = pick(cands, rand)!;
  const plays = squeeze(c.log.plays);
  // Last play absorbs any rounding so the counter lands exactly on his total.
  const shown = plays.map((x) => round1(x.pts));
  shown[shown.length - 1] = round1(c.pts - shown.slice(0, -1).reduce((s, x) => s + x, 0));
  const u = weeks(intel, c.p.id).find((w) => w.w === W);
  const yds = Math.round((u?.recYd ?? 0) + (u?.rushYd ?? 0));
  const tds = u?.tds ?? plays.filter((x) => x.td).length;
  const line = c.p.pos === "QB" ? `${tds} TD · ${Math.round(u?.rushYd ?? 0)} rush yds` : `${u?.rec ?? 0} rec · ${yds} yds · ${tds} TD`;
  const n = (extra.jerseys?.[c.p.id] ?? "").replace(/\D/g, "");
  const data = {
    episode: input.episode, eyebrow: eyebrow(`WEEK ${W}`, "PPR REPLAY"), title_top: "WATCH IT BUILD:", title_gold: `${round1(c.pts)}`,
    player: { name: c.p.name, team: c.p.team, pos: c.p.pos, ...(n ? { number: Number(n) } : {}) },
    matchup: `${c.p.pos} · ${c.p.team} ${c.log.home ? "vs" : "at"} ${c.log.opp}`, endzone: c.p.team,
    plays: plays.map((x, i) => ({ q: x.q, clock: x.clock, from: Math.max(1, Math.min(99, Math.round(x.from))), yards: x.yards, td: x.td, pts: shown[i]!, text: describe(x) })),
    final: { label: "FINAL", pts: round1(c.pts), line }, cta: "Did he win you your week?",
  };
  const facts = {
    ids: [c.p.id], week: W, player: c.p.name, team: c.p.team, opponent: c.log.opp, points: round1(c.pts),
    receptions: u?.rec ?? null, yards: yds, touchdowns: tds, touches: c.log.plays.length,
    plays: data.plays.map((x) => ({ q: x.q, clock: x.clock, yards: x.yards, td: x.td, points: x.pts, from: x.from })),
    biggest: Math.max(...c.log.plays.map((x) => x.yards)),
  };
  return {
    data, facts,
    ask: `This is "Points Replay", a TikTok that rebuilds ${c.p.name}'s ${round1(c.pts)}-point Week ${W} touch by touch on a field.
caption: the TikTok caption, max 300 characters, hypes the game and asks who had him in their lineup, up to three hashtags at the end.`,
  };
}

export function onScreen(data: Record<string, unknown>): string[] {
  const d = data as { title_gold: string; plays: Array<{ text: string; pts: number; yards: number }>; final: { pts: number; line: string } };
  return [d.title_gold, `${d.final.pts}`, d.final.line, ...d.plays.map((p) => `${p.text} ${p.pts}`)];
}
