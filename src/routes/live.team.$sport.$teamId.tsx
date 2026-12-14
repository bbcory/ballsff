import { useEffect, useMemo, useRef, useState } from "react";
import { InPersonRecord } from "@/components/stubs/in-person-record";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, ExternalLink, Search, Star } from "lucide-react";

import { toast } from "sonner";

import { APP_NAME } from "@/lib/app-config";
import { useAuth } from "@/lib/auth";
import { sportPrefsQuery } from "@/lib/sports-scores-queries";
import { toggleFavoriteTeam } from "@/lib/sports-scores.functions";
import { getNotifyPrefs, saveNotifyPrefs, type NotifyPrefs } from "@/lib/notify.functions";
import { isSportKey, sportHasTeamProfiles, type SportKey } from "@/lib/sports-config";
import { teamPageQuery, teamRosterQuery, playerStatsQuery } from "@/lib/sports-teams-queries";
import { standingsQuery } from "@/lib/sports-scores-queries";
import { conferenceWord, ordinal, seasonLabel, seasonOptions, teamSpots } from "@/lib/standings-views";
import { LiveShell } from "@/components/live/live-shell";
import { StatTable } from "@/components/live/stat-table";
import { FollowButton } from "@/components/live/follow-button";
import { isScopedCompetition, normalizeCompetition } from "@/lib/college-divisions";
import { LoadingLine } from "@/components/loading";
import { easternDayOf } from "@/lib/scores-sport";

type RosterSort = "group" | "number" | "name" | "position";

const ROSTER_SORTS: { key: RosterSort; label: string }[] = [
  { key: "group", label: "By group" },
  { key: "number", label: "Number" },
  { key: "name", label: "Name" },
  { key: "position", label: "Position" },
];


