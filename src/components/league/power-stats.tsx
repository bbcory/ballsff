/**
 * The power ranking model's numbers for one team, shown under its note:
 * expected score, luck, schedule so far and the rest of the way.
 * Older weeks (and hand-written ones) have no stats and show nothing.
 */
import { ordinal } from "@/lib/power-score";

export type PowerStatsRow = {
  rating: number;
  ratingRank: number;
  luck: number;
  actualWins: number;
  expectedWins: number;
  sosRank: number;
  restRank: number | null;
  restGames: number;
  formRank: number;
  n: number;
};

/** Read the optional stats column off an entry without trusting its shape. */
export function powerStatsOf(entry: unknown): PowerStatsRow | null {
  const s = (entry as { stats?: unknown } | null)?.stats as Partial<PowerStatsRow> | null | undefined;
  if (!s || typeof s !== "object" || !Number.isFinite(s.rating) || !Number.isFinite(s.n)) return null;
  return s as PowerStatsRow;
}

function luckText(l: number) {
  if (Math.abs(l) < 0.5) return { text: "Luck even", tone: "" };
  const w = Math.abs(l).toFixed(1);
  // Lucky = record ahead of the scoring; unlucky = record behind it.
  return l > 0 ? { text: `Lucky +${w}W`, tone: "text-warning" } : { text: `Unlucky −${w}W`, tone: "text-foreground" };
}

export function PowerStats({ stats, compact = false }: { stats: PowerStatsRow | null; compact?: boolean }) {
  if (!stats) return null;
  const luck = luckText(stats.luck);
  const items: { label: string; value: string; tone?: string; title: string }[] = [
    { label: "Exp", value: `${stats.rating.toFixed(1)} (${ordinal(stats.ratingRank)})`, title: "Expected weekly score from here: season scoring, recent form and the projected lineup" },
    { label: "", value: luck.text, tone: luck.tone, title: `${stats.actualWins} wins vs ${stats.expectedWins} expected from weekly scores` },
    { label: "SOS", value: ordinal(stats.sosRank), title: `Schedule so far: ${ordinal(stats.sosRank)} toughest of ${stats.n}` },
  ];
  if (stats.restRank && stats.restGames > 0) items.push({ label: "Rest", value: ordinal(stats.restRank), title: `Remaining schedule: ${ordinal(stats.restRank)} toughest of ${stats.n} (${stats.restGames} games)` });
  if (!compact) items.push({ label: "Form", value: ordinal(stats.formRank), title: "Last 3 weeks of scoring, league rank" });
  return (
    <div className={`flex flex-wrap items-center gap-x-2.5 gap-y-0.5 ${compact ? "mt-0.5 text-[10px]" : "mt-1 text-[11px]"} uppercase tracking-wide text-muted-foreground`}>
      {items.map((it) => (
        <span key={it.title} title={it.title} className={`num tabular-nums ${it.tone ?? ""}`}>
          {it.label && <span className="opacity-70">{it.label} </span>}
          <span className="font-semibold">{it.value}</span>
        </span>
      ))}
    </div>
  );
}
