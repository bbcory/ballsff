import { useState } from "react";
import { useDesignMode } from "@/components/design-mode";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Trophy } from "lucide-react";
import { useMyLiveFantasy } from "@/components/live/fantasy-mark";
import { easternDayOf } from "@/lib/scores-sport";
import { useQuery } from "@tanstack/react-query";
import { Award, ExternalLink, Swords, Users } from "lucide-react";

import { APP_NAME } from "@/lib/app-config";
import { isSportKey, type SportKey } from "@/lib/sports-config";
import { playerPageQuery } from "@/lib/sports-players-queries";
import { LiveShell } from "@/components/live/live-shell";
import { FollowButton } from "@/components/live/follow-button";
import { playerMomentsQuery } from "@/lib/sports-moments-queries";
import { MomentCard, MomentDetail } from "@/components/live/sport-moment";
import type { SportMoment } from "@/lib/sports-moments.server";
import { currentPlayerHonors } from "@/lib/player-honors";
import { PlayerHonorMarks } from "@/components/live/player-honor-marks";
import { CareerMoments } from "@/components/live/career-moments";
import { PlayerJumps } from "@/components/live/player-jumps";
import { InjuryDetail } from "@/components/status/injury-detail";
import { GameTrend } from "@/components/charts/game-trend";
import { PlayerRecentGames } from "@/components/live/player-recent-games";
import { UsageTrend } from "@/components/charts/usage-trend";
import { PlayerCardPanel } from "@/components/cards/player-card-panel";
import { LoadingLine } from "@/components/loading";

