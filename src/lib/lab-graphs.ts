import type { LabPlayer } from "./lab";
import type { LabIntel, UsageWeek } from "./lab-boards";
import { trendValue, type TrendKey } from "./trends-board";

export type GraphGroup = "Usage" | "Efficiency" | "Running backs" | "Quarterbacks" | "Outcomes";
export interface GraphMetric {
  key: string; label: string; unit: string; group: GraphGroup; source: string;
  definition: string; read: string; positions: string[];
  value: (intel: LabIntel, id: string, u: UsageWeek) => number | null;
}
const skill = ["QB", "RB", "WR", "TE"];
const receivers = ["RB", "WR", "TE"];
const trend = (key: TrendKey) => (intel: LabIntel, id: string, u: UsageWeek) => trendValue(intel, id, u.w, key);
const finite = (v: unknown): number | null => typeof v === "number" && Number.isFinite(v) ? v : null;
const ratio = (a: number | null | undefined, b: number | null | undefined) => a == null || b == null || b <= 0 ? null : a / b;

export const GRAPH_METRICS: GraphMetric[] = [
  { key: "targets", label: "Targets", unit: "/game", group: "Usage", source: "nflverse weekly player stats", positions: receivers, definition: "Passes directed at this player, whether caught or not. Each dot compares his average targets with actual PPR points over the same recorded games.", read: "High volume with modest scoring can flag opportunity—but target quality and touchdowns still matter.", value: (_i, _id, u) => finite(u.tgt) },
  { key: "airYards", label: "Air yards", unit: "yd/game", group: "Usage", source: "nflverse weekly player stats", positions: receivers, definition: "Total distance targeted passes travel downfield, before yards after the catch. This is yardage, not air-yard share.", read: "Air yards show downfield opportunity, not guaranteed catches or future points.", value: (_i, _id, u) => finite(u.x?.["air_yd"]) },
  { key: "opportunity", label: "Carries + targets", unit: "/game", group: "Usage", source: "nflverse weekly player stats", positions: receivers, definition: "Rushing attempts plus receiving targets. A target counts even if incomplete; this is opportunity volume, not touches or a weighted expected-points model.", read: "Compare players at the same position: targets usually have more PPR value than carries.", value: (_i, _id, u) => u.tgt == null ? null : u.car + u.tgt },
  { key: "targetShare", label: "Target share", unit: "%", group: "Usage", source: "nflverse weekly player stats", positions: receivers, definition: "Percentage of his team's recorded targets directed at him. The season view averages recorded game shares, not season target totals.", read: "A sustained rise can signal a bigger role; check the sample and missed games.", value: trend("tgtShare") },
  { key: "airShare", label: "Air-yard share", unit: "%", group: "Usage", source: "nflverse weekly player stats", positions: receivers, definition: "His percentage of team targeted air yards. Unlike total air yards, this measures his role relative to teammates.", read: "A high share highlights downfield involvement, even when catches have not converted it into points.", value: trend("air") },
  { key: "snap", label: "Snap share", unit: "%", group: "Usage", source: "nflverse / PFR snap counts", positions: skill, definition: "Percentage of team offensive snaps played. Missing snap records leave gaps rather than counting as zero.", read: "Playing time is a foundation for opportunity, but being on the field does not guarantee a target or carry.", value: trend("snap") },
  { key: "routes", label: "Route participation", unit: "%", group: "Usage", source: "PFF Pro receiving charting", positions: receivers, definition: "PFF's recorded route-participation rate. This is distinct from offensive snap share.", read: "Routes describe passing-game involvement; compare the rate with targets and production.", value: trend("pff_routeRate") },
  { key: "redzone", label: "Red-zone opportunities", unit: "/game", group: "Usage", source: "nflverse play-by-play", positions: receivers, definition: "Recorded carries and targeted pass plays inside the opponent's 20. These are opportunities, not touchdowns; absent records are not assumed to be zero.", read: "Close-range involvement can support touchdown upside, but a small sample can swing sharply.", value: trend("rz") },
  { key: "deep", label: "Deep target rate", unit: "%", group: "Usage", source: "nflverse play-by-play", positions: receivers, definition: "Share of his targets thrown 20+ yards past the line of scrimmage, per game. Deep targets are the boom-or-bust looks: fewer catches, bigger plays.", read: "A high rate with a low catch rate can still pay off in spike weeks; a low rate usually means steadier, shorter PPR volume.", value: trend("deepRate") },
  { key: "endZone", label: "End-zone targets", unit: "/game", group: "Usage", source: "nflverse play-by-play", positions: receivers, definition: "Targets thrown into the end zone (air yards at least the distance to the goal line). Counted from play-by-play; 0 when he had targets but none in the end zone.", read: "End-zone looks are the most touchdown-heavy targets. A few per game is rare and strong; small samples swing.", value: trend("ezTgt") },
  { key: "unrealized", label: "Air yards not caught", unit: "yd/game", group: "Usage", source: "nflverse play-by-play", positions: receivers, definition: "Air yards on his targets that fell incomplete, per game. It measures downfield opportunity that didn't turn into yards.", read: "Lots of uncaught air yards with low points can mean the role is better than the results — or that the passes aren't catchable.", value: trend("uay") },
  { key: "expected", label: "Expected vs. actual", unit: "PPR/game", group: "Efficiency", source: "ffverse ffopportunity + nflverse", positions: skill, definition: "Expected PPR based on recorded opportunities versus actual PPR in those same games. Expected fantasy points are not EPA and are not this week's projection.", read: "Above the diagonal means actual scoring beat expected opportunity. Below it means the opposite—not an automatic buy or sell.", value: trend("xfp") },
  { key: "separation", label: "Separation", unit: "yd", group: "Efficiency", source: "NFL Next Gen Stats via nflverse", positions: ["WR", "TE"], definition: "Next Gen Stats' average distance from the nearest defender on tracked receiving plays. This is a tracking metric in yards, not a PFF grade.", read: "More separation can help catches, but depth, coverage and which plays are tracked affect the comparison.", value: trend("sep") },
  { key: "yprr", label: "Yards per route", unit: "yd/route", group: "Efficiency", source: "PFF Pro receiving charting", positions: receivers, definition: "Receiving yards divided by routes run, as recorded by PFF. Only source-backed weekly values are shown.", read: "Efficiency per route adds context beyond raw yards; avoid overreacting to a few routes.", value: trend("pff_yprr") },
  { key: "adot", label: "Target depth (aDOT)", unit: "yd", group: "Efficiency", source: "NFL Next Gen Stats via nflverse", positions: receivers, definition: "Average intended downfield distance of tracked targets. Deep targets and short targets create different risk and catch profiles.", read: "Higher does not always mean better—short targets can be reliable PPR volume.", value: trend("adot") },
  { key: "yac", label: "Yards after catch", unit: "yd/game", group: "Efficiency", source: "nflverse weekly player stats", positions: receivers, definition: "Receiving yardage gained after the catch. Compare only games with both YAC and PPR records.", read: "YAC can reflect player skill, short-target volume and scheme—not just one cause.", value: trend("yac") },
  { key: "drops", label: "Drop rate", unit: "%", group: "Efficiency", source: "PFR advanced stats via nflverse", positions: receivers, definition: "Recorded drops divided by targets in each game. Missing drop data stays unavailable, not zero.", read: "A few drops on limited targets can create a large percentage. Read the game count alongside the rate.", value: trend("dropRate") },
  { key: "contested", label: "Contested catch rate", unit: "%", group: "Efficiency", source: "PFF Pro receiving charting", positions: receivers, definition: "PFF's percentage of contested catch opportunities converted. This is not the number of contested targets.", read: "Coverage and sample size matter; a strong percentage alone does not establish a dependable role.", value: trend("pff_cRate") },
  { key: "slot", label: "Slot alignment", unit: "%", group: "Usage", source: "PFF Pro receiving alignment", positions: receivers, definition: "PFF's recorded slot alignment percentage. It is alignment share, not slot target share, and pass direction is never used as a substitute.", read: "Compare with outside alignment to understand where a player is used, not to infer an exact matchup.", value: trend("pff_slot") },
  { key: "outside", label: "Outside alignment", unit: "%", group: "Usage", source: "PFF Pro receiving alignment", positions: receivers, definition: "PFF's recorded wide/outside alignment percentage. Slot, outside and inline rates are kept separate.", read: "A role shift can change the kinds of coverage faced. It does not independently change our projection.", value: trend("pff_wide") },
  { key: "carries", label: "Carries", unit: "/game", group: "Running backs", source: "nflverse weekly player stats", positions: ["RB"], definition: "Recorded rushing attempts per game. The scatter compares workload and actual PPR in the same sample.", read: "Volume can support a floor; receptions, efficiency and goal-line work explain why similar carry totals score differently.", value: (_i, _id, u) => finite(u.car) },
  { key: "goalLine", label: "Goal-line carries", unit: "/game", group: "Running backs", source: "nflverse play-by-play", positions: ["RB"], definition: "Recorded rushing attempts inside the opponent's five-yard line. A missing record is not automatically a zero-carry game.", read: "These are valuable chances, not promised scores. Look for repeated involvement over multiple games.", value: trend("gl") },
  { key: "carryShare", label: "Carry share", unit: "%", group: "Running backs", source: "nflverse weekly player/team carries", positions: ["RB"], definition: "Percentage of recorded team carries taken by this player, including teammates' and quarterbacks' runs in the denominator.", read: "Use with targets and snap share to distinguish the rushing role from the whole backfield role.", value: trend("carShare") },
  { key: "ypc", label: "Yards per carry", unit: "yd/carry", group: "Running backs", source: "nflverse weekly player stats", positions: ["RB"], definition: "Rushing yards divided by carries for each recorded game, averaged over the selected sample. Games with no carries are excluded.", read: "One long run can inflate efficiency; use the volume chart before drawing a conclusion.", value: (_i, _id, u) => ratio(u.rushYd, u.car) },
  { key: "hvt", label: "High-value touches", unit: "/game", group: "Running backs", source: "nflverse weekly stats + play-by-play", positions: ["RB"], definition: "Targets plus carries inside the opponent's 10 — the touches worth the most fantasy points for a running back.", read: "Backs with more high-value touches score more points per touch; early-down-only backs rarely do.", value: trend("hvt") },
  { key: "deepThrows", label: "Deep throw rate", unit: "%", group: "Quarterbacks", source: "nflverse play-by-play", positions: ["QB"], definition: "Share of his pass attempts thrown 20+ yards downfield.", read: "Aggressive passers create bigger weeks for their receivers; it also brings more incompletions and interceptions.", value: trend("deepAttRate") },
  { key: "scrambles", label: "Scrambles", unit: "/game", group: "Quarterbacks", source: "nflverse play-by-play", positions: ["QB"], definition: "Called pass plays he turned into runs. Designed runs are not included.", read: "Scramble yards are bonus rushing points that don't need designed runs.", value: trend("scr") },
  { key: "attempts", label: "Pass attempts", unit: "/game", group: "Quarterbacks", source: "nflverse weekly player stats", positions: ["QB"], definition: "Recorded passing attempts per game, compared with actual PPR quarterback points in those games.", read: "Passing volume alone is incomplete: rushing, touchdowns and turnovers also drive quarterback scoring.", value: (_i, _id, u) => finite(u.att) },
  { key: "qbRuns", label: "QB rushing attempts", unit: "/game", group: "Quarterbacks", source: "nflverse weekly player stats", positions: ["QB"], definition: "All recorded quarterback rushing attempts. This dataset does not separate designed runs, scrambles and kneels.", read: "Rushing involvement can add fantasy value, but attempts are not all equally valuable.", value: (_i, _id, u) => finite(u.car) },
  { key: "pressure", label: "Pressure rate", unit: "%", group: "Quarterbacks", source: "PFF Pro pressure charting", positions: ["QB"], definition: "PFF's percentage of pressured dropbacks. This is charted pressure, not a sacks-plus-QB-hits proxy.", read: "Pressure can make passing less stable. Protection, opponent and rushing response all matter.", value: trend("pff_pressPct") },
  { key: "floor", label: "Season floor vs. ceiling", unit: "PPR", group: "Outcomes", source: "nflverse recorded weekly scoring", positions: skill, definition: "20th-percentile and 80th-percentile actual PPR games in this sample. These are observed outcomes, not limits around this week's projection.", read: "Top-right shows stronger observed low and high outcomes. Small samples are less dependable.", value: (_i, _id, u) => u.ppr },
  { key: "consistency", label: "Scoring consistency", unit: "PPR SD", group: "Outcomes", source: "nflverse recorded weekly scoring", positions: skill, definition: "Standard deviation of actual PPR games: how widely results varied around the player's average. Lower means steadier, not necessarily better.", read: "Left with high points means steady production. Right means larger swings over this sample.", value: (_i, _id, u) => u.ppr },
  { key: "boom", label: "Boom-game rate", unit: "%", group: "Outcomes", source: "nflverse recorded weekly scoring", positions: skill, definition: "Percentage of recorded games reaching at least 1.5 times this sample's average PPR and at least 10 PPR points.", read: "A high rate shows past spikes, not a probability forecast for the next game.", value: (_i, _id, u) => u.ppr },
];

