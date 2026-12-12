import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";

import { useActiveLeague } from "@/lib/active-league";
import { myFantasyStatsQuery } from "@/lib/fantasy-stats.functions";

const pct = (v: number | null) => (v == null ? "–" : `${Math.round(v * 100)}%`);
const signed = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(1)}`;
const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;

/**
 * Your Fantasy Stats across your football leagues this season (Profile). Hidden until there is a
 * finished week to show. Each league row opens that league's Fantasy Stats screen.
 */
export function ProfileFantasyStats() {
  const q = useQuery(myFantasyStatsQuery());
  const { switchLeague, activeLeagueId } = useActiveLeague();
  const navigate = useNavigate();
  const c = q.data?.career;
  if (!c) return null;
  const size = 84, r = (size - 12) / 2, circ = 2 * Math.PI * r, v = Math.max(0, Math.min(1, c.accuracy ?? 0));
  const open = (leagueId: string) => {
    if (leagueId !== activeLeagueId) switchLeague(leagueId);
    void navigate({ to: "/fantasy-stats" });
  };
  return (
    <section className="mt-3 rounded-lg border border-primary/40 bg-surface-1 p-3">
      <p className="text-[9px] font-bold uppercase text-primary">Fantasy stats · {q.data?.season} season</p>
      <div className="mt-2 flex items-center gap-3">
        <div className="relative shrink-0" style={{ width: size, height: size }}>
          <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
            <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={8} className="stroke-surface-2" />
            <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={8} strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={circ * (1 - v)} className="stroke-primary" />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-display text-2xl leading-none tabular-nums">{pct(c.accuracy)}</span>
            <span className="mt-0.5 text-[8px] font-bold uppercase text-muted-foreground">Start/sit</span>
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-display text-2xl leading-none tabular-nums">{c.record.w}-{c.record.l}{c.record.t ? `-${c.record.t}` : ""}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">across {c.leagues.length} football league{c.leagues.length === 1 ? "" : "s"}</p>
          {c.accuracy != null ? <p className="mt-1.5 text-xs leading-snug">Right player in {c.right} of {c.spots} lineup spots.</p> : <p className="mt-1.5 text-xs leading-snug text-muted-foreground">No lineups on record yet.</p>}
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <Mini label="Left on bench" value={c.leftPerWeek.toFixed(1)} sub="a week" />
        <Mini label="Gut calls" value={`${c.gut.ahead}-${c.gut.behind}`} sub={c.gut.weeks ? `${signed(c.gut.net)} pts` : "none yet"} />
        <Mini label="Luck" value={signed(c.luck)} sub="wins" />
      </div>
      <ul className="mt-3 space-y-1">
        {c.leagues.map((l) => (
          <li key={l.leagueId}>
            <button type="button" onClick={() => open(l.leagueId)} className="flex w-full items-center gap-2 rounded-lg border border-border bg-surface-2/50 px-2.5 py-2 text-left">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-bold">{l.league}</span>
                <span className="block truncate text-[11px] text-muted-foreground">{l.team} · {l.stats.record.w}-{l.stats.record.l}{l.stats.record.t ? `-${l.stats.record.t}` : ""}</span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block font-display text-base leading-none tabular-nums">{pct(l.stats.lineup.accuracy)}</span>
                <span className="block text-[10px] text-muted-foreground">{l.stats.ranks.accuracy ? `${ord(l.stats.ranks.accuracy)} of ${l.teams}` : "start/sit"}</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Mini({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="min-w-0 rounded-lg border border-border bg-surface-2/50 px-1.5 py-2">
      <p className="truncate text-[9px] font-bold uppercase text-muted-foreground">{label}</p>
      <p className="mt-0.5 font-display text-lg leading-none tabular-nums">{value}</p>
      <p className="mt-0.5 truncate text-[10px] text-muted-foreground">{sub}</p>
    </div>
  );
}
