/**
 * Full fantasy outlook for one player across three horizons (this week, rest
 * of season, dynasty). Built only from loaded preset intel plus the player's
 * recorded age; missing facts are omitted, never guessed.
 */
import type { LabPlayer } from "@/lib/lab";
import type { LabIntel } from "@/lib/lab-boards";
import { ageCurve, dynastyAgeMultiplier } from "@/lib/dynasty-rank";
import { defenseVs, gradeFromRank, ordinal, recentEvidence, upcomingGames } from "./graphic-model";

export type OutlookTone = "good" | "bad" | "neutral";
export interface OutlookTile { key: string; label: string; value: string; sub?: string | undefined; tone?: OutlookTone | undefined }
export interface OutlookHorizon { key: "week" | "ros" | "dynasty"; title: string; tiles: OutlookTile[] }
export interface OutlookModel {
  horizons: OutlookHorizon[];
  schedule: { w: number; opp: string; grade?: string | undefined; tone?: OutlookTone | undefined }[];
  playoffs: { w: number; opp: string; grade?: string | undefined; tone?: OutlookTone | undefined }[];
  path: { year: number; age: number; level: number }[];
  windowLabel: string | null;
}
export interface PlayerAge { age: number | null; yearsExp: number | null }

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const f1 = (n: number) => n.toFixed(1);
const toneOfRank = (rank: number, of: number): OutlookTone => (rank <= of / 3 ? "good" : rank > (of * 2) / 3 ? "bad" : "neutral");

export function dynastyWindow(mult: number) {
  return mult >= 1.1 ? "Ascending" : mult >= 0.92 ? "Prime window" : mult >= 0.65 ? "Win-now asset" : "Cliff watch";
}

export function outlookModel(player: LabPlayer, intel: LabIntel | null | undefined, pool: LabPlayer[], age: PlayerAge | null): OutlookModel {
  const recent = recentEvidence(player, intel);
  const def = defenseVs(intel, player.opp, player.pos);
  const odds = intel?.odds.find((o) => o.home === player.team || o.away === player.team);
  const implied = odds ? (odds.home === player.team ? odds.impliedHome : odds.impliedAway) : null;
  const same = pool.filter((p) => p.pos === player.pos);
  const rosRank = [...same].sort((a, b) => b.perWeek - a.perWeek).findIndex((p) => p.id === player.id) + 1;
  const playoffRank = [...same].sort((a, b) => b.playoffTotal - a.playoffTotal).findIndex((p) => p.id === player.id) + 1;

  const week: OutlookTile[] = [
    { key: "w_proj", label: "Projection", value: f1(player.week), sub: player.posRank ? `${player.pos}${player.posRank} this week` : undefined, tone: "good" },
    { key: "w_range", label: "Floor – ceiling", value: `${f1(Math.min(player.floor, player.week))}–${f1(player.ceiling)}` },
  ];
  if (player.opp) week.push({ key: "w_matchup", label: `Matchup vs ${player.opp}`, value: def?.grade ?? player.opp, sub: def && isNum(def.season) ? `${ordinal(def.rank)}-most to ${player.pos}s · ${f1(def.season)}/g` : undefined, tone: def ? toneOfRank(def.rank, def.of) : undefined });
  if (isNum(implied)) week.push({ key: "w_vegas", label: "Team implied pts", value: f1(implied), sub: isNum(odds?.total) ? `O/U ${f1(odds.total)}` : undefined, tone: implied >= 24 ? "good" : implied < 19 ? "bad" : "neutral" });
  if (player.injury) week.push({ key: "w_injury", label: "Status", value: player.injury, tone: "bad" });

  const ros: OutlookTile[] = [
    { key: "r_rate", label: "ROS points / week", value: f1(player.perWeek), sub: rosRank ? `${player.pos}${rosRank} rest of season` : undefined, tone: rosRank && rosRank <= 12 ? "good" : "neutral" },
  ];
  if (isNum(recent.ppr) && recent.rows.length >= 2) ros.push({ key: "r_form", label: "Last 3 vs season", value: `${f1(recent.ppr)} · ${f1(player.ppg)}`, sub: recent.ppr >= player.ppg ? "Trending up" : "Below his average", tone: recent.ppr >= player.ppg ? "good" : "bad" });
  if (isNum(recent.snap)) ros.push({ key: "r_snap", label: "Snap share (L3)", value: `${Math.round(recent.snap)}%`, tone: recent.snap >= 70 ? "good" : recent.snap < 50 ? "bad" : "neutral" });
  if (isNum(recent.share) && player.pos !== "QB") ros.push({ key: "r_share", label: "Target share (L3)", value: `${Math.round((recent.share <= 1 ? recent.share * 100 : recent.share))}%` });
  if (player.boom > 0) ros.push({ key: "r_boom", label: "Boom-game rate", value: `${Math.round(Math.min(1, player.boom) * 100)}%`, sub: "Games at 1.5× his average" });
  if (player.playoffTotal > 0) ros.push({ key: "r_playoffs", label: "Fantasy playoffs", value: f1(player.playoffTotal), sub: playoffRank ? `${player.pos}${playoffRank} Wks 15–17` : undefined, tone: playoffRank && playoffRank <= 12 ? "good" : "neutral" });

  const dyn: OutlookTile[] = [];
  let path: OutlookModel["path"] = [], windowLabel: string | null = null;
  const a = age?.age;
  if (isNum(a) && a > 15) {
    const mult = dynastyAgeMultiplier(player.pos, a, age?.yearsExp ?? null);
    windowLabel = dynastyWindow(mult);
    dyn.push({ key: "d_age", label: "Age", value: String(Math.floor(a)), sub: isNum(age?.yearsExp) ? `${age.yearsExp === 0 ? "Rookie" : `Year ${age.yearsExp + 1}`} in the league` : undefined });
    dyn.push({ key: "d_window", label: "Dynasty window", value: windowLabel, sub: `Age-curve multiplier ×${mult.toFixed(2)}`, tone: mult >= 0.92 ? "good" : mult < 0.65 ? "bad" : "neutral" });
    const year = new Date().getFullYear();
    path = [0, 1, 2, 3, 4].map((y) => ({ year: year + y, age: Math.floor(a) + y, level: ageCurve(player.pos, a + y) }));
    const peakLeft = path.filter((p) => p.level >= 0.95).length;
    dyn.push({ key: "d_peak", label: "Prime years left", value: String(peakLeft), sub: "Of the next five seasons", tone: peakLeft >= 3 ? "good" : peakLeft <= 1 ? "bad" : "neutral" });
  }

  const tone = (opp: string) => { const d = defenseVs(intel, opp, player.pos); return { grade: d?.grade ?? (d ? gradeFromRank(d.rank, d.of) : undefined), tone: d ? toneOfRank(d.rank, d.of) : undefined }; };
  const from = Math.max(intel?.week ?? 1, (intel?.lastWeek ?? 0) + 1);
  return {
    horizons: [
      { key: "week", title: "This week", tiles: week },
      { key: "ros", title: "Rest of season", tiles: ros },
      ...(dyn.length ? [{ key: "dynasty" as const, title: "Dynasty", tiles: dyn }] : []),
    ],
    schedule: upcomingGames(player, intel, from, 4).map((g) => ({ w: g.week, opp: g.opp, ...tone(g.opp) })),
    playoffs: player.playoff.filter((c) => c.opp).map((c) => ({ w: c.week, opp: c.opp!, ...tone(c.opp!) })),
    path,
    windowLabel,
  };
}
