/**
 * Intel Report (social/templates/intel-report): "3 things to know", each a real change a fantasy manager should act on.
 *
 * Three kinds of item, each with its own bar:
 *  - ROLE ON THE RISE: a share jump of 8+ points over his last two games (lab-boards usageMovers: games he left
 *    early don't count), he's playing this week and his points or projection are near starter level.
 *  - NEXT MAN UP: a starter-level player (season PPG at the starter line, 4+ games) who played in the last two
 *    weeks and is now out / on IR / not expected to play, and the teammate at his position who projects at
 *    least 2 points over his own season average this week. Old injuries are not news and never count.
 *  - ROLE SLIPPING: a rostered (60%+) player whose share fell 8+ points and whose points fell with it, who is
 *    healthy (a dip while hurt isn't a lost role).
 * One item per player and per team-position; at least two kinds when the week has them.
 */
import type { LabPlayer } from "@/lib/lab";
import { usageMovers, type Mover } from "@/lib/lab-boards";
import { playedWeeks } from "../post-agent-sense";
import type { BuildInput, BuildResult } from "./shared";
import { eyebrow, round1, timingOf, weekPts, weeks } from "./shared";
import { floorOf, l3Of, missingWhy, playingThisWeek, rosteredOf, snapTrend, startedOf, teamKey } from "./info";
import { gameState, recapWeek } from "../post-agent-timing";

export const id = "intel-report";
export const offseason = false;

type Kind = "rise" | "next" | "slip";
interface Item { kind: Kind; p: LabPlayer; score: number; kicker: string; lines: string[]; take: string; other?: LabPlayer }

const share = (m: Mover) => `${m.kind === "carries" ? "Carry" : "Target"} share: ${Math.round(m.before)}% → ${Math.round(m.now)}%`;

