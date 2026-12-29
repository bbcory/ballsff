/**
 * ESPN league scoring → BB scoring rules, so an ESPN-linked league scores
 * exactly like ESPN. ESPN only lists the items a league gives points for, so
 * every rule we can map is set from ESPN (missing = 0). Stat ids follow ESPN's
 * scoringItems (the same ids espn-api uses).
 *
 * Two guards keep one odd ESPN reply from wiping a league's scoring:
 *  - ESPN can send a rule as per-position values (pointsOverrides) with no main
 *    value; we read the value of the position that earns it. The keys are ESPN's
 *    POSITION ids (1 QB, 2 RB, 3 WR, 4 TE, 5 K, 16 D/ST), not lineup slots, where
 *    4 is a receiver. Reading them as slots gave every catch the tight end's 1.25
 *    until Dec 29, 2026: weekly scores ran 3 to 7 points high and the playoff
 *    seeds were set from them.
 *  - A whole group ESPN doesn't list (no passing, rushing or receiving items at
 *    all) is left as it is, and the core yardage/touchdown rules are never
 *    set to 0 — no real league scores receiving yards at 0. Both are reported.
 */
import { DEFAULT_SCORING, type ScoringRules } from "./league-settings";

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
  ["pass_td_40", 15], ["pass_td_50", 16], ["rush_td_40", 35], ["rush_td_50", 36], ["rec_td_40", 45], ["rec_td_50", 46],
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
  114: "kickoff return yards", 115: "punt return yards",
};

type Pos = "QB" | "RB" | "WR" | "TE" | "K" | "DEF";
const POSITION_ID: Record<Pos, string> = { QB: "1", RB: "2", WR: "3", TE: "4", K: "5", DEF: "16" };
const SLOT_ID: Record<Pos, string> = { QB: "0", RB: "2", WR: "4", TE: "6", K: "17", DEF: "16" };
/** Lineup-slot keys no position uses (QB slot 0, TE slot 6, K slot 17, FLEX 23): only then is a list read as slots. */
const SLOT_ONLY = ["0", "6", "17", "23"];

/** One position's own value for an item, if ESPN lists one. */
function override(o: Record<string, number> | undefined, pos: Pos): number | undefined {
  if (!o) return undefined;
  const v = o[(SLOT_ONLY.some((k) => k in o) ? SLOT_ID : POSITION_ID)[pos]];
  return Number.isFinite(v) ? v : undefined;
}

/** The position that earns each stat group. */
function earner(id: number): Pos | null {
  if (id <= 22) return "QB";
  if (id <= 40) return "RB";
  if (id <= 63) return "WR";
  if (id >= 74 && id <= 88) return "K";
  if (id >= 89) return "DEF";
  return null;
}

/**
 * An item's points for the position that earns it. A per-position value for that position
 * wins over the main value: ESPN leagues with position scoring can have a main value
 * that is really another position's (a 1.25 "reception" whose WR/RB value is 1).
 * Receptions never fall back to the TE value; that's the TE premium, read separately.
 */
function pts(items: Map<number, EspnScoringItem>, id: number): number {
  const item = items.get(id);
  if (!item) return 0;
  const o = item.pointsOverrides;
  if (!o) return item.points;
  if (id === 53) return override(o, "WR") ?? override(o, "RB") ?? override(o, "QB") ?? item.points;
  const pos = earner(id);
  const own = pos ? override(o, pos) : undefined;
  if (own !== undefined) return own;
  if (item.points !== 0) return item.points;
  const first = Object.values(o).find((v) => Number.isFinite(v) && v !== 0);
  return first ?? 0;
}

/**
 * ESPN can list the same stat twice (a main value and a per-position entry). Keep one:
 * the non-zero main value, with every per-position value merged in.
 */
function mergeItems(list: EspnScoringItem[]): Map<number, EspnScoringItem> {
  const out = new Map<number, EspnScoringItem>();
  for (const i of list) {
    if (!Number.isFinite(i.statId) || !Number.isFinite(i.points)) continue;
    const prev = out.get(i.statId);
    if (!prev) { out.set(i.statId, { ...i }); continue; }
    const overrides = prev.pointsOverrides || i.pointsOverrides ? { ...(prev.pointsOverrides ?? {}), ...(i.pointsOverrides ?? {}) } : undefined;
    out.set(i.statId, { statId: i.statId, points: prev.points !== 0 ? prev.points : i.points, ...(overrides ? { pointsOverrides: overrides } : {}) });
  }
  return out;
}
const has = (items: Map<number, EspnScoringItem>, id: number) => items.has(id);

/** Stat groups: if ESPN lists none of a group's items, that group is left untouched. */
const GROUPS: Array<{ name: string; ids: number[]; keys: Key[] }> = [
  { name: "passing", ids: [3, 4, 5, 6, 7, 8, 9, 10, 15, 16, 17, 18, 19, 20], keys: ["pass_yd", "pass_td", "pass_int", "pass_2pt", "pass_td_40", "pass_td_50", "bonus_pass_300", "bonus_pass_400"] },
  { name: "rushing", ids: [24, 25, 26, 27, 28, 29, 30, 31, 32, 35, 36, 37, 38], keys: ["rush_yd", "rush_td", "rush_td_40", "rush_td_50", "bonus_rush_100", "bonus_rush_200"] },
  { name: "receiving", ids: [42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 56, 57], keys: ["rec", "rec_te_bonus", "rec_yd", "rec_td", "rec_td_40", "rec_td_50", "bonus_rec_100", "bonus_rec_200"] },
];

