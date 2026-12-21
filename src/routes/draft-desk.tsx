/**
 * Draft Desk: the real draft read through one dynasty league.
 *
 * Same live feed as Draft Night, a different job. A dynasty manager cares
 * about where the rookies land, where they will go in the league's rookie
 * draft, who holds those picks, and which players already on rosters gain or
 * lose. Laid out as a scouting desk: your picks first, then the rookie board,
 * your roster, and the full pick log.
 */
import { rememberHere } from "@/lib/growth";
import { useMemo, useState, type ReactNode } from "react";
import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ChevronDown, Repeat, Tv } from "lucide-react";

import { DraftScene, GradeBadge, LikelyList, ReadBlock, SceneTabs, StatePill, TeamLogo, teamMap, useFreshPick } from "@/components/draft-night/parts";
import { LoadingLine } from "@/components/loading";
import { useActiveLeague } from "@/lib/active-league";
import { APP_NAME } from "@/lib/app-config";
import { useAuth } from "@/lib/auth";
import { FANTASY_POS, isProDraftSport, PRO_DRAFT_LABEL, rookieBoard, rookieSlotLabel, type DraftLeagueContext, type LandingEffect, type ProDraftPayload, type RookieRow } from "@/lib/pro-draft";
import { draftLeagueContextQuery, proDraftQuery } from "@/lib/pro-draft-queries";
import { cn } from "@/lib/utils";

// Path cast: the generated route list picks this file up on the next build.
export const Route = createFileRoute("/draft-desk")({
  validateSearch: (s: Record<string, unknown>): { league?: string } => (typeof s["league"] === "string" && /^[0-9a-f-]{36}$/i.test(s["league"]) ? { league: s["league"] } : {}),
  head: () => ({ meta: [{ title: `Draft Desk | ${APP_NAME}` }] }),
  component: DraftDeskPage,
});

const TABS = ["Rookie board", "My roster", "Every pick"] as const;
type Tab = (typeof TABS)[number];

function Note({ children }: { children: ReactNode }) {
  return <div className="dn-desk p-4 text-sm leading-relaxed text-muted-foreground">{children}</div>;
}

function DraftDeskPage() {
  const fromUrl = (useSearch({ strict: false }) as { league?: string }).league;
  const { user, ready } = useAuth();
  const { activeLeagueId, leagues } = useActiveLeague();
  const leagueId = fromUrl ?? (leagues.find((l) => l.id === activeLeagueId && l.isDynasty)?.id ?? leagues.find((l) => l.isDynasty)?.id ?? null);
  const ctxQ = useQuery({ ...draftLeagueContextQuery(leagueId ?? ""), enabled: Boolean(user && leagueId) });
  const ctx = ctxQ.data ?? null;
  const sport = ctx && isProDraftSport(ctx.sport) ? ctx.sport : null;
  const draftQ = useQuery({ ...proDraftQuery(sport ?? "nfl"), enabled: Boolean(sport) });
  const data = draftQ.data ?? null;

  let body: ReactNode;
  if (ready && !user) body = <Note>Sign in to open your league's Draft Desk. <Link to="/login" onClick={rememberHere} className="font-semibold text-primary">Sign in</Link></Note>;
  else if (!leagueId && ready) body = <Note>The Draft Desk is for dynasty leagues. You can still follow every pick on <Link to={"/draft-night" as never} className="font-semibold text-primary">Draft Night</Link>.</Note>;
  else if (ctxQ.error) body = <Note>{(ctxQ.error as Error).message}</Note>;
  else if (ctx && !ctx.dynasty) body = <Note>{ctx.leagueName} is not a dynasty league, so it has no rookie draft to plan for. Every pick is on <Link to={"/draft-night" as never} className="font-semibold text-primary">Draft Night</Link>.</Note>;
  else if (ctx && !sport) body = <Note>There is no pro draft feed for this league's sport.</Note>;
  else if (!ctx || draftQ.isLoading) body = <LoadingLine className="text-sm text-muted-foreground">Setting up the Draft Desk…</LoadingLine>;
  else if (!data) body = <Note>The draft feed isn't answering right now. This screen fills in on its own when it does.</Note>;
  else body = <Room ctx={ctx} data={data} />;

  return (
    <DraftScene scene="app" title="Draft Desk" subtitle={ctx?.leagueName} fallback="/dynasty">
      {body}
    </DraftScene>
  );
}

