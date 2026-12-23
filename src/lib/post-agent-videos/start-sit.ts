/**
 * Start/Sit in 30 Seconds (social/templates/start-sit): quick verdicts on 4-5 players people are torn on this week.
 *
 * Who qualifies: playing this week with his game still to come at post time (info.ts playingThisWeek), someone
 * fantasy players care about (post-agent-sense isRelevant), never an every-week starter (a "sit" on a stud or a
 * "start" on one is no help), never a backup role, and (when the start % is known) started in 20-90% of leagues.
 *
 * A call needs two things to agree: the projection (above or below his own season) AND one piece of evidence a
 * fantasy player would accept: the defense he faces (season PPR allowed to his position, top or bottom 8), his
 * last three games against his season, or a share change in his role. The evidence printed is the one that
 * backs the verdict; a call with no backing isn't made.
 */
import type { LabPlayer } from "@/lib/lab";
import { usageMovers } from "@/lib/lab-boards";
import { isElite, isRelevant } from "../post-agent-sense";
import type { BuildInput, BuildResult } from "./shared";
import { eyebrow, round1, seeded } from "./shared";
import { backupRole, defenseRanks, seasonStuds, floorOf, l3Of, playingThisWeek, rankWords, startedOf, teamKey, theRank } from "./info";

export const id = "start-sit";
export const offseason = false;

type Verdict = "START" | "SIT";
interface Call { p: LabPlayer; verdict: Verdict; why: string; score: number; opp: string }

