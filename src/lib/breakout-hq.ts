import { isOut } from "./lab";
import { availability } from "./player-context";
import type { LabAsset } from "./trade-lab";
import { ELITE, FB_POS, SIGNAL_LABEL, finish, percentile, rankOf, type BreakoutMode, type BreakoutPick, type Signal, type SignalKey } from "./breakout-model";

const r1 = (n: number) => Math.round(n * 10) / 10;
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/* ------------------------- Private HQ (admin values) ------------------------ */


/**
 * Same scoring core on the private HQ asset list: weekly touches trend,
 * private projection vs production, private model rank vs market rank,
 * snaps/red zone from HQ extras and schedule ease.
 */
export function hqBreakouts(assets: LabAsset[], usage: Record<string, { snap: number | null; rz: number; rostered: number | null }> | undefined, mode: BreakoutMode): BreakoutPick<LabAsset>[] {
  const skill = assets.filter((a) => a.kind !== "pick" && FB_POS.includes(a.position));
  const out: BreakoutPick<LabAsset>[] = [];
  for (const pos of FB_POS) {
    const group = skill.filter((a) => a.position === pos);
    const rates = group.map((a) => a.ppg ?? 0).sort((a, b) => b - a);
    const raw = group.filter((a) => availability(a.injury) !== "long" && !(mode === "next" && isOut(a.injury)) && a.usage.length >= 2).map((a) => {
      const u = a.usage, last = u.slice(-3), before = u.slice(0, -3);
      const growth = before.length ? (mean(last)! - mean(before)!) : null;
      const xgap = a.ppg !== null ? a.weekly - a.ppg : null;
      const gap = a.marketRank !== null && a.modelRank !== null ? a.marketRank - a.modelRank : null;
      const ex = usage?.[a.id];
      return { a, growth, volume: mean(last), eff: a.ppg !== null && mean(u)! > 0 ? a.ppg / mean(u)! : null, xgap, gap, env: a.schedule, ceiling: a.ceiling != null && a.ppg ? a.ceiling / Math.max(4, a.ppg) : null, snap: ex?.snap ?? null, rz: ex?.rz ?? null };
    });
    const col = (f: (r: (typeof raw)[number]) => number | null) => raw.map(f);
    for (const r of raw) {
      const nowRate = r.a.ppg ?? 0;
      const nowRank = rankOf(nowRate, rates);
      if (nowRank <= (ELITE[pos] ?? 10)) continue;
      const ceilingRate = Math.max(nowRate, r.a.weekly, r.a.ceiling ? (nowRate + r.a.ceiling) / 2 * 0.85 : 0);
      const ceilingRank = rankOf(ceilingRate, rates.filter((x) => x !== nowRate));
      const sig = (key: SignalKey, v: number | null, all: (number | null)[], detail: string | null): Signal => ({ key, label: SIGNAL_LABEL[key], score: percentile(v, all), detail });
      const signals: Signal[] = [
        sig("growth", r.growth, col((x) => x.growth), r.growth !== null && r.growth > 1 ? `Touches up ${r1(r.growth)} a game over his last 3` : null),
        sig("volume", r.volume, col((x) => x.volume), r.volume !== null ? `${r1(r.volume)} touches a game lately${r.snap !== null ? ` · ${Math.round(r.snap)}% snaps` : ""}` : null),
        sig("efficiency", r.eff, col((x) => x.eff), r.eff !== null ? `${r1(r.eff)} pts per touch` : null),
        sig("xgap", r.xgap, col((x) => x.xgap), r.xgap !== null && r.xgap > 1 ? `Private projection ${r1(r.a.weekly)} vs ${r1(nowRate)} scored` : null),
        { key: "path", label: SIGNAL_LABEL.path, score: r.rz !== null ? Math.min(100, r.rz * 12) : null, detail: r.rz ? `${r.rz} red-zone touches this season` : null },
        sig("environment", r.env, col((x) => x.env), r.env >= 60 ? "Easy rest-of-season schedule" : null),
        sig("ceiling", r.ceiling, col((x) => x.ceiling), r.a.ceiling ? `Ceiling game ${r1(r.a.ceiling)} pts` : null),
        sig("gap", r.gap, col((x) => x.gap), r.gap !== null && r.gap > 5 ? `Your model ranks him ${r.gap} spots above the market` : null),
      ];
      const trend = r.a.usage.slice(-8);
      const pick = finish(r.a, r.a.id, pos, signals, mode, nowRank, ceilingRank, nowRate, ceilingRate, false, trend, availability(r.a.injury) !== "healthy" ? [`Carrying an injury tag (${r.a.injury})`] : []);
      if (pick) out.push(pick);
    }
  }
  return out;
}
