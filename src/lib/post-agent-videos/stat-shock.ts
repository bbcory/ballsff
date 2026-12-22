/**
 * Stat Shock (social/templates/stat-shock): one ridiculous real stat, found in the season's usage rows.
 * Kinds: one player vs other teams' whole position rooms, a backup outscoring the star over the last 4
 * weeks, last 3 games beating a player's first N, a tight end beating his own team's WR room.
 */
import type { LabPlayer } from "@/lib/lab";
import type { BuildInput, BuildResult } from "./shared";
import { eyebrow, lastWeek, pick, round1, seeded, SKILL, sum, teamName, weeks } from "./shared";
import { STARTER_PPG } from "../post-agent-sense";
import { canonicalTeamCode } from "../nfl-team-codes";

/**
 * One code per team for the room totals. Usage rows can name the Rams "LA" for older weeks and "LAR" for the
 * newest (Dec 21, 2026: a Rams TE "outscored his own WR room" when that room held only Week 15).
 */
const teamKey = (t: string | null | undefined) => { const c = canonicalTeamCode(t); return c === "LA" ? "LAR" : c; };

export const id = "stat-shock";
export const offseason = false;

interface Bar { label: string; team: string; value: number; hero?: boolean; player?: boolean; name?: string; number?: number }
interface Cand { kind: string; score: number; ids: string[]; setup: string; headline: string; bars: Bar[]; stamp: string; facts: Record<string, unknown> }

