/**
 * Perfect Lineup (social/templates/perfect-lineup): the best lineup anyone could have started last week, the
 * worst lineup of players who were projected as starters at their spot, and the one player (or smallest group)
 * who outscored that whole worst lineup by himself.
 */
import type { LabPlayer } from "@/lib/lab";
import type { BuildInput, BuildResult } from "./shared";
import { fullRecapWeek } from "../post-agent-timing";
import { eyebrow, round1, sum, weekPts, weeks } from "./shared";

export const id = "perfect-lineup";
export const offseason = false;

const SLOTS: Array<[string, string[]]> = [["QB", ["QB"]], ["RB", ["RB"]], ["RB", ["RB"]], ["WR", ["WR"]], ["WR", ["WR"]], ["TE", ["TE"]], ["FLEX", ["RB", "WR", "TE"]]];
const STARTERS: Record<string, number> = { QB: 12, RB: 24, WR: 24, TE: 12, K: 12, DEF: 12 };

interface Row { slot: string; p: LabPlayer; pts: number }

function fill(cands: Array<{ p: LabPlayer; pts: number }>, best: boolean, withKD: boolean): Row[] | null {
  const used = new Set<string>();
  const out: Row[] = [];
  const slots = withKD ? [...SLOTS, ["K", ["K"]] as [string, string[]], ["DEF", ["DEF"]] as [string, string[]]] : SLOTS;
  for (const [slot, ok] of slots) {
    const c = cands.filter((x) => ok.includes(x.p.pos) && !used.has(x.p.id)).sort((a, b) => (best ? b.pts - a.pts : a.pts - b.pts))[0];
    if (!c) return null;
    used.add(c.p.id);
    out.push({ slot, p: c.p, pts: c.pts });
  }
  return out;
}

