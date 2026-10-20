import { CartesianGrid, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from "recharts";

export type ScatterPoint = { id: string; name: string; x: number; y: number; xRaw: number | string; yRaw: number | string; top?: boolean };

/** Percentile-vs-percentile map: top-right corner = strong in both stats. */
export function ComboScatter({ points, xLabel, yLabel }: { points: ScatterPoint[]; xLabel: string; yLabel: string }) {
  const top = points.filter((p) => p.top);
  const rest = points.filter((p) => !p.top);
  return (
    <div className="h-56">
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 8, right: 8, left: -18, bottom: 14 }}>
          <CartesianGrid stroke="var(--border)" strokeOpacity={0.4} />
          <XAxis type="number" dataKey="x" domain={[0, 100]} ticks={[0, 50, 100]} tickLine={false} axisLine={false} tick={{ fontSize: 9, fill: "var(--muted-foreground)" }} label={{ value: xLabel, position: "insideBottom", offset: -8, fontSize: 10, fill: "var(--muted-foreground)" }} />
          <YAxis type="number" dataKey="y" domain={[0, 100]} ticks={[0, 50, 100]} tickLine={false} axisLine={false} tick={{ fontSize: 9, fill: "var(--muted-foreground)" }} label={{ value: yLabel, angle: -90, position: "insideLeft", offset: 26, fontSize: 10, fill: "var(--muted-foreground)" }} />
          <ZAxis range={[40, 40]} />
          <ReferenceLine x={50} stroke="var(--border)" />
          <ReferenceLine y={50} stroke="var(--border)" />
          <Tooltip cursor={false} content={({ active, payload }) => {
            const p = active ? (payload?.[0]?.payload as ScatterPoint | undefined) : undefined;
            if (!p) return null;
            return <div className="rounded-lg border border-border bg-popover px-2 py-1.5 text-[11px] shadow-lg"><b className="block">{p.name}</b>{xLabel} {p.xRaw} · {yLabel} {p.yRaw}</div>;
          }} />
          <Scatter data={rest} fill="var(--muted-foreground)" fillOpacity={0.45} />
          <Scatter data={top} fill="var(--lab)" style={{ filter: "drop-shadow(0 0 4px var(--lab))" }} />
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
}
