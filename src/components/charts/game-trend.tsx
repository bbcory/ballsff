import { useMemo, useState } from "react";

import type { PlayerGameLog } from "@/lib/sports-players.server";
import { cellNumber, mean, trendTakeaway, windowed, type ChartRange } from "@/lib/chart-series";
import { ChartCard, RangeTabs, TrendBars } from "./kit";

const PREFERRED = ["PTS", "YDS", "REC", "G", "H", "SOG", "K", "MIN"];

/** Game-by-game chart for any sport's game log, with a stat picker and range tabs. */
export function GameTrend({ log }: { log: PlayerGameLog }) {
  const numeric = useMemo(
    () => log.labels.map((l, i) => ({ l, i })).filter(({ i }) => log.rows.some((r) => cellNumber(r.values[i]) != null)),
    [log],
  );
  const initial = PREFERRED.map((p) => numeric.find((n) => n.l.toUpperCase() === p)).find(Boolean)?.i ?? numeric[0]?.i ?? 0;
  const [col, setCol] = useState(initial);
  const [range, setRange] = useState<ChartRange>("l10");
  if (numeric.length === 0 || log.rows.length < 2) return null;

  const ordered = [...log.rows].sort((a, b) => a.date.localeCompare(b.date));
  const shown = windowed(ordered, range);
  const label = log.labels[col] ?? "";
  const data = shown.map((r) => ({
    label: `${r.homeAway === "@" ? "@" : ""}${r.opponent}`.slice(0, 5),
    value: cellNumber(r.values[col]),
    tip: `${r.homeAway} ${r.opponent} · ${r.result} ${r.score}`.trim(),
  }));
  const avg = mean(data.map((d) => d.value));

  return (
    <ChartCard title={`${label} by game`} takeaway={trendTakeaway(ordered.map((r) => cellNumber(r.values[col])), label) ?? (avg != null ? `Averaging ${avg} ${label}` : null)} right={<RangeTabs value={range} onChange={setRange} />}>
      <TrendBars data={data} average={avg} />
      <div className="[scrollbar-width:none] -mx-1 mt-2 flex gap-1 overflow-x-auto px-1">
        {numeric.map(({ l, i }) => (
          <button key={`${l}-${i}`} type="button" onClick={() => setCol(i)} className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase ${col === i ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground"}`}>
            {l}
          </button>
        ))}
      </div>
    </ChartCard>
  );
}
