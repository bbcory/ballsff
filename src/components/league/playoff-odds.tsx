import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Target } from "lucide-react";

import { playoffOddsQuery } from "@/lib/engine-queries";

export function fmtPct(p: number) {
  if (p >= 99.95) return "100%";
  if (p > 99) return ">99%";
  if (p <= 0) return "0%";
  if (p < 1) return "<1%";
  return `${Math.round(p)}%`;
}

function tone(p: number) {
  if (p >= 75) return "text-success";
  if (p >= 35) return "text-warning";
  return "text-muted-foreground";
}

export function usePlayoffOdds(leagueId: string | null) {
  return useQuery(playoffOddsQuery(leagueId));
}

/** Tiny chip for standings / rankings rows. */
export function OddsChip({ pct, label = "PO" }: { pct: number | undefined; label?: string }) {
  if (pct === undefined) return null;
  return (
    <span className={`num shrink-0 rounded border border-border px-1 text-[10px] font-bold tabular-nums ${tone(pct)}`} title="Playoff odds">
      {label} {fmtPct(pct)}
    </span>
  );
}

/** My Team card: my odds, what this week's game is worth, seed and title chances. */
export function MyPlayoffOddsCard({ leagueId, teamId }: { leagueId: string | null; teamId: string | null }) {
  const odds = usePlayoffOdds(leagueId);
  const me = odds.data?.teams.find((t) => t.id === teamId);
  if (!odds.data || !me) return null;
  const over = odds.data.regularSeasonOver;
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card">
      <header className="flex h-9 items-center gap-2 border-b border-border px-3">
        <Target className="h-3.5 w-3.5 text-primary" />
        <h2 className="flex-1 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Playoff odds</h2>
        <Link to="/playoffs" className="text-[11px] font-semibold text-primary">All teams</Link>
      </header>
      <div className="grid grid-cols-3 gap-2 p-3 text-center">
        <Stat label="Make playoffs" value={fmtPct(me.playoffPct)} cls={tone(me.playoffPct)} sub={me.swing !== null && me.swing !== 0 ? `${me.swing > 0 ? "▲" : "▼"} ${Math.abs(Math.round(me.swing))} pts this week` : undefined} />
        <Stat label="Proj. seed" value={me.avgSeed ? `#${Math.round(me.avgSeed)}` : "—"} sub={over ? undefined : `${me.projWins.toFixed(1)}-${me.projLosses.toFixed(1)} proj.`} />
        <Stat label="Win title" value={fmtPct(me.champPct)} sub={odds.data.byes > 0 ? `Bye ${fmtPct(me.byePct)}` : undefined} />
      </div>
      {me.ifWin !== null && me.ifLose !== null && (
        <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
          This week: win → <span className="font-semibold text-success">{fmtPct(me.ifWin)}</span> · lose →{" "}
          <span className="font-semibold text-destructive">{fmtPct(me.ifLose)}</span>
        </p>
      )}
    </section>
  );
}

function Stat({ label, value, sub, cls = "" }: { label: string; value: string; sub?: string | undefined; cls?: string }) {
  return (
    <div>
      <p className={`num text-xl font-bold tabular-nums ${cls}`}>{value}</p>
      <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</p>
      {sub && <p className="mt-0.5 text-[10px] text-muted-foreground">{sub}</p>}
    </div>
  );
}

/** Full table for the Playoffs page: odds, swing, bye/title, and the seed spread. */
export function PlayoffOddsTable({ leagueId, myTeamId }: { leagueId: string | null; myTeamId: string | null }) {
  const odds = usePlayoffOdds(leagueId);
  if (odds.isLoading) return <section className="panel mb-6 p-4 text-sm text-muted-foreground">Running playoff odds…</section>;
  const d = odds.data;
  if (!d || !d.teams.length) return null;
  return (
    <section className="panel mb-6 overflow-hidden">
      <header className="border-b border-border p-4">
        <h2 className="font-semibold">Playoff odds</h2>
        <p className="text-xs text-muted-foreground">
          {d.regularSeasonOver
            ? "Regular season is over — these are the final seeds."
            : `Top ${d.fieldSize} make it${d.byes ? `, top ${d.byes} get a bye` : ", no byes"} · ${d.weeksLeft} week${d.weeksLeft === 1 ? "" : "s"} left · ${d.sims.toLocaleString()} simulated seasons using roster strength, results and the remaining schedule.`}
        </p>
      </header>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-[10px] uppercase tracking-widest text-muted-foreground">
            <tr className="border-b border-border">
              <th className="px-3 py-2 text-left">Team</th>
              <th className="px-2 py-2 text-right">Playoffs</th>
              <th className="px-2 py-2 text-right">Δ wk</th>
              {d.byes > 0 && <th className="px-2 py-2 text-right">Bye</th>}
              <th className="px-2 py-2 text-right">#1</th>
              <th className="px-2 py-2 text-right">Title</th>
              <th className="px-2 py-2 text-right">Proj</th>
              <th className="px-3 py-2 text-left">Seed spread</th>
            </tr>
          </thead>
          <tbody>
            {d.teams.map((t) => (
              <tr key={t.id} className={`border-b border-border last:border-0 ${t.id === myTeamId ? "bg-primary/10" : ""}`}>
                <td className="max-w-[9rem] truncate px-3 py-2">
                  <span className="font-medium">{t.name}</span> <span className="text-xs text-muted-foreground">{t.record}</span>
                </td>
                <td className={`px-2 py-2 text-right font-bold tabular-nums ${tone(t.playoffPct)}`}>{fmtPct(t.playoffPct)}</td>
                <td className="px-2 py-2 text-right text-xs tabular-nums text-muted-foreground">
                  {t.swing === null || Math.round(t.swing) === 0 ? "—" : `${t.swing > 0 ? "+" : ""}${Math.round(t.swing)}`}
                </td>
                {d.byes > 0 && <td className="px-2 py-2 text-right tabular-nums">{fmtPct(t.byePct)}</td>}
                <td className="px-2 py-2 text-right tabular-nums">{fmtPct(t.topSeedPct)}</td>
                <td className="px-2 py-2 text-right tabular-nums">{fmtPct(t.champPct)}</td>
                <td className="px-2 py-2 text-right text-xs tabular-nums text-muted-foreground">{t.projWins.toFixed(1)}-{t.projLosses.toFixed(1)}</td>
                <td className="px-3 py-2">
                  <span className="flex h-4 items-end gap-px" aria-label="Chance of each seed">
                    {t.seedPct.map((p, i) => (
                      <span key={i} className="w-2 rounded-sm bg-primary" style={{ height: `${Math.max(2, p)}%`, opacity: p > 0 ? 1 : 0.15 }} title={`Seed ${i + 1}: ${fmtPct(p)}`} />
                    ))}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