export interface GraphPoint { id: string; name: string; pos: string; team: string; x: number; y: number; games: number; weeks: number[]; avg?: number; rank?: number }

/** Keep the top N by actual PPR per game in the same sample window; a pinned player stays visible with his rank. */
export function topGraphPoints(points: GraphPoint[], top: number, pinId?: string | null): GraphPoint[] {
  const ranked = [...points].sort((a, b) => (b.avg ?? b.y) - (a.avg ?? a.y)).map((p, i) => ({ ...p, rank: i + 1 }));
  if (!top) return ranked;
  const kept = ranked.slice(0, top);
  const pin = pinId ? ranked.find((p) => p.id === pinId && p.rank! > top) : undefined;
  return pin ? [...kept, pin] : kept;
}
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
export const graphRound = (v: number) => Math.round(v * 10) / 10;
const quantile = (v: number[], fraction: number) => [...v].sort((a, b) => a - b)[Math.floor((v.length - 1) * fraction)] ?? 0;

/** Both axes use exactly the same recorded weeks; missing values never become zeros. */
export function graphPoints(players: LabPlayer[], intel: LabIntel | null, metric: GraphMetric, pos: string, window: number, minGames: number, ids?: Set<string>): GraphPoint[] {
  if (!intel) return [];
  return players.flatMap((p) => {
    if (!metric.positions.includes(p.pos) || (pos !== "ALL" && p.pos !== pos) || (ids && !ids.has(p.id))) return [];
    const end = Math.min(intel.lastWeek ?? intel.week - 1, intel.week - 1);
    const rows = (intel.usage[p.id] ?? []).filter((u) => u.w <= end && (!window || u.w > end - window)).sort((a, b) => a.w - b.w);
    const paired = rows.flatMap((u) => { const x = metric.value(intel, p.id, u); return x == null || !Number.isFinite(x) || !Number.isFinite(u.ppr) ? [] : [{ x, y: u.ppr, w: u.w }]; });
    if (paired.length < minGames) return [];
    const ys = paired.map((r) => r.y); const avg = mean(ys);
    let x = mean(paired.map((r) => r.x)), y = avg;
    if (metric.key === "floor") { x = quantile(ys, 0.2); y = quantile(ys, 0.8); }
    if (metric.key === "consistency") x = Math.sqrt(mean(ys.map((v) => (v - avg) ** 2)));
    if (metric.key === "boom") x = 100 * ys.filter((v) => v >= Math.max(10, avg * 1.5)).length / ys.length;
    return [{ id: p.id, name: p.name, pos: p.pos, team: p.team, x: graphRound(x), y: graphRound(y), games: paired.length, weeks: paired.map((r) => r.w), avg: graphRound(avg) }];
  }).sort((a, b) => b.y - a.y);
}

export function graphSeries(intel: LabIntel, id: string, metric: GraphMetric, window: number) {
  const end = Math.min(intel.lastWeek ?? intel.week - 1, intel.week - 1);
  const start = window ? Math.max(1, end - window + 1) : 1;
  return Array.from({ length: Math.max(0, end - start + 1) }, (_, i) => {
    const week = start + i;
    const u = intel.usage[id]?.find((r) => r.w === week);
    const value = u ? metric.value(intel, id, u) : null;
    return { week, label: `W${week}`, value: value == null ? null : graphRound(value), points: u?.ppr ?? null };
  });
}