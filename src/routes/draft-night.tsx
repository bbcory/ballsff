/**
 * Draft Night: the real NFL / NBA / NHL / MLB / WNBA draft, pick by pick.
 *
 * A broadcast stage, not another scores screen: the pick on the clock in the
 * spotlight with who is most likely to go there, every pick as it lands with
 * what it means for fantasy, who is left, and each team's haul. Works signed out.
 */
import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ClipboardList, Crown } from "lucide-react";

import { DraftScene, GradeBadge, Headshot, LikelyList, ReadBlock, SceneTabs, StatePill, TeamLogo, teamMap, useFreshPick } from "@/components/draft-night/parts";
import { LoadingLine } from "@/components/loading";
import { useActiveLeague } from "@/lib/active-league";
import { APP_NAME } from "@/lib/app-config";
import { FANTASY_POS, isProDraftSport, PRO_DRAFT_LABEL, PRO_DRAFT_SPORTS, rookieBoard, type DraftPick, type DraftTeam, type ProDraftPayload, type ProDraftSport } from "@/lib/pro-draft";
import { proDraftQuery } from "@/lib/pro-draft-queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/draft-night" as never)({
  validateSearch: (s: Record<string, unknown>): { sport: ProDraftSport } => ({ sport: isProDraftSport(s["sport"]) ? s["sport"] : "nfl" }),
  head: () => ({
    meta: [
      { title: `Draft Night | ${APP_NAME}` },
      { name: "description", content: "The NFL, NBA, NHL, MLB and WNBA drafts live: every pick as it happens, who is likely to go next, and what each pick means for fantasy." },
      { property: "og:title", content: `Draft Night | ${APP_NAME}` },
      { property: "og:description", content: "Every pick as it happens, who goes next, and the fantasy read on each landing spot." },
    ],
  }),
  component: DraftNightPage,
});

const TABS = ["Board", "Fantasy", "Available", "Teams"] as const;
type Tab = (typeof TABS)[number];

