/**
 * The weekly BB mock draft and the class around it, used by two routes:
 * /mock-draft-monthly (everyone) and /scouting (dynasty leagues).
 */
import { useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, ChevronDown, Crown, Flame } from "lucide-react";

import { DraftScene, GradeBadge, Headshot, LandingTag, ProspectGradeBadge, ReadBlock, SceneTabs } from "@/components/draft-night/parts";
import { LoadingLine } from "@/components/loading";
import { useActiveLeague } from "@/lib/active-league";
import { useAuth } from "@/lib/auth";
import { PRO_DRAFT_LABEL, rookieSlotLabel } from "@/lib/pro-draft";
import { COLLEGE_SPORT, editionLabel, isScoutSport, MOCK_ROUNDS, rookieDigest, SCOUT_SPORTS, type LeagueRookieMock, type MockEdition, type MockEditionPick, type MockMove, type MockRookie, type ScoutingHub, type ScoutingLeague, type ScoutProspect, type ScoutSport, pickValue, teamHauls, type ValueTag } from "@/lib/scouting";
import { leagueRookieMockQuery, prospectProfileQuery, retryScoutingMock, scoutingHubQuery, scoutingLeagueQuery } from "@/lib/scouting.functions";
import { cn } from "@/lib/utils";

const DYNASTY_TABS = ["Rookie mock", "Mock", "Board", "Class", "My team"] as const;
const PUBLIC_TABS = ["Mock", "Teams", "Board", "Class"] as const;
type Tab = "Rookie mock" | "Mock" | "Teams" | "Board" | "Class" | "My team";
export type ScoutingMode = "dynasty" | "public";

function Note({ children }: { children: ReactNode }) {
  return <div className="dn-desk p-4 text-sm leading-relaxed text-muted-foreground">{children}</div>;
}

/**
 * One screen, two rooms. "public" is the weekly Mock Draft for every fan (Draft
 * Night look, pick value and team grades up front). "dynasty" is Scouting for a
 * dynasty league (Draft Desk look, fantasy reads up front, plus My team).
 */