export function build(input: BuildInput): BuildResult {
  const { pool, intel, extra } = input;
  const rand = seeded(input.seed);
  const defs = defenseRanks(intel);
  const all = (input.league ?? pool.players) as LabPlayer[];
  const up = new Map(usageMovers(all, intel, { window: 2, dir: "up" }).map((m) => [m.player.id, m]));
  const down = new Map(usageMovers(all, intel, { window: 2, dir: "down" }).map((m) => [m.player.id, m]));
  const homeOf = new Map<string, boolean>();
  for (const g of intel.games ?? []) if (g.week === pool.week) { homeOf.set(teamKey(g.home), true); homeOf.set(teamKey(g.away), false); }
  const studs = seasonStuds(all);
  const calls: Call[] = [];
  for (const p of pool.players as LabPlayer[]) {
    // Start/Sit runs most days from Thursday to Sunday: each one makes new calls (input.recent = players an
    // earlier Start/Sit this week already called).
    if (!["QB", "RB", "WR", "TE"].includes(p.pos) || !p.opp || input.recent.has(p.id)) continue;
    if (!playingThisWeek(p, input.postAt) || !isRelevant(p, intel) || isElite(p) || studs.has(p.id) || backupRole(p)) continue;
    const started = startedOf(intel, p);
    if (started != null && (started < 20 || started > 90)) continue;
    const floor = floorOf(p), proj = round1(p.week), ppg = round1(p.ppg), l3 = l3Of(intel, p);
    const d = defs.get(`${teamKey(p.opp)}|${p.pos}`);
    const w = d ? rankWords(d) : null;
    const where = `${homeOf.get(teamKey(p.team)) === false ? "@" : "vs"} ${teamKey(p.opp)}`;
    const vsLine = (easy: boolean) => w && w.easy === easy ? `${teamKey(p.opp)} allows ${theRank(w)} PPR points to ${p.pos}s (${d!.ppg} a game)` : null;
    const margin = Math.max(1, ppg * 0.08);
    if (proj >= floor && proj >= ppg + margin) {
      const m = up.get(p.id);
      const ev = [
        vsLine(true) && { t: vsLine(true)!, s: 9 - (w?.n ?? 9) },
        l3 != null && l3 >= ppg + 2.5 && l3 >= floor && { t: `${l3} PPG over his last 3, up from ${ppg} on the season`, s: (l3 - ppg) / 2 },
        m && m.jump >= 7 && { t: `${m.kind === "carries" ? "Carry" : "Target"} share up to ${Math.round(m.now)}% (was ${Math.round(m.before)}%) the last ${m.games} games`, s: m.jump / 4 },
      ].filter((x): x is { t: string; s: number } => Boolean(x)).sort((a, b) => b.s - a.s);
      if (ev.length) calls.push({ p, verdict: "START", why: ev[0]!.t, score: ev[0]!.s + (proj - ppg) / Math.max(1, ppg) * 10 + (started ?? 50) / 25, opp: where });
    } else if (proj <= ppg - margin && (ppg >= floor * 0.9 || (started ?? 0) >= 40)) {
      const m = down.get(p.id);
      const ev = [
        vsLine(false) && { t: `${teamKey(p.opp)} allows ${theRank(w!)} PPR points to ${p.pos}s (${d!.ppg} a game)`, s: 9 - (w?.n ?? 9) },
        l3 != null && l3 <= ppg - 3 && { t: `Just ${l3} PPG over his last 3 (${ppg} on the season)`, s: (ppg - l3) / 2 },
        m && m.jump <= -7 && { t: `${m.kind === "carries" ? "Carry" : "Target"} share down to ${Math.round(m.now)}% (was ${Math.round(m.before)}%) the last ${m.games} games`, s: -m.jump / 4 },
      ].filter((x): x is { t: string; s: number } => Boolean(x)).sort((a, b) => b.s - a.s);
      if (ev.length) calls.push({ p, verdict: "SIT", why: ev[0]!.t, score: ev[0]!.s + (ppg - proj) / Math.max(1, ppg) * 10 + (started ?? 50) / 25, opp: where });
    }
  }
  // Best calls first; one player per NFL team so the video isn't one game; a little seeded shuffle among near ties.
  const order = (v: Verdict) => calls.filter((c) => c.verdict === v).map((c) => ({ c, k: c.score + rand() * 0.5 })).sort((a, b) => b.k - a.k).map((x) => x.c);
  const teams = new Set<string>();
  const take = (list: Call[], n: number) => { const out: Call[] = []; for (const c of list) { if (out.length >= n) break; if (teams.has(c.p.team)) continue; teams.add(c.p.team); out.push(c); } return out; };
  const starts = take(order("START"), 3), sits = take(order("SIT"), 2);
  if (starts.length < 2 || sits.length < 1 || starts.length + sits.length < 4) return { fail: `Not enough clear calls this week (${starts.length} starts, ${sits.length} sits).` };
  // Alternate so it isn't three starts then the sits.
  const seq: Call[] = [];
  for (let i = 0; i < 3; i++) { if (starts[i]) seq.push(starts[i]!); if (sits[i]) seq.push(sits[i]!); }
  // The video opens on the first call's name, so it's the one most people have started: the biggest argument first.
  const known = seq.reduce((best, c, i) => ((startedOf(intel, c.p) ?? 0) > (startedOf(intel, seq[best]!.p) ?? 0) ? i : best), 0);
  seq.unshift(...seq.splice(known, 1));
  const wk = pool.week;
  const num = (p: LabPlayer) => { const n = (extra?.jerseys?.[p.id] ?? "").replace(/\D/g, ""); return n ? { number: Number(n) } : {}; };
  const cards = seq.map((c) => ({
    name: c.p.name, team: c.p.team, pos: c.p.pos, ...num(c.p), opp: c.opp, verdict: c.verdict, why: c.why,
    proj: `${round1(c.p.week)}`, ppg: `${round1(c.p.ppg)}`,
  }));
  const data = {
    episode: input.episode, eyebrow: eyebrow(`WEEK ${wk}`, "PPR"),
    title_top: "START OR SIT", title_gold: `WEEK ${wk}`, calls: cards,
    cta: "Which call do you disagree with?", footnote: `PPR. Projections as of posting.`,
  };
  const facts = {
    ids: seq.map((c) => c.p.id), week: wk,
    calls: seq.map((c) => ({ name: c.p.name, team: c.p.team, pos: c.p.pos, verdict: c.verdict, why: c.why, proj: round1(c.p.week), ppg: round1(c.p.ppg), last3: l3Of(intel, c.p), opp: c.opp, started: startedOf(intel, c.p) })),
  };
  return {
    data, facts,
    ask: `This is "Start/Sit in 30 Seconds", a TikTok with quick Week ${wk} verdicts: ${seq.map((c) => `${c.verdict} ${c.p.name}`).join(", ")}.
caption: the TikTok caption, max 300 characters, asks which call viewers disagree with, up to three hashtags at the end.`,
  };
}

export function onScreen(data: Record<string, unknown>): string[] {
  const d = data as { title_gold: string; eyebrow: string; footnote: string; calls: Array<{ opp: string; why: string; proj: string; ppg: string }> };
  return [d.title_gold, d.eyebrow, d.footnote, ...d.calls.flatMap((c) => [c.opp, c.why, c.proj, c.ppg])];
}
