import { CartesianGrid, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from "recharts";
import type { GraphPoint } from "@/lib/lab-graphs";
import { useId, useState } from "react";
import type { LabPlayer } from "@/lib/lab";
import { playerInitials, playerPhotoSources } from "@/lib/player-photo";

function PortraitMark({ player, cx, cy, radius }: { player: LabPlayer; cx: number; cy: number; radius: number }) {
  const clipId = useId().replace(/:/g, "");
  const [index, setIndex] = useState(0);
  const src = playerPhotoSources(player)[index];
  return <g pointerEvents="none"><defs><clipPath id={clipId}><circle cx={cx} cy={cy} r={radius} /></clipPath></defs>
    <circle cx={cx} cy={cy} r={radius} fill="var(--surface-2)" />
    {src ? <image href={src} crossOrigin="anonymous" x={cx-radius} y={cy-radius} width={radius*2} height={radius*2} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${clipId})`} onError={() => setIndex((value) => value+1)} /> : <text x={cx} y={cy+3} textAnchor="middle" fontSize={radius === 16 ? 10 : 8} fontWeight={700} fill="var(--foreground)">{playerInitials(player.name)}</text>}
  </g>;
}

const POSITION_COLOR: Record<string, string> = { QB: "var(--chart-3)", RB: "var(--chart-1)", WR: "var(--lab)", TE: "var(--chart-4)", PG: "var(--chart-1)", SG: "var(--lab)", SF: "var(--chart-3)", PF: "var(--chart-5)", C: "var(--chart-2)" };

/** Touch/keyboard selection pins a detail outside the plot; hover is optional. */
export function AnalysisScatter({ points, selectedId, onSelect, xLabel, yLabel, diagonal = false, sampleLabel = "paired games", portraits }: {
  points: GraphPoint[]; selectedId: string | null; onSelect: (id: string) => void; xLabel: string; yLabel: string; diagonal?: boolean; sampleLabel?: string; portraits?: LabPlayer[];
}) {
  const max = Math.max(1, ...points.flatMap((p) => [p.x, p.y])) * 1.08;
  const sel = points.find((p) => p.id === selectedId) ?? null;
  // Draw the spotlighted player last so he sits on top of every other dot.
  const ordered = sel ? [...points.filter((p) => p.id !== sel.id), sel] : points;
  const photoMap = new Map(portraits?.map((player) => [player.id, player]));
  return <div><div className="h-72 w-full" aria-label={`${xLabel} versus ${yLabel}`}>
    <ResponsiveContainer width="100%" height="100%">
      <ScatterChart margin={{ top: portraits ? 40 : 24, right: portraits ? 24 : 12, bottom: 26, left: 4 }}>
        <CartesianGrid stroke="var(--border)" strokeDasharray="3 5" />
        <XAxis dataKey="x" type="number" name={xLabel} domain={diagonal ? [0, max] : ["auto", "auto"]} tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} label={{ value: xLabel, position: "insideBottom", offset: -16, fontSize: 11, fill: "var(--muted-foreground)" }} />
        <YAxis dataKey="y" type="number" name={yLabel} width={42} domain={diagonal ? [0, max] : ["auto", "auto"]} tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} />
        <ZAxis range={[80, 80]} />
        {diagonal && <ReferenceLine segment={[{ x: 0, y: 0 }, { x: max, y: max }]} stroke="var(--chart-3)" strokeDasharray="5 5" />}
        {sel && <ReferenceLine x={sel.x} stroke="var(--foreground)" strokeOpacity={0.45} strokeDasharray="3 3" />}
        {sel && <ReferenceLine y={sel.y} stroke="var(--foreground)" strokeOpacity={0.45} strokeDasharray="3 3" />}
        {!portraits && <Tooltip cursor={false} content={({ active, payload }) => {
          const p = active ? payload?.[0]?.payload as GraphPoint | undefined : undefined;
          return p ? <div className="max-w-56 rounded-lg border border-border bg-popover p-2 text-xs shadow-lg"><b className="block">{p.name}</b><span>{xLabel}: {p.x} · {yLabel}: {p.y}</span><span className="block text-muted-foreground">{p.games > 0 ? `${p.games} ${sampleLabel}` : sampleLabel}</span></div> : null;
        }} />}
        <Scatter data={ordered} isAnimationActive={false} shape={(props: unknown) => {
          const { cx, cy, payload } = props as { cx?: number; cy?: number; payload?: GraphPoint };
          if (cx == null || cy == null || !payload) return <g />;
          const selected = payload.id === selectedId;
          const color = POSITION_COLOR[payload.pos] ?? "var(--primary)";
          const label = `${payload.name.split(" ").slice(-1)[0]}${payload.rank ? ` #${payload.rank}` : ""}`;
          const player = photoMap.get(payload.id);
          const labelWidth = label.length * 6.8 + 12;
          const labelLeft = portraits ? Math.max(44, cx > 200 ? cx-labelWidth+18 : cx-labelWidth/2) : cx-labelWidth/2;
          return <g role="button" tabIndex={0} aria-pressed={selected} aria-label={`${payload.name}, ${payload.pos} ${payload.team}, ${xLabel} ${payload.x}, ${yLabel} ${payload.y}, ${payload.games > 0 ? `${payload.games} ${sampleLabel}` : sampleLabel}`} onClick={() => onSelect(payload.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(payload.id); } }} className="cursor-pointer outline-none focus:opacity-60">
            <circle cx={cx} cy={cy} r={14} fill="transparent" />
            {player ? <>
              <circle cx={cx} cy={cy} r={selected ? 21 : 12} fill="var(--surface-2)" stroke={selected ? "var(--dynasty)" : color} strokeWidth={selected ? 3 : 1.5} />
              <g opacity={sel && !selected ? 0.5 : 1}><PortraitMark key={playerPhotoSources(player).join("|")} player={player} cx={cx} cy={cy} radius={selected ? 16 : 10} /></g>
            </> : selected ? <>
              <circle cx={cx} cy={cy} r={15} fill={color} fillOpacity={0.18} />
              <circle cx={cx} cy={cy} r={11} fill="none" stroke={color} strokeWidth={2} />
              <circle cx={cx} cy={cy} r={7} fill={color} stroke="var(--foreground)" strokeWidth={2.5} />
            </> : <circle cx={cx} cy={cy} r={5} fill={color} fillOpacity={sel ? 0.2 : 0.65} stroke="var(--background)" strokeWidth={1} />}
            {selected && <g pointerEvents="none"><rect x={labelLeft} y={cy - (portraits ? 45 : 36)} width={labelWidth} height={18} rx={4} fill={portraits ? "var(--dynasty)" : "var(--foreground)"} /><text x={labelLeft+labelWidth/2} y={cy - (portraits ? 32.5 : 23.5)} textAnchor="middle" fontSize={11} fontWeight={700} fill="var(--background)">{label}</text></g>}
          </g>;
        }} />
      </ScatterChart>
    </ResponsiveContainer>
  </div>{portraits && sel && <div className="my-2 border-l-2 border-dynasty pl-3 text-xs"><b className="text-dynasty">{sel.name} · {sel.pos} · {sel.team}{sel.rank ? ` · #${sel.rank} by recorded PPR` : ""}</b><p className="mt-1">{xLabel}: {sel.x} · {yLabel}: {sel.y}</p><p className="mt-1 text-muted-foreground">{sel.games} {sampleLabel}</p></div>}</div>;
}