export function build(input: BuildInput): BuildResult {
  const { pool, intel, extra } = input;
  const all = (input.league ?? pool.players) as LabPlayer[];
  const last = intel.lastWeek ?? pool.week - 1;
  const items: Item[] = [];
  const projLine = (p: LabPlayer) => `Projects ${round1(p.week)} in Week ${pool.week}`;

  for (const m of usageMovers(all, intel, { window: 2, dir: "up" })) {
    const p = m.player, floor = floorOf(p);
    // (input.recent = players an earlier Intel Report this week already covered: no repeats.)
    if (m.jump < 8 || !playingThisWeek(p, input.postAt) || input.recent.has(p.id)) continue;
    // The projection has to agree: a fill-in whose starter is back this week isn't rising.
    if (p.week < floor * 0.8 || m.ptsNow < floor * 0.7) continue;
    const snaps = snapTrend(intel, p.id);
    const r = rosteredOf(intel, p);
    items.push({
      kind: "rise", p, score: m.jump + Math.max(0, p.week - floor) + (r != null && r < 45 ? 4 : 0), kicker: "ROLE ON THE RISE",
      lines: [share(m), `Last ${m.games} games: ${m.ptsNow} PPG (was ${m.ptsBefore})`, ...(snaps && snaps.recent - snaps.before >= 10 ? [`Snaps: ${snaps.before}% → ${snaps.recent}%`] : [])],
      take: r != null && r < 45 ? `Only ${r}% rostered` : projLine(p),
    });
  }

  for (const lead of all) {
    if (!["RB", "WR", "TE", "QB"].includes(lead.pos) || lead.games < 4 || lead.ppg < floorOf(lead)) continue;
    const why = missingWhy(lead);
    if (!why || !playedWeeks(intel, lead.id).some((w) => w >= last - 1)) continue;
    const next = all.filter((o) => o.team === lead.team && o.pos === lead.pos && o.id !== lead.id && playingThisWeek(o, input.postAt) && o.week >= floorOf(o) * 0.8 && o.week >= o.ppg + 2)
      .sort((a, b) => b.week - a.week)[0];
    if (!next || input.recent.has(next.id)) continue;
    const l3 = l3Of(intel, next);
    items.push({
      kind: "next", p: next, other: lead, score: 10 + (next.week - next.ppg) + lead.ppg / 3, kicker: "NEXT MAN UP",
      lines: [`${lead.name} (${round1(lead.ppg)} PPG) is ${why}`, next.games >= 2 ? `${next.name}: ${round1(next.ppg)} PPG this season` : `${next.name} steps in`, ...(l3 != null && next.games >= 3 ? [`Last 3 games: ${l3} PPG`] : [])],
      take: (() => { const r = rosteredOf(intel, next); return `${projLine(next)}${r != null && r < 45 ? ` · ${r}% rostered` : ""}`; })(),
    });
  }

  for (const m of usageMovers(all, intel, { window: 2, dir: "down" })) {
    const p = m.player, r = rosteredOf(intel, p);
    if (m.jump > -8 || r == null || r < 60 || m.ptsNow > m.ptsBefore - 2) continue;
    if (!playingThisWeek(p, input.postAt) || input.recent.has(p.id)) continue;
    const snaps = snapTrend(intel, p.id);
    items.push({
      kind: "slip", p, score: -m.jump + (m.ptsBefore - m.ptsNow), kicker: "ROLE SLIPPING",
      lines: [share(m), `Last ${m.games} games: ${m.ptsNow} PPG (was ${m.ptsBefore})`, ...(snaps && snaps.before - snaps.recent >= 10 ? [`Snaps: ${snaps.before}% → ${snaps.recent}%`] : [])],
      take: projLine(p),
    });
  }

  // Strongest of each kind first, then fill; never the same player or the same team room twice.
  const byKind = (k: Kind) => items.filter((i) => i.kind === k).sort((a, b) => b.score - a.score);
  const queue = [byKind("next")[0], byKind("rise")[0], byKind("slip")[0], ...items.slice().sort((a, b) => b.score - a.score)].filter((x): x is Item => Boolean(x));
  const chosen: Item[] = [], seen = new Set<string>();
  for (const it of queue) {
    if (chosen.length >= 3) break;
    const keys = [it.p.id, `${it.p.team}|${it.p.pos}`, ...(it.other ? [it.other.id] : [])];
    if (keys.some((k) => seen.has(k))) continue;
    keys.forEach((k) => seen.add(k));
    chosen.push(it);
  }
  if (chosen.length < 3) {
    // After the weekend's games almost nobody is "still to play": the report looks back instead.
    const w = weekendReport(input);
    return w ?? { fail: `Only ${chosen.length} real changes worth a post this week.` };
  }
  const num = (p: LabPlayer) => { const n = (extra?.jerseys?.[p.id] ?? "").replace(/\D/g, ""); return n ? { number: Number(n) } : {}; };
  const cards = chosen.map((it) => ({ kicker: it.kicker, kind: it.kind, name: it.p.name, team: it.p.team, pos: it.p.pos, ...num(it.p), lines: it.lines, take: it.take }));
  const data = {
    episode: input.episode, eyebrow: eyebrow(`WEEK ${pool.week}`, "INTEL REPORT"),
    title_top: "3 THINGS", title_gold: "TO KNOW THIS WEEK", items: cards,
    cta: "Which one changes your lineup?", footnote: "Shares from games he actually played",
  };
  const facts = {
    ids: chosen.map((i) => i.p.id), week: pool.week,
    items: chosen.map((i) => ({ kind: i.kind, name: i.p.name, team: i.p.team, pos: i.p.pos, lines: i.lines, take: i.take, ...(i.other ? { replacing: i.other.name } : {}) })),
  };
  return {
    data, facts,
    ask: `This is "Intel Report", a TikTok with 3 things fantasy managers need to know: ${chosen.map((i) => `${i.kicker.toLowerCase()}: ${i.p.name}`).join("; ")}.
caption: the TikTok caption, max 300 characters, teases the three, asks which one changes their lineup, up to three hashtags at the end.`,
  };
}

export function onScreen(data: Record<string, unknown>): string[] {
  const d = data as { eyebrow: string; footnote: string; items: Array<{ lines: string[]; take: string }> };
  return [d.eyebrow, d.footnote, ...d.items.flatMap((i) => [...i.lines, i.take])];
}

/**
 * The weekend version (Mondays): three things from the games just played, each from a player whose game is over.
 *  - WEEKEND WINNER: 20+ points and the most over his projection.
 *  - LET YOU DOWN: someone people started (50%+ of leagues, or a starter-level projection) who scored under
 *    half of it, at least 8 short.
 *  - OFF THE WAIVER WIRE: under 45% rostered and a real game (15+, and 40% over the starter line).
 * "Projected" is the number he carried into the game. All three or nothing.
 */
