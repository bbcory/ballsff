import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";

import { espnBoxscoreQuery, espnLeagueQuery, espnWeekGradesQuery } from "@/lib/espn-queries";
import type { TeamMatchupGrade } from "@/lib/espn-players.server";
import { difficultyTone } from "@/lib/strength-of-schedule";
import { useOpenPlayer } from "@/lib/player-sheet";
import type { EspnBoxPlayer, EspnBoxTeam } from "@/lib/espn.server";
import { PlayerAvatar } from "@/components/league/player-avatar";
import { ProjTrend } from "@/components/league/proj-trend";
import { TeamBadges } from "@/components/league/team-badges";
import { teamBrandingQuery, teamIdentity } from "@/lib/team-branding";

export const Route = createFileRoute("/_league/matchups_/$week/$home")({
  loader: async ({ context, params }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(espnLeagueQuery),
      context.queryClient.ensureQueryData(teamBrandingQuery),
      context.queryClient.ensureQueryData(espnWeekGradesQuery(Number(params.week))),
      context.queryClient.ensureQueryData(
        espnBoxscoreQuery(Number(params.week), Number(params.home)),
      ),
    ]);
  },
  head: () => ({
    meta: [
      { title: "Matchup Box Score — BB Fantasy" },
      {
        name: "description",
        content: "Full starting lineups, bench and ESPN projections for this head-to-head matchup.",
      },
      { property: "og:title", content: "Matchup Box Score — BB Fantasy" },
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
  const { data: branding } = useSuspenseQuery(teamBrandingQuery);
  const { data: box } = useSuspenseQuery(espnBoxscoreQuery(w, Number(home)));
  const { data: grades } = useSuspenseQuery(espnWeekGradesQuery(w));

  const teamById = new Map(league.teams.map((team) => teamIdentity(team, branding)).map((t) => [t.id, t]));
  const awayTeam = box.away ? teamById.get(box.away.teamId) : undefined;
  const homeTeam = box.home ? teamById.get(box.home.teamId) : undefined;

  return (
    <div className="flex h-[calc(100dvh-7rem)] min-h-0 flex-col gap-2 overflow-hidden">
      <div className="flex shrink-0 items-center justify-between">
        <Link
          to="/matchups"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> All matchups
        </Link>
        <span className="text-[11px] uppercase tracking-widest text-muted-foreground">
          Week {w} · {box.winner === "UNDECIDED" ? "In progress" : "Final"} ·{" "}
          <span title="Matchup grade: 10 = smash spot, 1 = brutal matchup">grade 1–10</span>
        </span>
      </div>

      {box.error && <p className="panel shrink-0 px-3 py-2 text-xs text-destructive">{box.error}</p>}

      <div className="panel shrink-0 grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-2">
        <TeamHead name={awayTeam?.name ?? "Bye"} logo={awayTeam?.logo ?? null} side={box.away} />
        <div className="shrink-0 px-2 text-center">
          <span className="num text-[10px] font-bold uppercase tracking-widest text-muted-foreground">VS</span>
        </div>
        <TeamHead name={homeTeam?.name ?? "—"} logo={homeTeam?.logo ?? null} side={box.home} align="right" />
      </div>

      <div className="grid flex-1 grid-cols-2 gap-2 min-h-0">
        <Lineup title={awayTeam?.name ?? "Away"} team={awayTeam} side={box.away} grades={grades} />
        <Lineup title={homeTeam?.name ?? "Home"} team={homeTeam} side={box.home} grades={grades} />
      </div>
    </div>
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
  const badges = <TeamBadges espnId={side?.teamId} max={2} />;
  return (
    <div
      className={`flex min-w-0 items-center gap-2 ${align === "right" ? "flex-row-reverse text-right" : ""}`}
    >
      <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-2">
        {logo ? <img src={logo} alt="" loading="lazy" className="h-full w-full object-cover" /> : null}
      </span>
      <div className="min-w-0">
        <p
          className={`flex items-center gap-1 truncate text-xs font-bold ${
            align === "right" ? "flex-row-reverse" : ""
          }`}
        >
          <span className="truncate">{name}</span>
          {badges}
        </p>
        <p className="num text-[10px] text-muted-foreground">{fmt(side?.total ?? 0)}</p>
        <ProjTrend
          live={side?.projected ?? 0}
          original={side?.projectedOriginal ?? side?.projected ?? 0}
          className="text-[9px] text-muted-foreground"
        />
      </div>
    </div>
  );
}

function Lineup({
  title,
  team,
  side,
  grades,
}: {
  title: string;
  team: { name: string; logo: string | null; wins: number; losses: number; ties: number } | undefined;
  side: EspnBoxTeam | null;
  grades: Record<string, TeamMatchupGrade>;
}) {
  const players = side?.players ?? [];
  const starters = players.filter((p) => STARTER_ORDER.includes(p.slot));
  const bench = players.filter((p) => !STARTER_ORDER.includes(p.slot));

  return (
    <section className="panel flex min-h-0 flex-col overflow-hidden">
      <header className="flex shrink-0 items-center justify-between border-b border-border px-2 py-1.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-2">
            {team?.logo ? (
              <img src={team.logo} alt="" loading="lazy" className="h-full w-full object-cover" />
            ) : null}
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-[11px] font-bold">{title}</h2>
            {team && (
              <p className="num text-[9px] text-muted-foreground">
                {team.wins}-{team.losses}
                {team.ties ? `-${team.ties}` : ""}
              </p>
            )}
          </div>
        </div>
        <div className="text-right">
          <p className="num text-sm font-bold text-primary">{fmt(side?.total ?? 0)}</p>
          <ProjTrend
            live={side?.projected ?? 0}
            original={side?.projectedOriginal ?? side?.projected ?? 0}
            className="text-[9px] text-muted-foreground"
          />
        </div>
      </header>

      <div className="grid shrink-0 grid-cols-[1.25rem_1fr_2.25rem] items-center gap-x-1.5 gap-y-0 border-b border-border bg-surface-2/50 px-2 py-1 text-[8px] uppercase tracking-widest text-muted-foreground">
        <span>S</span>
        <span>Player</span>
        <span className="text-right">Proj / Pts</span>
      </div>

      <div className="flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {starters.map((p) => (
          <Row key={p.playerId} p={p} grade={grades[p.proTeam]} />
        ))}
        {bench.length > 0 && (
          <div className="grid grid-cols-[1.25rem_1fr_2.25rem] items-center gap-x-1.5 gap-y-0 border-y border-border bg-surface-2/30 px-2 py-1 text-[8px] uppercase tracking-widest text-muted-foreground">
            <span>BN</span>
            <span>Bench</span>
            <span />
          </div>
        )}
        {bench.map((p) => (
          <Row key={p.playerId} p={p} dim grade={grades[p.proTeam]} />
        ))}
        {players.length === 0 && (
          <p className="px-2 py-6 text-center text-xs text-muted-foreground">No lineup available.</p>
        )}
      </div>
    </section>
  );
}