/** Rules every real league pays for; never written as 0. */
const CORE: Key[] = ["pass_yd", "pass_td", "rush_yd", "rush_td", "rec_yd", "rec_td"];

export function scoringFromEspn(list: EspnScoringItem[], current: ScoringRules): { rules: ScoringRules; changes: string[]; unsupported: string[]; kept: string[] } {
  const items = mergeItems(list);
  const next: ScoringRules = { ...current, preset: "custom" };
  const set = (k: Key, v: number) => { (next as unknown as Record<string, number>)[k] = Math.round(v * 1000) / 1000; };

  for (const [k, id] of DIRECT) set(k, pts(items, id));
  // Yardage: per yard, or ESPN's "1 point per N yards" items as a per-yard rate (ESPN rounds those down per game; this is within a point).
  const perYard = (ids: Array<[number, number]>) => { const hit = ids.find(([id]) => has(items, id)); return hit ? pts(items, hit[0]) / hit[1] : 0; };
  set("pass_yd", perYard([[3, 1], [5, 5], [6, 10], [7, 20], [8, 25], [9, 50], [10, 100]]));
  set("rush_yd", perYard([[24, 1], [27, 5], [28, 10], [29, 20], [30, 25], [31, 50], [32, 100]]));
  set("rec_yd", perYard([[42, 1], [47, 5], [48, 10], [49, 20], [50, 25], [51, 50], [52, 100]]));
  // TE premium: ESPN overrides receptions for tight ends.
  // The TE value is ESPN's TE override, or the main value when other positions are overridden.
  const recItem = items.get(53);
  const te = override(recItem?.pointsOverrides, "TE") ?? (recItem?.pointsOverrides ? recItem.points : undefined);
  set("rec_te_bonus", te !== undefined ? Math.max(0, te - pts(items, 53)) : 0);
  // ESPN pays one of 300-399 / 400+ (and 100-199 / 200+); ours add up, so the higher bonus is the difference.
  set("bonus_pass_400", has(items, 18) ? pts(items, 18) - pts(items, 17) : 0);
  set("bonus_rush_200", has(items, 38) ? pts(items, 38) - pts(items, 37) : 0);
  set("bonus_rec_200", has(items, 57) ? pts(items, 57) - pts(items, 56) : 0);
  // One 2-pt rule for runs and catches.
  set("rush_rec_2pt", has(items, 26) ? pts(items, 26) : pts(items, 44));
  set("fg_50_plus", has(items, 74) ? pts(items, 74) : pts(items, 198));
  // 60+ on its own only where ESPN pays it differently (0 = same as 50+).
  const long = has(items, 74) ? 0 : pts(items, 201);
  set("fg_60_plus", long === (next.fg_50_plus ?? 0) ? 0 : long);
  set("fg_miss", has(items, 85) ? pts(items, 85) : has(items, 82) ? pts(items, 82) : pts(items, 79));
  // Every D/ST touchdown (defense, returns, blocked kick returns) pays the same rule here.
  const td = [94, 104, 103, 101, 102, 93].find((id) => has(items, id));
  set("def_td", td !== undefined ? pts(items, td) : 0);

  // Guards (see top of file). A group ESPN didn't send stays as it was.
  const kept: string[] = [];
  const cur = current as unknown as Record<string, number | undefined>;
  const nxt = next as unknown as Record<string, number | undefined>;
  for (const g of GROUPS) {
    if (g.ids.some((id) => has(items, id))) continue;
    for (const k of g.keys) nxt[k] = cur[k];
    kept.push(`ESPN sent no ${g.name} rules — kept the current ${g.name} scoring`);
  }
  // A core rule never goes to 0: keep the current value, or the default if that was wiped too.
  for (const k of CORE) {
    if (Number(nxt[k] ?? 0) !== 0) continue;
    const fallback = Number(cur[k] ?? 0) !== 0 ? Number(cur[k]) : DEFAULT_SCORING[k] as number;
    nxt[k] = fallback;
    kept.push(`${k}: ESPN gave 0 — kept ${fallback}`);
  }
  // Receptions are only restored with the rest of a wiped receiving group (standard leagues pay 0).
  if (Number(cur["rec_yd"] ?? 0) === 0 && Number(nxt["rec"] ?? 0) === 0 && !GROUPS[2]!.ids.some((id) => has(items, id))) {
    nxt["rec"] = DEFAULT_SCORING.rec;
    kept.push(`rec: receiving scoring was empty — restored ${DEFAULT_SCORING.rec} per catch; check ESPN's league settings`);
  }

  const changes: string[] = [];
  for (const k of Object.keys(next) as Key[]) {
    if (k === "preset") continue;
    const a = Number((current as unknown as Record<string, number | undefined>)[k] ?? 0), b = Number((next as unknown as Record<string, number | undefined>)[k] ?? 0);
    if (Math.abs(a - b) > 1e-9) changes.push(`${k}: ${a} → ${b}`);
  }
  const unsupported = [...items.values()].filter((i) => i.points !== 0 && !HANDLED.has(i.statId)).map((i) => `${UNSUPPORTED_NAMES[i.statId] ?? `ESPN stat ${i.statId}`} (${i.points})`);
  return { rules: next, changes, unsupported, kept };
}
