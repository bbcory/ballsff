/**
 * Turn the console's choices into on-air scenes (tested in tests/stream-console.test.ts).
 * Every number comes from the public preset snapshot (pool + intel) or the
 * viewer's own ticket — the same data the Lab shows. PFF stays out: the
 * on-air screen is public.
 */
import type { LabPlayer } from "@/lib/lab";
import type { LabIntel } from "@/lib/lab-boards";
import { usageMovers } from "@/lib/lab-boards";
import type { StreamSubmission } from "@/lib/creator";
import { playerPhotoSources } from "@/lib/player-photo";
import { explainStartSit } from "@/lib/start-sit-reasoning";
import { buildForecasts } from "@/lib/prediction-engine";
import { depthChart } from "@/lib/player-context";
import { pickWaivers, waiverBoard } from "@/lib/waiver-picks";
import { SCORING_PRESETS } from "@/lib/lab";
import { gameLine } from "@/components/creator/graphic-model";
import { statSheet } from "@/components/creator/stat-sheet";
import { numOf, splitName } from "@/components/creator/graphic-design-model";
import type { PlayerLite, SceneModel, StatLite } from "@/lib/stream-console";
import type { QueueGroup } from "@/lib/stream-console";

export function lite(p: LabPlayer): PlayerLite {
  const { first, last } = splitName(p.name);
  return { id: p.id, name: p.name, first, last, pos: p.pos, team: p.team, opp: p.opp ?? "", photo: playerPhotoSources(p)[0] ?? null, proj: p.week, avg: p.ppg, injury: p.injury ?? "" };
}

const byIds = (ids: string[], players: LabPlayer[]) => ids.map((id) => players.find((p) => p.id === id)).filter((p): p is LabPlayer => Boolean(p));

export function questionScene(g: QueueGroup, players: LabPlayer[], intel: LabIntel | null, showModel: boolean): Extract<SceneModel, { kind: "question" }> {
  const s: StreamSubmission = g.lead;
  const A = byIds(s.side_a, players), B = byIds(s.side_b, players);
  let model = "";
  if (showModel) {
    if (s.mode === "start_sit" && A[0] && B[0]) model = explainStartSit([A[0], B[0]], intel).summary ?? "";
    else if (s.mode === "trade") { const va = A.reduce((t, p) => t + p.value, 0), vb = B.reduce((t, p) => t + p.value, 0); model = `Value Grade total — gives ${Math.round(va)}, gets ${Math.round(vb)}. Roster fit and league scoring can change it.`; }
    else if (s.mode === "lineup") model = `${A.reduce((t, p) => t + p.week, 0).toFixed(1)} projected points from these starters.`;
  }
  return { kind: "question", ticket: s.ticket, handle: s.viewer_handle, mode: s.mode, scoring: SCORING_PRESETS.find((p) => p.key === s.preset)?.label ?? s.preset.toUpperCase(), note: s.note, sides: [A.map(lite), B.map(lite)], slots: s.slots, asked: g.all.length, model };
}

/** "7.5 → 22.0" facts become a value with where it came from. */
function stat(label: string, value: string): StatLite {
  if (value.includes("→")) { const [from, to] = value.split("→").map((x) => x.trim()); return { label, value: (to ?? value).replace(/\s*last 3$/, ""), from }; }
  return { label, value };
}

export function playerScene(p: LabPlayer, intel: LabIntel | null): Extract<SceneModel, { kind: "player" }> {
  const sheet = statSheet(p, intel);
  const facts = sheet.sections.find((s) => s.kind === "facts");
  const usage = sheet.sections.find((s) => s.kind === "usage");
  const weeks = [...(intel?.usage[p.id] ?? [])].sort((a, b) => a.w - b.w);
  const last = weeks[weeks.length - 1];
  return {
    kind: "player",
    player: lite(p),
    hero: { label: `${sheet.headline.unit}${sheet.headline.sub ? ` · ${sheet.headline.sub}` : ""}`, value: sheet.headline.value },
    stats: facts?.kind === "facts" ? facts.facts.map((f) => stat(f.label, f.value)).filter((t) => t.value.length <= 9) : [],
    series: usage?.kind === "usage" && usage.points.length >= 3 ? { label: usage.title.replace(/ by week$/i, ""), points: usage.points.map((u) => ({ x: `W${u.w}`, v: u.touches })) } : weeks.length >= 3 ? { label: "Fantasy points", points: weeks.slice(-8).map((u) => ({ x: `W${u.w}`, v: u.ppr })) } : null,
    line: last ? `W${last.w}: ${gameLine(last, p.pos)} · ${last.ppr.toFixed(1)} pts` : "",
  };
}