function DraftNightPage() {
  const raw = (useSearch({ strict: false }) as { sport?: string }).sport;
  const sport: ProDraftSport = isProDraftSport(raw) ? raw : "nfl";
  const navigate = useNavigate();
  const q = useQuery(proDraftQuery(sport));
  const data = q.data ?? null;
  const fresh = useFreshPick(data?.draft);
  const [tab, setTab] = useState<Tab>("Board");
  const { leagues } = useActiveLeague();
  const dynastyLeague = leagues.find((l) => l.isDynasty && l.sport === sport) ?? null;

  return (
    <DraftScene scene="night" title="Draft Night" subtitle={data?.draft.title} fallback="/live">
      <div className="flex gap-1.5 overflow-x-auto" data-no-pull>
        {PRO_DRAFT_SPORTS.map((s) => (
          <button key={s} type="button" onClick={() => void navigate({ to: "/draft-night" as never, search: { sport: s } as never, replace: true })} className={cn("h-9 shrink-0 rounded-full border px-4 text-xs font-bold tracking-wide", s === sport ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface text-muted-foreground")}>
            {PRO_DRAFT_LABEL[s]}
          </button>
        ))}
      </div>

      {q.isLoading && <LoadingLine className="text-sm text-muted-foreground">Getting the draft board…</LoadingLine>}
      {!q.isLoading && !data && (
        <div className="dn-stage p-5 text-center" data-live="false">
          <p className="font-display text-3xl uppercase">No draft board yet</p>
          <p className="mt-1 text-sm text-muted-foreground">The {PRO_DRAFT_LABEL[sport]} draft feed isn't answering right now. This screen fills in on its own when it does.</p>
        </div>
      )}

      {data && (
        <>
          <Stage data={data} fresh={fresh} />
          {dynastyLeague && (
            <Link to={"/draft-desk" as never} search={{ league: dynastyLeague.id } as never} className="flex items-center gap-3 rounded-2xl border border-border bg-surface px-3.5 py-3">
              <Crown className="h-5 w-5 shrink-0 text-warning" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold">Open your Draft Desk</span>
                <span className="block truncate text-[12px] text-muted-foreground">This draft through {dynastyLeague.name}: your rookie picks, your roster, the rookie board.</span>
              </span>
            </Link>
          )}
          <SceneTabs tabs={TABS} value={tab} onChange={setTab} />
          {tab === "Board" && <Board data={data} fresh={fresh} />}
          {tab === "Fantasy" && <FantasyTab data={data} />}
          {tab === "Available" && <AvailableTab data={data} />}
          {tab === "Teams" && <TeamsTab data={data} />}
          <p className="px-1 text-[11px] leading-relaxed text-muted-foreground">
            Picks come from ESPN's draft feed and update on their own. The percentages are our projection from the board order, each team's listed needs and the feed's best fit. They move only when a pick is made.{" "}
            {sport !== "wnba" && <><Link to={"/mock-draft-monthly" as never} search={{ sport } as never} className="font-semibold text-primary">This month's BB mock draft</Link>{" · "}<Link to={"/real-mock" as never} search={{ sport } as never} className="font-semibold text-primary">Run your own mock</Link></>}
          </p>
        </>
      )}
    </DraftScene>
  );
}

/* ---------------- The stage ---------------- */

function Stage({ data, fresh }: { data: ProDraftPayload; fresh: number | null }) {
  const d = data.draft;
  const teams = useMemo(() => teamMap(d), [d]);
  const made = d.picks.filter((p) => p.player).length;
  const freshPick = fresh ? d.picks.find((p) => p.overall === fresh) ?? null : null;
  const current = d.currentOverall ? d.picks.find((p) => p.overall === d.currentOverall) ?? null : null;
  const projection = current ? data.projections.find((p) => p.overall === current.overall) ?? null : null;

  if (freshPick?.player) {
    const team = teams.get(freshPick.teamId);
    const read = data.reads[freshPick.overall];
    return (
      <section className="dn-stage p-4" data-live="true">
        <p className="dn-stencil text-primary">The pick is in · No. {freshPick.overall}</p>
        <div className="dn-reveal mt-3 flex items-center gap-3">
          <Headshot src={freshPick.player.headshot} name={freshPick.player.name} className="h-20 w-20 text-2xl" />
          <div className="min-w-0 flex-1">
            <p className="dn-reveal-name font-display text-4xl uppercase leading-none">{freshPick.player.name}</p>
            <p className="mt-1 truncate text-sm text-muted-foreground">{[freshPick.player.pos, freshPick.player.school].filter(Boolean).join(" · ")}</p>
          </div>
          <TeamLogo team={team} className="h-14 w-14" />
        </div>
        <p className="mt-3 text-sm"><span className="font-bold">{team?.name ?? "Team"}</span> <span className="text-muted-foreground">make the pick at No. {freshPick.overall}{freshPick.tradeNote ? ` (${freshPick.tradeNote})` : ""}.</span></p>
        {read?.relevant && <div className="mt-3 rounded-xl border border-border bg-background/50 p-3"><ReadBlock read={read} /></div>}
      </section>
    );
  }

  if (d.state === "done" || !current) {
    const first = d.picks[0];
    const best = d.picks.filter((p) => p.player && data.reads[p.overall]?.grade === "A").slice(0, 3);
    return (
      <section className="dn-stage p-4" data-live="false">
        <div className="flex items-center justify-between gap-2">
          <p className="dn-stencil text-primary">{d.title}</p>
          <StatePill state={d.state} label={d.stateLabel} />
        </div>
        <div className="mt-3 flex items-end gap-4">
          <p className="dn-num text-7xl text-primary">{made}</p>
          <p className="pb-1 text-sm text-muted-foreground">picks over {d.rounds} {d.rounds === 1 ? "round" : "rounds"}</p>
        </div>
        {first?.player && (
          <div className="mt-3 flex items-center gap-3 rounded-xl border border-border bg-background/50 p-3">
            <span className="dn-num text-3xl text-muted-foreground">1</span>
            <Headshot src={first.player.headshot} name={first.player.name} className="h-11 w-11" />
            <span className="min-w-0 flex-1"><span className="block truncate font-bold">{first.player.name}</span><span className="block truncate text-[12px] text-muted-foreground">{[first.player.pos, first.player.school].filter(Boolean).join(" · ")}</span></span>
            <TeamLogo team={teams.get(first.teamId)} className="h-9 w-9" />
          </div>
        )}
        {best.length > 0 && (
          <div className="mt-3">
            <p className="dn-stencil text-muted-foreground">Best fantasy landing spots</p>
            <div className="mt-1.5 space-y-1.5">
              {best.map((p) => (
                <div key={p.overall} className="flex items-center gap-2 text-sm">
                  <GradeBadge grade="A" />
                  <span className="min-w-0 flex-1 truncate"><span className="font-semibold">{p.player!.name}</span> <span className="text-muted-foreground">{p.player!.pos} · {teams.get(p.teamId)?.abbr} · pick {p.overall}</span></span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    );
  }

  const team = teams.get(current.teamId);
  const live = d.state === "live" && d.stateLabel === "Live";
  return (
    <section className="dn-stage p-4" data-live={live ? "true" : "false"}>
      <div className="flex items-center justify-between gap-2">
        <p className="dn-stencil text-primary">{live ? "On the clock" : d.state === "pre" ? "First on the clock" : "Up next"} · Round {current.round}</p>
        <StatePill state={d.state} label={d.stateLabel} />
      </div>
      <div className="mt-3 flex items-center gap-3">
        <div className="shrink-0 text-center">
          <p className="dn-stencil text-muted-foreground">Pick</p>
          <p className="dn-num text-7xl">{current.overall}</p>
        </div>
        <TeamLogo team={team} className="h-20 w-20" />
        <div className="min-w-0 flex-1">
          <p className="font-display text-3xl uppercase leading-none">{team?.name ?? "Team"}</p>
          <p className="mt-1 truncate text-[12px] text-muted-foreground">{[team?.record, team?.standing].filter(Boolean).join(" · ")}</p>
          {current.tradeNote && <p className="truncate text-[11px] text-warning">{current.tradeNote}</p>}
        </div>
      </div>
      {team && team.needs.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="dn-stencil text-muted-foreground">Needs</span>
          {team.needs.map((n) => (
            <span key={n.pos} className={cn("rounded-md border px-1.5 py-0.5 text-[11px] font-bold", n.met ? "border-border text-muted-foreground line-through" : "border-primary/60 bg-primary/10 text-primary")}>{n.pos}</span>
          ))}
        </div>
      )}
      {projection && projection.top.length > 0 ? (
        <div className="mt-4 rounded-xl border border-border bg-background/50 p-3">
          <p className="dn-stencil mb-2 text-muted-foreground">Most likely pick</p>
          <LikelyList projection={projection} />
        </div>
      ) : (
        <p className="mt-4 rounded-xl border border-border bg-background/50 p-3 text-[13px] text-muted-foreground">Projections show here once the prospect board for this class is in.</p>
      )}
      <p className="mt-3 text-[11px] text-muted-foreground">{made} of {d.picks.length} picks in{d.rounds > 1 ? ` · ${d.rounds} rounds` : ""}</p>
    </section>
  );
}

/* ---------------- Board ---------------- */

function Board({ data, fresh }: { data: ProDraftPayload; fresh: number | null }) {
  const d = data.draft;
  const teams = useMemo(() => teamMap(d), [d]);
  const rounds = useMemo(() => [...new Set(d.picks.map((p) => p.round))], [d.picks]);
  const liveRound = d.picks.find((p) => p.overall === d.currentOverall)?.round ?? rounds[0] ?? 1;
  const [round, setRound] = useState<number | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  useEffect(() => { setRound(null); setOpen(null); }, [d.sport, d.year]);
  const shown = round ?? liveRound;
  const projections = useMemo(() => new Map(data.projections.map((p) => [p.overall, p])), [data.projections]);

  return (
    <div className="space-y-2">
      {rounds.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto" data-no-pull>
          {rounds.map((r) => (
            <button key={r} type="button" onClick={() => setRound(r)} className={cn("h-8 shrink-0 rounded-lg border px-3 text-[12px] font-bold", r === shown ? "border-primary text-primary" : "border-border text-muted-foreground")}>R{r}</button>
          ))}
        </div>
      )}
      <div className="overflow-hidden rounded-2xl border border-border bg-surface">
        {d.picks.filter((p) => p.round === shown).map((p) => (
          <PickRow key={p.overall} pick={p} team={teams.get(p.teamId)} data={data} onClock={p.overall === d.currentOverall && d.state !== "done"} isNew={p.overall === fresh} open={open === p.overall} onToggle={() => setOpen(open === p.overall ? null : p.overall)} likely={projections.get(p.overall)?.top[0] ?? null} />
        ))}
      </div>
    </div>
  );
}

function PickRow({ pick, team, data, onClock, isNew, open, onToggle, likely }: { pick: DraftPick; team: DraftTeam | undefined; data: ProDraftPayload; onClock: boolean; isNew: boolean; open: boolean; onToggle: () => void; likely: { name: string; pos: string; pct: number } | null }) {
  const read = data.reads[pick.overall];
  const live = data.draft.state === "live";
  if (!pick.player) {
    return (
      <div className={cn("flex items-center gap-2.5 border-b border-border/60 px-3 py-2.5 last:border-b-0", onClock && "bg-primary/10")}>
        <span className={cn("dn-num w-9 shrink-0 text-center text-2xl", onClock ? "text-primary" : "text-muted-foreground")}>{pick.overall}</span>
        <TeamLogo team={team} className="h-7 w-7" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{team?.short ?? "Team"}</span>
          <span className="block truncate text-[11px] text-muted-foreground">
            {onClock && live ? "On the clock" : likely ? `Likely: ${likely.name}${likely.pos ? ` (${likely.pos})` : ""}` : pick.tradeNote || `Round ${pick.round}, pick ${pick.pick}`}
          </span>
        </span>
        {likely && <span className="dn-num shrink-0 text-xl text-muted-foreground">{likely.pct}%</span>}
      </div>
    );
  }
  return (
    <div className={cn("border-b border-border/60 last:border-b-0", isNew && "dn-row-new")}>
      <button type="button" onClick={onToggle} className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left">
        <span className="dn-num w-9 shrink-0 text-center text-2xl text-muted-foreground">{pick.overall}</span>
        <TeamLogo team={team} className="h-7 w-7" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold">{pick.player.name}</span>
          <span className="block truncate text-[11px] text-muted-foreground">{[pick.player.pos, pick.player.school, pick.tradeNote].filter(Boolean).join(" · ")}</span>
        </span>
        {read?.relevant && <GradeBadge grade={read.grade} />}
        <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="space-y-3 px-3 pb-3">
          <div className="flex items-center gap-3">
            <Headshot src={pick.player.headshot} name={pick.player.name} className="h-14 w-14 text-lg" />
            <div className="min-w-0 text-[12px] text-muted-foreground">
              <p><span className="font-semibold text-foreground">{team?.name}</span> · round {pick.round}, pick {pick.pick}</p>
              {pick.player.size && <p>{pick.player.size}</p>}
              {(pick.player.rank || pick.player.posRank) && <p>{[pick.player.rank ? `No. ${pick.player.rank} on the board` : "", pick.player.posRank && pick.player.pos ? `${pick.player.pos}${pick.player.posRank}` : ""].filter(Boolean).join(" · ")}</p>}
            </div>
          </div>
          {read && <div className="rounded-xl border border-border bg-background/50 p-3"><ReadBlock read={read} /></div>}
        </div>
      )}
    </div>
  );
}

/* ---------------- Fantasy ---------------- */

function FantasyTab({ data }: { data: ProDraftPayload }) {
  const d = data.draft;
  const teams = useMemo(() => teamMap(d), [d]);
  const [sf, setSf] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const rows = useMemo(() => rookieBoard(d, data.reads, data.pool, sf, 50), [d, data.reads, data.pool, sf]);
  if (!rows.length) return <p className="rounded-2xl border border-border bg-surface p-4 text-sm text-muted-foreground">Nothing for fantasy yet. This fills in as picks are made.</p>;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 px-1">
        <p className="text-[12px] text-muted-foreground">The class in rookie-draft order: draft capital, position and landing spot.</p>
        {d.sport === "nfl" && (
          <button type="button" onClick={() => setSf((v) => !v)} className={cn("h-8 shrink-0 rounded-lg border px-2.5 text-[11px] font-bold", sf ? "border-primary text-primary" : "border-border text-muted-foreground")}>{sf ? "Superflex" : "1QB"}</button>
        )}
      </div>
      <div className="overflow-hidden rounded-2xl border border-border bg-surface">
        {rows.map((r, i) => (
          <div key={r.id} className="border-b border-border/60 last:border-b-0">
            <button type="button" disabled={!r.read} onClick={() => setOpen(open === r.id ? null : r.id)} className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left">
              <span className="dn-num w-8 shrink-0 text-center text-2xl text-primary">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold">{r.name}</span>
                <span className="block truncate text-[11px] text-muted-foreground">
                  {r.overall ? `${r.pos} · ${teams.get(r.teamId ?? "")?.abbr ?? ""} · pick ${r.overall}${r.read ? ` · ${r.read.label}` : ""}` : `${r.pos} · ${r.school} · still on the board`}
                </span>
              </span>
              {r.overall ? <TeamLogo team={teams.get(r.teamId ?? "")} className="h-6 w-6" /> : null}
              <GradeBadge grade={r.read?.grade ?? null} />
            </button>
            {open === r.id && r.read && <div className="px-3 pb-3"><div className="rounded-xl border border-border bg-background/50 p-3"><ReadBlock read={r.read} /></div></div>}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Available ---------------- */

function AvailableTab({ data }: { data: ProDraftPayload }) {
  const [pos, setPos] = useState("All");
  const positions = useMemo(() => ["All", ...new Set(data.pool.map((p) => p.pos).filter(Boolean))], [data.pool]);
  const fantasy = FANTASY_POS[data.draft.sport];
  if (data.draft.state === "done") return <p className="rounded-2xl border border-border bg-surface p-4 text-sm text-muted-foreground">The draft is over. Every pick is on the Board tab.</p>;
  if (!data.pool.length) return <p className="rounded-2xl border border-border bg-surface p-4 text-sm text-muted-foreground">The prospect board for this class isn't in yet.</p>;
  const rows = data.pool.filter((p) => pos === "All" || p.pos === pos);
  return (
    <div className="space-y-2">
      <div className="flex gap-1.5 overflow-x-auto" data-no-pull>
        {positions.map((p) => (
          <button key={p} type="button" onClick={() => setPos(p)} className={cn("h-8 shrink-0 rounded-lg border px-3 text-[12px] font-bold", p === pos ? "border-primary text-primary" : "border-border text-muted-foreground")}>{p}</button>
        ))}
      </div>
      <div className="overflow-hidden rounded-2xl border border-border bg-surface">
        {rows.map((p, i) => (
          <div key={p.id} className="flex items-center gap-2.5 border-b border-border/60 px-3 py-2 last:border-b-0">
            <span className="dn-num w-8 shrink-0 text-center text-xl text-muted-foreground">{i + 1}</span>
            <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{p.name}</span><span className="block truncate text-[11px] text-muted-foreground">{p.school}</span></span>
            {p.pos && <span className={cn("shrink-0 rounded-md border px-1.5 py-0.5 text-[11px] font-bold", fantasy?.includes(p.pos) ? "border-primary/60 text-primary" : "border-border text-muted-foreground")}>{p.pos}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Teams ---------------- */

function TeamsTab({ data }: { data: ProDraftPayload }) {
  const d = data.draft;
  const byTeam = useMemo(() => {
    const m = new Map<string, DraftPick[]>();
    for (const p of d.picks) (m.get(p.teamId) ?? (m.set(p.teamId, []), m.get(p.teamId)!)).push(p);
    return m;
  }, [d.picks]);
  const teams = [...d.teams].sort((a, b) => (byTeam.get(a.id)?.[0]?.overall ?? 999) - (byTeam.get(b.id)?.[0]?.overall ?? 999));
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {teams.map((t) => {
        const picks = byTeam.get(t.id) ?? [];
        const left = picks.filter((p) => !p.player);
        return (
          <div key={t.id} className="rounded-2xl border border-border bg-surface p-3">
            <div className="flex items-center gap-2.5">
              <TeamLogo team={t} className="h-9 w-9" />
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold">{t.name}</span><span className="block truncate text-[11px] text-muted-foreground">{[t.record, t.standing].filter(Boolean).join(" · ")}</span></span>
              <ClipboardList className="h-4 w-4 shrink-0 text-muted-foreground" />
            </div>
            {t.needs.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                {t.needs.map((n) => <span key={n.pos} className={cn("rounded-md border px-1.5 py-0.5 text-[10px] font-bold", n.met ? "border-border text-muted-foreground line-through" : "border-primary/60 text-primary")}>{n.pos}</span>)}
              </div>
            )}
            <div className="mt-2 space-y-1">
              {picks.filter((p) => p.player).map((p) => (
                <div key={p.overall} className="flex items-center gap-2 text-[12px]">
                  <span className="dn-num w-7 shrink-0 text-right text-base text-muted-foreground">{p.overall}</span>
                  <span className="min-w-0 flex-1 truncate"><span className="font-semibold">{p.player!.name}</span> <span className="text-muted-foreground">{p.player!.pos}</span></span>
                  {data.reads[p.overall]?.relevant && <GradeBadge grade={data.reads[p.overall]!.grade} className="h-5 w-5 rounded-md text-sm" />}
                </div>
              ))}
              {picks.length === 0 && <p className="text-[12px] text-muted-foreground">No picks listed.</p>}
            </div>
            {left.length > 0 && <p className="mt-2 text-[11px] text-muted-foreground">Still to come: {left.map((p) => `No. ${p.overall}`).join(", ")}</p>}
          </div>
        );
      })}
    </div>
  );
}