export const Route = createFileRoute("/live/player/$sport/$playerId")({
  validateSearch: (search: { date?: string; tab?: string }) => ({
    ...(typeof search["tab"] === "string" && (TABS as readonly string[]).includes(search["tab"]) ? { tab: search["tab"] as Tab } : {}),
    date:
      typeof search["date"] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(search["date"])
        ? (search["date"] as string)
        : undefined,
  }),
  // Begin loading the profile when a player link is touched, in parallel with the screen's code.
  loader: ({ context, params }) => {
    const sport: SportKey = isSportKey(params.sport) ? params.sport : "nfl";
    const opts = playerPageQuery(sport, params.playerId);
    // Shared links (server render) wait so the title names the player.
    if (typeof window === "undefined") return context.queryClient.ensureQueryData(opts).catch(() => undefined);
    void context.queryClient.prefetchQuery(opts);
    return context.queryClient.getQueryData(opts.queryKey);
  },
  head: ({ loaderData }) => {
    const p = loaderData?.page?.profile;
    const title = p?.name ? `${p.name}${p.team?.name ? ` (${p.team.name})` : ""} — Stats & Game Log | ${APP_NAME}` : `Player Profile | ${APP_NAME}`;
    const description = p?.name ? `${p.name}: season numbers, game log, next game and news.` : "Bio, season numbers, game log, upcoming game and news for the player.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: PlayerProfilePage,
});

const TABS = ["overview", "career", "gamelog", "moments", "news"] as const;
type Tab = (typeof TABS)[number];

function PlayerProfilePage() {
  const premium = useDesignMode() === "premium";
  const params = Route.useParams();
  const { date, tab: tabParam } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const sport: SportKey = isSportKey(params.sport) ? params.sport : "nfl";
  const playerId = params.playerId;

  const query = useQuery(playerPageQuery(sport, playerId));
  const page = query.data?.page ?? null;
  const profile = page?.profile ?? null;
  // Tab in the URL: Back and reloads keep it.
  const tab: Tab = tabParam ?? "overview";
  const setTab = (t: Tab) => void navigate({ search: (prev) => { const { tab: _old, ...rest } = prev; return t === "overview" ? rest : { ...rest, tab: t }; }, replace: true });
  const onMyTeam = useMyLiveFantasy(sport).get(profile?.id || playerId);
  const moments = useQuery({ ...playerMomentsQuery(sport, playerId), enabled: tab === "moments" });
  const [selectedMoment, setSelectedMoment] = useState<SportMoment | null>(null);
  const honors = currentPlayerHonors(sport, page?.accolades ?? []);

  return (
    <LiveShell
      title={profile?.name ?? "Player"}
      subtitle={
        [profile?.position, profile?.team?.name].filter(Boolean).join(" · ") || undefined
      }
      back
      backSearch={{ sport, date }}
    >
      {query.isLoading ? (
        <LoadingLine className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">Loading…</LoadingLine>
      ) : !profile ? (
        <div className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
          <p>We could not load this player right now.</p>
          <button
            type="button"
            onClick={() => void query.refetch()}
            className="mt-2 rounded-md border border-border px-3 py-1.5 text-[12px] font-semibold uppercase tracking-wide text-primary"
          >
            Try again
          </button>
        </div>
      ) : (
        <>
          <section
            className="relative flex items-center gap-3 overflow-hidden border-b border-border/70 px-2 py-2.5 [html[data-design=premium]_&]:mb-3 [html[data-design=premium]_&]:gap-4 [html[data-design=premium]_&]:rounded-[22px] [html[data-design=premium]_&]:border [html[data-design=premium]_&]:px-4 [html[data-design=premium]_&]:py-5"
            style={profile.team?.color ? (premium ? { background: `linear-gradient(135deg, ${profile.team.color.startsWith("#") ? profile.team.color : `#${profile.team.color}`}55, transparent 75%), var(--color-card)` } : { backgroundColor: `${profile.team.color}1f` }) : undefined}
          >
            {profile.jersey ? (
              <span aria-hidden className="pointer-events-none absolute -right-2 -top-6 hidden font-display text-[150px] leading-none text-foreground/[0.07] [html[data-design=premium]_&]:block">{profile.jersey}</span>
            ) : null}
            {profile.headshot ? (
              <img loading="lazy" decoding="async" src={profile.headshot} alt="" data-headshot className="h-14 w-14 shrink-0 rounded-full object-cover [html[data-design=premium]_&]:h-[84px] [html[data-design=premium]_&]:w-[84px] [html[data-design=premium]_&]:bg-surface-2" />
            ) : (
              <span className="h-14 w-14 shrink-0 rounded-full bg-surface-2 [html[data-design=premium]_&]:h-[84px] [html[data-design=premium]_&]:w-[84px]" />
            )}
            <div className="relative min-w-0 flex-1">
              <span className="flex min-w-0 items-center gap-1.5"><h2 className="truncate font-display text-lg uppercase leading-tight [html[data-design=premium]_&]:whitespace-normal [html[data-design=premium]_&]:text-[32px] [html[data-design=premium]_&]:leading-[0.92]">{profile.name}</h2><PlayerHonorMarks honors={honors} /></span>
              <p className="mt-0.5 text-[13px] text-muted-foreground">
                {[profile.jersey ? `#${profile.jersey}` : "", profile.position].filter(Boolean).join(" · ")}
              </p>
              {profile.team && (
                <Link
                  to="/live/team/$sport/$teamId"
                  params={{ sport, teamId: profile.team.code || profile.team.id }}
                  search={{ date }}
                  className="mt-0.5 flex items-center gap-1.5 text-[12px] text-primary"
                >
                  {profile.team.logo && <img loading="lazy" decoding="async" src={profile.team.logo} alt="" className="h-4 w-4 object-contain" />}
                  {profile.team.name}
                </Link>
              )}
              <PlayerJumps sport={sport} espnId={profile.id || playerId} status={profile.status} />
            </div>
            <FollowButton
              kind="player"
              sport={sport}
              refId={profile.id || playerId}
              name={profile.name}
              teamCode={profile.team?.code ?? ""}
              logo={profile.headshot}
            />
          </section>

          <PlayerCardPanel
            sport={sport}
            athleteId={profile.id || playerId}
            name={profile.name}
            position={profile.position}
            team={profile.team?.code ?? ""}
            jersey={profile.jersey}
            teamColor={profile.team?.color ? `#${profile.team.color.replace("#", "")}` : undefined}
          />

          {sport !== "ufc" && (
            <div className="grid grid-cols-2 gap-2">
              <Link
                to="/live/matchups"
                search={{ sport, mode: "team", p: profile.id || playerId, type: "all" } as never}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-2 py-2 text-[11px] font-bold uppercase tracking-wide"
              >
                <Swords className="h-3.5 w-3.5 text-primary" /> Vs teams
              </Link>
              <Link
                to="/live/matchups"
                search={{ sport, mode: "player", p: profile.id || playerId, type: "all" } as never}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-2 py-2 text-[11px] font-bold uppercase tracking-wide"
              >
                <Users className="h-3.5 w-3.5 text-primary" /> Head to head
              </Link>
            </div>
          )}

          {onMyTeam ? (
            <div className="mb-2 flex items-center gap-2 rounded-xl border border-primary/40 bg-primary/10 px-3 py-2 text-[12px]">
              <Trophy className="h-4 w-4 shrink-0 text-primary" />
              <span className="min-w-0 flex-1">On your fantasy team: <b>{onMyTeam.leagues.map((l) => `${l.team} (${l.league})`).join(", ")}</b></span>
              <Link to="/roster" className="shrink-0 text-[11px] font-bold text-primary">My Team ›</Link>
            </div>
          ) : null}
          <InjuryDetail sport={sport} athleteId={profile.id || playerId} status={profile.status} />

          {sport === "nfl" && <UsageTrend espnId={profile.id || playerId} />}

          <nav className="flex gap-1 overflow-x-auto border-b border-border/60 py-1.5">
            {TABS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`shrink-0 rounded-full px-3 py-1 text-[12px] font-semibold uppercase tracking-wide ${
                  tab === t ? "bg-primary/15 text-primary" : "text-muted-foreground"
                }`}
              >
                {t === "gamelog" ? "Game log" : t}
              </button>
            ))}
          </nav>

          {tab === "overview" && (
            <>
              <section className="grid grid-cols-2 border-y border-border/60">
                {[
                  { label: "Height", value: profile.height },
                  { label: "Weight", value: profile.weight },
                  { label: "Age", value: profile.age ? `${profile.age} yrs` : "" },
                  { label: "Experience", value: profile.experience },
                  { label: "College", value: profile.college },
                  { label: "Born", value: profile.birthPlace },
                  { label: "Draft", value: profile.draft },
                ]
                  .filter((x) => x.value)
                  .map((x) => (
                    <div key={x.label} className="border-b border-border/50 px-2 py-1.5 odd:border-r">
                      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{x.label}</p>
                      <p className="mt-0.5 truncate text-[13px]">{x.value}</p>
                    </div>
                  ))}
              </section>

              {(page?.accolades.length ?? 0) > 0 && (
                <section className="mt-2 border-y border-border/60 py-2">
                  <h3 className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase text-muted-foreground"><Award className="h-3.5 w-3.5 text-primary" />Accolades</h3>
                  <div className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {page?.accolades.map((award) => <span key={award.id} title={award.seasons.join(", ")} className="shrink-0 rounded border border-border bg-surface-2/70 px-2 py-1 text-[10px]"><strong className="text-primary">{award.count}</strong>{award.count ? " " : ""}{award.name}</span>)}
                  </div>
                </section>
              )}

              {page?.season && page.season.values.some(Boolean) && (
                <p className="mt-3 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                  <span className="rounded-md bg-primary px-1.5 py-0.5 text-primary-foreground">{page.season.seasonLabel || "This"} season</span>
                  <span className="h-px flex-1 bg-border" />
                </p>
              )}
              {page?.season && page.season.values.some(Boolean) && (
                <div className="mt-2 grid grid-cols-4 gap-1.5">
                  {page.season.labels.slice(0, 4).map((l, i) => (
                    <div key={`${l}-${i}`} className="rounded-xl border border-border bg-surface-2/60 px-1 py-2 text-center">
                      <p className="font-display text-xl leading-none tabular-nums">{page.season!.values[i] || "–"}</p>
                      <p className="mt-1 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">{l}</p>
                    </div>
                  ))}
                </div>
              )}
              {page?.season && (
                <section className="mt-2 overflow-hidden rounded-md border border-border bg-surface-2/50">
                  <Link
                    to="/live/stats/$sport"
                    params={{ sport }}
                    search={{ player: profile.id || playerId }}
                    className="flex items-center justify-between px-3 py-2"
                  >
                    <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {page.season.career ? "Season & career" : page.season.title}
                    </h3>
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-primary">
                      League ranks ›
                    </span>
                  </Link>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-max text-[12px] tabular-nums">
                      <thead>
                        <tr className="text-[10px] uppercase tracking-wide text-muted-foreground">
                          <th className="sticky left-0 bg-surface-2 px-2.5 py-1.5 text-left font-semibold"> </th>
                          {page.season.labels.map((l, i) => (
                            <th key={`${l}-${i}`} className="px-2.5 py-1.5 text-right font-semibold">
                              {l}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="border-t border-border/60">
                          <td className="sticky left-0 whitespace-nowrap bg-surface-2 px-2.5 py-1.5 text-left text-[10px] font-bold uppercase text-primary">{page.season.seasonLabel || "Season"}</td>
                          {page.season.values.map((v, i) => (
                            <td key={i} className="px-2.5 py-1.5 text-right">
                              {v || "–"}
                            </td>
                          ))}
                        </tr>
                        {page.season.career && (
                          <tr className="border-t border-border/60 text-muted-foreground">
                            <td className="sticky left-0 bg-surface-2 px-2.5 py-1.5 text-left text-[10px] font-bold uppercase">Career</td>
                            {page.season.labels.map((_, i) => (
                              <td key={i} className="px-2.5 py-1.5 text-right">{page.season?.career?.[i] || "–"}</td>
                            ))}
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {page?.nextGame && (
                <section className="mt-2 border-y border-border/60 py-2">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Next up</h3>
                  <Link
                    to="/live/$gameId"
                    params={{ gameId: page.nextGame.id }}
                    search={{ sport, date: easternDayOf(page.nextGame.date) }}
                    className="mt-1 block text-[14px] text-primary"
                  >
                    {page.nextGame.name}
                  </Link>
                  {page.nextGame.date && (
                    <p className="text-[11px] text-muted-foreground">
                      {new Date(page.nextGame.date).toLocaleString(undefined, {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </p>
                  )}
                </section>
              )}

              <PlayerRecentGames
                sport={sport}
                playerId={profile.id || playerId}
                position={profile.position}
                name={profile.name}
                headshot={profile.headshot}
                teamCode={profile.team?.code ?? ""}
                teamLogo={profile.team?.logo ?? ""}
                seasonLabel={page?.season?.seasonLabel || ""}
              />
            </>
          )}

          {tab === "career" && (
            <>
              {/* Pro seasons, then (for pros) the college seasons kept under the same athlete number. */}
              {[page?.career ?? null, page?.college ?? null].map((table, n) => (n === 1 && !table ? null : (
                <section key={n} className={`overflow-hidden rounded-md border border-border bg-surface-2/50 ${n === 1 ? "mt-3" : ""}`}>
                  {!table ? <p className="p-4 text-sm text-muted-foreground">Career statistics are not available for this player.</p> : <>
                    <h3 className="border-b border-border/60 px-3 py-2 text-[11px] font-semibold uppercase text-muted-foreground">{table.title}</h3>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-max text-[11px] tabular-nums">
                        <thead><tr className="bg-background/25 text-[9px] uppercase text-muted-foreground"><th className="sticky left-0 z-10 bg-surface-2 px-2.5 py-2 text-left">Season</th><th className="px-2 py-2 text-left">Team</th>{table.labels.map((label, index) => <th key={`${label}-${index}`} className="px-2 py-2 text-right">{label}</th>)}</tr></thead>
                        <tbody>{table.rows.map((row, rowIndex) => <tr key={`${row.season}-${row.team}-${rowIndex}`} className="border-t border-border/50"><td className="sticky left-0 z-10 bg-surface-2 px-2.5 py-2 font-semibold text-foreground">{row.season}</td><td className="px-2 py-2 text-muted-foreground">{row.team || "—"}</td>{table.labels.map((_, index) => <td key={index} className="px-2 py-2 text-right">{row.values[index] || "—"}</td>)}</tr>)}</tbody>
                      </table>
                    </div>
                  </>}
                </section>
              )))}
            </>
          )}

          {tab === "gamelog" && page && <div className="mb-2"><GameTrend log={page.gameLog} /></div>}
          {tab === "gamelog" && (
            <section className="overflow-hidden rounded-md border border-border bg-surface-2/50">
              {(page?.gameLog.rows.length ?? 0) === 0 ? (
                <p className="p-4 text-sm text-muted-foreground">No games logged yet this season.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-max text-[12px] tabular-nums">
                    <thead>
                      <tr className="text-[10px] uppercase tracking-wide text-muted-foreground">
                        <th className="px-2.5 py-1.5 text-left font-semibold">Game</th>
                        <th className="px-2.5 py-1.5 text-left font-semibold">Result</th>
                        {(page?.gameLog.labels ?? []).map((l, i) => (
                          <th key={`${l}-${i}`} className="px-2.5 py-1.5 text-right font-semibold">
                            {l}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {page?.gameLog.rows.map((row) => (
                        <tr key={row.gameId} className="border-t border-border/60">
                          <td className="px-2.5 py-1.5">
                            <Link
                              to="/live/$gameId"
                              params={{ gameId: row.gameId }}
                              search={{ sport, date: undefined }}
                              className="flex items-center gap-1.5 text-primary"
                            >
                              <span className="text-muted-foreground">{row.homeAway}</span>
                               {row.opponentLogo && (
                                 <img decoding="async" src={row.opponentLogo} alt="" loading="lazy" className="h-6 w-6 object-contain" />
                              )}
                              {row.opponent}
                            </Link>
                          </td>
                          <td
                            className={`px-2.5 py-1.5 ${
                              row.result === "W"
                                ? "text-primary"
                                : row.result === "L"
                                  ? "text-destructive"
                                  : "text-muted-foreground"
                            }`}
                          >
                            {`${row.result} ${row.score}`.trim() || "–"}
                          </td>
                          {(page?.gameLog.labels ?? []).map((_, i) => (
                            <td key={i} className="px-2.5 py-1.5 text-right">
                              {row.values[i] || "–"}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {tab === "news" && (
            <section className="space-y-2">
              {(page?.news.length ?? 0) === 0 ? (
                <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
                  No recent stories.
                </p>
              ) : (
                page?.news.map((n, i) => (
                  <a
                    key={i}
                    href={n.link}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="block rounded-md border border-border bg-surface-2/50 p-3"
                  >
                    <p className="flex items-start gap-1.5 text-[13px] font-semibold leading-snug">
                      <span className="min-w-0 flex-1">{n.headline}</span>
                      <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    </p>
                    {n.description && (
                      <p className="mt-1 line-clamp-2 text-[12px] text-muted-foreground">{n.description}</p>
                    )}
                  </a>
                ))
              )}
            </section>
          )}
          {tab === "moments" && (
            <div className="space-y-3">
              <CareerMoments sport={sport} athleteId={playerId} />
              {(moments.data?.moments.length ?? 0) > 0 ? (
                <section className="space-y-1.5">
                  <h3 className="text-[11px] font-semibold uppercase text-muted-foreground">Recent achievements</h3>
                  {moments.data?.moments.map((moment) => <MomentCard key={moment.id} moment={moment} onOpen={setSelectedMoment} />)}
                </section>
              ) : null}
              <MomentDetail moment={selectedMoment} open={Boolean(selectedMoment)} onOpenChange={(open) => { if (!open) setSelectedMoment(null); }} />
            </div>
          )}
        </>
      )}
    </LiveShell>
  );
}