export const Route = createFileRoute("/live/team/$sport/$teamId")({
  validateSearch: (search: { date?: string; competition?: string; tab?: string; season?: number }) => ({
    ...(Number.isInteger(Number(search["season"])) && Number(search["season"]) > 1990 && Number(search["season"]) < 2100 ? { season: Number(search["season"]) } : {}),
    ...(typeof search["tab"] === "string" && (TABS as readonly string[]).includes(search["tab"]) ? { tab: search["tab"] as Tab } : {}),
    date:
      typeof search["date"] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(search["date"])
        ? (search["date"] as string)
        : undefined,
    ...(isScopedCompetition(search.competition) ? { competition: search.competition } : {}),
  }),
  loaderDeps: ({ search }) => ({ competition: search.competition, season: search.season }),
  // Begin loading the team page when a team link is touched, in parallel with the screen's code.
  loader: ({ context, params, deps }) => {
    const sport: SportKey = isSportKey(params.sport) ? params.sport : "nfl";
    const opts = teamPageQuery(sport, params.teamId, normalizeCompetition(sport, deps.competition), deps.season);
    // Shared links (server render) wait for the team so the title says who it is.
    if (typeof window === "undefined") return context.queryClient.ensureQueryData(opts).catch(() => undefined);
    void context.queryClient.prefetchQuery(opts);
    return context.queryClient.getQueryData(opts.queryKey);
  },
  head: ({ loaderData }) => {
    const name = loaderData?.profile?.name;
    const title = name ? `${name} — Schedule, Roster & Stats | ${APP_NAME}` : `Team Profile | ${APP_NAME}`;
    const description = name
      ? `${name}${loaderData?.profile?.record ? ` (${loaderData.profile.record})` : ""}: record, roster, stats, schedule and news.`
      : "Record, roster, statistics, schedule, injuries and news for the team.";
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
  component: TeamProfilePage,
});

const TABS = ["overview", "roster", "stats", "schedule", "news"] as const;
type Tab = (typeof TABS)[number];

function TeamProfilePage() {
  const params = Route.useParams();
  const { date, competition, tab: tabParam, season } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const sport: SportKey = isSportKey(params.sport) ? params.sport : "nfl";
  const teamId = params.teamId;
  const activeCompetition = normalizeCompetition(sport, competition);

  const teamCode = teamId;

  const hasTeamProfiles = sportHasTeamProfiles(sport);
  const page = useQuery(teamPageQuery(sport, teamId, activeCompetition, season));
  // Standings for the season shown: the team's spot in its division, conference and league.
  const standingsNow = useQuery({ ...standingsQuery(sport, activeCompetition), enabled: hasTeamProfiles });
  const currentSeason = standingsNow.data?.season ?? null;
  const pastSeason = season != null && currentSeason != null && season !== currentSeason ? season : undefined;
  const standingsThen = useQuery({ ...standingsQuery(sport, activeCompetition, pastSeason), enabled: hasTeamProfiles && pastSeason != null });
  const shownStandings = pastSeason != null ? standingsThen.data : standingsNow.data;
  const spots = useMemo(() => teamSpots(shownStandings?.groups ?? [], page.data?.profile?.code || teamId, sport), [shownStandings, page.data?.profile?.code, teamId, sport]);
  const setSeason = (y: number | null) => void navigate({ search: (prev) => { const { season: _s, ...rest } = prev; return y == null || y === currentSeason ? rest : { ...rest, season: y }; }, replace: true });
  const profile = page.data?.profile ?? null;
  const deep = page.data?.deep ?? false;

  // The tab lives in the URL so Back and reloads keep it.
  const tab: Tab = tabParam ?? "overview";
  const setTab = (t: Tab) => void navigate({ search: (prev) => { const { tab: _old, ...rest } = prev; return t === "overview" ? rest : { ...rest, tab: t }; }, replace: true });
  const teamColor = profile?.color ? `#${String(profile.color).replace("#", "")}` : null;
  const nextGame = (page.data?.schedule ?? []).find((g) => g.status === "pre") ?? null;
  // Long schedules (162 baseball games): open at the next game, grouped by month.
  const nextRow = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (tab === "schedule") nextRow.current?.scrollIntoView({ block: "center" });
  }, [tab, page.data?.schedule]);
  // A past season has its schedule and record only (roster, stats and news are today's).
  const tabs = TABS.filter((t) => (deep || (t !== "roster" && t !== "stats")) && (pastSeason == null || t === "overview" || t === "schedule"));

  const roster = useQuery(teamRosterQuery(sport, teamId, deep && tab === "roster"));
  const [rosterTerm, setRosterTerm] = useState("");
  const [rosterSort, setRosterSort] = useState<RosterSort>("group");
  const rosterGroups = useMemo(() => {
    const groups = roster.data?.groups ?? [];
    const q = rosterTerm.trim().toLowerCase();
    const filtered = groups
      .map((g) => ({
        group: g.group,
        players: g.players.filter((p) =>
          q ? `${p.name} ${p.position} ${p.jersey}`.toLowerCase().includes(q) : true,
        ),
      }))
      .filter((g) => g.players.length > 0);
    if (rosterSort === "group") return filtered;
    const all = filtered.flatMap((g) => g.players);
    const sorted = [...all];
    if (rosterSort === "name") sorted.sort((a, b) => a.name.localeCompare(b.name));
    if (rosterSort === "number")
      sorted.sort((a, b) => (Number(a.jersey) || 999) - (Number(b.jersey) || 999));
    if (rosterSort === "position")
      sorted.sort((a, b) => a.position.localeCompare(b.position) || a.name.localeCompare(b.name));
    return sorted.length ? [{ group: "All players", players: sorted }] : [];
  }, [roster.data, rosterTerm, rosterSort]);

  const stats = useQuery(
    playerStatsQuery(sport, {
      ...(profile?.id ? { teamId: profile.id } : {}),
      enabled: deep && tab === "stats" && Boolean(profile?.id),
    }),
  );

  return (
    <LiveShell
      title={profile?.name ?? "Team"}
      subtitle={[profile?.record, profile?.standingSummary].filter(Boolean).join(" · ") || undefined}
      back
      backSearch={{ sport, date }}
    >
      {!hasTeamProfiles ? (
        <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
          UFC fighters do not have team profile pages yet. Head back to the fight card for live results.
        </p>
      ) : page.isLoading ? (
        <LoadingLine className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">Loading…</LoadingLine>
      ) : !profile ? (
        <div className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
          <p>We could not load this team right now.</p>
          <button
            type="button"
            onClick={() => void page.refetch()}
            className="mt-2 rounded-md border border-border px-3 py-1.5 text-[12px] font-semibold uppercase tracking-wide text-primary"
          >
            Try again
          </button>
        </div>
      ) : (
        <>
          <section
            className="-mx-3 flex items-start gap-3 border-b border-border/70 px-4 py-3.5"
            style={teamColor ? { background: `linear-gradient(135deg, ${teamColor}55 0%, ${teamColor}14 55%, transparent 100%)` } : undefined}
          >
            {profile.logo && <img loading="lazy" decoding="async" src={profile.logo} alt="" className="h-16 w-16 shrink-0 object-contain drop-shadow" />}
            <div className="min-w-0 flex-1">
              {/* Full name, wrapping to two lines if needed (the follow buttons sit below now). */}
              <h2 className={`line-clamp-2 break-words font-display uppercase leading-[1.05] ${profile.name.length > 22 ? "text-xl" : "text-2xl"}`}>{profile.name}</h2>
              <p className="mt-0.5 flex items-baseline gap-2">
                <span className="font-display text-2xl leading-none tabular-nums">{profile.record || "0-0"}</span>
                <span className="text-[12px] text-muted-foreground">{profile.streak || (profile.record ? "" : "Season starting soon")}</span>
              </p>
              {spots.division ? (
                <p className="text-[11px] font-semibold text-foreground/85">
                  {ordinal(spots.division.rank)} in {spots.division.name}
                  {spots.conference ? <span className="font-normal text-muted-foreground"> · {ordinal(spots.conference.rank)} in {spots.conference.name}</span> : null}
                </p>
              ) : profile.standingSummary ? (
                <p className="text-[11px] text-muted-foreground">{profile.standingSummary}</p>
              ) : null}
              <InPersonRecord sport={sport} code={profile.code || teamCode} />
              <div className="mt-2 flex items-center gap-1.5">
              <FollowButton
                kind="team"
                sport={sport}
                refId={profile.code || teamCode}
                name={profile.name}
                teamCode={profile.code || teamCode}
                logo={profile.logo}
              />
              <FavoriteButton sport={sport} code={teamCode} name={profile.name} />
              </div>
            </div>
          </section>


          {currentSeason ? (
            <div className="mt-2 flex items-center justify-between gap-2">
              <p className="text-[11px] text-muted-foreground">
                {pastSeason != null ? <>Showing the <span className="font-semibold text-foreground">{seasonLabel(sport, pastSeason)}</span> season</> : "This season"}
              </p>
              <label className="flex items-center gap-2 text-[11px] font-semibold text-muted-foreground">
                Season
                <select aria-label="Team season" value={pastSeason ?? currentSeason} onChange={(e) => setSeason(Number(e.target.value))}
                  className="h-8 rounded-md border border-border bg-surface-2 px-2 text-xs text-foreground">
                  {seasonOptions(currentSeason).map((y) => <option key={y} value={y}>{seasonLabel(sport, y)}{y === currentSeason ? " (now)" : ""}</option>)}
                </select>
              </label>
            </div>
          ) : null}

          <div className="mt-2 flex gap-1 overflow-x-auto border-y border-border/60 p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {tabs.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`h-7 shrink-0 rounded-md px-2.5 text-[10px] font-semibold uppercase ${
                  tab === t ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="mt-2 space-y-2">
            {tab === "overview" && (
              <>
                {nextGame ? (
                  <Link to="/live/$gameId" params={{ gameId: nextGame.id }} search={{ sport, date: easternDayOf(nextGame.date), ...(nextGame.competition ? { competition: nextGame.competition } : {}) }}
                    className="flex items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2.5 active:opacity-80">
                    <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">Next</span>
                    {nextGame.opponentLogo ? <img loading="lazy" decoding="async" src={nextGame.opponentLogo} alt="" className="h-8 w-8 shrink-0 object-contain" /> : null}
                    <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{nextGame.home ? "vs" : "@"} {nextGame.opponent || nextGame.opponentCode}</span>
                    <span className="shrink-0 text-right text-[11px] text-muted-foreground">
                      {nextGame.date ? new Date(nextGame.date).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "TBD"}
                    </span>
                  </Link>
                ) : null}
                {spots.division ? (
                  <section className="grid grid-cols-3 gap-1.5 text-center">
                    {([
                      ["Division", spots.division],
                      [conferenceWord(sport), spots.conference],
                      ["League", spots.league],
                    ] as const).filter(([, sp]) => sp).map(([label, sp]) => (
                      <div key={label} className="rounded-lg border border-border bg-surface-2/50 px-1 py-2">
                        <p className="font-display text-xl leading-none tabular-nums">{ordinal(sp!.rank)}</p>
                        <p className="mt-0.5 text-[9px] font-bold uppercase tracking-wide text-muted-foreground">{label} · of {sp!.of}</p>
                        <p className="truncate px-1 text-[10px] text-muted-foreground">{sp!.name}</p>
                      </div>
                    ))}
                  </section>
                ) : null}
                <section className="grid grid-cols-2 border-y border-border/60">
                  {[
                    { label: "Record", value: profile.record },
                    { label: "Home", value: profile.homeRecord },
                    { label: "Away", value: profile.awayRecord },
                    { label: "Streak", value: profile.streak },
                    { label: "Points for", value: profile.pointsFor },
                    { label: "Points against", value: profile.pointsAgainst },
                  ]
                    .filter((x) => x.value)
                    .map((x) => (
                      <div key={x.label} className="border-b border-border/50 px-2 py-1.5 odd:border-r">
                        <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{x.label}</p>
                        <p className="mt-0.5 text-[15px] tabular-nums">{x.value}</p>
                      </div>
                    ))}
                </section>

                {profile.nextGame && (
                  <section className="border-y border-border/60 py-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Next up</h3>
                    <Link
                      to="/live/$gameId"
                      params={{ gameId: profile.nextGame.id }}
                       search={{ sport, date: undefined, ...(activeCompetition ? { competition: activeCompetition } : {}) }}
                      className="mt-1 block text-[14px] text-primary"
                    >
                      {profile.nextGame.shortName || profile.nextGame.name}
                    </Link>
                    {profile.nextGame.date && (
                      <p className="text-[11px] text-muted-foreground">
                        {new Date(profile.nextGame.date).toLocaleString(undefined, {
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

                {(page.data?.injuries.length ?? 0) > 0 && (
                  <section className="border-y border-border/60 py-2">
                    <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      Injury report
                    </h3>
                    <ul className="space-y-1.5">
                      {page.data?.injuries.map((i, idx) => (
                        <li key={`${i.player}-${idx}`} className="flex items-start justify-between gap-2 text-[13px]">
                          <span className="min-w-0">
                            <span className="mr-1.5 text-[10px] uppercase text-muted-foreground">{i.position}</span>
                            {i.player}
                            {i.detail && <span className="block text-[11px] text-muted-foreground">{i.detail}</span>}
                          </span>
                          <span className="shrink-0 text-[11px] font-semibold text-destructive">{i.status}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </>
            )}

            {tab === "roster" && (roster.data?.groups.length ?? 0) > 0 && (
              <div className="space-y-1.5">
                <label className="flex items-center gap-2 rounded-md border border-border bg-surface-2 px-2 py-1.5">
                  <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  <input
                    value={rosterTerm}
                    onChange={(e) => setRosterTerm(e.target.value)}
                    placeholder="Search the roster"
                    className="w-full bg-transparent text-[13px] outline-none placeholder:text-muted-foreground"
                  />
                </label>
                <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1">
                  {ROSTER_SORTS.map((s) => (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() => setRosterSort(s.key)}
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        s.key === rosterSort
                          ? "border-primary/60 bg-primary/15 text-primary"
                          : "border-border bg-surface-2 text-muted-foreground"
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {tab === "roster" &&
              (roster.isLoading ? (
                <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
                  Loading the roster…
                </p>
              ) : rosterGroups.length === 0 ? (
                <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
                  {(roster.data?.groups.length ?? 0) === 0
                    ? "The roster is not published yet."
                    : "Nobody on the roster matches that search."}
                </p>
              ) : (
                rosterGroups.map((g) => (

                  <section key={g.group} className="overflow-hidden rounded-md border border-border bg-surface-2/50">
                    <h3 className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {g.group}
                    </h3>
                    <ul>
                      {g.players.map((p) => (
                        <li key={p.id} className="border-t border-border/50">
                          <Link
                            to="/live/player/$sport/$playerId"
                            params={{ sport, playerId: p.id }}
                            search={{ date }}
                            className="flex min-h-12 items-center gap-2.5 px-3 py-2.5 active:bg-surface-2"
                          >
                            <span className="w-6 shrink-0 text-right text-[11px] tabular-nums text-muted-foreground">
                              {p.jersey}
                            </span>
                            {p.headshot ? (
                              <img decoding="async" src={p.headshot} alt="" loading="lazy" className="h-9 w-9 shrink-0 rounded-full object-cover" />
                            ) : (
                              <span className="h-9 w-9 shrink-0 rounded-full bg-surface-2" />
                            )}
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[13px]">{p.name}</span>
                              <span className="block truncate text-[10px] text-muted-foreground">
                                {[p.position, p.height, p.weight, p.age ? `${p.age} yrs` : ""].filter(Boolean).join(" · ")}
                              </span>
                            </span>
                            {p.injury && (
                              <span className="shrink-0 text-[10px] font-semibold uppercase text-destructive">
                                {p.injury.slice(0, 3)}
                              </span>
                            )}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))
              ))}

            {tab === "stats" &&
              (stats.isLoading && !stats.data ? (
                <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
                  Loading statistics…
                </p>
              ) : (
                <>
                  {stats.data && "isCurrentSeason" in stats.data && !stats.data.isCurrentSeason && (
                    <p className="text-[11px] text-muted-foreground">
                      Showing {stats.data.seasonLabel || stats.data.season} — this season's numbers appear once games
                      are played.
                    </p>
                  )}
                  <StatTable
                    sport={sport}
                    categories={stats.data?.categories ?? []}
                    rows={stats.data?.rows ?? []}
                    perGameOf="general"
                    emptyText="No player statistics for this team yet."
                  />
                  <Link
                    to="/live/stats/$sport"
                    params={{ sport }}
                    className="block rounded-xl border border-border bg-surface-2/70 p-3 text-center text-[12px] font-semibold uppercase tracking-wide text-primary"
                  >
                    League leaders
                  </Link>
                </>
              ))}

            {tab === "schedule" && (
              <section className="overflow-hidden rounded-md border border-border bg-surface-2/50">
                {(page.data?.schedule.length ?? 0) === 0 ? (
                  <p className="p-4 text-sm text-muted-foreground">The schedule is not out yet.</p>
                ) : (
                  <ul>
                    {page.data?.schedule.map((g, i, all) => {
                      const month = g.date ? new Date(g.date).toLocaleDateString(undefined, { month: "long", year: "numeric" }) : "";
                      const prevMonth = i > 0 && all[i - 1]!.date ? new Date(all[i - 1]!.date!).toLocaleDateString(undefined, { month: "long", year: "numeric" }) : "";
                      const isNext = nextGame?.id === g.id;
                      return (
                      <li key={g.id} ref={isNext ? nextRow : undefined} className={`border-t border-border/50 first:border-t-0 ${isNext ? "bg-primary/10" : ""}`}>
                        {month && month !== prevMonth ? (
                          <p className="border-b border-border/50 bg-surface-2/80 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{month}</p>
                        ) : null}
                        <Link
                          to="/live/$gameId"
                          params={{ gameId: g.id }}
                           // The game's own day, so swiping on the game page moves through that day's slate.
                           search={{ sport, date: easternDayOf(g.date), ...(g.competition ? { competition: g.competition } : {}) }}
                            className="flex min-h-11 items-center gap-2.5 px-3 py-2 active:bg-surface-2"
                        >
                          <span className="w-12 shrink-0 text-[10px] uppercase text-muted-foreground">
                            {g.date
                              ? new Date(g.date).toLocaleDateString(undefined, { month: "short", day: "numeric" })
                              : ""}
                          </span>
                          <span className="w-4 shrink-0 text-[10px] text-muted-foreground">{g.home ? "vs" : "@"}</span>
                          {g.opponentLogo && (
                             <img decoding="async" src={g.opponentLogo} alt="" loading="lazy" className="h-7 w-7 shrink-0 object-contain" />
                          )}
                          <span className="min-w-0 flex-1 truncate text-[13px]">
                            {g.opponentCode || g.opponent}
                          </span>
                          <span
                            className={`shrink-0 text-[12px] tabular-nums ${
                              g.result === "W" ? "text-primary" : g.result === "L" ? "text-destructive" : "text-muted-foreground"
                            }`}
                          >
                            {g.status === "pre"
                              ? g.date
                                ? new Date(g.date).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
                                : "TBD"
                              : `${g.result} ${g.score}`.trim()}
                          </span>
                        </Link>
                      </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            )}

            {tab === "news" && (
              <section className="space-y-2">
                {(page.data?.news.length ?? 0) === 0 ? (
                  <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
                    No recent stories.
                  </p>
                ) : (
                  page.data?.news.map((n, i) => (
                    <a
                      key={i}
                      {...(n.link ? { href: n.link, target: "_blank", rel: "noreferrer noopener" } : {})}
                      className="block border-b border-border/60 px-1 py-2 last:border-b-0"
                    >
                      <p className="flex items-start gap-1.5 text-[13px] font-medium leading-snug">
                        <span className="min-w-0">{n.headline}</span>
                        <ExternalLink className="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground" />
                      </p>
                      {n.description && (
                        <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{n.description}</p>
                      )}
                    </a>
                  ))
                )}
              </section>
            )}
          </div>
        </>
      )}
    </LiveShell>
  );
}

/** Star this team so their games float to the top, with an alerts nudge. */
function FavoriteButton({ sport, code, name }: { sport: SportKey; code: string; name: string }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const prefs = useQuery({ ...sportPrefsQuery, enabled: Boolean(user) });
  const [busy, setBusy] = useState(false);
  const [askAlerts, setAskAlerts] = useState(false);

  if (!user) return null;
  const starred = (prefs.data?.favorites?.[sport] ?? []).includes(code);

  const toggle = async () => {
    if (busy) return;
    setBusy(true);
    const res = await toggleFavoriteTeam({ data: { sport, code } }).catch(() => null);
    setBusy(false);
    if (!res) {
      toast.error("Could not update favourites. Try again.");
      return;
    }
    queryClient.setQueryData(["sport-prefs"], { order: prefs.data?.order ?? [], favorites: res.favorites });
    const nowStarred = (res.favorites[sport] ?? []).includes(code);
    if (nowStarred) {
      const current = await getNotifyPrefs().catch(() => null);
      if (current && (!current.prefs.game_alerts || !current.prefs.push_enabled)) setAskAlerts(true);
      else toast.success(`${name} added to favourites`);
    } else {
      setAskAlerts(false);
    }
  };

  const enableAlerts = async () => {
    const current = await getNotifyPrefs().catch(() => null);
    if (!current) return;
    const next: NotifyPrefs = { ...current.prefs, game_alerts: true, push_enabled: true };
    const ok = await saveNotifyPrefs({ data: next })
      .then(() => true)
      .catch(() => false);
    setAskAlerts(false);
    toast[ok ? "success" : "error"](ok ? "Game alerts turned on" : "Could not turn alerts on");
  };

  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      <button
        type="button"
        onClick={() => void toggle()}
        disabled={busy}
        aria-pressed={starred}
        aria-label={starred ? `Remove ${name} from favourites` : `Add ${name} to favourites`}
        className={`flex h-11 w-11 items-center justify-center rounded-full border ${
          starred ? "border-primary/60 bg-primary/15" : "border-border bg-surface-2/70"
        }`}
      >
        <Star className={`h-5 w-5 ${starred ? "fill-primary text-primary" : "text-muted-foreground"}`} />
      </button>
      {askAlerts && (
        <button
          type="button"
          onClick={() => void enableAlerts()}
          className="flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-[11px] font-semibold text-primary-foreground"
        >
          <Bell className="h-3 w-3" /> Get game alerts
        </button>
      )}
    </div>
  );
}
