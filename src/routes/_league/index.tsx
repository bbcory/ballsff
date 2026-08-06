import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Activity, ArrowRight, Flame, Megaphone, Newspaper, Plus, Star, Trash2, Trophy } from "lucide-react";

import { useCommish } from "@/lib/commish";
import { espnLeagueQuery } from "@/lib/espn-queries";
import { useLeague, useLeagueActions, useMyLeagueTeam } from "@/lib/league-hooks";
import { playerRankingsQuery } from "@/lib/league-queries";
import { useMyTeam } from "@/lib/my-team";
import { addAnnouncement, deleteAnnouncement } from "@/lib/league.functions";
import { MINE_ROW, YouTag } from "@/components/league/you-tag";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/_league/")({
  head: () => ({
    meta: [
      { title: "League Dashboard — Balls League" },
      {
        name: "description",
        content: "Weekly recap, power rankings, matchup of the week and your team's injury report.",
      },
      { property: "og:title", content: "League Dashboard — Balls League" },
      { property: "og:description", content: "Weekly recap, power rankings and matchup of the week." },
      { property: "og:image", content: "https://ballsff.com/icon.png" },
      { name: "twitter:image", content: "https://ballsff.com/icon.png" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const data = useLeague();
  const isCommish = useCommish();
  const { teamId: myTeamId } = useMyLeagueTeam();

  const teamById = new Map(data.teams.map((t) => [t.id, t]));
  const latestWeek = data.weeks[0];
  const previousWeek = data.weeks[1];
  const latestEntries = latestWeek
    ? data.entries.filter((e) => e.week_id === latestWeek.id).sort((a, b) => a.rank - b.rank)
    : [];
  const prevRankByTeam = new Map(
    previousWeek
      ? data.entries.filter((e) => e.week_id === previousWeek.id).map((e) => [e.team_id, e.rank])
      : [],
  );
  const recap = data.recaps[0];

  return (
    <>
      <section className="panel relative mb-6 overflow-hidden px-6 py-10 text-center sm:py-14">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,hsl(var(--primary)/0.22),transparent_65%)]" />
        <div className="relative">
          <span className="text-[11px] font-semibold uppercase tracking-[0.32em] text-primary">
            Balls League
          </span>
          <h1 className="mt-3 text-4xl font-extrabold uppercase leading-[0.95] tracking-tight sm:text-6xl">
            Balls Fantasy
            <span className="block text-primary">2026</span>
          </h1>
          <p className="mx-auto mt-4 max-w-md text-sm text-muted-foreground">
            {recap
              ? `${recap.season} · Week ${recap.week} recap`
              : "Weekly recap, rankings and matchup of the week."}
          </p>
        </div>
      </section>

      <PositionRankingsPanel />


      {recap && (recap.headline || recap.body) && (
        <section className="panel mb-6 p-5">
          <div className="mb-2 flex items-center gap-2">
            <Newspaper className="h-4 w-4 text-primary" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
              Week {recap.week} recap
            </span>
          </div>
          {recap.headline && <h2 className="text-xl font-extrabold tracking-tight">{recap.headline}</h2>}
          {recap.body && (
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
              {recap.body}
            </p>
          )}
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <section className="panel p-5">
            <div className="mb-4">
              <h2 className="text-lg font-bold uppercase tracking-tight">Power Rankings</h2>
              <p className="text-xs text-muted-foreground">
                {latestWeek ? `${latestWeek.season} · Week ${latestWeek.week}` : "No rankings posted yet"}
              </p>
            </div>

            {latestEntries.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                The commissioner hasn't posted rankings yet.
              </p>
            ) : (
              <ol className="divide-y divide-border">
                {latestEntries.map((entry) => {
                  const team = teamById.get(entry.team_id);
                  const prev = prevRankByTeam.get(entry.team_id);
                  const delta = prev ? prev - entry.rank : 0;
                  const mine = myTeamId !== null && entry.team_id === myTeamId;
                  return (
                    <li
                      key={entry.id}
                      className={`flex items-start gap-3 py-2.5 ${mine ? `${MINE_ROW} -mx-2 rounded-r px-2` : ""}`}
                    >
                      <span className="num w-7 shrink-0 text-right text-lg font-semibold text-muted-foreground">
                        {entry.rank}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-semibold">{team?.name ?? "Unknown"}</span>
                          {mine && <YouTag />}
                          <Movement delta={delta} hasPrev={prev !== undefined} />
                        </div>
                        {entry.note && <p className="text-sm text-muted-foreground">{entry.note}</p>}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          <MyTeamPanel />
        </div>

        <div className="space-y-6">
          <section className="panel p-5">
            <div className="mb-3 flex items-center gap-2">
              <Flame className="h-4 w-4 text-primary" />
              <h2 className="text-lg font-bold uppercase tracking-tight">Matchup of the Week</h2>
            </div>
            {recap && (recap.matchup_home || recap.matchup_away) ? (
              <>
                <div className="rounded-lg border border-border bg-surface-2 p-4 text-center">
                  <p className="text-base font-bold">{recap.matchup_home || "TBD"}</p>
                  <p className="my-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
                    vs
                  </p>
                  <p className="text-base font-bold">{recap.matchup_away || "TBD"}</p>
                </div>
                {recap.matchup_note && (
                  <p className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">
                    {recap.matchup_note}
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                The commissioner hasn't picked this week's matchup yet.
              </p>
            )}
          </section>

          <section className="panel p-5">
            <div className="mb-3 flex items-center gap-2">
              <Trophy className="h-4 w-4 text-primary" />
              <h2 className="text-lg font-bold uppercase tracking-tight">Weekly Awards</h2>
            </div>
            {recap && recap.awards.length > 0 ? (
              <ul className="space-y-2">
                {recap.awards.map((award, index) => (
                  <li key={index} className="rounded-lg border border-border bg-surface-2 p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                      {award.label}
                    </p>
                    <p className="mt-0.5 font-semibold">{award.winner || "—"}</p>
                    {award.detail && (
                      <p className="num text-sm text-muted-foreground">{award.detail}</p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No awards handed out yet this week.</p>
            )}
          </section>

          {data.news.length > 0 && (
            <section className="panel p-5">
              <div className="mb-3 flex items-center gap-2">
                <Newspaper className="h-4 w-4 text-primary" />
                <h2 className="text-lg font-bold uppercase tracking-tight">League News</h2>
              </div>
              <ul className="space-y-3">
                {data.news.slice(0, 4).map((n) => (
                  <li key={n.id} className="rounded-lg border border-border bg-surface-2 p-3">
                    <p className="text-sm font-semibold">
                      {n.pinned && (
                        <span className="mr-2 text-[10px] uppercase tracking-widest text-primary">
                          Pinned
                        </span>
                      )}
                      {n.title}
                    </p>
                    {n.body && (
                      <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{n.body}</p>
                    )}
                    <span className="mt-2 block text-[11px] uppercase tracking-widest text-muted-foreground">
                      {new Date(n.created_at).toLocaleDateString()}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <AnnouncementsPanel isCommish={isCommish} />
        </div>
      </div>
    </>
  );
}

/* ---------------- Player rankings by position ---------------- */

const POSITIONS = ["QB", "RB", "WR", "TE"] as const;

function PositionRankingsPanel() {
  const { data: players = [], isLoading } = useQuery(playerRankingsQuery);

  const byPosition = POSITIONS.map((pos) => ({
    pos,
    players: players
      .filter((p) => (p.position ?? "").toUpperCase().startsWith(pos))
      .sort((a, b) => a.rank - b.rank)
      .slice(0, 5),
  }));

  const hasAny = byPosition.some((g) => g.players.length > 0);

  return (
    <section className="panel mb-6 p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Star className="h-4 w-4 text-primary" />
          <h2 className="text-lg font-bold uppercase tracking-tight">Player Rankings</h2>
        </div>
        <Link
          to="/players"
          className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-widest text-primary hover:underline"
        >
          Full board <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {isLoading && <p className="text-sm text-muted-foreground">Loading rankings…</p>}

      {!isLoading && !hasAny && (
        <p className="text-sm text-muted-foreground">
          No player rankings imported yet — the commissioner can paste a board under Commish → Player
          Rankings.
        </p>
      )}

      {hasAny && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {byPosition.map((group) => (
            <div key={group.pos} className="rounded-lg border border-border bg-surface-2 p-3">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.2em] text-primary">
                Top {group.pos}
              </p>
              {group.players.length === 0 ? (
                <p className="text-xs text-muted-foreground">No {group.pos}s ranked.</p>
              ) : (
                <ol className="space-y-1.5">
                  {group.players.map((p, i) => (
                    <li key={p.id} className="flex items-baseline gap-2 text-sm">
                      <span className="num w-4 shrink-0 text-xs font-semibold text-muted-foreground">
                        {i + 1}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
                      {p.nfl_team && (
                        <span className="shrink-0 text-[10px] uppercase tracking-widest text-muted-foreground">
                          {p.nfl_team}
                        </span>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}


/* ---------------- My team ---------------- */

const OUT_ORDER: Record<string, number> = {
  OUT: 0,
  INJURY_RESERVE: 1,
  DOUBTFUL: 2,
  SUSPENSION: 3,
  QUESTIONABLE: 4,
};

function MyTeamPanel() {
  const { teamId, choose } = useMyTeam();
  const { data: espn, isLoading } = useQuery(espnLeagueQuery);

  const teams = espn?.teams ?? [];
  const myTeam = teams.find((t) => t.id === teamId) ?? null;

  const injured = (myTeam?.roster ?? [])
    .filter((p) => p.injury)
    .sort((a, b) => (OUT_ORDER[a.injury] ?? 9) - (OUT_ORDER[b.injury] ?? 9));

  return (
    <section className="panel p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-primary" />
          <h2 className="text-lg font-bold uppercase tracking-tight">My Team</h2>
        </div>
        {teams.length > 0 && (
          <select
            value={teamId ?? ""}
            onChange={(e) => choose(e.target.value ? Number(e.target.value) : null)}
            className="rounded-lg border border-border bg-surface-2 px-3 py-1.5 text-sm"
            aria-label="Select your team"
          >
            <option value="">Pick your team…</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {isLoading && <p className="text-sm text-muted-foreground">Loading teams…</p>}

      {!isLoading && !myTeam && (
        <p className="text-sm text-muted-foreground">
          Choose your team above to see your record and injury report. It's remembered on this device.
        </p>
      )}

      {myTeam && (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-4 rounded-lg border border-border bg-surface-2 px-4 py-3">
            <div>
              <p className="font-bold">{myTeam.name}</p>
              <p className="text-xs text-muted-foreground">{myTeam.owner || "—"}</p>
            </div>
            <div className="num ml-auto flex gap-5 text-sm">
              <span>
                <span className="text-muted-foreground">Rec </span>
                {myTeam.wins}-{myTeam.losses}
                {myTeam.ties ? `-${myTeam.ties}` : ""}
              </span>
              <span>
                <span className="text-muted-foreground">PF </span>
                {myTeam.pointsFor.toFixed(1)}
              </span>
              <span>
                <span className="text-muted-foreground">Streak </span>
                {myTeam.streak}
              </span>
            </div>
          </div>

          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Injury report
          </p>
          {injured.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {myTeam.roster.length === 0
                ? "Rosters appear here after the draft."
                : "Everyone on your roster is healthy."}
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {injured.map((p) => (
                <li key={`${p.name}-${p.slot}`} className="flex items-center gap-3 py-2">
                  <span className="w-10 shrink-0 text-xs font-semibold uppercase text-muted-foreground">
                    {p.position}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{p.name}</span>
                  <InjuryBadge status={p.injury} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

function InjuryBadge({ status }: { status: string }) {
  const severe = status === "OUT" || status === "INJURY_RESERVE" || status === "DOUBTFUL";
  const cls = severe
    ? "border-destructive/40 bg-destructive/10 text-destructive"
    : "border-warning/40 bg-warning/10 text-warning";
  return (
    <Badge variant="outline" className={`text-[10px] font-semibold uppercase tracking-widest ${cls}`}>
      {status.replace(/_/g, " ")}
    </Badge>
  );
}

/* ---------------- Announcements ---------------- */

function AnnouncementsPanel({ isCommish }: { isCommish: boolean }) {
  const data = useLeague();
  const { run } = useLeagueActions();
  const post = useServerFn(addAnnouncement);
  const remove = useServerFn(deleteAnnouncement);
  const [note, setNote] = useState("");

  return (
    <section className="panel p-5">
      <div className="mb-3 flex items-center gap-2">
        <Megaphone className="h-4 w-4 text-primary" />
        <h2 className="text-lg font-bold uppercase tracking-tight">Announcements</h2>
      </div>
      {isCommish && (
        <div className="mb-4 space-y-2">
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Post a short note to the league…"
            className="min-h-20 bg-surface-2"
          />
          <Button
            size="sm"
            disabled={!note.trim()}
            onClick={async () => {
              const ok = await run(() => post({ data: { body: note.trim() } }), "Announcement posted");
              if (ok) setNote("");
            }}
          >
            <Plus className="mr-1 h-3.5 w-3.5" /> Post
          </Button>
        </div>
      )}
      {data.announcements.length === 0 ? (
        <p className="text-sm text-muted-foreground">No announcements yet.</p>
      ) : (
        <ul className="space-y-3">
          {data.announcements.slice(0, 5).map((a) => (
            <li key={a.id} className="rounded-lg border border-border bg-surface-2 p-3">
              <p className="whitespace-pre-wrap text-sm">{a.body}</p>
              <div className="mt-2 flex items-center justify-between">
                <span className="text-[11px] uppercase tracking-widest text-muted-foreground">
                  {new Date(a.created_at).toLocaleDateString()}
                </span>
                {isCommish && (
                  <button
                    className="text-muted-foreground transition-colors hover:text-destructive"
                    onClick={() => run(() => remove({ data: { id: a.id } }), "Announcement removed")}
                    aria-label="Delete announcement"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function Movement({ delta, hasPrev }: { delta: number; hasPrev: boolean }) {
  if (!hasPrev)
    return (
      <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">new</span>
    );
  if (delta === 0) return <span className="text-[11px] text-muted-foreground">—</span>;
  return (
    <span className={`num text-[11px] font-semibold ${delta > 0 ? "text-success" : "text-destructive"}`}>
      {delta > 0 ? `▲${delta}` : `▼${Math.abs(delta)}`}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const cls =
    status === "accepted"
      ? "border-success/40 bg-success/10 text-success"
      : status === "rejected"
        ? "border-destructive/40 bg-destructive/10 text-destructive"
        : "border-warning/40 bg-warning/10 text-warning";
  return (
    <Badge variant="outline" className={`text-[10px] font-semibold uppercase tracking-widest ${cls}`}>
      {status}
    </Badge>
  );
}
