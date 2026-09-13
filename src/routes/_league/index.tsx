import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Activity, ArrowRight, Flame, Megaphone, Newspaper, Plus, Star, Trash2, Trophy } from "lucide-react";

import { useCommish } from "@/lib/commish";
import { espnLeagueQuery } from "@/lib/espn-queries";
import { useLeague, useLeagueActions, useMyLeagueTeam } from "@/lib/league-hooks";
import { playerRankingsQuery } from "@/lib/league-queries";
import { computeComposite, scoreTone } from "@/lib/positional-composite";
import { useMyTeam } from "@/lib/my-team";
import { addAnnouncement, deleteAnnouncement } from "@/lib/league.functions";
import { MINE_ROW, YouTag } from "@/components/league/you-tag";
import { Movement } from "@/components/league/movement";
import { SectionCard } from "@/components/league/section-card";
import { HeroMatchup } from "@/components/league/home/hero-matchup";
import { LeagueScoreboard } from "@/components/league/home/league-scoreboard";
import { StandingsPowerCard } from "@/components/league/home/standings-power";
import { WeeklyAwardsCard } from "@/components/league/weekly-awards-card";
import { WeeklyRecapHero } from "@/components/league/weekly-recap-hero";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/_league/")({
  head: () => ({
    meta: [
      { title: "League Dashboard — BB Fantasy" },
      {
        name: "description",
        content: "Your live matchup, the league scoreboard, standings, power rankings and weekly awards.",
      },
      { property: "og:title", content: "League Dashboard — BB Fantasy" },
      { property: "og:description", content: "Your live matchup, league scoreboard and weekly awards." },
      { property: "og:image", content: "https://ballsff.com/icon.png" },
      { name: "twitter:image", content: "https://ballsff.com/icon.png" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const data = useLeague();
  const isCommish = useCommish();
  const recap = data.recaps[0];

  return (
    <>
      <HeroMatchup />

      <LeagueScoreboard />

      <StandingsPowerCard />

      <SectionCard title="Weekly recap" icon={Newspaper} collapsible defaultOpen={false} weight="quiet">
        <WeeklyRecapHero />
        {recap && (recap.headline || recap.body) && (
          <div className="mt-3">
            {recap.headline && <h3 className="text-base font-bold tracking-tight">{recap.headline}</h3>}
            {recap.body && (
              <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{recap.body}</p>
            )}
          </div>
        )}
      </SectionCard>

      <SectionCard title="Weekly awards" icon={Trophy} collapsible defaultOpen={false} weight="quiet">
        <WeeklyAwardsCard />
        {recap && recap.awards.length > 0 && (
          <ul className="mt-3 space-y-2">
            {recap.awards.map((award, index) => (
              <li key={index} className="rounded-lg border border-border bg-surface-2 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  {award.label}
                </p>
                <p className="mt-0.5 font-semibold">{award.winner || "—"}</p>
                {award.detail && <p className="num text-sm text-muted-foreground">{award.detail}</p>}
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      <RosterGradePanel />

      <PositionRankingsPanel />

      <SectionCard title="Matchup of the week" icon={Flame} collapsible defaultOpen={false} weight="quiet">
        {recap && (recap.matchup_home || recap.matchup_away) ? (
          <>
            <div className="rounded-lg border border-border bg-surface-2 p-4 text-center">
              <p className="text-base font-bold">{recap.matchup_home || "TBD"}</p>
              <p className="my-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">vs</p>
              <p className="text-base font-bold">{recap.matchup_away || "TBD"}</p>
            </div>
            {recap.matchup_note && (
              <p className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">{recap.matchup_note}</p>
            )}
          </>
        ) : (
          <p className="text-sm text-muted-foreground">The commissioner hasn't picked this week's matchup yet.</p>
        )}
      </SectionCard>

      <MyTeamPanel />

      {data.news.length > 0 && (
        <SectionCard title="League news" icon={Newspaper} collapsible defaultOpen={false} weight="quiet">
          <ul className="space-y-3">
            {data.news.slice(0, 4).map((n) => (
              <li key={n.id} className="rounded-lg border border-border bg-surface-2 p-3">
                <p className="text-sm font-semibold">
                  {n.pinned && <span className="mr-2 text-[11px] uppercase tracking-widest text-primary">Pinned</span>}
                  {n.title}
                </p>
                {n.body && <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{n.body}</p>}
                <span className="mt-2 block text-[11px] uppercase tracking-widest text-muted-foreground">
                  {new Date(n.created_at).toLocaleDateString()}
                </span>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}

      <AnnouncementsPanel isCommish={isCommish} />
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
    <SectionCard
      title="Player rankings"
      icon={Star}
      collapsible
      defaultOpen={false}
      weight="quiet"
      action={
        <Link
          to="/players"
          className="flex min-h-11 items-center gap-1 text-[11px] font-semibold uppercase tracking-widest text-primary"
        >
          Full board <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      }
    >
      {isLoading && <p className="text-sm text-muted-foreground">Loading rankings…</p>}

      {!isLoading && !hasAny && (
        <p className="text-sm text-muted-foreground">
          No player rankings imported yet — the commissioner can paste a board under Commish → Player Rankings.
        </p>
      )}

      {hasAny && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {byPosition.map((group) => (
            <div key={group.pos} className="rounded-lg border border-border bg-surface-2 p-3">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.2em] text-primary">Top {group.pos}</p>
              {group.players.length === 0 ? (
                <p className="text-xs text-muted-foreground">No {group.pos}s ranked.</p>
              ) : (
                <ol className="space-y-1.5">
                  {group.players.map((p, i) => (
                    <li key={p.id} className="flex items-baseline gap-2 text-sm">
                      <span className="num w-4 shrink-0 text-xs font-semibold text-muted-foreground">{i + 1}</span>
                      <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
                      {p.nfl_team && (
                        <span className="shrink-0 text-[11px] uppercase tracking-widest text-muted-foreground">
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
    </SectionCard>
  );
}

/* ---------------- Overall roster grades (composite) ---------------- */

function RosterGradePanel() {
  const data = useLeague();
  const { teamId: myTeamId } = useMyLeagueTeam();
  const edition = data.posEditions[0];
  const rows = edition ? computeComposite(data.posEntries, edition.id) : [];
  if (!edition || rows.length === 0) return null;

  return (
    <SectionCard
      title="Roster grades"
      eyebrow={`${edition.season} · average of QB/RB/WR/TE ranks`}
      collapsible
      defaultOpen={false}
      weight="quiet"
      action={
        <Link
          to="/position-ranks"
          className="flex min-h-11 items-center gap-1 text-[11px] font-semibold uppercase tracking-widest text-primary"
        >
          Details <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      }
    >
      <ol className="grid gap-1.5 sm:grid-cols-2">
        {rows.map((row) => {
          const team = data.teams.find((t) => t.id === row.team_id);
          const tone = scoreTone(row.score);
          const mine = myTeamId !== null && row.team_id === myTeamId;
          return (
            <li
              key={row.team_id}
              className={`flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface-2 px-3 py-2 ${mine ? MINE_ROW : ""}`}
            >
              <span className="num w-5 shrink-0 text-sm font-bold text-primary">{row.rank}</span>
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">{team?.name}</span>
              {mine && <YouTag />}
              <span
                className={`num shrink-0 rounded-md border px-1.5 py-0.5 text-[11px] font-bold ${tone.border} ${tone.bg} ${tone.text}`}
              >
                {row.score}
              </span>
            </li>
          );
        })}
      </ol>
    </SectionCard>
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
    <SectionCard
      title="My team"
      icon={Activity}
      collapsible
      defaultOpen={false}
      weight="quiet"
      action={
        teams.length > 0 ? (
          <select
            value={teamId ?? ""}
            onChange={(e) => choose(e.target.value ? Number(e.target.value) : null)}
            className="min-h-11 rounded-lg border border-border bg-surface-2 px-3 text-sm"
            aria-label="Select your team"
          >
            <option value="">Pick your team…</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        ) : null
      }
    >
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
                <li key={`${p.name}-${p.slot}`} className="flex min-h-11 items-center gap-3 py-2">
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
    </SectionCard>
  );
}

function InjuryBadge({ status }: { status: string }) {
  const severe = status === "OUT" || status === "INJURY_RESERVE" || status === "DOUBTFUL";
  const cls = severe
    ? "border-destructive/40 bg-destructive/10 text-destructive"
    : "border-warning/40 bg-warning/10 text-warning";
  return (
    <Badge variant="outline" className={`text-[11px] font-semibold uppercase tracking-widest ${cls}`}>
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
    <SectionCard title="Announcements" icon={Megaphone} collapsible defaultOpen={false} weight="quiet">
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
                    className="flex h-11 w-11 items-center justify-center text-muted-foreground transition-colors hover:text-destructive"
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
    </SectionCard>
  );
}

export { Movement };

export function StatusBadge({ status }: { status: string }) {
  const cls =
    status === "accepted"
      ? "border-success/40 bg-success/10 text-success"
      : status === "rejected"
        ? "border-destructive/40 bg-destructive/10 text-destructive"
        : "border-warning/40 bg-warning/10 text-warning";
  return (
    <Badge variant="outline" className={`text-[11px] font-semibold uppercase tracking-widest ${cls}`}>
      {status}
    </Badge>
  );
}
