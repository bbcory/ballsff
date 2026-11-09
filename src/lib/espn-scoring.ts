/**
 * ESPN league scoring → BB scoring rules, so an ESPN-linked league scores
 * exactly like ESPN. ESPN only lists the items a league gives points for, so
 * every rule we can map is set from ESPN (missing = 0). Stat ids follow ESPN's
 * scoringItems (the same ids espn-api uses).
 */
import type { ScoringRules } from "./league-settings";

export interface EspnScoringItem { statId: number; points: number; pointsOverrides?: Record<string, number> | undefined }

type Key = keyof ScoringRules;

/** One BB rule ← one ESPN stat. */
const DIRECT: Array<[Key, number]> = [
  ["pass_td", 4], ["pass_int", 20], ["pass_2pt", 19],
  ["rush_td", 25],
  ["rec", 53], ["rec_td", 43],
  ["fum_lost", 72], ["fum", 68],
  ["fg_0_39", 80], ["fg_40_49", 77], ["xp", 86], ["xp_miss", 88],
  ["def_sack", 99], ["def_int", 95], ["def_fum_rec", 96], ["def_safety", 98], ["def_block_kick", 97],
  ["def_pa_0", 89], ["def_pa_1_6", 90], ["def_pa_7_13", 91], ["def_pa_14_17", 92],
  ["def_pa_18_27", 121], ["def_pa_22_27", 122], ["def_pa_28_34", 123], ["def_pa_35_45", 124], ["def_pa_46_plus", 125],
  ["def_ya_0_99", 128], ["def_ya_100_199", 129], ["def_ya_200_299", 130], ["def_ya_300_349", 131], ["def_ya_350_399", 132],
  ["def_ya_400_449", 133], ["def_ya_450_499", 134], ["def_ya_500_549", 135], ["def_ya_550_plus", 136],
  ["bonus_pass_300", 17], ["bonus_rush_100", 37], ["bonus_rec_100", 56],
];

/** ESPN stats we read through a rule below (not DIRECT). */
const HANDLED = new Set([
  ...DIRECT.map(([, id]) => id),
  3, 5, 6, 7, 8, 9, 10, 24, 27, 28, 29, 30, 31, 32, 42, 47, 48, 49, 50, 51, 52, // yards, per yard or per N yards
  18, 38, 57, // 200+/400+ game bonuses (ESPN's are exclusive, ours stack)
  26, 44, // 2-pt rush / rec
  74, 198, 201, // FG 50+
  85, 76, 79, 82, // missed FGs
  94, 93, 101, 102, 103, 104, // D/ST touchdowns
  0, 1, 2, 23, 58, 120, 127, // counted stats ESPN lists at 0 points
]);

/** Names for ESPN items BB can't score yet, for the admin summary. */
export const UNSUPPORTED_NAMES: Record<number, string> = {
  15: "40+ yd passing TD bonus", 16: "50+ yd passing TD bonus",
  35: "40+ yd rushing TD bonus", 36: "50+ yd rushing TD bonus",
  45: "40+ yd receiving TD bonus", 46: "50+ yd receiving TD bonus",
  114: "kickoff return yards", 115: "punt return yards",
};

const pts = (items: Map<number, EspnScoringItem>, id: number) => items.get(id)?.points ?? 0;
const has = (items: Map<number, EspnScoringItem>, id: number) => items.has(id);

export function scoringFromEspn(list: EspnScoringItem[], current: ScoringRules): { rules: ScoringRules; changes: string[]; unsupported: string[] } {
  const items = new Map(list.filter((i) => Number.isFinite(i.statId) && Number.isFinite(i.points)).map((i) => [i.statId, i]));
  const next: ScoringRules = { ...current, preset: "custom" };
  const set = (k: Key, v: number) => { (next as unknown as Record<string, number>)[k] = Math.round(v * 1000) / 1000; };

  for (const [k, id] of DIRECT) set(k, pts(items, id));
  // Yardage: per yard, or ESPN's "1 point per N yards" items as a per-yard rate (ESPN rounds those down per game; this is within a point).
  const perYard = (ids: Array<[number, number]>) => { const hit = ids.find(([id]) => has(items, id)); return hit ? pts(items, hit[0]) / hit[1] : 0; };
  set("pass_yd", perYard([[3, 1], [5, 5], [6, 10], [7, 20], [8, 25], [9, 50], [10, 100]]));
  set("rush_yd", perYard([[24, 1], [27, 5], [28, 10], [29, 20], [30, 25], [31, 50], [32, 100]]));
  set("rec_yd", perYard([[42, 1], [47, 5], [48, 10], [49, 20], [50, 25], [51, 50], [52, 100]]));
  // TE premium: ESPN overrides receptions for the TE slot (lineup slot 6).
  const te = items.get(53)?.pointsOverrides?.["6"];
  set("rec_te_bonus", te !== undefined ? te - pts(items, 53) : 0);
  // ESPN pays one of 300-399 / 400+ (and 100-199 / 200+); ours add up, so the higher bonus is the difference.
  set("bonus_pass_400", has(items, 18) ? pts(items, 18) - pts(items, 17) : 0);
  set("bonus_rush_200", has(items, 38) ? pts(items, 38) - pts(items, 37) : 0);
  set("bonus_rec_200", has(items, 57) ? pts(items, 57) - pts(items, 56) : 0);
  // One 2-pt rule for runs and catches.
  set("rush_rec_2pt", has(items, 26) ? pts(items, 26) : pts(items, 44));
  set("fg_50_plus", has(items, 74) ? pts(items, 74) : pts(items, 198));
  set("fg_miss", has(items, 85) ? pts(items, 85) : has(items, 82) ? pts(items, 82) : pts(items, 79));
  // Every D/ST touchdown (defense, returns, blocked kick returns) pays the same rule here.
  const td = [94, 104, 103, 101, 102, 93].find((id) => has(items, id));
  set("def_td", td !== undefined ? pts(items, td) : 0);

  const changes: string[] = [];
  for (const k of Object.keys(next) as Key[]) {
    if (k === "preset") continue;
    const a = Number((current as unknown as Record<string, number | undefined>)[k] ?? 0), b = Number((next as unknown as Record<string, number | undefined>)[k] ?? 0);
    if (Math.abs(a - b) > 1e-9) changes.push(`${k}: ${a} → ${b}`);
  }
  const unsupported = [...items.values()].filter((i) => i.points !== 0 && !HANDLED.has(i.statId)).map((i) => `${UNSUPPORTED_NAMES[i.statId] ?? `ESPN stat ${i.statId}`} (${i.points})`);
  return { rules: next, changes, unsupported };
}
