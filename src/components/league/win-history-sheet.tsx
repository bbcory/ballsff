import { useQuery } from "@tanstack/react-query";
import { Area, AreaChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { winHistoryQuery } from "@/lib/engine-queries";

function clockLabel(iso: string) {
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/**
 * The story of the matchup: how the win chance and both projected finishes have
 * moved since we started tracking the week.
 */
export function WinHistorySheet({
  open,
  onOpenChange,
  leagueId,
  week,
  homeTeamId,
  mineIsHome,
  mineLabel,
  themLabel,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  leagueId: string | null;
  week: number | null;
  homeTeamId: string | null;
  mineIsHome: boolean;
  mineLabel: string;
  themLabel: string;
}) {
  const history = useQuery({ ...winHistoryQuery(leagueId, week, homeTeamId), enabled: open && Boolean(leagueId && week && homeTeamId) });
  const points = (history.data ?? []).map((p) => ({
    at: p.at,
    label: clockLabel(p.at),
    pct: Math.round(mineIsHome ? p.homePct : 100 - p.homePct),
    mine: mineIsHome ? p.homeProjected : p.awayProjected,
    them: mineIsHome ? p.awayProjected : p.homeProjected,
  }));

  const first = points[0];
  const last = points[points.length - 1];
  const swing = first && last ? last.pct - first.pct : 0;
  const peak = points.reduce((hi, p) => Math.max(hi, p.pct), 0);
  const low = points.reduce((lo, p) => Math.min(lo, p.pct), 100);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[min(92vw,26rem)] p-4">
        <DialogHeader>
          <DialogTitle className="text-sm">How this matchup has moved</DialogTitle>
        </DialogHeader>

        {history.isLoading ? (
          <p className="py-8 text-center text-xs text-muted-foreground">Loading the timeline…</p>
        ) : points.length < 2 ? (
          <p className="py-8 text-center text-xs text-muted-foreground">
            We only have one reading so far. Check back once games are underway and the line will fill in.
          </p>
        ) : (
          <div className="space-y-4">
            <div>
              <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                {mineLabel} win chance
              </p>
              <div className="h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={points} margin={{ top: 6, right: 6, bottom: 0, left: -18 }}>
                    <defs>
                      <linearGradient id="winFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.45} />
                        <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0.03} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 9 }} stroke="hsl(var(--muted-foreground))" minTickGap={24} />
                    <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={{ fontSize: 9 }} stroke="hsl(var(--muted-foreground))" />
                    <ReferenceLine y={50} stroke="hsl(var(--muted-foreground))" strokeDasharray="2 4" />
                    <Tooltip
                      contentStyle={{
                        background: "hsl(var(--popover))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: 8,
                        fontSize: 11,
                      }}
                      formatter={(v: number | string) => [`${v}%`, "Win chance"]}
                    />
                    <Area type="monotone" dataKey="pct" stroke="hsl(var(--primary))" strokeWidth={2} fill="url(#winFill)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div>
              <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Projected finish
              </p>
              <div className="h-32">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={points} margin={{ top: 6, right: 6, bottom: 0, left: -18 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 9 }} stroke="hsl(var(--muted-foreground))" minTickGap={24} />
                    <YAxis tick={{ fontSize: 9 }} stroke="hsl(var(--muted-foreground))" />
                    <Tooltip
                      contentStyle={{
                        background: "hsl(var(--popover))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: 8,
                        fontSize: 11,
                      }}
                      formatter={(v: number | string, k) => [Number(v).toFixed(1), k === "mine" ? mineLabel : themLabel]}
                    />
                    <Line type="monotone" dataKey="mine" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="them" stroke="hsl(var(--muted-foreground))" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-1 flex items-center justify-center gap-3 text-[10px] text-muted-foreground">
                <span className="flex items-center gap-1">
                  <span className="h-1.5 w-3 rounded-full bg-primary" /> {mineLabel}
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-1.5 w-3 rounded-full bg-muted-foreground" /> {themLabel}
                </span>
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                { k: "Since start", v: `${swing >= 0 ? "+" : ""}${swing}%` },
                { k: "High", v: `${peak}%` },
                { k: "Low", v: `${low}%` },
              ].map((s) => (
                <div key={s.k} className="rounded-lg bg-surface-2 px-2 py-2">
                  <p className="font-display text-base leading-none tabular-nums">{s.v}</p>
                  <p className="mt-1 text-[9px] uppercase tracking-widest text-muted-foreground">{s.k}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
