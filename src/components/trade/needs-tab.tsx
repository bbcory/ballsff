/**
 * Team needs: every team's position rooms ranked against the league, so you can see at a glance
 * who needs what you have. Pick a position, weakest teams come first (or strongest), each row
 * shows that room's rank big and the team's other rooms small, plus a "fit" line when your
 * strength matches their hole (or the other way round). Tap a team to open its shop.
 * Data: the same automatic position ranks as the Pos Ranks screen (autoTeamRanksQuery).
 */
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowDownUp, ChevronRight, Handshake } from "lucide-react";
import { autoTeamRanksQuery } from "@/lib/rankings-queries";
import { wantsLine, type TradeHubData } from "@/lib/trade-block-types";
import { LoadingLine } from "@/components/loading";

const FOOTBALL = ["QB", "RB", "WR", "TE"];
const LABEL: Record<string, string> = { G: "G", F: "F", C: "C", D: "D", IF: "IF", OF: "OF", SP: "SP", RP: "RP", TEAM: "Team" };

/** Rank tone: top third green, bottom third red, the rest plain. */
function tone(rank: number, n: number) {
  const third = Math.max(1, Math.round(n / 3));
  return rank <= third ? "text-success" : rank > n - third ? "text-destructive" : "text-muted-foreground";
}
const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;

export function NeedsTab({ leagueId, hub, onOpenTeam }: { leagueId: string; hub: TradeHubData; onOpenTeam: (teamId: string) => void }) {
  const q = useQuery(autoTeamRanksQuery(leagueId));
  const data = q.data as (NonNullable<typeof q.data> & { groups?: string[] }) | undefined;
  const groups = (data?.groups ?? FOOTBALL).filter((g) => g !== "OVERALL");
  const [pos, setPos] = useState<string | null>(null);
  const [weakFirst, setWeakFirst] = useState(true);
  const active = pos && groups.includes(pos) ? pos : groups[0] ?? "QB";

  // team → group → { rank, top players }
  const table = useMemo(() => {
    const m = new Map<string, Map<string, { rank: number; score: number; names: string[] }>>();
    for (const e of data?.entries ?? []) {
      const row = m.get(e.team_id) ?? new Map();
      const starters = (e.players ?? []).filter((p) => p.role === "starter" || p.role === "flex").slice(0, 2).map((p) => p.name);
      row.set(e.position_group, { rank: e.rank, score: e.score, names: starters.length ? starters : (e.players ?? []).slice(0, 1).map((p) => p.name) });
      m.set(e.team_id, row);
    }
    return m;
  }, [data]);

  const teams = hub.teams.filter((t) => table.has(t.id));
  const n = teams.length;
  const mine = hub.myTeamId ? table.get(hub.myTeamId) : undefined;
  const rows = [...teams].sort((a, b) => {
    const ra = table.get(a.id)?.get(active)?.rank ?? 0, rb = table.get(b.id)?.get(active)?.rank ?? 0;
    return weakFirst ? rb - ra : ra - rb;
  });

  /** Plain-words trade fit between you and this team. */
  const fit = (teamId: string): string | null => {
    if (!mine || teamId === hub.myTeamId) return null;
    const them = table.get(teamId)!;
    const third = Math.max(1, Math.round(n / 3));
    const gives = groups.filter((g) => (mine.get(g)?.rank ?? 99) <= third && (them.get(g)?.rank ?? 0) > n - third);
    const gets = groups.filter((g) => (them.get(g)?.rank ?? 99) <= third && (mine.get(g)?.rank ?? 0) > n - third);
    if (gives.length && gets.length) return `Swap fit: your ${gives[0]} for their ${gets[0]}`;
    if (gives.length) return `They need ${gives.join("/")} and you're deep there`;
    if (gets.length) return `They're deep at ${gets.join("/")}, where you're thin`;
    return null;
  };

  if (q.isLoading) return <LoadingLine className="panel px-6 py-10 text-center text-sm text-muted-foreground">Ranking every team's rooms…</LoadingLine>;
  if (!teams.length) return <div className="panel p-5 text-center text-sm text-muted-foreground">No rosters to compare yet.</div>;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5">
        <div className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto [scrollbar-width:none]" data-no-tab-swipe>
          {groups.map((g) => (
            <button key={g} type="button" onClick={() => setPos(g)} className={`h-8 shrink-0 rounded-full px-3.5 text-[12px] font-bold ${active === g ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>{LABEL[g] ?? g}</button>
          ))}
        </div>
        <button type="button" onClick={() => setWeakFirst((v) => !v)} className="flex h-8 shrink-0 items-center gap-1 rounded-full bg-surface-2 px-3 text-[11px] font-semibold text-muted-foreground">
          <ArrowDownUp className="h-3.5 w-3.5" /> {weakFirst ? "Weakest first" : "Strongest first"}
        </button>
      </div>
      {mine && (
        <p className="px-1 text-[11px] text-muted-foreground">
          You: {groups.map((g, i) => <span key={g}>{i ? " · " : ""}<span className={`font-semibold ${tone(mine.get(g)?.rank ?? 0, n)}`}>{LABEL[g] ?? g} {ord(mine.get(g)?.rank ?? 0)}</span></span>)}
        </p>
      )}
      <div className="panel divide-y divide-border/60 overflow-hidden">
        {rows.map((t) => {
          const r = table.get(t.id)!;
          const cell = r.get(active);
          const me = t.id === hub.myTeamId;
          const want = hub.wants.find((w) => w.teamId === t.id);
          const f = fit(t.id);
          return (
            <button key={t.id} type="button" onClick={() => !me && onOpenTeam(t.id)} className={`flex w-full items-center gap-3 px-3 py-2.5 text-left ${me ? "bg-primary/[0.06]" : ""}`}>
              <span className="w-12 shrink-0 text-center">
                <span className={`block font-display text-2xl leading-none ${tone(cell?.rank ?? 0, n)}`}>{cell?.rank ?? "–"}</span>
                <span className="block text-[9px] font-bold uppercase text-muted-foreground">{LABEL[active] ?? active} of {n}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block truncate text-sm font-bold ${me ? "text-primary" : ""}`}>{t.name}{me ? " (you)" : ""}</span>
                {cell?.names.length ? <span className="block truncate text-[11px] text-muted-foreground">{cell.names.join(", ")}</span> : null}
                <span className="mt-0.5 flex flex-wrap gap-x-2 text-[10px] tabular-nums">
                  {groups.filter((g) => g !== active).map((g) => (
                    <span key={g} className={tone(r.get(g)?.rank ?? 0, n)}>{LABEL[g] ?? g} {r.get(g)?.rank ?? "–"}</span>
                  ))}
                </span>
                {f && <span className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-primary"><Handshake className="h-3 w-3" />{f}</span>}
                {want && wantsLine(want) && <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">Looking for: {wantsLine(want)}</span>}
              </span>
              {!me && <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
            </button>
          );
        })}
      </div>
      <p className="px-1 text-[10px] text-muted-foreground">Rank = that position room against every team in the league (1 = best). Green is a strength to trade from, red is a need. Tap a team to see its roster and block.</p>
    </div>
  );
}
