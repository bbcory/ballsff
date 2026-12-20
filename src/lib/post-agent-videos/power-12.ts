/**
 * Power List (social/templates/power-12): a top-10 fantasy ranking of NFL teams with movement arrows, the
 * biggest riser called out and the biggest faller roasted. Offense = PPR points per game from QB/RB/WR/TE,
 * last 3 weeks vs the 3 before. Defense = PPR points allowed per game, last 3 vs season ("easiest to score on").
 */
import type { BuildInput, BuildResult } from "./shared";
import { eyebrow, lastWeek, mean, ordinal, round1, seeded, SKILL, teamName, weeks } from "./shared";

export const id = "power-12";
export const offseason = false;

interface Row { team: string; value: number; prev: number }

const rankOf = (rows: Row[], key: "value" | "prev") => {
  const s = [...rows].sort((a, b) => b[key] - a[key]);
  return new Map(s.map((r, i) => [r.team, i + 1]));
};

export function build(input: BuildInput): BuildResult {
  const { pool, intel } = input;
  const rand = seeded(input.seed);
  const W = lastWeek(pool, intel);
  if (W < 6) return { fail: "Too early in the season for a power list." };
  const kind: "offense" | "defense" = rand() < 0.65 ? "offense" : "defense";
  let rows: Row[] = [];
  if (kind === "offense") {
    const per = new Map<string, Map<number, number>>();
    // Every player's points count toward his team, hurt now or not, and only finished weeks (a team that
    // played Thursday isn't a game ahead of the rest).
    for (const p of input.league ?? pool.players) if ((SKILL as readonly string[]).includes(p.pos)) for (const w of weeks(intel, p.id)) {
      if (w.w > W) continue;
      const t = (w.team ?? p.team).toUpperCase();
      const m = per.get(t) ?? new Map<number, number>();
      m.set(w.w, (m.get(w.w) ?? 0) + w.ppr);
      per.set(t, m);
    }
    for (const [team, m] of per) {
      const played = [...m.keys()].sort((a, b) => a - b);
      const l3 = played.slice(-3), p3 = played.slice(-6, -3);
      if (l3.length < 3 || p3.length < 2) continue;
      rows.push({ team, value: round1(mean(l3.map((w) => m.get(w)!))), prev: round1(mean(p3.map((w) => m.get(w)!))) });
    }
  } else {
    const per = new Map<string, { last3: number; season: number }>();
    for (const a of intel.allowed) if ((SKILL as readonly string[]).includes(a.pos) && a.last3 !== null && a.season !== null) {
      const r = per.get(a.team) ?? { last3: 0, season: 0 };
      r.last3 += a.last3; r.season += a.season; per.set(a.team, r);
    }
    rows = [...per.entries()].map(([team, r]) => ({ team, value: round1(r.last3), prev: round1(r.season) }));
  }
  if (rows.length < 24) return { fail: "Not enough teams with data." };
  const now = rankOf(rows, "value"), before = rankOf(rows, "prev");
  const move = (t: string) => before.get(t)! - now.get(t)!;
  const sorted = [...rows].sort((a, b) => b.value - a.value);
  const top = sorted.slice(0, 10).map((r, i) => ({ rank: i + 1, team: r.team, label: teamName(r.team), value: r.value, move: move(r.team) }));
  const riser = [...top].sort((a, b) => b.move - a.move)[0]!;
  const fall = [...rows].sort((a, b) => move(a.team) - move(b.team))[0]!;
  if (move(fall.team) > -4 || riser.move < 3) return { fail: "Nobody moved enough to make it interesting." };
  const offense = kind === "offense";
  const fallRank = now.get(fall.team)!;
  const data = {
    episode: input.episode, kind, eyebrow: eyebrow(`WEEK ${pool.week}`, "LAST 3"),
    title_top: offense ? "FANTASY OFFENSE" : "EASIEST DEFENSES", title_gold: offense ? "POWER RANKINGS" : "TO SCORE ON",
    value_label: offense ? "PPR PTS PER GAME, QB+RB+WR+TE" : "PPR PTS ALLOWED PER GAME, LAST 3",
    rows: top, riser: riser.rank,
    faller: { team: fall.team, label: teamName(fall.team), move: move(fall.team), note: `Down to ${ordinal(fallRank)}, ${fall.value} a game` },
    cta: offense ? "Your offense too low? Comment." : "Who are you streaming against? Comment.",
  };
  const facts = {
    ids: [] as string[], kind, week: pool.week, through: W, window: offense ? "last 3 weeks vs the 3 before" : "last 3 weeks vs the season",
    top10: top.map((r) => ({ rank: r.rank, team: r.label, value: r.value, move: r.move })),
    riser: { team: riser.label, rank: riser.rank, move: riser.move },
    faller: { team: teamName(fall.team), rank: fallRank, move: move(fall.team), value: fall.value, before: before.get(fall.team) },
  };
  return {
    data, facts,
    ask: `This is "Power List", a TikTok ranking NFL ${offense ? "fantasy offenses (PPR points from QB/RB/WR/TE)" : "defenses by fantasy points allowed"} over the last 3 weeks. Riser: ${riser.label}. Faller: ${teamName(fall.team)}.
caption: the TikTok caption, max 300 characters, never names number 1, the biggest riser or the biggest faller (the countdown is the reveal), ${offense ? "asks fans if their team is too low" : "asks who they're starting"}, up to three hashtags at the end.`,
  };
}

export function onScreen(data: Record<string, unknown>): string[] {
  const d = data as { rows: Array<{ rank: number; value: number; move: number }>; faller: { note: string; move: number } };
  return [d.faller.note, `${Math.abs(d.faller.move)}`, ...d.rows.map((r) => `${r.rank} ${r.value} ${Math.abs(r.move)}`)];
}
