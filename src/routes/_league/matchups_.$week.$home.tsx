import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";

import { espnBoxscoreQuery, espnLeagueQuery } from "@/lib/espn-queries";
import type { EspnBoxPlayer, EspnBoxTeam } from "@/lib/espn.server";
import { PlayerAvatar } from "@/components/league/player-avatar";

export const Route = createFileRoute("/_league/matchups_/$week/$home")({
  loader: async ({ context, params }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(espnLeagueQuery),
      context.queryClient.ensureQueryData(
        espnBoxscoreQuery(Number(params.week), Number(params.home)),
      ),
    ]);
  },
  head: () => ({
    meta: [
      { title: "Matchup Box Score — Balls League" },
      {
        name: "description",
        content: "Full starting lineups, bench and ESPN projections for this head-to-head matchup.",
      },
      { property: "og:title", content: "Matchup Box Score — Balls League" },
      { property: "og:description", content: "Starters, bench and projections for this matchup." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BoxscorePage,
});

const STARTER_ORDER = ["QB", "RB", "WR", "TE", "FLEX", "D/ST", "K"];

function fmt(n: number) {
  return n.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function BoxscorePage() {
  const { week, home } = Route.useParams();
  const w = Number(week);
  const { data: league } = useSuspenseQuery(espnLeagueQuery);
  const { data: box } = useSuspenseQuery(espnBoxscoreQuery(w, Number(home)));

  const teamById = new Map(league.teams.map((t) => [t.id, t]));
  const homeTeam = box.home ? teamById.get(box.home.teamId) : undefined;
  const awayTeam = box.away ? teamById.get(box.away.teamId) : undefined;

  return (
    <>
      <Link
        to="/matchups"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> All matchups
      </Link>

      {box.error && <p className="panel mb-5 px-4 py-3 text-sm text-destructive">{box.error}</p>}

      <div className="panel mb-5 flex items-center justify-between gap-3 p-4">
        <TeamHead name={awayTeam?.name ?? "Bye"} logo={awayTeam?.logo ?? null} side={box.away} />
        <div className="shrink-0 text-center">
          <p className="text-[11px] uppercase tracking-widest text-muted-foreground">Week {w}</p>
          <p className="num text-xs text-muted-foreground">
            {box.winner === "UNDECIDED" ? "In progress" : "Final"}
          </p>
        </div>
        <TeamHead
          name={homeTeam?.name ?? "—"}
          logo={homeTeam?.logo ?? null}
          side={box.home}
          align="right"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Lineup title={awayTeam?.name ?? "Away"} side={box.away} />
        <Lineup title={homeTeam?.name ?? "Home"} side={box.home} />
      </div>
    </>
  );
}

function TeamHead({
  name,
  logo,
  side,
  align = "left",
}: {
  name: string;
  logo: string | null;
  side: EspnBoxTeam | null;
  align?: "left" | "right";
}) {
  return (
    <div
      className={`flex min-w-0 flex-1 items-center gap-3 ${align === "right" ? "flex-row-reverse text-right" : ""}`}
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-2">
        {logo ? <img src={logo} alt="" loading="lazy" className="h-full w-full object-cover" /> : null}
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{name}</p>
        <p className="num text-lg font-bold text-primary">{fmt(side?.total ?? 0)}</p>
        <p className="num text-[11px] text-muted-foreground">Proj {fmt(side?.projected ?? 0)}</p>
      </div>
    </div>
  );
}

function Lineup({ title, side }: { title: string; side: EspnBoxTeam | null }) {
  const players = side?.players ?? [];
  const starters = players.filter((p) => STARTER_ORDER.includes(p.slot));
  const bench = players.filter((p) => !STARTER_ORDER.includes(p.slot));

  return (
    <section className="panel overflow-hidden">
      <header className="flex items-center justify-between border-b border-border px-4 py-3">
        <h2 className="truncate text-sm font-bold">{title}</h2>
        <span className="num text-xs text-muted-foreground">
          {fmt(starters.reduce((s, p) => s + p.points, 0))} pts
        </span>
      </header>
      <div className="grid grid-cols-[3rem_1fr_3.5rem_3.5rem] items-center gap-2 border-b border-border px-4 py-2 text-[10px] uppercase tracking-widest text-muted-foreground">
        <span>Slot</span>
        <span>Player</span>
        <span className="text-right">Proj</span>
        <span className="text-right">Pts</span>
      </div>
      {starters.map((p) => (
        <Row key={p.playerId} p={p} />
      ))}
      {bench.length > 0 && (
        <p className="border-y border-border bg-surface-2 px-4 py-1.5 text-[10px] uppercase tracking-widest text-muted-foreground">
          Bench
        </p>
      )}
      {bench.map((p) => (
        <Row key={p.playerId} p={p} dim />
      ))}
      {players.length === 0 && (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">No lineup available.</p>
      )}
    </section>
  );
}

function Row({ p, dim }: { p: EspnBoxPlayer; dim?: boolean }) {
  return (
    <div
      className={`grid grid-cols-[3rem_1fr_3.5rem_3.5rem] items-center gap-2 border-b border-border/60 px-4 py-2 last:border-0 ${
        dim ? "opacity-70" : ""
      }`}
    >
      <span className="num text-[11px] font-bold uppercase text-muted-foreground">{p.slot}</span>
      <div className="flex min-w-0 items-center gap-2">
        <PlayerAvatar playerId={p.playerId} name={p.name} position={p.position} proTeam={p.proTeam} size={28} />
        <div className="min-w-0">
          <p className="truncate text-[13px] font-medium">{p.name}</p>
          <p className="truncate text-[11px] text-muted-foreground">
            {p.proTeam} · {p.position}
            {p.injury && <span className="ml-1 text-destructive">{p.injury.slice(0, 1)}</span>}
          </p>
        </div>
      </div>
      <span className="num text-right text-xs text-muted-foreground">{fmt(p.projected)}</span>
      <span className="num text-right text-sm font-semibold">{fmt(p.points)}</span>
    </div>
  );
}
