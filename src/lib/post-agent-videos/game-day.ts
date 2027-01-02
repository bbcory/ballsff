/**
 * Game Day Breakdown (social/templates/game-day): one game, posted about three hours before kickoff.
 *
 * The game is the one kicking off soonest after the post time within four hours (the planner times the slot off
 * the day's last kickoff, so that's the primetime game); two at the same time go to the one with more fantasy
 * points projected on it. Every line is from the data:
 *  - The players to know: each side's top three projected, all playing (info.ts playingThisWeek).
 *  - Where the points are: a defense in the top or bottom 8 at a position this offense has a starter at.
 *  - Sneaky start: a non-stud (started in under 70% of leagues) projected over his own season with evidence.
 *  - Fade: someone people start, projected under his season with evidence. Never an every-week starter.
 *  - Not playing: starter-level players on either team who are out, on IR or not expected to play and played
 *    in the last four weeks (a season-long IR stint isn't news).
 *  - Weather only when it matters: outdoors with 15+ mph wind, 60%+ rain or snow, or 25°F and below.
 */
import type { LabPlayer } from "@/lib/lab";
import { isElite, isRelevant, playedWeeks } from "../post-agent-sense";
import type { BuildInput, BuildResult } from "./shared";
import { eyebrow, round1, teamName } from "./shared";
import { backupRole, defenseRanks, seasonStuds, etClock, floorOf, knownKickoff, l3Of, missingWhy, playingThisWeek, rankWords, shortName, startedOf, teamKey, theRank } from "./info";

export const id = "game-day";
export const offseason = false;

const SKILL = ["QB", "RB", "WR", "TE"];

/** The game this post is about: kicks off after `postAt`, within `hours`; latest first is the planner's choice. */
export function gameFor(players: LabPlayer[], games: Array<{ week: number; home: string; away: string }>, week: number, postAt: string | undefined, hours = 4) {
  const kick = new Map<string, string>();
  for (const p of players) if (p.kickoff && knownKickoff(p.kickoff)) kick.set(teamKey(p.team), p.kickoff);
  const from = postAt ? Date.parse(postAt) : Date.now();
  return games.filter((g) => g.week === week).map((g) => ({ home: teamKey(g.home), away: teamKey(g.away), kickoff: kick.get(teamKey(g.home)) ?? kick.get(teamKey(g.away)) ?? null }))
    .filter((g): g is { home: string; away: string; kickoff: string } => Boolean(g.kickoff) && Date.parse(g.kickoff!) > from && Date.parse(g.kickoff!) <= from + hours * 3_600_000);
}

