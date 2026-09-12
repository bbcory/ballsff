import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { RefreshCw } from "lucide-react";

import { espnLeagueQuery } from "@/lib/espn-queries";
import { useOpenPlayer } from "@/lib/player-sheet";
import { teamBrandingQuery, teamIdentity } from "@/lib/team-branding";
import { useMyTeam } from "@/lib/my-team";
import { MINE_ROW, YouTag } from "@/components/league/you-tag";
import { PageHeader } from "@/components/league/page-header";
import { Movement } from "@/components/league/movement";
import { PlayerAvatar } from "@/components/league/player-avatar";

import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_league/espn")({
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(espnLeagueQuery), context.queryClient.ensureQueryData(teamBrandingQuery)]),
  head: () => ({
    meta: [
      { title: "ESPN Standings & Matchups — BB Fantasy" },
      {
        name: "description",
        content: "Live ESPN standings, records and weekly matchups pulled straight from our fantasy league.",
      },
      { property: "og:title", content: "ESPN Standings & Matchups — BB Fantasy" },
      { property: "og:description", content: "Live records, points and matchups synced from ESPN." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: EspnPage,
});

function fmt(n: number) {
  return n.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function EspnPage() {
  const { data, refetch, isFetching } = useSuspenseQuery(espnLeagueQuery);
  const { data: branding } = useSuspenseQuery(teamBrandingQuery);
  const [week, setWeek] = useState(data.currentWeek);
  const [openTeam, setOpenTeam] = useState<number | null>(null);
  const { teamId: myEspnId } = useMyTeam();
  const openPlayer = useOpenPlayer();

  const teams = data.teams.map((team) => teamIdentity(team, branding));
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const weeks = Array.from(new Set(data.matchups.map((m) => m.week))).sort((a, b) => a - b);
  const weekGames = data.matchups.filter((m) => m.week === week);

  const standings = [...teams].sort(
    (a, b) => b.wins - a.wins || a.losses - b.losses || b.pointsFor - a.pointsFor,
  );

  // Standings as they stood before the most recent completed week, so we can show movement.
  const playedWeeks = data.matchups
    .filter((m) => m.winner !== "UNDECIDED")
    .map((m) => m.week);
  const lastPlayedWeek = playedWeeks.length > 0 ? Math.max(...playedWeeks) : 0;
  const prevRankByTeam = new Map<number, number>();
  if (lastPlayedWeek > 1) {
    const rec = new Map<number, { w: number; l: number; t: number; pf: number }>();
    for (const t of data.teams) rec.set(t.id, { w: 0, l: 0, t: 0, pf: 0 });
    for (const m of data.matchups) {
      if (m.week >= lastPlayedWeek || m.winner === "UNDECIDED" || m.awayTeamId === null) continue;
      const home = rec.get(m.homeTeamId);
      const away = rec.get(m.awayTeamId);
      if (!home || !away) continue;
      home.pf += m.homeScore;
      away.pf += m.awayScore;
      if (m.winner === "HOME") {
        home.w += 1;
        away.l += 1;
      } else if (m.winner === "AWAY") {
        away.w += 1;
        home.l += 1;
      } else {
        home.t += 1;
        away.t += 1;
      }
    }
    [...rec.entries()]
      .sort(
        ([, a], [, b]) => b.w - a.w || a.l - b.l || b.pf - a.pf,
      )
      .forEach(([id], i) => prevRankByTeam.set(id, i + 1));
  }


  return (
    <>
      <PageHeader
        eyebrow="Synced from ESPN"
        title={data.name || "ESPN League"}
        description={`Season ${data.season} · ${data.size} teams · live records, points and matchups pulled from ESPN.`}
        action={
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        }
      />

      {data.error && (
        <p className="panel mb-5 px-4 py-3 text-sm text-destructive">{data.error}</p>
      )}

      <section className="panel mb-6 overflow-hidden">
        <div className="border-b border-border px-4 py-3">
          <h2 className="text-sm font-bold uppercase tracking-widest text-primary">Standings</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-widest text-muted-foreground">
                <th className="px-4 py-2 font-semibold">#</th>
                <th className="px-2 py-2 font-semibold">Team</th>
                <th className="px-2 py-2 font-semibold">Rec</th>
                <th className="px-2 py-2 text-right font-semibold">PF</th>
                <th className="px-2 py-2 text-right font-semibold">PA</th>
                <th className="px-4 py-2 text-right font-semibold">Strk</th>
              </tr>
            </thead>
            <tbody>
              {standings.map((t, i) => (
                <tr
                  key={t.id}
                  className={`border-t border-border/70 ${t.id === myEspnId ? MINE_ROW : ""}`}
                >
                  <td className="px-4 py-2.5">
                    <span className="flex items-center gap-1.5">
                      <span className="num text-muted-foreground">{i + 1}</span>
                      <Movement
                        delta={(prevRankByTeam.get(t.id) ?? i + 1) - (i + 1)}
                        hasPrev={prevRankByTeam.has(t.id)}
                        showNew={false}
                      />
                    </span>
                  </td>

                  <td className="px-2 py-2.5">
                    <button
                      type="button"
                      onClick={() => setOpenTeam(openTeam === t.id ? null : t.id)}
                      className="text-left"
                    >
                      <span className="inline-flex items-center gap-2 font-semibold">
                        {t.name}
                        {t.id === myEspnId && <YouTag />}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {t.owner || t.abbrev}
                      </span>
                    </button>
                  </td>
                  <td className="num px-2 py-2.5">
                    {t.wins}-{t.losses}
                    {t.ties ? `-${t.ties}` : ""}
                  </td>
                  <td className="num px-2 py-2.5 text-right">{fmt(t.pointsFor)}</td>
                  <td className="num px-2 py-2.5 text-right text-muted-foreground">{fmt(t.pointsAgainst)}</td>
                  <td className="num px-4 py-2.5 text-right text-muted-foreground">{t.streak}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data.teams.length === 0 && !data.error && (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">
            No ESPN teams found yet.
          </p>
        )}
      </section>

      {openTeam !== null && (
        <section className="panel mb-6 p-4">
          <h3 className="mb-3 font-bold">{teamById.get(openTeam)?.name} roster</h3>
          {(teamById.get(openTeam)?.roster.length ?? 0) === 0 ? (
            <p className="text-sm text-muted-foreground">
              ESPN has no players for this team yet — rosters appear after the draft.
            </p>
          ) : (
            <ul className="grid gap-1.5 sm:grid-cols-2">
              {teamById.get(openTeam)?.roster.map((p, i) => (
                <li key={`${p.name}-${i}`} className="flex items-center justify-between gap-3 rounded-lg bg-surface-2 px-3 py-2 text-sm">
                  {p.playerId ? (
                    <button
                      type="button"
                      onClick={() => openPlayer(p.playerId!)}
                      className="flex min-w-0 items-center gap-2 truncate text-left"
                      aria-label={`View ${p.name}`}
                    >
                      <PlayerAvatar playerId={p.playerId} name={p.name} position={p.position} proTeam={p.proTeam} size={28} />
                      <span className="truncate">{p.name}</span>
                      {p.injury && <span className="ml-2 text-xs text-destructive">{p.injury}</span>}
                    </button>
                  ) : (
                    <span className="flex min-w-0 items-center gap-2 truncate">
                      <PlayerAvatar playerId={p.playerId} name={p.name} position={p.position} proTeam={p.proTeam} size={28} />
                      <span className="truncate">{p.name}</span>
                      {p.injury && <span className="ml-2 text-xs text-destructive">{p.injury}</span>}
                    </span>
                  )}
                  <span className="num shrink-0 text-xs uppercase tracking-widest text-muted-foreground">
                    {p.slot || p.position}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
          <h2 className="text-sm font-bold uppercase tracking-widest text-primary">Matchups</h2>
          <div className="flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {weeks.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setWeek(w)}
                className={`num rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  w === week ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"
                }`}
              >
                {w}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-3 p-4 sm:grid-cols-2">
          {weekGames.map((m, i) => {
            const home = teamById.get(m.homeTeamId);
            const away = m.awayTeamId === null ? null : teamById.get(m.awayTeamId);
            return (
              <div key={i} className="rounded-xl border border-border bg-surface-2 p-3">
                <Row name={away?.name ?? "Bye"} score={m.awayScore} win={m.winner === "AWAY"} />
                <div className="my-2 h-px bg-border" />
                <Row name={home?.name ?? "TBD"} score={m.homeScore} win={m.winner === "HOME"} />
              </div>
            );
          })}
          {weekGames.length === 0 && (
            <p className="col-span-full py-8 text-center text-sm text-muted-foreground">
              No matchups scheduled for week {week}.
            </p>
          )}
        </div>
      </section>
    </>
  );
}

function Row({ name, score, win }: { name: string; score: number; win: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className={`truncate text-sm ${win ? "font-bold" : ""}`}>{name}</span>
      <span className={`num text-sm ${win ? "font-bold text-primary" : "text-muted-foreground"}`}>
        {fmt(score)}
      </span>
    </div>
  );
}