function Room({ ctx, data }: { ctx: DraftLeagueContext; data: ProDraftPayload }) {
  const d = data.draft;
  const [tab, setTab] = useState<Tab>("Rookie board");
  const fresh = useFreshPick(d);
  const teams = useMemo(() => teamMap(d), [d]);
  const rookies = useMemo(() => rookieBoard(d, data.reads, data.pool, ctx.superflex, 72), [d, data.reads, data.pool, ctx.superflex]);
  // The league's rookie picks line up with this class only when it's the class they draft next.
  const sameClass = ctx.nextClass === d.year;
  const slotted = sameClass && ctx.picks.length > 0 && ctx.picks.every((p) => p.slot != null);
  const leagueTeam = (id: string) => ctx.teams.find((t) => t.id === id)?.name ?? "Team";
  const holder = (i: number) => (slotted ? ctx.picks[i] ?? null : null);
  const myPicks = sameClass ? ctx.picks.map((p, i) => ({ p, i })).filter(({ p }) => p.teamId === ctx.myTeamId) : [];
  const freshPick = fresh ? d.picks.find((p) => p.overall === fresh) ?? null : null;
  const current = d.currentOverall && d.state !== "done" ? d.picks.find((p) => p.overall === d.currentOverall) ?? null : null;
  const projection = current ? data.projections.find((p) => p.overall === current.overall) ?? null : null;
  const fantasy = FANTASY_POS[d.sport];

  return (
    <>
      <header className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="dn-stencil text-primary">{ctx.leagueName}</p>
          <h1 className="font-display text-4xl uppercase leading-none">Class of {d.year}</h1>
          <p className="mt-1 text-[12px] text-muted-foreground">{d.title}{ctx.superflex ? " · superflex values" : ""}</p>
        </div>
        <StatePill state={d.state} label={d.stateLabel} />
      </header>

      {ctx.rookieDraftLive && (
        <Link to="/draft" search={{ league: ctx.leagueId } as never} className="flex items-center justify-between rounded-xl border border-destructive/50 bg-destructive/10 px-3.5 py-3 text-sm font-bold">
          Your rookie draft is live <span className="rounded-lg bg-primary px-3 py-1.5 text-xs text-primary-foreground">Go</span>
        </Link>
      )}

      {!sameClass && ctx.nextClass && (
        <Note>Your league drafts the {ctx.nextClass} class next. That draft isn't on the board yet, so this is the {d.year} class for reference. Your picks line up here once the {ctx.nextClass} {PRO_DRAFT_LABEL[d.sport]} draft is posted.</Note>
      )}

      {myPicks.length > 0 && (
        <section>
          <p className="dn-stencil mb-1.5 text-muted-foreground">Your rookie picks</p>
          <div className="flex gap-2 overflow-x-auto pb-1" data-no-pull>
            {myPicks.map(({ p, i }) => {
              const range = slotted ? rookies.slice(Math.max(0, i - 1), i + 2) : [];
              return (
                <div key={p.id} className="dn-desk w-56 shrink-0 p-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="dn-num text-4xl text-primary">{p.slot != null ? `${p.round}.${String(p.slot).padStart(2, "0")}` : `R${p.round}`}</p>
                    {p.originalTeamId !== p.teamId && <p className="truncate text-[10px] text-muted-foreground">via {leagueTeam(p.originalTeamId)}</p>}
                  </div>
                  {range.length > 0 ? (
                    <>
                      <p className="dn-stencil mt-2 text-muted-foreground">In range</p>
                      {range.map((r) => (
                        <p key={r.id} className="mt-1 flex items-center gap-1.5 truncate text-[12px]">
                          <span className="rounded border border-border px-1 text-[10px] font-bold text-muted-foreground">{r.pos}</span>
                          <span className="min-w-0 flex-1 truncate font-semibold">{r.name}</span>
                          {r.overall ? <TeamLogo team={teams.get(r.teamId ?? "")} className="h-4 w-4" /> : null}
                        </p>
                      ))}
                    </>
                  ) : (
                    <p className="mt-2 text-[12px] text-muted-foreground">{slotted ? "Past the players ranked so far." : "Your league's rookie order isn't set yet."}</p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {freshPick?.player ? (
        <section className="dn-desk dn-reveal p-3.5">
          <p className="dn-stencil text-primary">Pick is in · No. {freshPick.overall} · {teams.get(freshPick.teamId)?.abbr}</p>
          <p className="dn-reveal-name mt-1 font-display text-3xl uppercase leading-none">{freshPick.player.name} <span className="text-muted-foreground">{freshPick.player.pos}</span></p>
          {data.reads[freshPick.overall] && <div className="mt-2.5"><ReadBlock read={data.reads[freshPick.overall]!} mark={(id) => (ctx.owners[id] === ctx.myTeamId ? "Yours" : ctx.owners[id] ? leagueTeam(ctx.owners[id]!) : null)} /></div>}
        </section>
      ) : current ? (
        <section className="dn-desk p-3.5">
          <div className="flex items-center gap-2.5">
            <TeamLogo team={teams.get(current.teamId)} className="h-9 w-9" />
            <div className="min-w-0 flex-1">
              <p className="dn-stencil text-primary">{d.state === "live" && d.stateLabel === "Live" ? "On the clock" : "Next pick"} · No. {current.overall}</p>
              <p className="truncate text-sm font-bold">{teams.get(current.teamId)?.name ?? "Team"}</p>
            </div>
            {projection?.fantasyPct != null && fantasy && (
              <div className="shrink-0 text-right">
                <p className="dn-num text-3xl text-primary">{projection.fantasyPct}%</p>
                <p className="text-[10px] text-muted-foreground">{fantasy.join("/")} here</p>
              </div>
            )}
          </div>
          {projection && projection.top.length > 0 && <div className="mt-3"><LikelyList projection={projection} compact /></div>}
        </section>
      ) : null}

      <SceneTabs tabs={TABS} value={tab} onChange={setTab} />
      {tab === "Rookie board" && <RookieTab rookies={rookies} data={data} ctx={ctx} holder={holder} leagueTeam={leagueTeam} />}
      {tab === "My roster" && <RosterTab data={data} ctx={ctx} leagueTeam={leagueTeam} />}
      {tab === "Every pick" && <LogTab data={data} fresh={fresh} />}

      <div className="grid grid-cols-2 gap-2">
        <Link to={"/scouting" as never} search={{ league: ctx.leagueId } as never} className="col-span-2 rounded-xl border border-primary/50 bg-primary/10 px-3 py-3 text-center text-[12px] font-bold text-primary">Scouting: weekly mock, risers, class rating, your team</Link>
        <Link to="/dynasty" search={{ tab: "rookies" } as never} className="rounded-xl border border-border bg-surface px-3 py-3 text-center text-[12px] font-bold">Rookie Class in HQ</Link>
        <Link to={"/draft-night" as never} search={{ sport: d.sport } as never} className="flex items-center justify-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-3 text-[12px] font-bold"><Tv className="h-4 w-4" /> Full Draft Night</Link>
      </div>
      <p className="px-1 text-[11px] leading-relaxed text-muted-foreground">
        Picks come from ESPN's draft feed. Rookie order is our estimate from draft capital, position and landing spot. Landing reads use the dynasty value ranks of the players already on that team.
      </p>
    </>
  );
}

function RookieTab({ rookies, data, ctx, holder, leagueTeam }: { rookies: RookieRow[]; data: ProDraftPayload; ctx: DraftLeagueContext; holder: (i: number) => DraftLeagueContext["picks"][number] | null; leagueTeam: (id: string) => string }) {
  const teams = useMemo(() => teamMap(data.draft), [data.draft]);
  const [open, setOpen] = useState<string | null>(null);
  const n = Math.max(2, ctx.teams.length);
  if (!rookies.length) return <Note>No rookies to rank yet. The board fills in as picks are made.</Note>;
  return (
    <div className="dn-desk overflow-hidden">
      {rookies.map((r, i) => {
        const h = holder(i);
        const mine = h?.teamId === ctx.myTeamId && Boolean(ctx.myTeamId);
        return (
          <div key={r.id} className={cn("border-b border-border/70 last:border-b-0", mine && "bg-primary/10")}>
            <button type="button" disabled={!r.read} onClick={() => setOpen(open === r.id ? null : r.id)} className="flex w-full items-center gap-2.5 px-3 py-2 text-left">
              <span className="w-11 shrink-0 font-mono text-[13px] font-bold text-primary">{rookieSlotLabel(i, n)}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold">{r.name} <span className="font-normal text-muted-foreground">{r.pos}</span></span>
                <span className="block truncate text-[11px] text-muted-foreground">
                  {r.overall ? `${teams.get(r.teamId ?? "")?.abbr ?? ""} · pick ${r.overall}${r.read ? ` · ${r.read.label}` : ""}` : `${r.school} · not drafted yet`}
                  {h ? ` · ${mine ? "your pick" : leagueTeam(h.teamId)}` : ""}
                </span>
              </span>
              {r.overall ? <TeamLogo team={teams.get(r.teamId ?? "")} className="h-6 w-6" /> : null}
              <GradeBadge grade={r.read?.grade ?? null} />
            </button>
            {open === r.id && r.read && <div className="px-3 pb-3"><ReadBlock read={r.read} mark={(id) => (ctx.owners[id] === ctx.myTeamId ? "Yours" : ctx.owners[id] ? leagueTeam(ctx.owners[id]!) : null)} /></div>}
          </div>
        );
      })}
    </div>
  );
}

function EffectRow({ e, because, owner }: { e: LandingEffect; because: string; owner?: string | undefined }) {
  return (
    <div className="flex items-start gap-2.5 border-b border-border/70 px-3 py-2.5 last:border-b-0">
      {e.dir === "up" ? <ArrowUp className="mt-0.5 h-4 w-4 shrink-0 text-success" /> : e.dir === "down" ? <ArrowDown className="mt-0.5 h-4 w-4 shrink-0 text-destructive" /> : <Repeat className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold">{e.name} <span className="font-normal text-muted-foreground">{e.pos}</span></span>
        <span className="block text-[12px] text-muted-foreground">{e.note}. {because}</span>
      </span>
      {owner && <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{owner}</span>}
    </div>
  );
}

function RosterTab({ data, ctx, leagueTeam }: { data: ProDraftPayload; ctx: DraftLeagueContext; leagueTeam: (id: string) => string }) {
  const teams = useMemo(() => teamMap(data.draft), [data.draft]);
  const all = useMemo(() => data.draft.picks.flatMap((p) => {
    const read = data.reads[p.overall];
    if (!p.player || !read) return [];
    const because = `${teams.get(p.teamId)?.abbr ?? "Team"} took ${p.player.name} (${p.player.pos}) at pick ${p.overall}.`;
    return read.affected.map((e) => ({ e, because, owner: ctx.owners[e.id] ?? null, key: `${p.overall}:${e.id}` }));
  }), [data, teams, ctx.owners]);
  const mine = all.filter((x) => x.owner && x.owner === ctx.myTeamId);
  const others = all.filter((x) => x.owner && x.owner !== ctx.myTeamId);
  if (!ctx.myTeamId) return <Note>You don't have a team in this league.</Note>;
  return (
    <div className="space-y-3">
      <section>
        <p className="dn-stencil mb-1.5 text-muted-foreground">Your players</p>
        {mine.length ? <div className="dn-desk overflow-hidden">{mine.map((x) => <EffectRow key={x.key} e={x.e} because={x.because} />)}</div> : <Note>{data.draft.picks.some((p) => p.player) ? "No pick so far changes the outlook for a player on your roster." : "Nothing yet. Players on your roster show here when a pick lands on their team."}</Note>}
      </section>
      {others.length > 0 && (
        <section>
          <p className="dn-stencil mb-1.5 text-muted-foreground">Around the league</p>
          <div className="dn-desk overflow-hidden">{others.map((x) => <EffectRow key={x.key} e={x.e} because={x.because} owner={leagueTeam(x.owner!)} />)}</div>
        </section>
      )}
    </div>
  );
}

function LogTab({ data, fresh }: { data: ProDraftPayload; fresh: number | null }) {
  const d = data.draft;
  const teams = useMemo(() => teamMap(d), [d]);
  const [open, setOpen] = useState<number | null>(null);
  const made = useMemo(() => d.picks.filter((p) => p.player).reverse(), [d.picks]);
  if (!made.length) return <Note>No picks yet.</Note>;
  return (
    <div className="dn-desk overflow-hidden">
      {made.map((p) => {
        const read = data.reads[p.overall];
        const matters = Boolean(read?.relevant);
        if (!matters) {
          return (
            <div key={p.overall} className={cn("flex items-center gap-2 border-b border-border/70 px-3 py-1.5 text-[12px] text-muted-foreground last:border-b-0", p.overall === fresh && "dn-row-new")}>
              <span className="w-8 shrink-0 font-mono">{p.overall}</span>
              <span className="w-9 shrink-0 font-semibold">{teams.get(p.teamId)?.abbr}</span>
              <span className="min-w-0 flex-1 truncate">{p.player!.name}</span>
              <span className="shrink-0">{p.player!.pos}</span>
            </div>
          );
        }
        return (
          <div key={p.overall} className={cn("border-b border-border/70 last:border-b-0", p.overall === fresh && "dn-row-new")}>
            <button type="button" onClick={() => setOpen(open === p.overall ? null : p.overall)} className="flex w-full items-center gap-2 px-3 py-2.5 text-left">
              <span className="w-8 shrink-0 font-mono text-[13px] font-bold text-primary">{p.overall}</span>
              <TeamLogo team={teams.get(p.teamId)} className="h-6 w-6" />
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold">{p.player!.name} <span className="font-normal text-muted-foreground">{p.player!.pos}</span></span><span className="block truncate text-[11px] text-muted-foreground">{read!.label}</span></span>
              <GradeBadge grade={read!.grade} />
              <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", open === p.overall && "rotate-180")} />
            </button>
            {open === p.overall && <div className="px-3 pb-3"><ReadBlock read={read!} /></div>}
          </div>
        );
      })}
    </div>
  );
}