export function weekendReport(input: BuildInput): BuildResult | null {
  const { pool, intel, extra } = input;
  const W = recapWeek(pool, intel);
  if (W !== pool.week) return null;
  const timing = timingOf(input);
  const homeOf = new Map<string, boolean>();
  for (const g of intel.games ?? []) if (g.week === W) { homeOf.set(teamKey(g.home), true); homeOf.set(teamKey(g.away), false); }
  const rows = (pool.players as LabPlayer[])
    .filter((p) => ["QB", "RB", "WR", "TE"].includes(p.pos) && p.opp && p.week > 0 && gameState(p, timing) === "done")
    .map((p) => ({ p, pts: weekPts(intel, p.id, W), proj: round1(p.week) }))
    .filter((x): x is { p: LabPlayer; pts: number; proj: number } => x.pts !== null);
  if (rows.length < 40) return null;
  const game = (p: LabPlayer, pts: number) => `${round1(pts)} PPR points ${homeOf.get(teamKey(p.team)) === false ? "at" : "vs"} ${teamKey(p.opp!.replace("@", ""))}`;
  const used = new Set<string>();
  const boom = rows.filter((x) => x.pts >= 20 && x.pts >= x.proj + 8).sort((a, b) => (b.pts - b.proj) - (a.pts - a.proj))[0];
  if (!boom) return null;
  used.add(boom.p.team);
  const bust = rows.filter((x) => !used.has(x.p.team) && ((startedOf(intel, x.p) ?? 0) >= 50 || (startedOf(intel, x.p) === null && x.proj >= floorOf(x.p))) && x.proj >= floorOf(x.p) * 0.9 && x.pts <= x.proj * 0.45 && x.proj - x.pts >= 8)
    .sort((a, b) => (b.proj - b.pts) - (a.proj - a.pts))[0];
  if (!bust) return null;
  used.add(bust.p.team);
  const sleeper = rows.filter((x) => !used.has(x.p.team) && (rosteredOf(intel, x.p) ?? 100) < 45 && x.pts >= 15 && x.pts >= floorOf(x.p) * 1.4).sort((a, b) => b.pts - a.pts)[0];
  if (!sleeper) return null;
  const best = (p: LabPlayer, pts: number) => { const w = weeks(intel, p.id); return w.length >= 4 && pts >= Math.max(...w.map((x) => x.ppr)); };
  const started = (p: LabPlayer) => { const s = startedOf(intel, p); return s === null ? null : `Started in ${s}% of leagues`; };
  const usage = (p: LabPlayer) => { const u = weeks(intel, p.id).find((x) => x.w === W); const car = u?.car ?? 0, tgt = u?.tgt ?? 0; return p.pos === "QB" || car + tgt < 5 ? null : p.pos === "RB" ? `${car} carries, ${tgt} targets` : `${tgt} targets`; };
  const items = [
    { kind: "boom", kicker: "WEEKEND WINNER", x: boom, lines: [game(boom.p, boom.pts), `Projected ${boom.proj}`, ...(best(boom.p, boom.pts) ? ["His best game of the season"] : [])], take: started(boom.p) ?? (boom.p.posRank ? `${boom.p.pos}${boom.p.posRank} on the season` : `Now averaging ${round1(boom.p.ppg)} PPG on the season`) },
    { kind: "bust", kicker: "LET YOU DOWN", x: bust, lines: [game(bust.p, bust.pts), `Projected ${bust.proj}`, ...(started(bust.p) ? [started(bust.p)!] : [])], take: `Now averaging ${round1(bust.p.ppg)} PPG on the season` },
    { kind: "sleeper", kicker: "OFF THE WAIVER WIRE", x: sleeper, lines: [game(sleeper.p, sleeper.pts), `Rostered in ${rosteredOf(intel, sleeper.p)}% of leagues`, ...(usage(sleeper.p) ? [usage(sleeper.p)!] : [])], take: "A name for this week's waivers" },
  ];
  const num = (p: LabPlayer) => { const n = (extra?.jerseys?.[p.id] ?? "").replace(/\D/g, ""); return n ? { number: Number(n) } : {}; };
  const data = {
    episode: input.episode, eyebrow: eyebrow(`WEEK ${W}`, "WEEKEND REPORT"),
    title_top: "3 THINGS", title_gold: "FROM THE WEEKEND",
    items: items.map((it) => ({ kicker: it.kicker, kind: it.kind, name: it.x.p.name, team: it.x.p.team, pos: it.x.p.pos, ...num(it.x.p), lines: it.lines, take: it.take })),
    cta: "Who won you your week?", footnote: "PPR scoring",
  };
  const facts = {
    ids: items.map((it) => it.x.p.id), week: W, weekend: true,
    items: items.map((it) => ({ kind: it.kind, name: it.x.p.name, team: it.x.p.team, pos: it.x.p.pos, points: round1(it.x.pts), projected: it.x.proj, lines: it.lines, take: it.take })),
  };
  return {
    data, facts,
    ask: `This is the weekend edition of "Intel Report", a TikTok with 3 things from Week ${W}'s games: ${items.map((it) => `${it.kicker.toLowerCase()}: ${it.x.p.name}`).join("; ")}.
caption: the TikTok caption, max 300 characters, teases the three, asks who won or lost viewers their week, up to three hashtags at the end.`,
  };
}