export function build(input: BuildInput): BuildResult {
  const { pool, intel, recent, extra } = input;
  const rand = seeded(input.seed);
  const skill = pool.players.filter((p) => (SKILL as readonly string[]).includes(p.pos));
  // Monday the players who have played are compared through this week, not last (input.through).
  const lw = input.through ?? lastWeek(pool, intel);
  const done = (id: string) => weeks(intel, id).filter((w) => w.w <= lw);
  const pts = new Map<string, number>();
  for (const p of skill) pts.set(p.id, round1(sum(done(p.id).map((w) => w.ppr))));
  const jersey = (p: LabPlayer) => {
    const n = (extra?.jerseys?.[p.id] ?? "").replace(/\D/g, "");
    return n ? { number: Number(n) } : {};
  };
  const pBar = (p: LabPlayer, value: number, hero = false): Bar => ({ label: p.name, team: p.team, value, hero, player: true, name: p.name, ...jersey(p) });
  // Season totals by the team each game was played for (never borrow pre-trade games).
  const room = new Map<string, { total: number; n: Set<string> }>();
  for (const p of skill) for (const w of done(p.id)) {
    const key = `${teamKey(w.team ?? p.team)}:${p.pos}`;
    const r = room.get(key) ?? { total: 0, n: new Set<string>() };
    r.total += w.ppr; r.n.add(p.id); room.set(key, r);
  }
  const cands: Cand[] = [];

  // 1. One player vs whole position rooms on other teams.
  for (const p of [...skill].sort((a, b) => (pts.get(b.id) ?? 0) - (pts.get(a.id) ?? 0)).slice(0, 12)) {
    const mine = pts.get(p.id) ?? 0;
    for (const grp of ["WR", "RB", "TE"]) {
      if (grp === p.pos) continue;
      const rooms = [...room.entries()].filter(([k, r]) => k.endsWith(`:${grp}`) && r.n.size >= 4 && r.total < mine && !k.startsWith(`${teamKey(p.team)}:`))
        .map(([k, r]) => ({ team: k.split(":")[0]!, total: round1(r.total), n: r.n.size })).sort((a, b) => a.total - b.total);
      if (rooms.length < 2) continue;
      const two = [rooms[1]!, rooms[0]!];
      cands.push({
        kind: "player-vs-room", score: mine / two[0]!.total, ids: [p.id],
        setup: `Weeks 1-${lw}, PPR points:`, headline: `ONE ${p.pos} vs TWO WHOLE ${grp} ROOMS`,
        bars: [pBar(p, mine, true), ...two.map((r) => ({ label: `${teamName(r.team)} ${grp}s (${r.n})`, team: r.team, value: r.total }))],
        stamp: "NOT A TYPO",
        facts: { player: p.name, team: p.team, playerPoints: mine, through: lw, rooms: two.map((r) => ({ team: teamName(r.team), position: grp, players: r.n, points: r.total })) },
      });
    }
  }
  // 2. Backup outscored the star over the last 4 weeks (same team, same position).
  const last4 = (id: string) => round1(sum(weeks(intel, id).filter((w) => w.w > lw - 4).map((w) => w.ppr)));
  for (const star of skill.filter((p) => p.value >= 70)) {
    for (const b of skill.filter((x) => x.team === star.team && x.pos === star.pos && x.id !== star.id && star.value - x.value >= 20)) {
      const s = last4(star.id), bb = last4(b.id);
      if (bb > s && s > 0) cands.push({
        kind: "backup-beats-star", score: bb / s + 0.3, ids: [b.id, star.id],
        setup: `Weeks ${lw - 3}-${lw}, PPR points:`, headline: `THE ${teamName(star.team).toUpperCase()} ${star.pos === "WR" ? "WR2" : `BACKUP ${star.pos}`} OUTSCORED THE STAR`,
        bars: [pBar(b, bb, true), pBar(star, s)], stamp: "CHECK YOUR WAIVERS",
        facts: { backup: b.name, backupPoints: bb, backupValue: b.value, star: star.name, starPoints: s, starValue: star.value, team: star.team, weeks: [lw - 3, lw] },
      });
    }
  }
  // 3. Last 3 games beat the first N.
  for (const p of skill) {
    const w = done(p.id);
    if (w.length < 9) continue;
    const l3 = round1(sum(w.slice(-3).map((x) => x.ppr)));
    // A hot streak has to be a real one: starter-level points a game (Dec 18, 2026: 6.1 points in 3 games got posted).
    if (l3 / 3 < (STARTER_PPG[p.pos] ?? 11)) continue;
    const first = w.slice(0, w.length - 3);
    const f = round1(sum(first.map((x) => x.ppr)));
    if (l3 > f && f > 0) cands.push({
      kind: "late-vs-early", score: (l3 / f) * (first.length / 8), ids: [p.id],
      setup: `${p.name}, PPR points:`, headline: `LAST 3 GAMES vs HIS FIRST ${first.length}`,
      bars: [{ ...pBar(p, l3, true), label: "Last 3 games" }, { label: `First ${first.length} games`, team: p.team, value: f }], stamp: "WHO IS THIS",
      facts: { player: p.name, team: p.team, last3Points: l3, firstGames: first.length, firstGamesPoints: f },
    });
  }
  // 4. A tight end beat his own team's whole WR room.
  for (const te of skill.filter((p) => p.pos === "TE")) {
    const r = room.get(`${teamKey(te.team)}:WR`);
    const mine = pts.get(te.id) ?? 0;
    if (r && r.n.size >= 3 && mine > r.total) cands.push({
      kind: "te-vs-room", score: mine / r.total + 0.2, ids: [te.id],
      setup: `Weeks 1-${lw}, PPR points:`, headline: `ONE TE vs HIS OWN WR ROOM`,
      bars: [pBar(te, mine, true), { label: `${teamName(te.team)} WRs (${r.n.size})`, team: te.team, value: round1(r.total) }], stamp: "NOT A TYPO",
      facts: { player: te.name, team: te.team, tePoints: mine, wrRoomPoints: round1(r.total), wrCount: r.n.size, through: lw },
    });
  }

  const ok = cands.filter((c) => c.ids.every((x) => !recent.has(x)) && c.score > 1.05);
  if (!ok.length) return { fail: "Nothing shocking enough in this week's numbers." };
  const kinds = [...new Set(ok.map((c) => c.kind))];
  const kind = pick(kinds, rand)!;
  const top = ok.filter((c) => c.kind === kind).sort((a, b) => b.score - a.score).slice(0, 3);
  const c = pick(top, rand)!;
  const data = {
    episode: input.episode, kind: c.kind, eyebrow: eyebrow(`EP ${input.episode}`, `${pool.season} PPR`),
    setup: c.setup, headline: c.headline, bars: c.bars, unit: "PPR points", stamp: c.stamp,
    punch: "", cta: "Explain this one. Comments.", footnote: `${pool.season} regular season, through Week ${lw}`,
  };
  return {
    data, facts: { ids: c.ids, kind: c.kind, season: pool.season, through: lw, ...c.facts },
    ask: `This is "Stat Shock", a short TikTok with one ridiculous real stat: "${c.headline}". The bars are in the facts.
punch: one line shown big under the bars, max 40 characters, a funny reaction that adds no new number (like "Seven Colts receivers. Still not close.").
caption: the TikTok caption, max 300 characters, makes people want to argue or explain it, up to three hashtags at the end.`,
  };
}

export function onScreen(data: Record<string, unknown>): string[] {
  const d = data as { setup: string; headline: string; bars: Array<{ label: string; value: number }>; footnote: string };
  return [d.setup, d.headline, d.footnote, ...d.bars.map((b) => `${b.label} ${b.value}`)];
}
