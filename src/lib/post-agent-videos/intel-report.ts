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
import { eyebrow, round1 } from "./shared";
import { floorOf, l3Of, missingWhy, playingThisWeek, rosteredOf, snapTrend } from "./info";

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
    if (m.jump < 8 || !playingThisWeek(p, input.postAt)) continue;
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
    if (!next) continue;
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
    if (!playingThisWeek(p, input.postAt)) continue;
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
  if (chosen.length < 3) return { fail: `Only ${chosen.length} real changes worth a post this week.` };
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