export function ScoutingScreen({ mode }: { mode: ScoutingMode }) {
  const pub = mode === "public";
  const path = pub ? "/mock-draft-monthly" : "/scouting";
  const search = useSearch({ strict: false }) as { sport?: string; league?: string; tab?: string };
  const navigate = useNavigate();
  const { user } = useAuth();
  const { activeLeagueId, leagues } = useActiveLeague();
  const league = leagues.find((l) => l.id === search.league) ?? leagues.find((l) => l.id === activeLeagueId && l.isDynasty) ?? leagues.find((l) => l.isDynasty) ?? null;
  const leagueSport = league?.sport;
  const sport: ScoutSport = isScoutSport(search.sport) ? search.sport : isScoutSport(leagueSport) ? leagueSport : "nfl";
  const [month, setMonth] = useState<string | undefined>(undefined);
  const [tab, setTab] = useState<Tab>(!pub && search.tab === "rookie-mock" ? "Rookie mock" : "Mock");
  const hubQ = useQuery(scoutingHubQuery(sport, month));
  const lens = league && league.isDynasty && league.sport === sport ? league : null;
  const leagueQ = useQuery({ ...scoutingLeagueQuery(lens?.id ?? ""), enabled: Boolean(user && lens && !pub) });
  const hub = hubQ.data ?? null;
  const mine = leagueQ.data ?? null;

  return (
    <DraftScene scene="app" title={pub ? "Mock Draft" : "Scouting"} subtitle={pub ? "A new edition every Tuesday" : lens?.name} fallback={pub ? "/live" : "/dynasty"}>
      <div className="flex gap-1.5 overflow-x-auto" data-no-pull>
        {SCOUT_SPORTS.map((s) => (
          <button key={s} type="button" onClick={() => { setMonth(undefined); void navigate({ to: path as never, search: { sport: s } as never, replace: true }); }} className={cn("h-9 shrink-0 rounded-full border px-4 text-xs font-bold tracking-wide", s === sport ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface text-muted-foreground")}>
            {PRO_DRAFT_LABEL[s]}
          </button>
        ))}
      </div>
      <header>
        <p className="dn-stencil text-primary">{pub ? `BB mock draft · ${PRO_DRAFT_LABEL[sport]}` : `${PRO_DRAFT_LABEL[sport]} draft class`}</p>
        <h1 className="font-display text-4xl uppercase leading-none">{pub ? `${hub?.year ?? ""} ${PRO_DRAFT_LABEL[sport]} Draft` : `Class of ${hub?.year ?? ""}`}</h1>
      </header>
      {pub && lens && (
        <Link to={"/scouting" as never} search={{ league: lens.id } as never} className="flex items-center gap-3 rounded-2xl border border-border bg-surface px-3.5 py-3">
          <Crown className="h-5 w-5 shrink-0 text-warning" />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold">See it for {lens.name}</span>
            <span className="block truncate text-[12px] text-muted-foreground">Your rookie picks, thin spots and what this class means for your team.</span>
          </span>
        </Link>
      )}
      {sport === "nfl" && (
        <Link to={"/prospects" as never} className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-3">
          <span className="min-w-0 flex-1"><span className="block text-sm font-bold">Prospects</span><span className="block truncate text-[12px] text-muted-foreground">Every player in the class: grade, stats, players like him, compare.</span></span>
          <span className="shrink-0 text-xs font-bold text-primary">Open</span>
        </Link>
      )}
      <SceneTabs<Tab> tabs={pub ? PUBLIC_TABS : DYNASTY_TABS} value={tab} onChange={setTab} />

      {hubQ.isLoading && <LoadingLine className="text-sm text-muted-foreground">Opening the scouting files…</LoadingLine>}
      {hubQ.error && <Note>{(hubQ.error as Error).message}</Note>}
      {hub && tab === "Mock" && <MockTab hub={hub} month={month} setMonth={setMonth} mine={pub ? null : mine} pub={pub} />}
      {hub && tab === "Teams" && <HaulsTab hub={hub} />}
      {tab === "Rookie mock" && (
        !user ? <Note>Sign in to see your league's rookie mock. <Link to="/login" className="font-semibold text-primary">Sign in</Link></Note>
          : !lens ? <Note>The rookie mock is for dynasty leagues in this sport.</Note>
          : <RookieMockTab leagueId={lens.id} leagueName={lens.name} sport={sport} />
      )}
      {hub && tab === "Board" && <BoardTab hub={hub} mine={pub ? null : mine} />}
      {hub && tab === "Class" && <ClassTab hub={hub} />}
      {hub && tab === "My team" && (
        !user ? <Note>Sign in to see what this class means for your dynasty team. <Link to="/login" className="font-semibold text-primary">Sign in</Link></Note>
          : !lens ? <Note>This tab is for dynasty leagues in this sport. You don't have one, so there are no rookie picks to plan around.</Note>
          : leagueQ.isLoading ? <LoadingLine className="text-sm text-muted-foreground">Reading your roster…</LoadingLine>
          : mine ? <TeamTab hub={hub} mine={mine} /> : <Note>{(leagueQ.error as Error | null)?.message ?? "Couldn't load your league."}</Note>
      )}

      <p className="px-1 text-[11px] leading-relaxed text-muted-foreground">
        The mock is ours: draft order from today's standings, the prospect board, each team's listed needs where the draft feed has them, and what its roster lacks by our dynasty values. A new edition every Tuesday; it stays as published for the week, and each one is compared with the one before. {pub ? "Value compares where a player goes with where the board ranks him." : "Landing reads use the players already on that team."}
      </p>
    </DraftScene>
  );
}

/** Site admin only: why there is no mock, and a button that tries the build again and reports back. */
function AdminMockFix({ sport, why, force = false }: { sport: ScoutSport; why: string | undefined; force?: boolean }) {
  const { isSiteAdmin } = useAuth();
  const qc = useQueryClient();
  const [last, setLast] = useState<string | null>(null);
  const retry = useMutation({
    mutationFn: () => retryScoutingMock({ data: { sport, force } }),
    onSuccess: (r) => {
      setLast(r.message);
      if (r.ok) {
        toast.success(r.message);
        void qc.invalidateQueries({ queryKey: ["scouting"] });
        void qc.invalidateQueries({ queryKey: ["scouting-league-mock"] });
      } else toast.error("Still no mock. The reason is on the screen.");
    },
    onError: (e) => setLast(e instanceof Error ? e.message : "The retry itself failed."),
  });
  if (!isSiteAdmin) return null;
  return (
    <div className="mt-3 rounded-lg border border-warning/40 bg-warning/10 p-3 text-xs text-foreground">
      <p className="font-bold uppercase tracking-wide text-warning">Admin only</p>
      <p className="mt-1 leading-snug">{last ?? why ?? (force ? "Builds this week's mock again from today's standings, board and rosters, and replaces the one that's out." : "No reason recorded.")}</p>
      <button type="button" disabled={retry.isPending} onClick={() => retry.mutate()} className="mt-2 rounded-md bg-primary px-3 py-2 text-xs font-bold text-primary-foreground disabled:opacity-60">{retry.isPending ? "Building… this can take 20 seconds" : force ? "Rebuild this week's mock" : "Build the mock now"}</button>
    </div>
  );
}

/* ---------------- Mock ---------------- */

function MockTab({ hub, month, setMonth, mine, pub }: { hub: ScoutingHub; month: string | undefined; setMonth: (m: string | undefined) => void; mine: ScoutingLeague | null; pub: boolean }) {
  const e = hub.edition;
  const [round, setRound] = useState(1);
  const [open, setOpen] = useState<number | null>(null);
  const mySet = useMemo(() => new Set(mine?.mine ?? []), [mine]);
  if (!e)
    return (
      <Note>
        No mock yet for this class. It publishes once the prospect board has at least 20 players and the standings are in. Check back soon.
        <AdminMockFix sport={hub.sport} why={hub.why} />
      </Note>
    );
  const rounds = Array.from({ length: MOCK_ROUNDS[hub.sport] }, (_, i) => i + 1).filter((r) => e.picks.some((p) => p.round === r));
  const current = !month || month === hub.editions[0];
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-display text-2xl uppercase leading-none">{editionLabel(e.month)}</p>
          <p className="text-[11px] text-muted-foreground">Built {new Date(e.builtAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}{e.prev ? ` · compared with ${editionLabel(e.prev)}` : ""}</p>
        </div>
        {hub.editions.length > 1 && (
          <select value={month ?? e.month} onChange={(ev) => setMonth(ev.target.value === hub.editions[0] ? undefined : ev.target.value)} className="h-9 shrink-0 rounded-lg border border-border bg-surface px-2 text-xs font-semibold text-foreground">
            {hub.editions.slice(0, 16).map((m) => <option key={m} value={m}>{editionLabel(m)}</option>)}
          </select>
        )}
      </div>

      {e.summary && (
        <section className="dn-stage p-4" data-live="false">
          <p className="dn-stencil text-primary">{e.prev ? "What changed" : "This edition"}</p>
          <p className="mt-1 font-display text-3xl uppercase leading-none">{e.summary.headline}</p>
          <Bullets lines={e.summary.lines} className="mt-2.5" />
        </section>
      )}

      {!pub && e.rookies.length > 0 && <FantasyRead e={e} superflex={mine?.superflex ?? false} teams={mine?.teams ?? 12} />}

      <Movers e={e} />

      {rounds.length > 1 && (
        <div className="flex gap-1.5">
          {rounds.map((r) => <button key={r} type="button" onClick={() => setRound(r)} className={cn("h-8 rounded-lg border px-3 text-[12px] font-bold", r === round ? "border-primary text-primary" : "border-border text-muted-foreground")}>Round {r}</button>)}
        </div>
      )}
      <div className="dn-desk overflow-hidden">
        {e.picks.filter((p) => p.round === round).map((p) => <MockRow key={p.overall} p={p} open={open === p.overall} onToggle={() => setOpen(open === p.overall ? null : p.overall)} mySet={mySet} pub={pub} />)}
      </div>
      {current && <AdminMockFix sport={hub.sport} why={undefined} force />}
    </div>
  );
}

function Bullets({ lines, className }: { lines: string[]; className?: string }) {
  return <ul className={cn("space-y-1.5 text-[13px] leading-snug text-muted-foreground", className)}>{lines.map((l) => <li key={l} className="flex gap-2"><span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-primary" /><span>{l}</span></li>)}</ul>;
}

/** Risers and fallers since the edition before, each with the reasons. One list on screen at a time. */
function Movers({ e }: { e: MockEdition }) {
  const [side, setSide] = useState<"up" | "down">(e.risers.length ? "up" : "down");
  const [all, setAll] = useState(false);
  if (!e.prev || (!e.risers.length && !e.fallers.length && !e.entered?.length && !e.dropped?.length)) return null;
  const rows: MockMove[] = side === "up" ? e.risers : e.fallers;
  const shown = all ? rows : rows.slice(0, 3);
  return (
    <section className="dn-desk p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="dn-stencil text-muted-foreground">Movers since {editionLabel(e.prev)}</p>
        <div className="flex gap-1">
          {([["up", `Risers ${e.risers.length}`], ["down", `Fallers ${e.fallers.length}`]] as const).map(([k, label]) => (
            <button key={k} type="button" onClick={() => { setSide(k); setAll(false); }} className={cn("h-7 rounded-md border px-2.5 text-[11px] font-bold", side === k ? "border-primary text-primary" : "border-border text-muted-foreground")}>{label}</button>
          ))}
        </div>
      </div>
      {rows.length === 0 && <p className="mt-2 text-[12px] text-muted-foreground">Nobody {side === "up" ? "rose" : "fell"} more than a spot or two.</p>}
      <div className="mt-1 divide-y divide-border/70">
        {shown.map((m) => {
          const n = Math.abs(m.from - m.to);
          return (
            <div key={m.id} className="py-2.5">
              <div className="flex items-center gap-2">
                {side === "up" ? <ArrowUp className="h-4 w-4 shrink-0 text-success" /> : <ArrowDown className="h-4 w-4 shrink-0 text-destructive" />}
                <span className="min-w-0 flex-1 truncate text-sm font-bold">{m.name} <span className="font-normal text-muted-foreground">{m.pos}{m.team ? ` · ${m.team}` : ""}</span></span>
                <span className="shrink-0 font-mono text-[12px] text-muted-foreground">{m.from} → <span className="font-bold text-foreground">{m.to}</span></span>
                <span className={cn("w-9 shrink-0 rounded-md py-0.5 text-center text-[11px] font-bold", side === "up" ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive")}>{side === "up" ? "+" : "−"}{n}</span>
              </div>
              {m.why && m.why.length > 0 && <ul className="mt-1 space-y-0.5 pl-6 text-[12px] leading-snug text-muted-foreground">{m.why.map((w) => <li key={w}>{w}</li>)}</ul>}
            </div>
          );
        })}
      </div>
      {rows.length > 3 && <button type="button" onClick={() => setAll(!all)} className="mt-1 text-[12px] font-bold text-primary">{all ? "Show fewer" : `Show all ${rows.length}`}</button>}
      {((e.entered?.length ?? 0) > 0 || (e.dropped?.length ?? 0) > 0) && (
        <p className="mt-2 border-t border-border/70 pt-2 text-[12px] leading-snug text-muted-foreground">
          {e.entered?.length ? <><span className="font-bold text-foreground">New to the mock:</span> {e.entered.slice(0, 5).map((x) => `${x.name} (${x.pos}, pick ${x.to})`).join(", ")}. </> : null}
          {e.dropped?.length ? <><span className="font-bold text-foreground">Out:</span> {e.dropped.slice(0, 5).map((x) => `${x.name} (${x.pos}, was ${x.from})`).join(", ")}.</> : null}
        </p>
      )}
    </section>
  );
}

/** Dynasty: the class as rookie picks in this league's format, with who moved in rookie order and why. */
function FantasyRead({ e, superflex, teams }: { e: MockEdition; superflex: boolean; teams: number }) {
  const d = useMemo(() => rookieDigest(e, superflex, teams), [e, superflex, teams]);
  const [open, setOpen] = useState(false);
  const movers = [...d.up, ...d.down];
  return (
    <section className="dn-desk p-3">
      <p className="dn-stencil text-muted-foreground">For your rookie draft · {superflex ? "superflex" : "1QB"} · {Math.max(2, teams)} teams</p>
      <div className="mt-2 grid grid-cols-3 gap-1.5">
        {d.top.map((r) => (
          <div key={r.id} className="min-w-0 rounded-lg border border-border bg-surface px-2 py-1.5">
            <p className="font-mono text-[11px] font-bold text-primary">{r.slot}</p>
            <p className="truncate text-[12px] font-bold">{r.name}</p>
            <p className="truncate text-[10px] text-muted-foreground">{r.pos} · {r.team} #{r.overall}</p>
          </div>
        ))}
      </div>
      <Bullets lines={d.lines.slice(1)} className="mt-2.5 text-[12px]" />
      {movers.length > 0 && (
        <>
          <button type="button" onClick={() => setOpen(!open)} className="mt-2 flex items-center gap-1 text-[12px] font-bold text-primary">Rookie order movers ({movers.length}) <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} /></button>
          {open && (
            <div className="mt-1 divide-y divide-border/70">
              {movers.map((m) => (
                <div key={m.id} className="py-2">
                  <div className="flex items-center gap-2">
                    {m.spots > 0 ? <ArrowUp className="h-4 w-4 shrink-0 text-success" /> : <ArrowDown className="h-4 w-4 shrink-0 text-destructive" />}
                    <span className="min-w-0 flex-1 truncate text-[13px] font-bold">{m.name} <span className="font-normal text-muted-foreground">{m.pos}</span></span>
                    <span className="shrink-0 font-mono text-[12px] text-muted-foreground">{rookieSlotLabel((superflex ? m.fromSf : m.from) - 1, Math.max(2, teams))} → <span className="font-bold text-foreground">{rookieSlotLabel((superflex ? m.toSf : m.to) - 1, Math.max(2, teams))}</span></span>
                  </div>
                  <ul className="mt-0.5 space-y-0.5 pl-6 text-[12px] leading-snug text-muted-foreground">{m.why.map((w) => <li key={w}>{w}</li>)}</ul>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}

/** The league's rookie mock in short: the digest lines and which picks changed player this week. */
function LeagueBreakdown({ data }: { data: LeagueRookieMock }) {
  const changes = data.changes ?? [];
  if (!data.digest?.length && !changes.length) return null;
  return (
    <section className="dn-stage p-4" data-live="false">
      <p className="dn-stencil text-primary">Your league this week</p>
      <Bullets lines={data.digest ?? []} className="mt-2" />
      {changes.length > 0 && (
        <div className="mt-3 border-t border-border/70 pt-2">
          <p className="dn-stencil mb-1 text-muted-foreground">Picks that changed{data.since ? ` since ${editionLabel(data.since)}` : ""}</p>
          {changes.slice(0, 8).map((c) => (
            <p key={c.label} className={cn("flex items-baseline gap-2 py-1 text-[12px] leading-snug", c.mine && "font-semibold")}>
              <span className="w-9 shrink-0 font-mono font-bold text-primary">{c.label}</span>
              <span className="min-w-0 flex-1">
                <span className="text-foreground">{c.now.name} ({c.now.pos})</span>
                <span className="text-muted-foreground"> replaces {c.was.name} ({c.was.pos}), who {c.wasNow ? `goes ${c.wasNow} now` : "falls out of the first two rounds"}. {c.mine ? "Your pick." : c.teamName}</span>
              </span>
            </p>
          ))}
        </div>
      )}
    </section>
  );
}

const VALUE_TONE: Record<ValueTag, string> = {
  Steal: "border-success/60 bg-success/15 text-success",
  Value: "border-primary/60 bg-primary/15 text-primary",
  Fair: "border-border text-muted-foreground",
  Reach: "border-destructive/60 bg-destructive/15 text-destructive",
};
function ValueChip({ overall, rank }: { overall: number; rank: number }) {
  const v = pickValue(overall, rank);
  return <span className={cn("shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide", VALUE_TONE[v.tag])}>{v.tag}</span>;
}

function MockRow({ p, open, onToggle, mySet, pub }: { p: MockEditionPick; open: boolean; onToggle: () => void; mySet: Set<string>; pub: boolean }) {
  const touchesMe = p.read.affected.some((a) => mySet.has(a.id));
  const v = pickValue(p.overall, p.prospect.rank);
  return (
    <div className={cn("border-b border-border/70 last:border-b-0", touchesMe && "bg-primary/10")}>
      <button type="button" onClick={onToggle} className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left">
        <span className="dn-num w-8 shrink-0 text-center text-2xl text-primary">{p.overall}</span>
        {p.team.logo ? <img decoding="async" src={p.team.logo} alt="" loading="lazy" className="h-7 w-7 shrink-0 object-contain" /> : <span className="w-7 shrink-0 text-center text-[10px] font-bold text-muted-foreground">{p.team.code}</span>}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold">{p.prospect.name} <span className="font-normal text-muted-foreground">{p.prospect.pos}</span></span>
          <span className="block truncate text-[11px] text-muted-foreground">{p.team.name} · {p.prospect.school}{touchesMe ? " · touches your roster" : ""}</span>
        </span>
        {pub ? <ValueChip overall={p.overall} rank={p.prospect.rank} /> : p.read.relevant && <LandingTag grade={p.read.grade} />}
        <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="space-y-2 px-3 pb-3">
          <p className="text-[12px] text-muted-foreground">
            {p.reason} No. {p.prospect.rank} on the board, taken at {p.overall}
            {v.diff === 0 ? ": right on his rank." : v.diff > 0 ? `: ${v.diff} ${v.diff === 1 ? "spot" : "spots"} later than his rank.` : `: ${-v.diff} ${v.diff === -1 ? "spot" : "spots"} earlier than his rank.`}
            {p.need ? " Fills a need." : ""}
          </p>
          {(!pub || p.read.relevant) && (
            <div className={pub ? "rounded-xl border border-border bg-background/50 p-3" : ""}>
              {pub && <p className="dn-stencil mb-1.5 text-muted-foreground">For fantasy</p>}
              <ReadBlock read={p.read} mark={(id) => (mySet.has(id) ? "Yours" : null)} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------------- Teams (how each team did in the mock) ---------------- */

function HaulsTab({ hub }: { hub: ScoutingHub }) {
  const hauls = useMemo(() => (hub.edition ? teamHauls(hub.edition) : []), [hub.edition]);
  if (!hauls.length) return <Note>Team grades come with the first mock for this class.</Note>;
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {hauls.map((t) => (
        <div key={t.code} className="rounded-2xl border border-border bg-surface p-3">
          <div className="flex items-center gap-2.5">
            {t.logo ? <img decoding="async" src={t.logo} alt="" loading="lazy" className="h-9 w-9 shrink-0 object-contain" /> : null}
            <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold">{t.name}</span><span className="block text-[11px] text-muted-foreground">{t.line}</span></span>
            <GradeBadge grade={t.grade} className="h-9 w-9 text-2xl" />
          </div>
          <div className="mt-2 space-y-1">
            {t.picks.map((p) => (
              <div key={p.overall} className="flex items-center gap-2 text-[12px]">
                <span className="dn-num w-7 shrink-0 text-right text-base text-muted-foreground">{p.overall}</span>
                <span className="min-w-0 flex-1 truncate"><span className="font-semibold">{p.prospect.name}</span> <span className="text-muted-foreground">{p.prospect.pos}{p.need ? " · need" : ""}</span></span>
                <ValueChip overall={p.overall} rank={p.prospect.rank} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------------- The league's own rookie draft, projected ---------------- */

export function RookieMockTab({ leagueId, leagueName, sport }: { leagueId: string; leagueName: string; sport: ScoutSport }) {
  const q = useQuery(leagueRookieMockQuery(leagueId));
  const [open, setOpen] = useState<string | null>(null);
  const data = q.data ?? null;
  if (q.isLoading) return <LoadingLine className="text-sm text-muted-foreground">Lining up your league's picks…</LoadingLine>;
  if (!data) return <Note>{(q.error as Error | null)?.message ?? "Couldn't load the rookie mock."}</Note>;
  if (!data.picks.length) return <Note>{leagueName} has no rookie picks for the next class yet.</Note>;
  const rounds = [...new Set(data.picks.map((p) => p.round))];
  return (
    <div className="space-y-3">
      <div>
        <p className="font-display text-2xl uppercase leading-none">{leagueName} rookie draft{data.nextClass ? ` · ${data.nextClass}` : ""}</p>
        <p className="mt-1 text-[12px] leading-snug text-muted-foreground">
          {data.month ? `Players from the ${editionLabel(data.month)} mock.` : "This class has no mock yet, so picks show without players."}{" "}
          {data.picks.some((p) => !p.final && p.slot != null) ? `Slots marked ~ are projected${data.rule ? ` (${data.rule.toLowerCase()})` : ""} and move with results.` : ""}
        </p>
        {!data.month && <AdminMockFix sport={sport} why={data.why} />}
      </div>
      <LeagueBreakdown data={data} />
      {rounds.map((round) => (
        <section key={round}>
          <p className="dn-stencil mb-1.5 text-muted-foreground">Round {round}</p>
          <div className="dn-desk overflow-hidden">
            {data.picks.filter((p) => p.round === round).map((p) => {
              const r = p.rookie;
              const isOpen = open === p.pickId;
              return (
                <div key={p.pickId} className={cn("border-b border-border/70 last:border-b-0", p.mine && "bg-primary/10")}>
                  <button type="button" onClick={() => setOpen(isOpen ? null : p.pickId)} className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left">
                    <span className="w-11 shrink-0 font-mono text-[13px] font-bold text-primary">{p.slot != null ? `${p.final ? "" : "~"}${p.label}` : p.label}</span>
                    {r ? <Headshot src={r.headshot} name={r.name} className="h-10 w-10 rounded-full object-cover text-sm" /> : null}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold">{r ? r.name : <span className="font-normal text-muted-foreground">No player attached yet</span>}</span>
                      {r && <span className="block truncate text-[11px] text-muted-foreground">{[r.posRank ? `${r.pos}${r.posRank}` : r.pos, r.school, r.nflPick ? `NFL mock #${r.nflPick}${r.nflTeam ? ` · ${r.nflTeam}` : ""}` : ""].filter(Boolean).join(" · ")}</span>}
                      <span className="block truncate text-[11px]">
                        <span className={p.mine ? "font-bold text-primary" : "text-muted-foreground"}>{p.mine ? "Your pick" : p.teamName}</span>
                        {p.traded && <span className="text-muted-foreground"> · from {p.originalTeamName}</span>}
                        {p.fillsNeed && <span className="ml-1.5 rounded-full bg-success/15 px-1.5 py-px text-[9px] font-bold uppercase text-success">Fills a need</span>}
                      </span>
                    </span>
                    <ProspectGradeBadge grade={r?.prospectGrade ?? null} />
                    <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", isOpen && "rotate-180")} />
                  </button>
                  {isOpen && (
                    <div className="space-y-2 px-3 pb-3">
                      {r && (
                        <div className="grid grid-cols-4 gap-1.5 text-center">
                          {[
                            ["Board", r.boardRank ? `#${r.boardRank}` : "n/a"],
                            ["At position", r.posRank ? `${r.pos}${r.posRank}` : r.pos],
                            ["NFL mock", r.nflPick ? `#${r.nflPick}` : "Unmocked"],
                            ["Size", r.size || "n/a"],
                          ].map(([k, v]) => (
                            <div key={k} className="rounded-lg border border-border bg-surface px-1 py-1.5">
                              <p className="text-[9px] font-bold uppercase text-muted-foreground">{k}</p>
                              <p className="truncate text-[12px] font-bold">{v}</p>
                            </div>
                          ))}
                        </div>
                      )}
                      {r?.prospectGrade && <p className="text-[11px] text-muted-foreground"><span className="font-bold text-foreground">Prospect grade {r.prospectGrade}:</span> the player himself as a rookie pick, from his board rank, projected draft slot and position. Where he lands barely moves it.</p>}
                      {r?.landing && <p className="rounded-lg border border-border bg-surface p-2 text-[12px] leading-snug"><LandingTag grade={r.grade} className="mr-1.5 align-middle" /><span className="font-bold">{r.nflTeam ? `With ${r.nflTeam}: ` : "Landing spot: "}</span>{r.landing}</p>}
                      <p className="text-[11px] text-muted-foreground">
                        <span className="font-bold text-foreground">{p.mine ? "Your" : `${p.teamName}'s`} thin spots:</span> {p.needs.length ? p.needs.join(", ") : "none stand out"}
                        {p.record ? <> · <span className="font-bold text-foreground">{p.traded ? `${p.originalTeamName} is` : "Record"}</span> {p.record}</> : null}
                      </p>
                      <ul className="space-y-1 text-[12px] leading-snug text-muted-foreground">{p.why.map((w) => <li key={w} className="flex gap-2"><span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-primary" /><span>{w}</span></li>)}</ul>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

/* ---------------- Board ---------------- */

function BoardTab({ hub, mine }: { hub: ScoutingHub; mine: ScoutingLeague | null }) {
  const [pos, setPos] = useState("All");
  const [open, setOpen] = useState<string | null>(null);
  const positions = useMemo(() => ["All", ...new Set(hub.board.map((p) => p.pos).filter(Boolean))], [hub.board]);
  const mockAt = useMemo(() => new Map((hub.edition?.picks ?? []).map((p) => [p.prospect.id, p])), [hub.edition]);
  const rookieAt = useMemo(() => rookieOrder(hub.edition, mine?.superflex ?? false), [hub.edition, mine?.superflex]);
  if (!hub.board.length) return <Note>The prospect board for the {hub.year} class isn't in yet.</Note>;
  const rows = hub.board.filter((p) => pos === "All" || p.pos === pos);
  const teams = Math.max(2, mine?.teams ?? 12);
  return (
    <div className="space-y-2">
      <div className="flex gap-1.5 overflow-x-auto" data-no-pull>
        {positions.map((p) => <button key={p} type="button" onClick={() => setPos(p)} className={cn("h-8 shrink-0 rounded-lg border px-3 text-[12px] font-bold", p === pos ? "border-primary text-primary" : "border-border text-muted-foreground")}>{p}</button>)}
      </div>
      <div className="dn-desk overflow-hidden">
        {rows.map((p) => {
          const m = mockAt.get(p.id);
          const r = rookieAt.get(p.id);
          const fits = Boolean(mine?.needs.includes(p.pos)) && r != null;
          return (
            <div key={p.id} className="border-b border-border/70 last:border-b-0">
              <button type="button" onClick={() => setOpen(open === p.id ? null : p.id)} className="flex w-full items-center gap-2.5 px-3 py-2 text-left">
                <span className="w-8 shrink-0 text-center font-mono text-[13px] font-bold text-primary">{p.rank}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold">{p.name} <span className="font-normal text-muted-foreground">{p.pos}</span></span>
                  <span className="block truncate text-[11px] text-muted-foreground">{p.school}{m ? ` · mock: ${m.overall} to ${m.team.code}` : ""}{r != null ? ` · rookie ${rookieSlotLabel(r, teams)}` : ""}</span>
                </span>
                {fits && <span className="shrink-0 rounded-md border border-primary/60 px-1.5 py-0.5 text-[10px] font-bold uppercase text-primary">Need</span>}
                {p.grade != null && <span className="shrink-0 font-mono text-[12px] text-muted-foreground">{p.grade}</span>}
                <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", open === p.id && "rotate-180")} />
              </button>
              {open === p.id && <ProspectCard sport={hub.sport} p={p} mock={m ?? null} rookieIndex={r ?? null} teams={teams} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Prospect id → index in rookie-draft order for this league's format. */
function rookieOrder(e: MockEdition | null, superflex: boolean) {
  const rows: MockRookie[] = [...(e?.rookies ?? [])].sort((a, b) => (superflex ? b.scoreSf - a.scoreSf : b.score - a.score));
  return new Map(rows.map((r, i) => [r.id, i]));
}

function ProspectCard({ sport, p, mock, rookieIndex, teams }: { sport: ScoutSport; p: ScoutProspect; mock: MockEditionPick | null; rookieIndex: number | null; teams: number }) {
  const canLoad = Boolean(p.athleteId && COLLEGE_SPORT[sport]);
  const q = useQuery({ ...prospectProfileQuery(sport, p.athleteId ?? ""), enabled: canLoad });
  const prof = q.data ?? null;
  const facts = [p.size || [prof?.height, prof?.weight].filter(Boolean).join(" · "), prof?.classYear, prof?.age ? `Age ${prof.age}` : "", p.grade != null ? `Scouting grade ${p.grade}` : ""].filter(Boolean);
  return (
    <div className="space-y-3 px-3 pb-3">
      <div className="flex items-center gap-3">
        <Headshot src={p.headshot ?? (prof?.headshot || null)} name={p.name} className="h-14 w-14 text-lg" />
        <div className="min-w-0 text-[12px] text-muted-foreground">
          <p className="text-foreground"><span className="font-semibold">No. {p.rank}</span> on the board</p>
          {facts.map((f) => <p key={f}>{f}</p>)}
        </div>
      </div>
      {mock ? (
        <div className="rounded-xl border border-border bg-background/50 p-3">
          <p className="dn-stencil mb-1.5 text-muted-foreground">This week's mock · pick {mock.overall} · {mock.team.name}</p>
          <ReadBlock read={mock.read} />
          {rookieIndex != null && <p className="mt-2 text-[12px] text-muted-foreground">Projected rookie pick <span className="font-mono font-bold text-primary">{rookieSlotLabel(rookieIndex, teams)}</span> in a {teams}-team league.</p>}
        </div>
      ) : (
        <p className="text-[12px] text-muted-foreground">Outside this week's mock ({MOCK_ROUNDS[sport]} {MOCK_ROUNDS[sport] === 1 ? "round" : "rounds"}).</p>
      )}
      {canLoad && q.isLoading && <LoadingLine className="text-[12px] text-muted-foreground">Pulling his college numbers…</LoadingLine>}
      {prof?.season && <StatStrip title={prof.season.title} labels={prof.season.labels} rows={[{ key: "s", lead: "", values: prof.season.values }]} />}
      {prof?.career && prof.career.rows.length > 0 && <StatStrip title={prof.career.title} labels={prof.career.labels} rows={prof.career.rows.map((r) => ({ key: `${r.season}${r.team}`, lead: `${r.season} ${r.team}`.trim(), values: r.values }))} />}
      {!canLoad && COLLEGE_SPORT[sport] && <p className="text-[11px] text-muted-foreground">College numbers show here once the board lists his player page.</p>}
    </div>
  );
}

function StatStrip({ title, labels, rows }: { title: string; labels: string[]; rows: { key: string; lead: string; values: string[] }[] }) {
  return (
    <div>
      <p className="dn-stencil mb-1 text-muted-foreground">{title}</p>
      <div className="overflow-x-auto rounded-xl border border-border bg-background/50" data-no-pull>
        <table className="w-full text-[11px]">
          <thead>
            <tr className="text-muted-foreground">
              {rows.some((r) => r.lead) && <th className="px-2 py-1.5 text-left font-semibold">Season</th>}
              {labels.map((l, i) => <th key={`${l}${i}`} className="whitespace-nowrap px-2 py-1.5 text-right font-semibold">{l}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-t border-border/60">
                {rows.some((x) => x.lead) && <td className="whitespace-nowrap px-2 py-1.5 font-semibold">{r.lead}</td>}
                {labels.map((l, i) => <td key={`${l}${i}`} className="whitespace-nowrap px-2 py-1.5 text-right font-mono">{r.values[i] ?? ""}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------------- Class ---------------- */

function ClassTab({ hub }: { hub: ScoutingHub }) {
  const r = hub.edition?.rating ?? null;
  if (!hub.edition) return <Note>The class rating comes with the first mock for this class.</Note>;
  if (!r) return <Note>No rating for this class yet. A fair comparison needs scouting grades for this class and recent ones{hub.sport === "nfl" ? ", or past drafts to compare with" : ""}, and the feed doesn't have them right now. Nothing is guessed in the meantime.</Note>;
  const max = Math.max(r.index, ...r.past.map((p) => p.index), 110);
  return (
    <div className="space-y-3">
      <section className="dn-stage p-4" data-live="false">
        <p className="dn-stencil text-primary">Class of {hub.year}</p>
        <div className="mt-1 flex items-end justify-between gap-3">
          <p className="font-display text-6xl uppercase leading-none">{r.tier}</p>
          <p className="text-right"><span className="dn-num text-4xl text-primary">{r.index}</span><span className="block text-[10px] text-muted-foreground">100 = a normal class</span></p>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">{r.summary}</p>
      </section>
      <section className="dn-desk p-3">
        <p className="dn-stencil mb-2 text-muted-foreground">Against recent classes</p>
        {[{ year: hub.year, index: r.index, now: true }, ...r.past.map((p) => ({ ...p, now: false }))].map((row) => (
          <div key={row.year} className="mb-1.5 flex items-center gap-2 text-[12px]">
            <span className={cn("w-10 shrink-0 font-mono", row.now ? "font-bold text-primary" : "text-muted-foreground")}>{row.year}</span>
            <div className="dn-bar flex-1"><i style={{ width: `${Math.round((row.index / max) * 100)}%`, opacity: row.now ? 1 : 0.45 }} /></div>
            <span className="w-8 shrink-0 text-right font-mono">{row.index}</span>
          </div>
        ))}
        <p className="mt-2 text-[11px] text-muted-foreground">
          {r.basis === "grades" ? "Based on the average scouting grade of the top ten players, this class against each past class before its draft." : "Based on fantasy draft capital: how early the top twelve quarterbacks, backs, receivers and tight ends go. This class uses the current mock; past classes use the real draft."}
        </p>
      </section>
      {r.positions.length > 0 && (
        <section className="dn-desk p-3">
          <p className="dn-stencil mb-2 text-muted-foreground">Fantasy positions in the first two rounds</p>
          <div className="grid grid-cols-4 gap-2 text-center">
            {r.positions.map((p) => (
              <div key={p.pos} className="rounded-xl border border-border bg-background/50 py-2">
                <p className="text-[11px] font-bold text-muted-foreground">{p.pos}</p>
                <p className={cn("dn-num text-3xl", p.count > p.usual ? "text-success" : p.count < p.usual - 0.5 ? "text-destructive" : "text-foreground")}>{p.count}</p>
                <p className="text-[10px] text-muted-foreground">usual {p.usual}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/* ---------------- My team ---------------- */

function TeamTab({ hub, mine }: { hub: ScoutingHub; mine: ScoutingLeague }) {
  const e = hub.edition;
  const sameClass = Boolean(e && mine.nextClass === e.year);
  const order = useMemo(() => [...(e?.rookies ?? [])].sort((a, b) => (mine.superflex ? b.scoreSf - a.scoreSf : b.score - a.score)), [e, mine.superflex]);
  const mySet = useMemo(() => new Set(mine.mine), [mine.mine]);
  const impact = useMemo(() => (e?.picks ?? []).flatMap((p) => p.read.affected.filter((a) => mySet.has(a.id)).map((a) => ({ a, p }))), [e, mySet]);
  const teams = Math.max(2, mine.teams);
  if (!mine.myTeamId) return <Note>You don't have a team in {mine.leagueName}.</Note>;
  return (
    <div className="space-y-3">
      {mine.tank && (
        <section className="dn-stage p-4" data-live="false">
          <div className="flex items-center justify-between gap-2">
            <p className="dn-stencil text-primary">What this class means for you</p>
            <span className="flex items-center gap-1 text-[11px] text-muted-foreground"><Flame className="h-3.5 w-3.5 text-warning" /> {mine.tank.heat}</span>
          </div>
          <p className="mt-1 font-display text-4xl uppercase leading-none">{mine.tank.verdict}</p>
          <div className="dn-bar mt-2"><i style={{ width: `${mine.tank.heat}%` }} /></div>
          <p className="mt-1 text-[10px] text-muted-foreground">How much a worse finish helps your team this year, 0 to 100.</p>
          <ul className="mt-2 space-y-1 text-[13px] leading-snug text-muted-foreground">{mine.tank.lines.map((l) => <li key={l}>{l}</li>)}</ul>
          {!sameClass && e && <p className="mt-2 text-[11px] text-warning">Your league drafts the {mine.nextClass} class next; this mock is the {e.year} class, so the class rating isn't applied.</p>}
        </section>
      )}

      <section>
        <p className="dn-stencil mb-1.5 text-muted-foreground">Your rookie picks{mine.nextClass ? ` · ${mine.nextClass}` : ""}</p>
        {mine.picks.length === 0 ? <Note>You don't hold a rookie pick for the next class.</Note> : (
          <div className="dn-desk overflow-hidden">
            {mine.picks.map((pk) => {
              const idx = pk.slot != null ? (pk.round - 1) * teams + pk.slot - 1 : null;
              const range = sameClass && idx != null ? order.slice(Math.max(0, idx - 1), idx + 2) : [];
              return (
                <div key={pk.id} className="flex items-start gap-3 border-b border-border/70 px-3 py-2.5 last:border-b-0">
                  <span className="dn-num w-14 shrink-0 text-3xl text-primary">{pk.slot != null ? `${pk.round}.${String(pk.slot).padStart(2, "0")}` : `R${pk.round}`}</span>
                  <span className="min-w-0 flex-1 text-[12px]">
                    {range.length > 0 ? range.map((r) => (
                      <span key={r.id} className="flex items-center gap-1.5 truncate">
                        <span className="rounded border border-border px-1 text-[10px] font-bold text-muted-foreground">{r.pos}</span>
                        <span className="min-w-0 flex-1 truncate font-semibold">{r.name}</span>
                        {mine.needs.includes(r.pos) && <span className="shrink-0 text-[10px] font-bold uppercase text-primary">need</span>}
                        <LandingTag grade={r.grade} />
                      </span>
                    )) : <span className="text-muted-foreground">{pk.slot == null ? "Slot not set yet." : sameClass ? "Past the players in this week's mock." : "Lines up once this class's mock is out."}</span>}
                    {!pk.own && <span className="block text-[10px] text-muted-foreground">Acquired in a trade</span>}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {hub.sport === "nfl" && (
        <section className="dn-desk p-3">
          <p className="dn-stencil mb-1.5 text-muted-foreground">Where your roster is thin</p>
          {mine.needs.length ? (
            <p className="text-sm">{mine.needs.map((n) => <span key={n} className="mr-1.5 rounded-md border border-primary/60 bg-primary/10 px-2 py-0.5 text-[12px] font-bold text-primary">{n}</span>)}</p>
          ) : <p className="text-sm text-muted-foreground">No thin spots by dynasty value. Draft the best player.</p>}
          {mine.needs.length > 0 && sameClass && (
            <p className="mt-2 text-[12px] text-muted-foreground">Best fits in this mock: {order.filter((r) => mine.needs.includes(r.pos)).slice(0, 4).map((r) => `${r.name} (${r.pos}, rookie ${rookieSlotLabel(order.indexOf(r), teams)})`).join(", ") || "none in range"}.</p>
          )}
        </section>
      )}

      <section>
        <p className="dn-stencil mb-1.5 text-muted-foreground">Your players this mock touches</p>
        {impact.length === 0 ? <Note>No pick in this week's mock changes the outlook for a player on your roster.</Note> : (
          <div className="dn-desk overflow-hidden">
            {impact.map(({ a, p }) => (
              <div key={`${p.overall}${a.id}`} className="flex items-start gap-2.5 border-b border-border/70 px-3 py-2.5 last:border-b-0">
                {a.dir === "up" ? <ArrowUp className="mt-0.5 h-4 w-4 shrink-0 text-success" /> : a.dir === "down" ? <ArrowDown className="mt-0.5 h-4 w-4 shrink-0 text-destructive" /> : <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 -rotate-90 text-muted-foreground" />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold">{a.name} <span className="font-normal text-muted-foreground">{a.pos}</span></span>
                  <span className="block text-[12px] text-muted-foreground">{a.note} if {p.team.name} take {p.prospect.name} ({p.prospect.pos}) at {p.overall}.</span>
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
