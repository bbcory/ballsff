import { useOpenPlayer } from "@/lib/player-sheet";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft } from "lucide-react";

import { useActiveLeague } from "@/lib/active-league";
import { scoreboardQuery, teamWeekQuery } from "@/lib/engine-queries";

export const Route = createFileRoute("/_league/scores/$week/$home")({
  head: () => ({
    meta: [
      { title: "Matchup — BB Fantasy" },
      { name: "description", content: "Head-to-head fantasy matchup with starters, bench and live points." },
      { property: "og:title", content: "Matchup — BB Fantasy" },
      { property: "og:description", content: "Head-to-head fantasy matchup with starters, bench and live points." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MatchupDetail,
});

const SLOT_LABEL: Record<string, string> = { DEF: "D/ST", BN: "BN", IR: "IR" };

function MatchupDetail() {
  const { week: weekParam, home } = Route.useParams();
  const week = Number(weekParam);
  const { activeLeagueId } = useActiveLeague();
  const board = useQuery(scoreboardQuery(activeLeagueId, week));
  const game = board.data?.games.find((g) => g.home.id === home) ?? null;
  const awayId = game?.away.id ?? null;

  const homeWeek = useQuery(teamWeekQuery(activeLeagueId, home, week));
  const awayWeek = useQuery(teamWeekQuery(activeLeagueId, awayId, week));

  const openPlayer = useOpenPlayer();
  const homeStarters = (homeWeek.data?.slots ?? []).filter((s) => s.slot !== "BN" && s.slot !== "IR");
  const awayStarters = (awayWeek.data?.slots ?? []).filter((s) => s.slot !== "BN" && s.slot !== "IR");

  return (
    <div>
      <Link to="/scores" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground">
        <ChevronLeft className="h-4 w-4" /> Scoreboard
      </Link>

      <div className="panel mb-4 grid grid-cols-2 gap-2 px-3 py-3">
        {[awayWeek.data, homeWeek.data].map((side, i) => (
          <div key={i} className={i === 1 ? "text-right" : ""}>
            <p className="truncate text-sm font-medium">{side?.team?.name ?? "—"}</p>
            <p className="font-display text-2xl tabular-nums">{(side?.actual ?? 0).toFixed(1)}</p>
            <p className="text-[11px] text-muted-foreground">{(side?.projected ?? 0).toFixed(1)} projected</p>
          </div>
        ))}
      </div>

      <div className="panel px-2 py-2">
        <p className="px-1 pb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Starters</p>
        {homeStarters.map((hs, i) => {
          const as = awayStarters[i];
          return (
            <div key={hs.slotId} className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5 border-t border-border/60 py-1.5">
              <PlayerCell entry={as} align="left" />
              <span className="rounded bg-surface-2 px-1.5 py-0.5 text-[10px] font-bold uppercase text-muted-foreground">
                {SLOT_LABEL[hs.slot] ?? hs.slot}
              </span>
              <PlayerCell entry={hs} align="right" />
            </div>
          );
        })}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        {[awayWeek.data, homeWeek.data].map((side, i) => (
          <div key={i} className="panel px-2 py-2">
            <p className="px-1 pb-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Bench</p>
            {(side?.slots ?? [])
              .filter((s) => s.slot === "BN" || s.slot === "IR")
              .map((s) => (
                <div key={s.slotId} className="flex items-center justify-between gap-2 border-t border-border/60 py-1">
                  <button
                    type="button"
                    disabled={!s.player}
                    onClick={() => s.player && openPlayer(s.player.id)}
                    className="min-w-0 truncate text-left text-xs"
                  >
                    {s.player?.name ?? "Empty"}
                  </button>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                    {(s.player?.points ?? 0).toFixed(1)}
                  </span>
                </div>
              ))}
          </div>
        ))}
      </div>
    </div>
  );
}

type Entry = { player: { id: string; name: string; position: string; nflTeam: string; points: number; projected: number } | null } | undefined;

function PlayerCell({ entry, align }: { entry: Entry; align: "left" | "right" }) {
  const p = entry?.player ?? null;
  const openPlayer = useOpenPlayer();
  return (
    <button
      type="button"
      disabled={!p}
      onClick={() => p && openPlayer(p.id)}
      className={`min-w-0 w-full ${align === "right" ? "text-right" : "text-left"}`}
    >
      <p className="truncate text-xs font-medium">{p?.name ?? "Empty"}</p>
      <p className="truncate text-[10px] text-muted-foreground">
        {p ? `${p.position} · ${p.nflTeam || "FA"} · ${p.points.toFixed(1)} pts` : "—"}
      </p>
    </button>
  );
}