export function compareScene(ps: LabPlayer[], intel: LabIntel | null): Extract<SceneModel, { kind: "compare" }> {
  const sheets = ps.map((p) => statSheet(p, intel));
  const factsOf = (i: number) => { const f = sheets[i]?.sections.find((s) => s.kind === "facts"); return f?.kind === "facts" ? f.facts : []; };
  const rows: { label: string; values: string[]; best: number | null }[] = [];
  const add = (label: string, values: string[], lowerBetter = false) => {
    const nums = values.map((v) => numOf(v.includes("→") ? v.split("→").pop()!.trim() : v));
    const have = nums.filter((n): n is number => n !== null);
    let best: number | null = null;
    if (have.length >= 2 && new Set(have).size > 1) { const target = lowerBetter ? Math.min(...have) : Math.max(...have); best = nums.indexOf(target); }
    rows.push({ label, values: values.map((v) => (v.includes("→") ? v.split("→").pop()!.trim().replace(/\s*last 3$/, "") : v)), best });
  };
  add("Projection", ps.map((p) => (p.week > 0 ? p.week.toFixed(1) : "—")));
  add("Season avg", ps.map((p) => (p.ppg > 0 ? p.ppg.toFixed(1) : "—")));
  const labels = factsOf(0).map((f) => f.label).filter((l) => !/^(ppr points a game|this week)$/i.test(l) && ps.every((_, i) => factsOf(i).some((f) => f.label === l)));
  for (const l of labels.slice(0, 4)) add(l, ps.map((_, i) => factsOf(i).find((f) => f.label === l)?.value ?? "—"));
  add("Ceiling", ps.map((p) => (p.ceiling > 0 ? p.ceiling.toFixed(1) : "—")));
  add("Floor", ps.map((p) => (p.floor > 0 ? p.floor.toFixed(1) : "—")));
  return { kind: "compare", players: ps.map(lite), rows: rows.slice(0, 8) };
}

export type BoardKey = "waivers" | "buy" | "sell" | "risers" | "rank-QB" | "rank-RB" | "rank-WR" | "rank-TE";
export const BOARDS: { key: BoardKey; label: string }[] = [
  { key: "waivers", label: "Waiver adds" }, { key: "risers", label: "Usage risers" }, { key: "buy", label: "Buy low" }, { key: "sell", label: "Sell high" },
  { key: "rank-QB", label: "QB rankings" }, { key: "rank-RB", label: "RB rankings" }, { key: "rank-WR", label: "WR rankings" }, { key: "rank-TE", label: "TE rankings" },
];
const clip = (t: string, n = 64) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t);

export function boardScene(key: BoardKey, players: LabPlayer[], intel: LabIntel | null, week: number): Extract<SceneModel, { kind: "board" }> {
  if (key === "waivers") {
    const roles = depthChart(players, intel?.usage);
    const picks = pickWaivers(waiverBoard(players, intel, roles, { forecasts: buildForecasts(players, intel) }), 8);
    return { kind: "board", title: "Waiver adds", sub: `Week ${week} · under 45% rostered`, rows: picks.map((w) => ({ player: lite(w.player), value: `${Math.round(w.rostered)}%`, unit: "rostered", note: clip(w.reason) })) };
  }
  if (key === "buy" || key === "sell") {
    const call = key === "buy" ? "buy_low" : "sell_high";
    const list = buildForecasts(players, intel).filter((f) => f.call === call).sort((a, b) => b.strength - a.strength).slice(0, 8);
    return { kind: "board", title: key === "buy" ? "Buy low" : "Sell high", sub: `BB model · Week ${week}`, rows: list.map((f) => ({ player: lite(f.player), value: f.player.week.toFixed(1), unit: "proj", note: clip(f.support[0] ? `${f.support[0].label} ${f.support[0].value}` : "") })) };
  }
  if (key === "risers") {
    const movers = usageMovers(players, intel, { window: 2, dir: "up" }).slice(0, 8);
    return { kind: "board", title: "Usage risers", sub: "Last 2 games vs before", rows: movers.map((m) => ({ player: lite(m.player), value: `+${Math.round(m.jump * 10) / 10}`, unit: m.kind, note: `${Math.round(m.before * 10) / 10} → ${Math.round(m.now * 10) / 10} ${m.kind} a game` })) };
  }
  const pos = key.slice(5);
  const list = players.filter((p) => p.pos === pos && p.week > 0).sort((a, b) => b.week - a.week).slice(0, 8);
  return { kind: "board", title: `${pos} rankings`, sub: `Week ${week} · projected points`, rows: list.map((p) => ({ player: lite(p), value: p.week.toFixed(1), unit: "proj", note: p.opp ? `vs ${p.opp}` : "" })) };
}

export interface GameIn { externalId: string; status: "pre" | "in" | "post"; statusDetail: string; isRedZone: boolean; possession: string; home: { code: string; logo: string; score: number; record: string }; away: { code: string; logo: string; score: number; record: string } }
export function scoresScene(title: string, games: GameIn[]): Extract<SceneModel, { kind: "scores" }> {
  const order = { in: 0, pre: 1, post: 2 } as const;
  const sorted = [...games].sort((a, b) => order[a.status] - order[b.status]);
  const team = (t: GameIn["home"], g: GameIn) => ({ code: t.code, logo: t.logo, score: g.status === "pre" ? null : t.score, record: t.record, possession: g.status === "in" && Boolean(g.possession) && g.possession === t.code });
  return { kind: "scores", title, games: sorted.map((g) => ({ id: g.externalId, away: team(g.away, g), home: team(g.home, g), status: g.status, detail: g.statusDetail, red: g.status === "in" && g.isRedZone })) };
}