export function build(input: BuildInput): BuildResult {
  const { pool, intel, extra } = input;
  const all = (input.league ?? pool.players) as LabPlayer[];
  const candidates = gameFor(all, intel.games ?? [], pool.week, input.postAt);
  if (!candidates.length) return { fail: "No game kicks off in the next four hours." };
  const projOn = (t: string) => all.filter((p) => teamKey(p.team) === t && SKILL.includes(p.pos) && playingThisWeek(p)).reduce((s, p) => s + p.week, 0);
  const game = candidates.sort((a, b) => Date.parse(a.kickoff) - Date.parse(b.kickoff) || (projOn(b.home) + projOn(b.away)) - (projOn(a.home) + projOn(a.away)))[0]!;
  const side = (t: string) => all.filter((p) => teamKey(p.team) === t && SKILL.includes(p.pos) && playingThisWeek(p, input.postAt)).sort((a, b) => b.week - a.week);
  const away = side(game.away), home = side(game.home);
  if (away.length < 2 || home.length < 2) return { fail: `Not enough confirmed players for ${game.away} at ${game.home}.` };
  const defs = defenseRanks(intel);
  const oppOf = (t: string) => (t === game.home ? game.away : game.home);
  const num = (p: LabPlayer) => { const n = (extra?.jerseys?.[p.id] ?? "").replace(/\D/g, ""); return n ? { number: Number(n) } : {}; };
  const star = (p: LabPlayer) => ({ name: p.name, short: shortName(p.name), pos: p.pos, team: teamKey(p.team), ...num(p), proj: `${round1(p.week)}` });

  // Calls: evidence has to back the projection, same bar as Start/Sit.
  const evidence = (p: LabPlayer, up: boolean) => {
    const d = defs.get(`${oppOf(teamKey(p.team))}|${p.pos}`), w = d ? rankWords(d) : null, l3 = l3Of(intel, p), ppg = round1(p.ppg);
    if (w && w.easy === up) return `Faces the defense that allows ${theRank(w)} PPR points to ${p.pos}s`;
    if (l3 != null && up && l3 >= ppg + 2.5 && l3 >= floorOf(p)) return `${l3} PPG over his last 3 (${ppg} on the season)`;
    if (l3 != null && !up && l3 <= ppg - 3) return `Just ${l3} PPG over his last 3 (${ppg} on the season)`;
    return null;
  };
  const studs = seasonStuds(all);
  const pool2 = [...away, ...home].filter((p) => isRelevant(p, intel) && !isElite(p) && !studs.has(p.id) && !backupRole(p));
  const sneaky = pool2.filter((p) => (startedOf(intel, p) ?? 50) < 70 && p.week >= floorOf(p) && p.week >= p.ppg + Math.max(1, p.ppg * 0.08))
    .map((p) => ({ p, why: evidence(p, true) })).filter((x): x is { p: LabPlayer; why: string } => Boolean(x.why)).sort((a, b) => (b.p.week - b.p.ppg) - (a.p.week - a.p.ppg))[0];
  const fade = pool2.filter((p) => p.id !== sneaky?.p.id && ((startedOf(intel, p) ?? 0) >= 40 || p.ppg >= floorOf(p)) && p.week <= p.ppg - Math.max(1, p.ppg * 0.1))
    .map((p) => ({ p, why: evidence(p, false) })).filter((x): x is { p: LabPlayer; why: string } => Boolean(x.why)).sort((a, b) => (b.p.ppg - b.p.week) - (a.p.ppg - a.p.week))[0];
  // Where the points are: one line per offense at most, the clearest edge (soft or tough) at a position it actually starts.
  const edges: Array<{ text: string; team: string; s: number }> = [];
  for (const [t, list] of [[game.away, away], [game.home, home]] as const) {
    let best: { text: string; team: string; s: number } | null = null;
    for (const pos of SKILL) {
      const starter = list.find((p) => p.pos === pos && p.week >= floorOf(p) * 0.8);
      // The calls already cover their own player; an edge line about him again is filler.
      if (starter && (starter.id === sneaky?.p.id || starter.id === fade?.p.id)) continue;
      const d = defs.get(`${oppOf(t)}|${pos}`), w = d ? rankWords(d) : null;
      if (!starter || !d || !w) continue;
      const s = 9 - w.n;
      if (!best || s > best.s) best = { text: `${oppOf(t)} allows ${theRank(w)} PPR points to ${pos}s (${d.ppg} a game). ${w.easy ? "Good news" : "Tough draw"} for ${shortName(starter.name)}.`, team: t, s };
    }
    if (best) edges.push(best);
  }

  if (!sneaky && !fade && !edges.length) return { fail: "Nothing in this game worth a breakdown." };

  // Not playing: real starters whose absence is recent.
  const last = intel.lastWeek ?? pool.week - 1;
  const outs = all.filter((p) => [game.away, game.home].includes(teamKey(p.team)) && SKILL.includes(p.pos) && p.games >= 3 && p.ppg >= floorOf(p) * 0.9)
    .map((p) => ({ p, why: missingWhy(p) })).filter((x): x is { p: LabPlayer; why: string } => Boolean(x.why) && playedWeeks(intel, x.p.id).some((w) => w >= last - 3))
    .sort((a, b) => b.p.ppg - a.p.ppg).slice(0, 3);

  const wx = (intel.weather ?? []).find((w) => teamKey(w.home) === game.home);
  const weather = wx && !wx.dome ? [
    (wx.windMph ?? 0) >= 15 ? `${wx.windMph} mph wind` : null,
    (wx.precipPct ?? 0) >= 60 ? `${wx.precipPct}% chance of rain or snow` : null,
    wx.tempF != null && wx.tempF <= 25 ? `${wx.tempF}°F at kickoff` : null,
  ].filter(Boolean).join(", ") : "";

  const when = etClock(game.kickoff);
  const call = (x: { p: LabPlayer; why: string } | undefined) => x ? { ...star(x.p), why: x.why, ppg: `${round1(x.p.ppg)}` } : null;
  const data = {
    episode: input.episode, eyebrow: eyebrow(`WEEK ${pool.week}`, "GAME DAY"),
    title_top: "GAME DAY BREAKDOWN", when: `${when.day} · ${when.time}`,
    away: { code: game.away, name: teamName(game.away) }, home: { code: game.home, name: teamName(game.home) },
    stars: { away: away.slice(0, 3).map(star), home: home.slice(0, 3).map(star) },
    edges: edges.map((e) => e.text), sneaky: call(sneaky), fade: call(fade),
    outs: outs.map((o) => {
      // Who takes the work: the healthy teammate at his position projected highest this week.
      const next = (teamKey(o.p.team) === game.away ? away : home).filter((p) => p.pos === o.p.pos)[0];
      return { name: o.p.name, team: teamKey(o.p.team), pos: o.p.pos, ...num(o.p), why: o.why, ppg: `${round1(o.p.ppg)}`, ...(next ? { next: next.name, nextProj: `${round1(next.week)}` } : {}) };
    }),
    weather: weather ? `Weather: ${weather}.` : "", cta: "Who are you starting from this one?",
  };
  const facts = {
    ids: [...away.slice(0, 3), ...home.slice(0, 3), ...(sneaky ? [sneaky.p] : []), ...(fade ? [fade.p] : [])].map((p) => p.id),
    week: pool.week, away: teamName(game.away), home: teamName(game.home), kickoff: game.kickoff, when: data.when,
    stars: data.stars, edges: data.edges, sneaky: data.sneaky, fade: data.fade, outs: data.outs, weather: data.weather,
  };
  return {
    data, facts,
    ask: `This is "Game Day Breakdown", a TikTok on ${teamName(game.away)} at ${teamName(game.home)}${sneaky ? `, sneaky start ${sneaky.p.name}` : ""}${fade ? `, expect less from ${fade.p.name}` : ""}.
caption: the TikTok caption, max 300 characters, names the game, asks who viewers are starting from it, up to three hashtags at the end.`,
  };
}

export function onScreen(data: Record<string, unknown>): string[] {
  type P = { proj: string; why?: string; ppg?: string } | null;
  const d = data as { eyebrow: string; when: string; edges: string[]; weather: string; stars: { away: P[]; home: P[] }; sneaky: P; fade: P; outs: Array<{ why: string; ppg: string; nextProj?: string }> };
  const ps = [...d.stars.away, ...d.stars.home, d.sneaky, d.fade].filter(Boolean) as Array<NonNullable<P>>;
  return [d.eyebrow, d.when, d.weather, ...d.edges, ...ps.flatMap((p) => [p.proj, p.why ?? "", p.ppg ?? ""]), ...d.outs.flatMap((o) => [o.why, o.ppg, o.nextProj ?? ""])];
}