function Row({ p, dim, grade }: { p: EspnBoxPlayer; dim?: boolean; grade: TeamMatchupGrade | undefined }) {
  const openPlayer = useOpenPlayer();
  const isBench = !STARTER_ORDER.includes(p.slot);
  // D/ST players want the inverse: a weak opposing offense is a good matchup.
  const raw = grade?.rating ?? 0;
  const rating = raw ? (p.position === "D/ST" ? 11 - raw : raw) : 0;
  const tone = rating ? difficultyTone(rating) : null;
  return (
    <div
      className={`grid grid-cols-[1.25rem_1fr_2.25rem] items-center gap-x-1.5 gap-y-0 border-b border-border/60 px-2 py-1 last:border-0 ${
        dim ? "opacity-70" : ""
      }`}
    >
      <span
        className={`num flex h-3.5 w-3.5 items-center justify-center rounded text-[7px] font-bold uppercase ${
          isBench ? "text-muted-foreground" : "bg-primary/10 text-primary"
        }`}
      >
        {isBench ? "BN" : p.slot}
      </span>
      <button
        type="button"
        onClick={() => openPlayer(p.playerId)}
        className="flex min-w-0 items-center gap-1.5 rounded py-0.5 text-left transition-colors active:bg-surface-2"
        aria-label={`View ${p.name}`}
      >
        <PlayerAvatar playerId={p.playerId} name={p.name} position={p.position} proTeam={p.proTeam} size={18} />
        <div className="min-w-0">
          <p className="truncate text-[11px] font-medium leading-tight">{p.name}</p>
          <p className="flex items-center gap-1 truncate text-[9px] text-muted-foreground">
            {p.proTeam} · {p.position}
            {p.injury && <span className="text-destructive">{p.injury.slice(0, 1)}</span>}
            {tone && grade && (
              <span
                title={`Matchup grade ${rating}/10 (${grade.ratingLabel}) ${grade.opponent}`}
                className={`num inline-flex shrink-0 items-center rounded border px-1 text-[8px] font-bold leading-3 ${tone.text} ${tone.bg} ${tone.border}`}
              >
                {rating}
              </span>
            )}
          </p>
        </div>
      </button>
      <div className="text-right leading-none">
        <span className="num block text-[9px] text-muted-foreground">{fmt(p.projected)}</span>
        <span className="num block text-[11px] font-semibold">{fmt(p.points)}</span>
      </div>
    </div>
  );
}
