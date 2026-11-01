import { CartesianGrid, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from "recharts";
import type { GraphPoint } from "@/lib/lab-graphs";

const POSITION_COLOR: Record<string, string> = { QB: "var(--chart-3)", RB: "var(--chart-1)", WR: "var(--lab)", TE: "var(--chart-4)", PG: "var(--chart-1)", SG: "var(--lab)", SF: "var(--chart-3)", PF: "var(--chart-5)", C: "var(--chart-2)" };

/** Touch/keyboard selection pins a detail outside the plot; hover is optional. */
export function AnalysisScatter({ points, selectedId, onSelect, xLabel, yLabel, diagonal = false, sampleLabel = "paired games" }: {
  points: GraphPoint[]; selectedId: string | null; onSelect: (id: string) => void; xLabel: string; yLabel: string; diagonal?: boolean; sampleLabel?: string;
}) {
  const max = Math.max(1, ...points.flatMap((p) => [p.x, p.y])) * 1.08;
  const sel = points.find((p) => p.id === selectedId) ?? null;
  // Draw the spotlighted player last so he sits on top of every other dot.
  const ordered = sel ? [...points.filter((p) => p.id !== sel.id), sel] : points;
  return <div className="h-72 w-full" aria-label={`${xLabel} versus ${yLabel}`}>
    <ResponsiveContainer width="100%" height="100%">
      <ScatterChart margin={{ top: 24, right: 12, bottom: 26, left: 4 }}>
        <CartesianGrid stroke="var(--border)" strokeDasharray="3 5" />
        <XAxis dataKey="x" type="number" name={xLabel} domain={diagonal ? [0, max] : ["auto", "auto"]} tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} label={{ value: xLabel, position: "insideBottom", offset: -16, fontSize: 11, fill: "var(--muted-foreground)" }} />
        <YAxis dataKey="y" type="number" name={yLabel} width={42} domain={diagonal ? [0, max] : ["auto", "auto"]} tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} />
        <ZAxis range={[80, 80]} />
        {diagonal && <ReferenceLine segment={[{ x: 0, y: 0 }, { x: max, y: max }]} stroke="var(--chart-3)" strokeDasharray="5 5" />}
        {sel && <ReferenceLine x={sel.x} stroke="var(--foreground)" strokeOpacity={0.45} strokeDasharray="3 3" />}
        {sel && <ReferenceLine y={sel.y} stroke="var(--foreground)" strokeOpacity={0.45} strokeDasharray="3 3" />}
        <Tooltip cursor={false} content={({ active, payload }) => {
          const p = active ? payload?.[0]?.payload as GraphPoint | undefined : undefined;
          return p ? <div className="max-w-56 rounded-lg border border-border bg-popover p-2 text-xs shadow-lg"><b className="block">{p.name}</b><span>{xLabel}: {p.x} · {yLabel}: {p.y}</span><span className="block text-muted-foreground">{p.games > 0 ? `${p.games} ${sampleLabel}` : sampleLabel}</span></div> : null;
        }} />
        <Scatter data={ordered} isAnimationActive={false} shape={(props: unknown) => {
          const { cx, cy, payload } = props as { cx?: number; cy?: number; payload?: GraphPoint };
          if (cx == null || cy == null || !payload) return <g />;
          const selected = payload.id === selectedId;
          const color = POSITION_COLOR[payload.pos] ?? "var(--primary)";
          const label = `${payload.name.split(" ").slice(-1)[0]}${payload.rank ? ` #${payload.rank}` : ""}`;
          return <g role="button" tabIndex={0} aria-label={`${payload.name}, ${xLabel} ${payload.x}, ${yLabel} ${payload.y}, ${payload.games > 0 ? `${payload.games} ${sampleLabel}` : sampleLabel}`} onClick={() => onSelect(payload.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(payload.id); } }} className="cursor-pointer outline-none focus:opacity-60">
            <circle cx={cx} cy={cy} r={14} fill="transparent" />
            {selected ? <>
              <circle cx={cx} cy={cy} r={15} fill={color} fillOpacity={0.18} />
              <circle cx={cx} cy={cy} r={11} fill="none" stroke={color} strokeWidth={2} />
              <circle cx={cx} cy={cy} r={7} fill={color} stroke="var(--foreground)" strokeWidth={2.5} />
              <g pointerEvents="none">
                <rect x={cx - label.length * 3.4 - 6} y={cy - 36} width={label.length * 6.8 + 12} height={18} rx={9} fill="var(--foreground)" />
                <text x={cx} y={cy - 23.5} textAnchor="middle" fontSize={11} fontWeight={700} fill="var(--background)">{label}</text>
              </g>
            </> : <circle cx={cx} cy={cy} r={5} fill={color} fillOpacity={sel ? 0.2 : 0.65} stroke="var(--background)" strokeWidth={1} />}
          </g>;
        }} />
      </ScatterChart>
    </ResponsiveContainer>
  </div>;
}