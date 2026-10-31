import { CartesianGrid, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from "recharts";
import type { GraphPoint } from "@/lib/lab-graphs";

const POSITION_COLOR: Record<string, string> = { QB: "var(--chart-3)", RB: "var(--chart-1)", WR: "var(--lab)", TE: "var(--chart-4)" };

/** Touch/keyboard selection pins a detail outside the plot; hover is optional. */
export function AnalysisScatter({ points, selectedId, onSelect, xLabel, yLabel, diagonal = false }: {
  points: GraphPoint[]; selectedId: string | null; onSelect: (id: string) => void; xLabel: string; yLabel: string; diagonal?: boolean;
}) {
  const max = Math.max(1, ...points.flatMap((p) => [p.x, p.y])) * 1.08;
  return <div className="h-72 w-full" aria-label={`${xLabel} versus ${yLabel}`}>
    <ResponsiveContainer width="100%" height="100%">
      <ScatterChart margin={{ top: 12, right: 12, bottom: 26, left: 4 }}>
        <CartesianGrid stroke="var(--border)" strokeDasharray="3 5" />
        <XAxis dataKey="x" type="number" name={xLabel} domain={diagonal ? [0, max] : ["auto", "auto"]} tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} label={{ value: xLabel, position: "insideBottom", offset: -16, fontSize: 11, fill: "var(--muted-foreground)" }} />
        <YAxis dataKey="y" type="number" name={yLabel} width={42} domain={diagonal ? [0, max] : ["auto", "auto"]} tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} />
        <ZAxis range={[80, 80]} />
        {diagonal && <ReferenceLine segment={[{ x: 0, y: 0 }, { x: max, y: max }]} stroke="var(--chart-3)" strokeDasharray="5 5" />}
        <Tooltip cursor={false} content={({ active, payload }) => {
          const p = active ? payload?.[0]?.payload as GraphPoint | undefined : undefined;
          return p ? <div className="max-w-56 rounded-lg border border-border bg-popover p-2 text-xs shadow-lg"><b className="block">{p.name}</b><span>{xLabel}: {p.x} · {yLabel}: {p.y}</span><span className="block text-muted-foreground">{p.games} paired games</span></div> : null;
        }} />
        <Scatter data={points} isAnimationActive={false} shape={(props: unknown) => {
          const { cx, cy, payload } = props as { cx?: number; cy?: number; payload?: GraphPoint };
          if (cx == null || cy == null || !payload) return <g />;
          const selected = payload.id === selectedId;
          return <g role="button" tabIndex={0} aria-label={`${payload.name}, ${xLabel} ${payload.x}, ${yLabel} ${payload.y}, ${payload.games} games`} onClick={() => onSelect(payload.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(payload.id); } }} className="cursor-pointer outline-none focus:opacity-60">
            <circle cx={cx} cy={cy} r={14} fill="transparent" />
            <circle cx={cx} cy={cy} r={selected ? 8 : 5} fill={POSITION_COLOR[payload.pos] ?? "var(--primary)"} fillOpacity={selected ? 1 : 0.65} stroke={selected ? "var(--foreground)" : "var(--background)"} strokeWidth={selected ? 2 : 1} />
          </g>;
        }} />
      </ScatterChart>
    </ResponsiveContainer>
  </div>;
}