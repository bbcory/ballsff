import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Axe, Gift, Skull, Trophy } from "lucide-react";
import { toast } from "sonner";

import { useActiveLeague } from "@/lib/active-league";
import { knockoutBoardQuery } from "@/lib/knockout-queries";
import { runKnockoutChopNow } from "@/lib/knockout.functions";
import { useOpenPlayer } from "@/lib/player-sheet";
import { Button } from "@/components/ui/button";

type Board = NonNullable<Awaited<ReturnType<NonNullable<ReturnType<typeof knockoutBoardQuery>["queryFn"]>>>>;

const pts = (n: number) => n.toFixed(1);

function ZoneDot({ zone }: { zone: "safe" | "danger" | "cut" }) {
  if (zone === "cut") return <span className="relative flex h-2.5 w-2.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-destructive opacity-60" /><span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-destructive" /></span>;
  if (zone === "danger") return <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-warning" />;
  return <span className="h-2.5 w-2.5 rounded-full bg-success/70" />;
}

/** Live all-play board: everyone ranked by projected finish, with the cut line. */
export function ChoppingBlock({ board, compact = false }: { board: Board; compact?: boolean }) {
  const rows = compact ? board.teams.filter((t) => t.mine || t.zone !== "safe").slice(-6) : board.teams;
  const headline = board.isFinal
    ? `Week ${board.week} · Championship — top score wins`
    : board.cuts > 0
      ? `Week ${board.week} · ${board.cuts === 1 ? "Lowest score" : `Bottom ${board.cuts}`} knocked out`
      : `Week ${board.week} · No cut this week${board.firstCut && board.week < board.firstCut ? ` · Axe starts Week ${board.firstCut}` : ""}`;
  return (
    <div className="panel overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-destructive"><Axe className="h-3.5 w-3.5" />{headline}</p>
        <span className="text-[10px] font-semibold uppercase text-muted-foreground">{board.teams.length} alive</span>
      </div>
      {board.choppedThisWeek.length > 0 && (
        <p className="border-b border-border bg-destructive/10 px-3 py-1.5 text-xs font-semibold text-destructive">Knocked out: {board.choppedThisWeek.join(", ")}</p>
      )}
      <div className="grid grid-cols-[1.25rem_1fr_3.25rem_3.25rem_3.5rem] items-center gap-x-2 px-3 py-1 text-[9px] font-bold uppercase text-muted-foreground">
        <span>#</span><span>Team</span><span className="text-right">Score</span><span className="text-right">Proj</span><span className="text-right">vs line</span>
      </div>
      <ol>
        {rows.map((t, idx) => {
          const prev = rows[idx - 1];
          const lineAbove = t.zone === "cut" && prev && prev.zone !== "cut";
          return (
            <li key={t.teamId}>
              {lineAbove && (
                <div className="flex items-center gap-2 px-3 py-0.5 text-[9px] font-bold uppercase text-destructive"><span className="h-px flex-1 bg-destructive" />Cut line<span className="h-px flex-1 bg-destructive" /></div>
              )}
              <div className={`grid grid-cols-[1.25rem_1fr_3.25rem_3.25rem_3.5rem] items-center gap-x-2 px-3 py-1.5 text-sm ${t.zone === "cut" ? "bg-destructive/10" : t.zone === "danger" ? "bg-warning/5" : ""} ${t.mine ? "ring-1 ring-inset ring-primary/40" : ""}`}>
                <span className="text-xs font-bold tabular-nums text-muted-foreground">{t.rank}</span>
                <span className="flex min-w-0 items-center gap-1.5">
                  <ZoneDot zone={t.zone} />
                  <span className="truncate font-semibold">{t.name}</span>
                  {t.mine && <span className="shrink-0 rounded bg-primary/15 px-1 text-[9px] font-bold uppercase text-primary">You</span>}
                </span>
                <span className="text-right font-bold tabular-nums">{pts(t.points)}</span>
                <span className="text-right tabular-nums text-muted-foreground">{pts(t.liveProjected)}</span>
                <span className={`text-right text-xs font-semibold tabular-nums ${t.gap === null ? "text-muted-foreground" : t.gap < 0 ? "text-destructive" : t.gap < 8 ? "text-warning" : "text-success"}`}>
                  {t.gap === null ? "—" : `${t.gap > 0 ? "+" : ""}${pts(t.gap)}`}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
      <p className="border-t border-border px-3 py-1.5 text-[10px] text-muted-foreground">
        Ranked by live projection. "vs line" is how far each team is above the projected cut. Ties go to the higher-scoring best starter, then bench points, then season points.
      </p>
    </div>
  );
}

export function Graveyard({ board }: { board: Board }) {
  if (!board.graveyard.length) return <p className="panel px-4 py-8 text-center text-sm text-muted-foreground">Nobody has been knocked out yet.</p>;
  return (
    <div className="space-y-2">
      {board.graveyard.map((g) => (
        <article key={g.teamId} className={`panel p-3 ${g.mine ? "ring-1 ring-primary/40" : ""}`}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 truncate font-bold"><Skull className="h-4 w-4 shrink-0 text-muted-foreground" />{g.name}</p>
              <p className="text-xs text-muted-foreground">Knocked out Week {g.week} · {pts(g.score)} pts · {pts(g.margin)} short of safety{g.byCommish ? " · settled by commissioner" : ""}</p>
            </div>
            <span className="shrink-0 rounded bg-surface-2 px-1.5 py-0.5 text-[10px] font-bold uppercase text-muted-foreground">{g.survivors} left</span>
          </div>
          {g.released.length > 0 && (
            <ul className="mt-2 grid gap-1">
              {g.released.slice(0, 8).map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate"><span className="font-semibold">{p.name}</span> <span className="text-muted-foreground">{p.position} · {p.team}</span></span>
                  <span className="shrink-0 text-muted-foreground">{p.now.status === "claimed" ? `→ ${p.now.team}` : p.now.status === "waivers" ? "On waivers" : "Free agent"}</span>
                </li>
              ))}
              {g.released.length > 8 && <li className="text-[11px] text-muted-foreground">+{g.released.length - 8} more</li>}
            </ul>
          )}
        </article>
      ))}
    </div>
  );
}

/** Newest knocked-out roster, best players first — shown on Waivers. */
export function LootDrop({ board, limit = 10 }: { board: Board; limit?: number }) {
  const openPlayer = useOpenPlayer();
  const players = board.loot.players.filter((p) => p.now.status !== "claimed").slice(0, limit);
  if (!board.loot.week || !players.length) return null;
  const left = board.teams.length;
  const tip = (p: { points: number; position: string }) => {
    // Plain bidding guidance relative to the season budget, never a promise.
    const top = board.loot.players[0]?.points || 1;
    const share = p.points / top;
    const lo = Math.round(board.faab * (share > 0.8 ? 0.2 : share > 0.5 ? 0.1 : share > 0.25 ? 0.04 : 0.01));
    const hi = Math.round(lo * (left <= 4 ? 2.5 : 1.6));
    return p.position === "K" || p.position === "DEF" ? "$0–$5" : `$${lo}–$${hi}`;
  };
  return (
    <div className="panel overflow-hidden border-warning/40">
      <p className="flex items-center gap-1.5 border-b border-border bg-warning/10 px-3 py-2 text-[11px] font-bold uppercase text-warning"><Gift className="h-3.5 w-3.5" />Loot drop · Week {board.loot.week} knockout</p>
      <ul>
        {players.map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-2 px-3 py-1.5 text-sm">
            <button type="button" onClick={() => openPlayer(p.id)} className="min-w-0 text-left">
              <span className="block truncate font-semibold">{p.name}</span>
              <span className="block text-[11px] text-muted-foreground">{p.position} · {p.team} · {pts(p.points)} season pts · from {p.from}</span>
            </button>
            <span className="shrink-0 text-right">
              <span className="block text-[10px] uppercase text-muted-foreground">Typical bid</span>
              <span className="block text-xs font-bold tabular-nums">{tip(p)}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="border-t border-border px-3 py-1.5 text-[10px] text-muted-foreground">Bid ranges are a rough guide based on season points and how many teams are left — your budget has to last all year.</p>
    </div>
  );
}

export function ChampionCard({ board }: { board: Board }) {
  if (!board.champion) return null;
  return (
    <div className="panel flex items-center gap-3 border-warning/50 p-3">
      <Trophy className="h-8 w-8 shrink-0 text-warning" />
      <div>
        <p className="text-[10px] font-bold uppercase text-warning">Knockout champion</p>
        <p className="font-bold">{board.champion.name}</p>
        <p className="text-xs text-muted-foreground">Won Week {board.champion.week} with {pts(board.champion.score)} points.</p>
      </div>
    </div>
  );
}

/** Commissioner: settle a finished week now. */
export function ChopNowButton({ board }: { board: Board }) {
  const { activeLeagueId, isCommish } = useActiveLeague();
  const qc = useQueryClient();
  const last = board.week - 1;
  const pending = board.plan.find((p) => p.week === last && (p.cuts > 0 || last === board.rules.finalWeek)) && !board.graveyard.some((g) => g.week === last);
  const run = useMutation({
    mutationFn: () => runKnockoutChopNow({ data: { leagueId: activeLeagueId!, week: last } }),
    onSuccess: (r) => { toast.success("skipped" in r && r.skipped ? `Nothing to settle: ${r.skipped}.` : `Week ${last} settled.`); qc.invalidateQueries({ queryKey: ["engine"] }); },
    onError: (e: Error) => toast.error(e.message),
  });
  if (!isCommish || last < 1 || !pending) return null;
  return (
    <Button size="sm" variant="outline" className="border-destructive/40 text-destructive" disabled={run.isPending} onClick={() => run.mutate()}>
      <Axe />Settle Week {last} now
    </Button>
  );
}

/** Home card: am I safe this week? */
export function KnockoutHomeCard() {
  const { activeLeagueId, activeLeague } = useActiveLeague();
  const q = useQuery({ ...knockoutBoardQuery(activeLeagueId), enabled: Boolean(activeLeagueId && activeLeague?.isKnockout) });
  const b = q.data;
  if (!activeLeague?.isKnockout || !b?.enabled) return null;
  const me = b.teams.find((t) => t.mine);
  const dead = b.graveyard.find((g) => g.mine);
  return (
    <Link to="/knockout" className="panel mb-3 block p-3">
      <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-destructive"><Axe className="h-3.5 w-3.5" />Chopping Block · Week {b.week}</p>
      {dead ? (
        <p className="mt-1 text-sm">You were knocked out in Week {dead.week}. Follow the rest of the season from the Chopping Block.</p>
      ) : me ? (
        <div className="mt-1 flex items-center justify-between gap-2">
          <p className="text-sm">
            <span className="font-bold">#{me.rank} of {b.teams.length}</span>{" "}
            {me.zone === "cut" ? <span className="font-semibold text-destructive">— projected to be knocked out</span> : me.zone === "danger" ? <span className="font-semibold text-warning">— on the bubble</span> : <span className="text-muted-foreground">— looking safe</span>}
          </p>
          {me.gap !== null && <span className={`flex items-center gap-1 text-sm font-bold tabular-nums ${me.gap < 0 ? "text-destructive" : me.gap < 8 ? "text-warning" : "text-success"}`}>{me.gap < 8 && <AlertTriangle className="h-3.5 w-3.5" />}{me.gap > 0 ? "+" : ""}{me.gap.toFixed(1)}</span>}
        </div>
      ) : (
        <p className="mt-1 text-sm text-muted-foreground">{b.teams.length} teams still alive.</p>
      )}
    </Link>
  );
}
