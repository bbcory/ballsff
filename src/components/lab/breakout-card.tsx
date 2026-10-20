import type { ReactNode } from "react";
import { ChevronDown, Flame, Rocket, Target } from "lucide-react";
import { PercentileBar } from "@/components/charts/kit";

import type { BreakoutPick, BreakoutTier } from "@/lib/breakout-model";

export const TIER_META: Record<BreakoutTier, { label: string; blurb: string; icon: typeof Flame; tone: string; bar: string }> = {
  safe: { label: "Safe", blurb: "Big role already — the points are about to catch up.", icon: Target, tone: "text-success", bar: "bg-success" },
  bold: { label: "Bold", blurb: "Growing role or sharp efficiency on limited work.", icon: Rocket, tone: "text-lab", bar: "bg-lab" },
  long: { label: "Long shot", blurb: "Needs something to break his way. High upside, real risk.", icon: Flame, tone: "text-warning", bar: "bg-warning" },
};

function Spark({ values, cls }: { values: number[]; cls: string }) {
  if (values.length < 2) return null;
  const max = Math.max(...values, 1);
  return (
    <div className="flex h-7 items-end gap-[3px]" aria-label="Playing time trend">
      {values.map((v, i) => <span key={i} className={`w-1.5 rounded-sm ${cls} ${i === values.length - 1 ? "opacity-100" : "opacity-45"}`} style={{ height: `${Math.max(8, (v / max) * 100)}%` }} />)}
    </div>
  );
}

export function BreakoutCard<P>({ pick, head, trendLabel, extra }: { pick: BreakoutPick<P>; head: ReactNode; trendLabel: string; extra?: ReactNode }) {
  const t = TIER_META[pick.tier];
  return (
    <section className="mb-2.5 overflow-hidden rounded-2xl border border-border bg-surface-1">
      <div className={`h-0.5 ${t.bar}`} />
      <div className="p-2.5">
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">{head}</div>
          <div className="shrink-0 text-right">
            <span className={`block font-display text-2xl leading-none tabular-nums ${t.tone}`}>{pick.confidence}%</span>
            <span className="text-[9px] uppercase tracking-wide text-muted-foreground">breakout chance</span>
          </div>
        </div>
        <div className="mt-2 flex items-center gap-3 rounded-xl bg-surface-2 px-2.5 py-2">
          <div className="min-w-0 flex-1">
            <p className="font-display text-lg leading-none">
              <span className="text-muted-foreground">{pick.pos}{pick.nowRank}</span>
              <span className="mx-1.5 text-muted-foreground">→</span>
              <span className={t.tone}>{pick.pos}{pick.ceilingRank}</span>
            </p>
            <p className="mt-1 text-[10px] uppercase tracking-wide text-muted-foreground">{pick.nowRate} pts/g now · {pick.ceilingRate} ceiling</p>
          </div>
          <div className="shrink-0 text-right">
            <Spark values={pick.trend} cls={t.bar} />
            <span className="text-[9px] uppercase tracking-wide text-muted-foreground">{trendLabel}</span>
          </div>
        </div>
        {pick.reasons.length > 0 && (
          <ul className="mt-2 space-y-1">
            {pick.reasons.slice(0, 3).map((r) => <li key={r} className="flex gap-1.5 text-[12px] leading-snug"><span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${t.bar}`} />{r}</li>)}
          </ul>
        )}
        {pick.signals.length > 0 && (
          <details className="group mt-2 rounded-xl bg-surface-2/60 px-2.5 py-1.5">
            <summary className="flex cursor-pointer list-none items-center gap-2 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
              <span className="flex flex-1 gap-0.5">
                {pick.signals.map((s) => <span key={s.key} className="h-1.5 flex-1 overflow-hidden rounded-full bg-border">{s.score !== null && <span className={`block h-full ${t.bar}`} style={{ width: `${s.score}%` }} />}</span>)}
              </span>
              <span>All signals</span>
              <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
            </summary>
            <div className="mt-2 space-y-2 pb-1">
              {pick.signals.map((s) => <PercentileBar key={s.key} label={s.label} pct={s.score} raw={s.detail ?? null} barClass={t.bar} />)}
              <p className="text-[10px] text-muted-foreground">Percentile vs his position (100 = best).</p>
            </div>
          </details>
        )}
        {pick.risks.length > 0 && <p className="mt-2 text-[11px] leading-snug text-muted-foreground"><span className="font-bold text-destructive">What could go wrong: </span>{pick.risks.join(" · ")}</p>}
        {extra}
      </div>
    </section>
  );
}

export function TierHeader({ tier, count }: { tier: BreakoutTier; count: number }) {
  const t = TIER_META[tier];
  const I = t.icon;
  return (
    <div className="mb-2 mt-4 flex items-center gap-2 first:mt-0">
      <span className={`flex h-7 w-7 items-center justify-center rounded-lg bg-surface-2 ${t.tone}`}><I className="h-4 w-4" /></span>
      <div className="min-w-0 flex-1">
        <h2 className={`font-display text-lg uppercase leading-none ${t.tone}`}>{t.label} <span className="text-muted-foreground">· {count}</span></h2>
        <p className="text-[11px] text-muted-foreground">{t.blurb}</p>
      </div>
    </div>
  );
}
