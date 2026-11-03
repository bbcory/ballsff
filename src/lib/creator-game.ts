import { graphicCategory, type GraphicTable } from "./box-score-graphic";
import { DEFAULT_LAB_SCORING, pointsFor, SCORING_PRESETS, type LabPlayer } from "./lab";
import type { LabIntel, UsageWeek } from "./lab-boards";

/** An exact ESPN athlete match is required; missing game rows never reuse a weekly score. */
export function creatorGameEvidence(players: LabPlayer[], intel: LabIntel | null | undefined, tables: GraphicTable[], week: number, preset: string) {
  const scoring = { ...DEFAULT_LAB_SCORING, ...SCORING_PRESETS.find((p) => p.key === preset)?.scoring };
  const matched: LabPlayer[] = [];
  const usage: Record<string, UsageWeek[]> = {};
  for (const p of players) {
    const rows = p.espnId ? tables.flatMap((t) => t.rows.filter((r) => r.athleteId === p.espnId).map((r) => ({ t, r }))) : [];
    if (!rows.some(({ t }) => ["PASS", "RUSH", "REC"].includes(graphicCategory(t.title)))) continue;
    const stats: Record<string, number> = {};
    for (const { t, r } of rows) {
      const get = (label: string) => { const i = t.columns.findIndex((c) => c.toUpperCase() === label); const n = Number(r.values[i]); return i >= 0 && Number.isFinite(n) ? n : 0; };
      switch (graphicCategory(t.title)) {
        case "PASS": stats["pass_yd"] = get("YDS"); stats["pass_td"] = get("TD"); stats["pass_int"] = get("INT"); stats["pass_att"] = Number(r.values[t.columns.indexOf("C/ATT")]?.split("/")[1]) || 0; break;
        case "RUSH": stats["rush_yd"] = get("YDS"); stats["rush_td"] = get("TD"); stats["rush_att"] = get("CAR"); break;
        case "REC": stats["rec"] = get("REC"); stats["rec_yd"] = get("YDS"); stats["rec_td"] = get("TD"); if (t.columns.includes("TGT")) stats["rec_tgt"] = get("TGT"); break;
        case "FUM": stats["fum_lost"] = get("LOST"); break;
        case "KR": case "PR": case "RET": stats["ret_td"] = (stats["ret_td"] ?? 0) + get("TD"); break;
      }
    }
    const std = (stats["pass_yd"] ?? 0) * .04 + (stats["pass_td"] ?? 0) * 4 - (stats["pass_int"] ?? 0) * 2 + ((stats["rush_yd"] ?? 0) + (stats["rec_yd"] ?? 0)) * .1 + ((stats["rush_td"] ?? 0) + (stats["rec_td"] ?? 0) + (stats["ret_td"] ?? 0)) * 6 - (stats["fum_lost"] ?? 0) * 2;
    const u: UsageWeek = { w: week, ppr: Math.round(pointsFor(std, stats, p.pos, scoring) * 10) / 10, tgt: stats["rec_tgt"] ?? null, tgtShare: null, air: null, car: stats["rush_att"] ?? 0, carShare: null, rec: stats["rec"] ?? null, recYd: stats["rec_yd"] ?? null, rushYd: stats["rush_yd"] ?? null, att: stats["pass_att"] ?? null, tds: (stats["rush_td"] ?? 0) + (stats["rec_td"] ?? 0), x: { pass_yd: stats["pass_yd"] ?? 0, pass_td: stats["pass_td"] ?? 0 } };
    usage[p.id] = [...(intel?.usage[p.id] ?? []).filter((r) => r.w !== week), u];
    const first = rows[0];
    matched.push({ ...p, team: first?.t.team ?? p.team, headshot: first?.r.headshot || p.headshot });
  }
  return { players: matched, intel: intel ? { ...intel, usage } : null };
}