export function build(input: BuildInput): BuildResult {
  const { pool, intel, extra } = input;
  // A complete week, and the latest one: never last week's lineup once this week's games have started.
  const W = fullRecapWeek(pool, intel);
  if (W === null) return { fail: "This week isn't finished, and last week's perfect lineup is old news." };
  if (W < 1) return { fail: "No finished week yet." };
  // Everyone who scored that week, hurt since or not (the pool is healthy players only: the week's top
  // back getting hurt on Monday night must not hand his spot to the next man).
  const everyone = input.league ?? pool.players;
  const played = everyone.map((p) => ({ p, pts: weekPts(intel, p.id, W) })).filter((x): x is { p: LabPlayer; pts: number } => x.pts !== null);
  const withKD = false; // the video is laid out for the seven skill spots
  const best = fill(played, true, withKD);
  if (!best) return { fail: `Not enough Week ${W} scores for a full lineup.` };
  // Season high at the position before and including this week.
  const posHigh = (pos: string) => Math.max(0, ...everyone.filter((p) => p.pos === pos).flatMap((p) => weeks(intel, p.id).filter((w) => w.w <= W).map((w) => w.ppr)));
  // Worst: players the projections had as starters at their spot coming in (pre-game projection rank), else season PPG before the week.
  const projW = (p: LabPlayer) => intel.projByWeek?.[p.id]?.[String(W)] ?? null;
  const before = (p: LabPlayer) => { const w = weeks(intel, p.id).filter((x) => x.w < W); return w.length >= 3 ? sum(w.map((x) => x.ppr)) / w.length : 0; };
  const useProj = played.filter((x) => projW(x.p) !== null).length > 100;
  const rankBy = (p: LabPlayer) => (useProj ? projW(p) ?? 0 : before(p));
  const starters = new Set<string>();
  for (const pos of Object.keys(STARTERS)) for (const x of played.filter((y) => y.p.pos === pos).sort((a, b) => rankBy(b.p) - rankBy(a.p)).slice(0, STARTERS[pos])) starters.add(x.p.id);
  const worst = fill(played.filter((x) => starters.has(x.p.id)), false, withKD);
  if (!worst) return { fail: "Couldn't build a worst lineup from projected starters." };
  const wTot = round1(sum(worst.map((r) => r.pts)));
  const bTot = round1(sum(best.map((r) => r.pts)));
  // Who outscored the whole worst lineup: one player if anyone did, else the fewest top scorers (max 3).
  const top = [...played].sort((a, b) => b.pts - a.pts);
  let beaters = top[0] && top[0].pts > wTot ? [top[0]] : null;
  if (!beaters) for (let n = 2; n <= 3 && !beaters; n++) if (sum(top.slice(0, n).map((x) => x.pts)) > wTot) beaters = top.slice(0, n);
  if (!beaters) return { fail: "The worst lineup wasn't bad enough to be beaten by three players." };
  // Same week, same lineups: once it has gone out (its beater is in recent), it's done until next week.
  if (beaters.every((x) => input.recent.has(x.p.id))) return { fail: `Week ${W}'s perfect lineup already went out.` };
  const beatTot = round1(sum(beaters.map((x) => x.pts)));
  const num = (p: LabPlayer) => { const n = (extra?.jerseys?.[p.id] ?? "").replace(/\D/g, ""); return n ? { number: Number(n) } : {}; };
  // What the one man did that week, from his recorded line: two short lines for under his points. No passers (their yards aren't in it).
  const did = (p: LabPlayer): { stats?: string[] } => {
    const u = (intel.usage?.[p.id] ?? []).find((x) => x.w === W);
    if (!u || typeof u.rec !== "number" || typeof u.recYd !== "number" || typeof u.tds !== "number" || !["RB", "WR", "TE"].includes(p.pos)) return {};
    const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;
    const tds = u.tds ? [many(u.tds, "TD", "TDs")] : [], catches = many(u.rec, "catch", "catches");
    if (p.pos !== "RB") return { stats: [catches, [`${u.recYd} yards`, ...tds].join(", ")] };
    return typeof u.rushYd === "number" ? { stats: [`${u.rushYd + u.recYd} yards`, [catches, ...tds].join(", ")] } : {};
  };
  const row = (r: Row, note?: string) => ({ slot: r.slot, name: r.p.name, team: r.p.team, pos: r.p.pos, ...num(r.p), pts: r.pts, ...(note ? { note } : {}) });
  const bestRows = best.map((r) => row(r, r.pts >= posHigh(r.p.pos) && ["QB", "RB", "WR", "TE"].includes(r.p.pos) ? `MOST BY A ${r.p.pos} THIS SEASON` : undefined));
  const line = beaters.length === 1 ? `${beaters[0]!.p.name.toUpperCase()} ALONE OUTSCORED IT` : `${beaters.length} PLAYERS OUTSCORED IT`;
  const data = {
    episode: input.episode, season: pool.season, week: W, eyebrow: eyebrow(`WEEK ${W}`, "PPR"), title_best: "PERFECT LINEUP", title_worst: "WORST LINEUP",
    best: { label: `Best possible Week ${W} lineup`, slots: bestRows, total: bTot },
    worst: { label: useProj ? "All projected starters at their spot" : "All starter-level by PPG coming in", slots: worst.map((r) => row(r)), total: wTot },
    beater: { line, players: beaters.map((x) => ({ name: x.p.name, team: x.p.team, pos: x.p.pos, ...num(x.p), ...(beaters!.length === 1 ? did(x.p) : {}), pts: x.pts })), total: beatTot },
    cta: "What did your lineup score?", cta_sub: "Comment it. No lying.",
  };
  const facts = {
    ids: [...best, ...worst].map((r) => r.p.id).concat(beaters.map((x) => x.p.id)).filter((v, i, a) => a.indexOf(v) === i),
    week: W, bestTotal: bTot, worstTotal: wTot, beaterTotal: beatTot,
    best: best.map((r) => ({ slot: r.slot, name: r.p.name, points: r.pts })), worst: worst.map((r) => ({ slot: r.slot, name: r.p.name, points: r.pts })),
    beaters: beaters.map((x) => ({ name: x.p.name, points: x.pts })), seasonHighs: bestRows.filter((r) => "note" in r).map((r) => r.name),
  };
  return {
    data, facts,
    ask: `This is "Perfect Lineup", a TikTok for Week ${W}: the best possible lineup (${bTot}), the worst lineup of projected starters (${wTot}), and ${beaters.map((x) => x.p.name).join(" + ")} outscoring that whole worst lineup (${beatTot}).
caption: the TikTok caption, max 300 characters, roasts the worst lineup without naming the player(s) who outscored it or the totals (they're the punchline), tells viewers to comment their own score, up to three hashtags at the end.`,
  };
}

export function onScreen(data: Record<string, unknown>): string[] {
  const d = data as { best: { label: string; slots: Array<{ name: string; pts: number }>; total: number }; worst: { label: string; slots: Array<{ name: string; pts: number }>; total: number }; beater: { players: Array<{ pts: number }>; total: number } };
  return [d.best.label, `${d.best.total} ${d.worst.total} ${d.beater.total}`, ...d.best.slots.map((s) => `${s.pts}`), ...d.worst.slots.map((s) => `${s.pts}`), ...d.beater.players.map((p) => `${p.pts}`)];
}
