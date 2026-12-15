import { DynastyRankingsTab, DynastyReportCard, ProjectedRookieOrder } from "@/components/dynasty/dynasty-rankings";
import { storedActiveLeagueId } from "@/lib/my-team-cache";
import { PickRace } from "@/components/dynasty/pick-race";
import { DynastyForecastTab } from "@/components/dynasty/dynasty-forecast";
import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { CapPanel } from "@/components/dynasty/cap-panel";
import { TeamValueChart } from "@/components/dynasty/team-value-chart";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowRight, ChevronDown, ChevronLeft, Crown, Dice5, ListOrdered, Plus, RefreshCw, Sparkles, Sprout, Ticket, TrendingUp, Undo2, UserSquare2, Users, Wallet } from "lucide-react";
import { ShortcutChips } from "@/components/league/league-pulse";

import { PageHeader } from "@/components/league/page-header";
import { LeagueSnapshotButton } from "@/components/league/league-snapshot";
import { DynastyGuideButton } from "@/components/league/dynasty-guide";
import { ExpansionPanel } from "@/components/league/expansion-panel";
import { Button } from "@/components/ui/button";
import { useActiveLeague } from "@/lib/active-league";
import { dailyDynastyOverviewQuery, dailyRookieBoardQuery, dynastyOverviewQuery, rookieScoutingQuery } from "@/lib/dynasty-queries";
import { isDailySport, FANTASY_SPORTS, type DailySport } from "@/lib/fantasy-sports";
import { startHoopsRookieDraftFn } from "@/lib/hoops.functions";
import { saveDailyManualOrder } from "@/lib/dynasty.functions";
import { leagueBundleQuery, myLeaguesQuery } from "@/lib/engine-queries";
import {
  advanceDynastyStage,
  buildPickAssets,
  runRookieOrder,
    syncDynastyValues,
  syncRookieClass,
  toggleTaxiSpot,
} from "@/lib/dynasty.functions";
import { askConfirm } from "@/components/confirm-host";
import { inviteLink } from "@/lib/app-links";
import {
  ORDER_RULE_LABELS,
  STAGE_HINTS,
  STAGE_LABELS,
  STAGE_NEXT,
  STAGE_ORDER,
  WINDOW_LABELS,
  WINDOW_TONES,
  pickLabel,
  type OffseasonStage,
  type Window,
} from "@/lib/dynasty";
import { LoadingLine } from "@/components/loading";

export const Route = createFileRoute("/_league/dynasty")({
  // Dynasty HQ's two reads start when the link is touched. The sport comes from the league list
  // already in memory, so a basketball league never asks for the football overview.
  loader: ({ context }) => {
    // A preload only warms data; it must never be able to break the screen (Dec 14, 2026).
    try {
      if (typeof window === "undefined") return;
      const leagueId = storedActiveLeagueId();
      if (!leagueId) return;
      const qc = context.queryClient;
      void qc.prefetchQuery(leagueBundleQuery(leagueId));
      // The league list is stored as { leagues: [...] }. Read it defensively: this preload must never break the screen.
      const stored = qc.getQueryData(myLeaguesQuery.queryKey) as { leagues?: Array<{ id: string; sport?: string | null }> } | undefined;
      const sport = Array.isArray(stored?.leagues) ? stored.leagues.find((l) => l.id === leagueId)?.sport : undefined;
      if (!sport) return;
      if (isDailySport(sport)) void qc.prefetchQuery(dailyDynastyOverviewQuery(leagueId));
      else void qc.prefetchQuery(dynastyOverviewQuery(leagueId));
    } catch {
      /* the screen loads its own data as usual */
    }
  },
  head: () => ({
    meta: [
      { title: "Dynasty HQ — BB Sports" },
      {
        name: "description",
        content: "Rookie picks, team windows, taxi squads and the offseason calendar for your dynasty league.",
      },
      { property: "og:title", content: "Dynasty HQ — BB Sports" },
      { property: "og:description", content: "Run a dynasty league properly: picks, windows and the offseason." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DynastyPage,
});

const TABS = ["Rankings", "Outlook", "Teams", "Picks", "Rookies", "My squad", "Cap", "Expansion"] as const;
type Tab = (typeof TABS)[number];
/** The rooms of Dynasty HQ, in the order their tiles show. */
const HQ_ROOMS: { tab: Tab; icon: typeof Crown; hint: string }[] = [
  { tab: "Rankings", icon: ListOrdered, hint: "Who's strongest now and who's built for later" },
  { tab: "Outlook", icon: TrendingUp, hint: "Where every team is headed over five years" },
  { tab: "Teams", icon: Users, hint: "Each team's window, value chart and buy or sell plan" },
  { tab: "Picks", icon: Ticket, hint: "Every pick, valued" },
  { tab: "Rookies", icon: Sprout, hint: "The next class and the draft order" },
  { tab: "My squad", icon: UserSquare2, hint: "Your taxi squad" },
  { tab: "Cap", icon: Wallet, hint: "Contracts, cap room and expiring deals" },
  { tab: "Expansion", icon: Plus, hint: "Add teams to the league" },
];
const TAB_FROM_URL: Record<string, Tab> = { rankings: "Rankings", outlook: "Outlook", teams: "Teams", picks: "Picks", rookies: "Rookies", squad: "My squad", cap: "Cap", expansion: "Expansion" };

function DynastyPage() {
  const { activeLeague } = useActiveLeague();
  return isDailySport(activeLeague?.sport) ? <DailyDynastyPage /> : <FootballDynastyPage />;
}

function FootballDynastyPage() {
  const { activeLeagueId: leagueId, activeLeague, isCommish } = useActiveLeague();
  const overview = useQuery(dynastyOverviewQuery(leagueId));
  const bundle = useQuery(leagueBundleQuery(leagueId));
  const qc = useQueryClient();
  const navigate = useNavigate();
  // null = the HQ home; a tab = that room open on its own with a way back.
  const [tab, setTab] = useState<Tab | null>(null);
  // ?tab= picks the tab (menu links, notifications); follows changes while the screen is open.
  const urlTab = useRouterState({ select: (s) => new URLSearchParams(s.location.searchStr).get("tab") });
  useEffect(() => {
    const t = TAB_FROM_URL[urlTab ?? ""];
    if (t) setTab(t);
  }, [urlTab]);

  const data = overview.data;
  const season = data?.season ?? new Date().getFullYear();
  const teams = bundle.data?.teams ?? [];
  const teamName = (id: string | null) => teams.find((t) => t.id === id)?.name ?? "—";
  const teamAbbr = (id: string | null) => teams.find((t) => t.id === id)?.abbr ?? "—";

  const invalidate = () => void qc.invalidateQueries({ queryKey: ["engine"] });
  const run = <T,>(fn: () => Promise<T>, done: string) =>
    fn()
      .then(() => {
        toast.success(done);
        invalidate();
      })
      .catch((e: Error) => toast.error(e.message));

  const stageMove = useMutation({
    mutationFn: (v: { direction: "next" | "back"; force?: boolean }) => advanceDynastyStage({ data: { leagueId: leagueId!, direction: v.direction, force: v.force ?? false } }),
    onSuccess: (r) => {
      toast.success(`Now: ${STAGE_LABELS[r.stage as OffseasonStage]}`);
      invalidate();
      void qc.invalidateQueries({ queryKey: ["lore"] });
      if (r.stage === "rookie_draft") void navigate({ to: "/draft" });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const goNext = async (from: OffseasonStage, force = false) => {
    const step = STAGE_NEXT[from];
    const ok = await askConfirm({
      title: `${step.label}?`,
      description: force ? `Test league: this skips the check that the season is finished. ${step.confirm}` : step.confirm,
      confirmLabel: step.label,
      ...(step.final ? { destructive: true } : {}),
    });
    if (ok) stageMove.mutate({ direction: "next", force });
  };

  const myPicks = useMemo(
    () => (data?.enabled ? data.picks.filter((p) => p.currentTeamId === data.myTeamId && !p.used) : []),
    [data],
  );

  if (!leagueId) return <LoadingLine className="panel px-6 py-10 text-center text-sm text-muted-foreground">Loading your leagues…</LoadingLine>;

  if (overview.isLoading) {
    return <LoadingLine className="panel px-6 py-10 text-center text-sm text-muted-foreground">Loading dynasty HQ…</LoadingLine>;
  }

  if (!data?.enabled) {
    return (
      <div className="space-y-3">
        <PageHeader title="Dynasty HQ" description="Keep your roster year to year and draft rookies every spring." />
        <div className="panel p-5 text-center text-sm text-muted-foreground">
          <p className="mb-3">{activeLeague?.name ?? "This league"} is set up as a redraft league.</p>
          {isCommish ? (
            <Button size="sm" onClick={() => navigate({ to: "/league-settings" })}>
              Switch it to dynasty
            </Button>
          ) : (
            <p>Ask your commissioner to switch the format to dynasty.</p>
          )}
        </div>
      </div>
    );
  }

  const stage = (data.stage ?? "in_season") as OffseasonStage;
  const nextClass = data.nextClass ?? season;
  const mine = data.profiles.find((t) => t.teamId === data.myTeamId) ?? null;
  const valueRank = mine ? 1 + data.profiles.filter((t) => t.totalValue > mine.totalValue).length : 0;

  return (
    <div className="space-y-3">
      {tab !== null ? (
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setTab(null)} className="flex h-10 items-center gap-1 rounded-xl border border-primary/40 bg-primary/10 pl-2 pr-3 text-[12px] font-bold uppercase tracking-wide text-primary active:bg-primary/20"><ChevronLeft className="h-4 w-4" />Dynasty HQ</button>
          <h1 className="min-w-0 flex-1 truncate font-display text-xl uppercase">{tab}</h1>
          <DynastyGuideButton />
        </div>
      ) : (
        <>
          {/* HQ home (Dec 11, 2026 rework, Cory: "needs to feel more like an hq"): your team's standing up top,
              one gold tile per room, then this week's report and your picks. Commissioner tools are in a drawer. */}
          <section className="overflow-hidden rounded-2xl border border-primary/40 bg-card">
            <div className="bg-primary/5 px-4 pb-3 pt-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">Dynasty HQ · {season}</p>
                  <h1 className="mt-0.5 truncate font-display text-2xl uppercase leading-tight">{mine?.name ?? activeLeague?.name ?? "Your team"}</h1>
                </div>
                <DynastyGuideButton />
              </div>
              {mine && (
                <>
                  <p className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-primary/50 bg-primary/10 px-3 py-1 font-display text-sm uppercase text-primary"><Crown className="h-3.5 w-3.5" fill="currentColor" />{mine.window}</p>
                  {mine.advice && <p className="mt-2 text-[12px] leading-snug text-muted-foreground">{mine.advice}</p>}
                </>
              )}
            </div>
            {mine && (
              <div className="grid grid-cols-3 divide-x divide-border border-t border-border text-center">
                {[
                  { label: "Value rank", value: valueRank ? `${valueRank}${["th", "st", "nd", "rd"][valueRank % 100 >= 11 && valueRank % 100 <= 13 ? 0 : valueRank % 10] ?? "th"}` : "–", sub: `of ${data.profiles.length}` },
                  { label: "Average age", value: mine.avgAge != null ? mine.avgAge.toFixed(1) : "–", sub: `${Math.round(mine.youngValuePct)}% of value is young` },
                  { label: "Picks", value: String(myPicks.length), sub: `${myPicks.filter((p) => p.round === 1).length} first${myPicks.filter((p) => p.round === 1).length === 1 ? "" : "s"}` },
                ].map((c) => (
                  <div key={c.label} className="px-2 py-3">
                    <p className="num font-display text-2xl leading-none">{c.value}</p>
                    <p className="mt-1 text-[9px] font-bold uppercase tracking-wide text-muted-foreground">{c.label}</p>
                    <p className="truncate text-[10px] text-muted-foreground">{c.sub}</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <div className="grid grid-cols-2 gap-2">
            {HQ_ROOMS.filter((r) => r.tab !== "Cap" || data.rules.contractsEnabled).map((r) => (
              <button key={r.tab} type="button" onClick={() => { setTab(r.tab); window.scrollTo({ top: 0 }); }} className="flex min-h-[76px] flex-col justify-between rounded-2xl border border-primary/30 bg-card p-3 text-left active:bg-surface-2">
                <span className="flex items-center gap-2"><r.icon className="h-4 w-4 text-primary" /><span className="font-display text-base uppercase leading-none">{r.tab}</span></span>
                <span className="text-[11px] leading-snug text-muted-foreground">{
                  r.tab === "Picks" ? `${data.picks.filter((p) => !p.used).length} picks on the board, every one valued`
                  : r.tab === "Rookies" ? `The ${nextClass} class and the draft order`
                  : r.tab === "My squad" ? (data.rules.taxiEnabled ? `Taxi squad ${data.taxi.filter((t) => t.teamId === data.myTeamId).length}/${data.rules.taxiSize}` : "Your taxi squad")
                  : r.hint
                }</span>
              </button>
            ))}
          </div>

          <ShortcutChips keys={["pick-race", "roster-value", "dynasty-rankings", "scouting", "draft-desk"]} />

          <DynastyReportCard leagueId={leagueId} />

      {/* My picks */}
      <div className="panel p-4">
        <p className="mb-2 text-[10px] font-bold uppercase text-muted-foreground">Your picks ({myPicks.length})</p>
        {myPicks.length === 0 ? (
          <p className="text-xs text-muted-foreground">You don't own any future picks right now.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {myPicks.map((p) => (
              <span
                key={p.id}
                className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs"
                title={`Worth about ${p.value.toLocaleString()}`}
              >
                <span className="font-semibold">{pickLabel(p)}</span>
                {p.traded && <span className="ml-1 text-muted-foreground">via {teamAbbr(p.originalTeamId)}</span>}
              </span>
            ))}
          </div>
        )}
      </div>

      {data.profiles.some((t) => t.open) && (
        <OpenTeams profiles={data.profiles} picks={data.picks} nextClass={nextClass} pickYears={data.rules.pickYears} inviteCode={data.inviteCode ?? null} leagueName={data.leagueName ?? ""} />
      )}

      {isCommish && data.rules.orderRule === "manual" && (stage === "rollover" || stage === "cut_resign" || stage === "order_set") && (
        <ManualOrder
          teams={teams.map((t) => ({ id: t.id, name: t.name }))}
          start={data.picks.filter((p) => p.season === nextClass && p.round === 1 && p.slot).sort((a, b) => (a.slot ?? 0) - (b.slot ?? 0)).map((p) => p.originalTeamId)}
          onSave={(order) => run(() => runRookieOrder({ data: { leagueId, manualOrder: order } }), "Rookie order saved")}
        />
      )}

      {/* Offseason calendar */}
      <div className="panel space-y-3 p-4">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase text-muted-foreground">Right now · step {STAGE_ORDER.indexOf(stage) + 1} of {STAGE_ORDER.length}</p>
          <p className="font-display text-lg uppercase">{STAGE_LABELS[stage]}</p>
          <p className="text-xs text-muted-foreground">{STAGE_HINTS[stage]}</p>
        </div>
        <ol className="flex gap-1">
          {STAGE_ORDER.map((st, i) => (
            <li key={st} title={STAGE_LABELS[st]} className={`h-1.5 flex-1 rounded-full ${i <= STAGE_ORDER.indexOf(stage) ? "bg-primary" : "bg-surface-2"}`} />
          ))}
        </ol>

        {isCommish && (
          <details className="group border-t border-border pt-3" open={stage !== "in_season"}>
            <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between text-[11px] font-bold uppercase tracking-wide text-muted-foreground [&::-webkit-details-marker]:hidden">Commissioner tools<ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" /></summary>
            <div className="mt-2 space-y-2">
            <div className="flex flex-wrap gap-1.5">
              <Button size="sm" onClick={() => void goNext(stage)} disabled={stageMove.isPending}>
                {stageMove.isPending ? "Working…" : STAGE_NEXT[stage].label} <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </Button>
              {(stage === "cut_resign" || stage === "order_set") && (
                <Button size="sm" variant="outline" onClick={() => stageMove.mutate({ direction: "back" })} disabled={stageMove.isPending}>
                  <Undo2 className="mr-1.5 h-3.5 w-3.5" /> Back a step
                </Button>
              )}
              {stage === "in_season" && data.isTest && (
                <Button size="sm" variant="outline" onClick={() => void goNext(stage, true)} disabled={stageMove.isPending}>
                  Rehearse the offseason (test league)
                </Button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {stage !== "rookie_draft" && (
                <Button size="sm" variant="outline" onClick={() => run(() => runRookieOrder({ data: { leagueId } }), stage === "in_season" || stage === "preseason" ? "Projected order updated from today's standings" : "Rookie order set")}>
                  <Dice5 className="mr-1.5 h-3.5 w-3.5" /> {stage === "in_season" || stage === "preseason" ? "Project the rookie order" : "Set order"}
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={() => run(() => buildPickAssets({ data: { leagueId } }), "Pick board topped up")}>
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Top up picks
              </Button>
              <Button size="sm" variant="outline" onClick={() => run(() => syncRookieClass({ data: { leagueId, season: nextClass } }).then((r) => { if (!r.saved) throw new Error(`The ${nextClass} rookie class isn't in the player feed yet — it shows up after the NFL draft.`); }), "Rookie class refreshed")}>
                Refresh rookies
              </Button>
              <Button size="sm" variant="outline" onClick={() => run(() => syncDynastyValues({ data: { leagueId } }), "Values refreshed")}>
                Refresh values
              </Button>
              {stage === "rookie_draft" && (
                <Button size="sm" onClick={() => navigate({ to: "/draft" })}>
                  <Sparkles className="mr-1.5 h-3.5 w-3.5" /> Go to the rookie draft
                </Button>
              )}
            </div>
            </div>
          </details>
        )}
      </div>

          <SnapshotRow leagueId={leagueId} />
        </>
      )}

      {tab === "Rankings" && <DynastyRankingsTab leagueId={leagueId} />}
      {tab === "Outlook" && <DynastyForecastTab leagueId={leagueId} />}
      {tab === "Teams" && <TeamValueChart leagueId={leagueId} myTeamId={data.myTeamId} />}
      {tab === "Teams" && <TeamsTab profiles={data.profiles} myTeamId={data.myTeamId} />}
      {tab === "Picks" && <PicksTab picks={data.picks} teamName={teamName} teamAbbr={teamAbbr} season={nextClass} notes={data.pickNotes} />}
      {tab === "Rookies" && (
        <div className="space-y-3">
          <PickRace leagueId={leagueId} myTeamId={data.myTeamId} />
          <ProjectedRookieOrder picks={data.picks} season={nextClass} teamName={teamName} teamAbbr={teamAbbr} myTeamId={data.myTeamId} teamCount={Math.max(2, teams.length)} />
          <RookiesTab leagueId={leagueId} season={nextClass} teamName={teamName} myTeamId={data.myTeamId} />
        </div>
      )}
      {tab === "Cap" && <CapPanel leagueId={leagueId} isCommish={isCommish} />}
      {tab === "Expansion" && <ExpansionPanel leagueId={leagueId} isCommish={isCommish} />}
      {tab === "My squad" && (
        <MySquadTab
          leagueId={leagueId}
          myTeamId={data.myTeamId}
          taxi={data.taxi}
          contracts={data.contracts}
          rules={data.rules}
          onDone={invalidate}
        />
      )}
    </div>
  );
}

/**
 * Teams without a manager: a summary someone could take over, and a ready
 * recruiting post with the league's invite link (they claim the team after joining).
 */
function OpenTeams({ profiles, picks, nextClass, pickYears, inviteCode, leagueName }: {
  profiles: { teamId: string; name: string; totalValue: number; avgAge: number | null; window: string; open?: boolean }[];
  picks: { currentTeamId: string; round: number; season: number; used: boolean }[];
  nextClass: number;
  pickYears: number;
  inviteCode: string | null;
  leagueName: string;
}) {
  const ranked = [...profiles].sort((a, b) => b.totalValue - a.totalValue);
  const open = ranked.filter((t) => t.open);
  const post = (t: (typeof open)[number]) => {
    const firsts = picks.filter((p) => p.currentTeamId === t.teamId && !p.used && p.round === 1).length;
    const lines = [
      `Open team in ${leagueName || "our dynasty league"} (dynasty, runs on BB Sports): ${t.name}.`,
      `Team value #${ranked.indexOf(t) + 1} of ${ranked.length} · ${firsts} first-round pick${firsts === 1 ? "" : "s"} in the next ${pickYears} drafts (from ${nextClass}) · ${WINDOW_LABELS[t.window as Window]}${t.avgAge ? ` · average age ${t.avgAge}` : ""}.`,
      inviteCode ? `Join and claim the team: ${inviteLink(inviteCode)}` : "",
    ];
    return lines.filter(Boolean).join("\n");
  };
  const copy = async (t: (typeof open)[number]) => {
    try {
      await navigator.clipboard.writeText(post(t));
      toast.success("Recruiting post copied");
    } catch {
      toast.error("Couldn't copy — long-press to select it instead.");
    }
  };
  return (
    <div className="panel space-y-2 p-4">
      <p className="text-[10px] font-bold uppercase text-muted-foreground">Teams looking for a manager</p>
      {open.map((t) => (
        <div key={t.teamId} className="rounded-lg border border-border p-2.5 text-xs">
          <div className="flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate font-semibold">{t.name}</span>
            <span className={`text-[11px] font-bold uppercase ${WINDOW_TONES[t.window as Window]}`}>{WINDOW_LABELS[t.window as Window]}</span>
          </div>
          <p className="mt-1 whitespace-pre-line text-[11px] text-muted-foreground">{post(t)}</p>
          <Button size="sm" variant="outline" className="mt-2 h-7 text-[11px]" onClick={() => void copy(t)}>Copy recruiting post</Button>
        </div>
      ))}
    </div>
  );
}

/** Commissioner-set rookie order: arrange the teams first pick to last, then save. */
function ManualOrder({ teams, start, onSave }: { teams: { id: string; name: string }[]; start: string[]; onSave: (order: string[]) => void }) {
  const initial = [...start.filter((id) => teams.some((t) => t.id === id)), ...teams.map((t) => t.id).filter((id) => !start.includes(id))];
  const [order, setOrder] = useState<string[]>(initial);
  useEffect(() => setOrder(initial), [teams.length, start.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= order.length) return;
    const next = [...order];
    [next[i], next[j]] = [next[j]!, next[i]!];
    setOrder(next);
  };
  return (
    <div className="panel space-y-2 p-4">
      <p className="text-[10px] font-bold uppercase text-muted-foreground">Rookie draft order · you set it</p>
      <ol className="divide-y divide-border overflow-hidden rounded-lg border border-border">
        {order.map((id, i) => (
          <li key={id} className="flex items-center gap-2 px-3 py-2 text-sm">
            <span className="num w-5 text-xs font-bold text-muted-foreground">{i + 1}</span>
            <span className="min-w-0 flex-1 truncate font-semibold">{teams.find((t) => t.id === id)?.name ?? "Team"}</span>
            <Button size="sm" variant="outline" className="h-7 px-2" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>↑</Button>
            <Button size="sm" variant="outline" className="h-7 px-2" aria-label="Move down" disabled={i === order.length - 1} onClick={() => move(i, 1)}>↓</Button>
          </li>
        ))}
      </ol>
      <Button size="sm" onClick={() => onSave(order)}>Save this order</Button>
    </div>
  );
}

/* ---------------- Tabs ---------------- */

function TeamsTab({
  profiles,
  myTeamId,
}: {
  profiles: { teamId: string; name: string; abbr: string; playerValue: number; pickValue: number; totalValue: number; avgAge: number | null; window: string; windowScore: number; firsts: number; pickCount: number; advice?: string; sell?: { id: string; name: string; position: string; age: number | null }[]; buy?: { id: string; name: string; position: string; age: number | null; teamId: string }[] }[];
  myTeamId: string | null;
}) {
  const top = Math.max(1, ...profiles.map((p) => p.totalValue));
  const abbrOf = (id: string) => profiles.find((p) => p.teamId === id)?.abbr ?? "";
  const who = (p: { name: string; position: string; age: number | null }) => `${p.name} (${p.position}${p.age ? `, ${p.age}` : ""})`;
  return (
    <div className="panel divide-y divide-border overflow-hidden">
      {profiles.map((t, i) => (
        <div key={t.teamId} className={`p-3 ${t.teamId === myTeamId ? "bg-primary/5" : ""}`}>
          <div className="flex items-center gap-2">
            <span className="num w-5 text-xs text-muted-foreground">{i + 1}</span>
            <span className="min-w-0 flex-1 truncate text-sm font-semibold">{t.name}</span>
            <span className={`text-[11px] font-bold uppercase ${WINDOW_TONES[t.window as Window]}`}>
              {WINDOW_LABELS[t.window as Window]}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-primary" style={{ width: `${(t.totalValue / top) * 100}%` }} />
          </div>
          <div className="mt-1.5 flex flex-wrap gap-x-3 text-[11px] text-muted-foreground">
            <span>Roster {t.playerValue.toLocaleString()}</span>
            <span>Picks {t.pickValue.toLocaleString()}</span>
            <span>{t.pickCount} picks · {t.firsts} firsts</span>
            {t.avgAge !== null && <span>Avg age {t.avgAge}</span>}
          </div>
          {t.teamId === myTeamId && t.advice && (
            <div className="mt-2 rounded-lg border border-border bg-surface-2/50 p-2 text-[11px]">
              <p className="font-semibold">{t.advice}</p>
              {(t.sell ?? []).length > 0 && <p className="mt-1 text-muted-foreground">Sell candidates: {t.sell!.map(who).join(", ")}</p>}
              {(t.buy ?? []).length > 0 && <p className="mt-1 text-muted-foreground">Targets on rebuilding teams: {t.buy!.map((p) => `${who(p)} · ${abbrOf(p.teamId)}`).join(", ")}</p>}
              {!(t.sell ?? []).length && !(t.buy ?? []).length && <p className="mt-1 text-muted-foreground">No obvious moves right now.</p>}
            </div>
          )}
          {t.teamId !== myTeamId && (t.sell ?? []).length > 0 && (
            <p className="mt-1 text-[11px] text-muted-foreground">Likely selling: {t.sell!.map((p) => p.name).join(", ")}</p>
          )}
        </div>
      ))}
      {profiles.length === 0 && <p className="p-5 text-center text-sm text-muted-foreground">No teams yet.</p>}
    </div>
  );
}

function PicksTab({
  picks,
  teamName,
  teamAbbr,
  season,
  notes,
}: {
  picks: { id: string; season: number; round: number; slot: number | null; currentTeamId: string; originalTeamId: string; used: boolean; traded: boolean; value: number; projectedSlot?: number | null }[];
  teamName: (id: string | null) => string;
  teamAbbr: (id: string | null) => string;
  season: number;
  /** How each class's picks are priced, by year (football). */
  notes?: Record<number, string>;
}) {
  const years = [...new Set(picks.map((p) => p.season))].sort();
  const [year, setYear] = useState(season);
  const rows = picks.filter((p) => p.season === year && !p.used);

  return (
    <div className="space-y-2">
      <div className="flex gap-1.5">
        {years.map((y) => (
          <button
            key={y}
            onClick={() => setYear(y)}
            className={`min-h-9 rounded-lg border px-3 text-xs font-semibold ${
              y === year ? "border-primary/60 bg-primary/15 text-primary" : "border-border bg-surface text-muted-foreground"
            }`}
          >
            {y}
          </button>
        ))}
      </div>
      {notes?.[year] && <p className="px-1 text-[12px] leading-snug text-muted-foreground">{notes[year]}</p>}
      <div className="panel divide-y divide-border overflow-hidden">
        {rows.map((p) => (
          <div key={p.id} className="flex items-center gap-2 px-3 py-2 text-xs">
            <span className="num w-20 font-semibold">{pickLabel(p)}{!p.slot && p.projectedSlot ? <span className="block text-[10px] font-normal text-muted-foreground">proj. {p.round}.{String(p.projectedSlot).padStart(2, "0")}</span> : null}</span>
            <span className="min-w-0 flex-1 truncate">{teamName(p.currentTeamId)}</span>
            {p.traded && <span className="text-muted-foreground">from {teamAbbr(p.originalTeamId)}</span>}
            <span className="num w-14 text-right text-muted-foreground">{p.value.toLocaleString()}</span>
          </div>
        ))}
        {rows.length === 0 && <p className="p-5 text-center text-sm text-muted-foreground">No picks left for {year}.</p>}
      </div>
    </div>
  );
}

function RookiesTab({ leagueId, season, teamName, myTeamId }: { leagueId: string; season: number; teamName: (id: string | null) => string; myTeamId: string | null }) {
  const board = useQuery(rookieScoutingQuery(leagueId, season));
  const [pos, setPos] = useState("ALL");
  const [open, setOpen] = useState(false);
  const all = board.data ?? [];
  const rows = all.filter((r) => (pos === "ALL" || r.position === pos) && (open ? !r.ownerTeamId : true));
  const top = Math.max(1, ...all.map((r) => r.market ?? 0));
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {["ALL", "QB", "RB", "WR", "TE"].map((p) => (
          <button key={p} onClick={() => setPos(p)} className={`min-h-8 rounded-lg border px-2.5 text-xs font-semibold ${pos === p ? "border-primary/60 bg-primary/15 text-primary" : "border-border bg-surface text-muted-foreground"}`}>{p}</button>
        ))}
        <button onClick={() => setOpen(!open)} className={`min-h-8 rounded-lg border px-2.5 text-xs font-semibold ${open ? "border-primary/60 bg-primary/15 text-primary" : "border-border bg-surface text-muted-foreground"}`}>Available only</button>
      </div>
      <p className="px-1 text-[11px] text-muted-foreground">{season} class, ranked by the dynasty trade market. The bar is market value; "proj" is projected points per game this season.</p>
      <div className="panel divide-y divide-border overflow-hidden">
        {rows.map((r) => (
          <div key={r.playerId} className="flex items-center gap-2 px-3 py-2 text-xs">
            <span className="num w-6 text-muted-foreground">{r.classRank}</span>
            <span className="h-8 w-8 shrink-0 overflow-hidden rounded-full bg-surface-2">{r.headshot && <img decoding="async" src={r.headshot} alt="" loading="lazy" className="h-full w-full object-cover" />}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{r.name}{r.injury ? <span className="ml-1 text-destructive">{r.injury}</span> : null}</span>
              <span className="block truncate text-[10px] text-muted-foreground">
                {r.posRank} · {r.nflTeam}{r.age ? ` · age ${r.age}` : ""}{r.ppg ? ` · proj ${r.ppg}` : ""} · {r.tier}
              </span>
              {r.market !== null && (
                <span className="mt-1 block h-1 overflow-hidden rounded-full bg-surface-2"><span className="block h-full rounded-full bg-primary" style={{ width: `${(r.market / top) * 100}%` }} /></span>
              )}
            </span>
            <span className={`w-20 truncate text-right text-[10px] ${r.ownerTeamId ? (r.ownerTeamId === myTeamId ? "font-bold text-primary" : "text-muted-foreground") : "font-semibold text-success"}`}>
              {r.ownerTeamId ? (r.ownerTeamId === myTeamId ? "Yours" : teamName(r.ownerTeamId)) : "Available"}
            </span>
          </div>
        ))}
        {all.length === 0 && !board.isLoading && (
          <p className="p-5 text-center text-sm text-muted-foreground">
            The {season} rookie class isn't in the player pool yet. It fills in after the NFL draft in late April.
          </p>
        )}
        {board.isLoading && <p className="p-5 text-center text-sm text-muted-foreground">Loading the class…</p>}
      </div>
    </div>
  );
}

function MySquadTab({
  leagueId,
  myTeamId,
  taxi,
  contracts,
  rules,
  onDone,
  roster,
}: {
  leagueId: string;
  myTeamId: string | null;
  taxi: { id: string; teamId: string; playerId: string; name: string; position: string; nflTeam: string }[];
  contracts: { id: string; teamId: string; playerId: string; name: string; position: string; years: number; salary: number; status: string }[];
  rules: { taxiEnabled: boolean; taxiSize: number; contractsEnabled: boolean; capTotal: number; taxiMaxYears?: number };
  onDone: () => void;
  /** Daily sports: your active roster, so players can be stashed or signed right here. */
  roster?: { playerId: string; name: string; position: string; experience: number | null }[] | undefined;
}) {
  const mine = taxi.filter((t) => t.teamId === myTeamId);
  const [busy, setBusy] = useState<string | null>(null);

  return (
    <div className="space-y-3">
      {rules.taxiEnabled && (
        <div className="panel p-4">
          <p className="mb-2 text-[10px] font-bold uppercase text-muted-foreground">
            Taxi squad ({mine.length}/{rules.taxiSize})
          </p>
          {mine.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Nobody stashed. Add young players from your roster page to keep them off your bench.
            </p>
          ) : (
            <div className="space-y-1.5">
              {mine.map((t) => (
                <div key={t.id} className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs">
                  <span className="w-9 font-bold text-primary">{t.position}</span>
                  <span className="min-w-0 flex-1 truncate">{t.name}</span>
                  <span className="text-muted-foreground">{t.nflTeam}</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      toggleTaxiSpot({ data: { leagueId, teamId: myTeamId!, playerId: t.playerId, on: false } })
                        .then(() => {
                          toast.success("Back on your active roster");
                          onDone();
                        })
                        .catch((e: Error) => toast.error(e.message))
                    }
                  >
                    Promote
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {roster && rules.taxiEnabled && myTeamId && (
        <div className="panel p-4">
          <p className="mb-2 text-[10px] font-bold uppercase text-muted-foreground">Stash a young player</p>
          {(() => {
            const max = rules.taxiMaxYears ?? 1;
            const ok = roster.filter((p) => p.experience !== null && p.experience < max);
            if (!ok.length) return <p className="text-xs text-muted-foreground">Nobody on your roster is in their first {max} season{max === 1 ? "" : "s"}.</p>;
            return (
              <div className="space-y-1.5">
                {ok.map((p) => (
                  <div key={p.playerId} className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs">
                    <span className="w-9 font-bold text-primary">{p.position.split("/")[0]}</span>
                    <span className="min-w-0 flex-1 truncate">{p.name}</span>
                    <span className="text-muted-foreground">{p.experience === 0 ? "Rookie" : `Year ${(p.experience ?? 0) + 1}`}</span>
                    <Button size="sm" variant="outline" disabled={busy === p.playerId || mine.length >= rules.taxiSize} onClick={() => {
                      setBusy(p.playerId);
                      toggleTaxiSpot({ data: { leagueId, teamId: myTeamId, playerId: p.playerId, on: true } })
                        .then(() => { toast.success("Stashed on your taxi squad"); onDone(); })
                        .catch((e: Error) => toast.error(e.message))
                        .finally(() => setBusy(null));
                    }}>Stash</Button>
                  </div>
                ))}
              </div>
            );
          })()}
        </div>
      )}

      {rules.contractsEnabled && !roster && (
        <p className="panel p-4 text-xs text-muted-foreground">Contracts and your cap room are on the Cap tab.</p>
      )}

      {!rules.taxiEnabled && (roster || !rules.contractsEnabled) && (
        <p className="panel p-5 text-center text-sm text-muted-foreground">
          The taxi squad is switched off in this league.
        </p>
      )}
    </div>
  );
}

/* ---------------- Daily sports (basketball, hockey, baseball, college) ---------------- */

const DAILY_TABS = ["Rankings", "Teams", "Picks", "Rookies", "My squad", "Expansion"] as const;
type DailyTab = (typeof DAILY_TABS)[number];
const DAILY_TAB_FROM_URL: Record<string, DailyTab> = { teams: "Teams", picks: "Picks", rookies: "Rookies", rankings: "Rankings", squad: "My squad", expansion: "Expansion" };

/**
 * Dynasty HQ for daily-sport leagues: the same screens as football (team windows
 * with buy/sell plans, every pick with its value and projected slot, the rookie
 * order and class), built from the daily tables. The offseason here is one step:
 * when the season and playoffs are over, the commissioner starts the rookie draft;
 * the season is saved to History and the next one opens with the real season.
 */
function DailyDynastyPage() {
  const { activeLeagueId: leagueId, activeLeague, isCommish } = useActiveLeague();
  const q = useQuery(dailyDynastyOverviewQuery(leagueId));
  const bundle = useQuery(leagueBundleQuery(leagueId));
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [tab, setTab] = useState<DailyTab>("Rankings");
  const urlTab = useRouterState({ select: (s) => new URLSearchParams(s.location.searchStr).get("tab") });
  useEffect(() => {
    const t = DAILY_TAB_FROM_URL[urlTab ?? ""];
    if (t) setTab(t);
  }, [urlTab]);
  const [secs, setSecs] = useState(90);
  const startRookie = useMutation({
    mutationFn: () => startHoopsRookieDraftFn({ data: { leagueId: leagueId!, seconds: secs } }),
    onSuccess: () => { toast.success("Rookie draft is live"); void qc.invalidateQueries({ queryKey: ["engine"] }); void navigate({ to: "/draft" }); },
    onError: (e: Error) => toast.error(e.message),
  });
  const saveOrder = useMutation({
    mutationFn: (order: string[]) => saveDailyManualOrder({ data: { leagueId: leagueId!, order } }),
    onSuccess: () => { toast.success("Rookie order saved"); void qc.invalidateQueries({ queryKey: ["engine", "dynasty-daily"] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  const data = q.data;
  const teams = bundle.data?.teams ?? [];
  const teamName = (id: string | null) => teams.find((t) => t.id === id)?.name ?? "—";
  const teamAbbr = (id: string | null) => teams.find((t) => t.id === id)?.abbr ?? "—";
  const sportLabel = FANTASY_SPORTS[(activeLeague?.sport ?? "nba") as DailySport]?.label ?? "League";
  const myPicks = useMemo(() => (data ? data.picks.filter((p) => p.currentTeamId === data.myTeamId && !p.used) : []), [data]);

  if (!leagueId || q.isLoading) return <LoadingLine className="panel px-6 py-10 text-center text-sm text-muted-foreground">Loading dynasty HQ…</LoadingLine>;
  if (!data) return <div className="panel p-5 text-center text-sm text-muted-foreground">{q.error instanceof Error ? q.error.message : "Couldn't load Dynasty HQ."}</div>;

  const stage = data.stage as OffseasonStage;
  const headline =
    stage === "rookie_draft" ? "Rookie draft is live"
    : stage === "order_set" ? "Season over: rookie draft next"
    : stage === "preseason" ? `${data.season} season starts soon`
    : `${data.season} season in progress`;
  const hint =
    stage === "rookie_draft" ? "Every pick goes to a first-year player. Your picks are in the room."
    : stage === "order_set" ? (isCommish ? "When the new rookies are in the player list (after the real draft), start the rookie draft. The season is saved to History first." : "The commissioner starts the rookie draft once the new rookies are in.")
    : stage === "preseason" ? "Rosters carry over. The new season starts with the real one."
    : `The rookie order below is projected from today's standings. Rookies are locked once the playoffs end, until the rookie draft.`;

  return (
    <div className="space-y-3">
      <PageHeader title="Dynasty HQ" description={`${sportLabel} · ${data.season} season · ${data.picks.filter((p) => !p.used).length} live picks`} action={<DynastyGuideButton />} />
      <SnapshotRow leagueId={leagueId} />

      <div className="panel space-y-2 p-4">
        <p className="text-[10px] font-bold uppercase text-muted-foreground">Right now</p>
        <p className="font-display text-lg uppercase">{headline}</p>
        <p className="text-xs text-muted-foreground">{hint}</p>
        <p className="text-[11px] text-muted-foreground">Rookie order: {ORDER_RULE_LABELS[data.rules.orderRule]}{data.rookieOrderNote ? ` · ${data.rookieOrderNote}` : ""}</p>
        {isCommish && stage === "order_set" && (
          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
            <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
              Clock
              <select value={secs} onChange={(e) => setSecs(Number(e.target.value))} className="h-9 rounded-md border border-border bg-surface px-2 text-xs text-foreground">
                {[30, 60, 90, 120, 180, 300].map((s) => <option key={s} value={s}>{s < 60 ? `${s}s` : `${s / 60} min`}</option>)}
              </select>
            </label>
            <Button size="sm" disabled={startRookie.isPending} onClick={async () => {
              const ok = await askConfirm({ title: "Start the rookie draft?", description: "The season is saved to History, the draft opens in this order, and the next season starts with the real one.", confirmLabel: "Start" });
              if (ok) startRookie.mutate();
            }}>
              <Sparkles className="mr-1.5 h-3.5 w-3.5" /> {startRookie.isPending ? "Starting…" : "Start the rookie draft"}
            </Button>
          </div>
        )}
        {isCommish && stage === "in_season" && data.isTest && (
          <div className="border-t border-border pt-3">
            <Button size="sm" variant="outline" disabled={startRookie.isPending} onClick={() => startRookie.mutate()}>Rehearse the rookie draft (test league)</Button>
          </div>
        )}
        {stage === "rookie_draft" && (
          <Button size="sm" onClick={() => navigate({ to: "/draft" })}><Sparkles className="mr-1.5 h-3.5 w-3.5" /> Go to the rookie draft</Button>
        )}
      </div>

      {isCommish && data.rules.orderRule === "manual" && stage !== "rookie_draft" && (
        <ManualOrder teams={teams.map((t) => ({ id: t.id, name: t.name }))} start={data.rookieOrder} onSave={(order) => saveOrder.mutate(order)} />
      )}

      {data.profiles.some((t) => t.open) && (
        <OpenTeams profiles={data.profiles} picks={data.picks} nextClass={data.nextClass} pickYears={data.rules.pickYears} inviteCode={data.inviteCode ?? null} leagueName={data.leagueName ?? ""} />
      )}

      <div className="panel p-4">
        <p className="mb-2 text-[10px] font-bold uppercase text-muted-foreground">Your picks ({myPicks.length})</p>
        {myPicks.length === 0 ? (
          <p className="text-xs text-muted-foreground">You don't own any future picks right now.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {myPicks.map((p) => (
              <span key={p.id} className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs">
                <span className="font-semibold">{pickLabel(p)}</span>
                {!p.slot && p.projectedSlot ? <span className="ml-1 text-muted-foreground">proj. {p.round}.{String(p.projectedSlot).padStart(2, "0")}</span> : null}
                {p.traded && <span className="ml-1 text-muted-foreground">via {teamAbbr(p.originalTeamId)}</span>}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="flex gap-1.5 overflow-x-auto">
        {DAILY_TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`min-h-9 shrink-0 rounded-lg border px-3 text-xs font-semibold uppercase transition-colors ${tab === t ? "border-primary/60 bg-primary/15 text-primary" : "border-border bg-surface text-muted-foreground"}`}>{t}</button>
        ))}
      </div>

      {tab === "Teams" && (
        <>
          <p className="px-1 text-[11px] text-muted-foreground">Values are on the {sportLabel.toLowerCase()} dynasty board's 0–100 scale. A pick is worth the rookie expected at that slot.</p>
          <TeamsTab profiles={data.profiles} myTeamId={data.myTeamId} />
        </>
      )}
      {tab === "Picks" && <PicksTab picks={data.picks} teamName={teamName} teamAbbr={teamAbbr} season={data.nextClass} />}
      {tab === "Rookies" && (
        <div className="space-y-3">
          <ProjectedRookieOrder picks={data.picks.map((p) => ({ ...p, slot: p.slot, projectedSlot: p.projectedSlot ?? (data.rookieOrder.indexOf(p.originalTeamId) + 1 || null) }))} season={data.nextClass} teamName={teamName} teamAbbr={teamAbbr} myTeamId={data.myTeamId} teamCount={Math.max(2, teams.length)} />
          <DailyRookies leagueId={leagueId} teamName={teamName} myTeamId={data.myTeamId} />
        </div>
      )}
      {tab === "My squad" && (
        <MySquadTab
          leagueId={leagueId}
          myTeamId={data.myTeamId}
          taxi={data.taxi}
          contracts={data.contracts}
          rules={data.rules}
          roster={data.myRoster}
          onDone={() => void qc.invalidateQueries({ queryKey: ["engine", "dynasty-daily"] })}
        />
      )}
      {tab === "Expansion" && <ExpansionPanel leagueId={leagueId} isCommish={isCommish} daily />}
      {tab === "Rankings" && (
        <div className="space-y-3">
          <DynastyReportCard leagueId={leagueId} />
          <DynastyRankingsTab leagueId={leagueId} />
          <Link to="/dynasty-rankings" search={{ sport: activeLeague?.sport } as never} className="panel flex items-center justify-between p-4">
            <span>
              <span className="block font-display text-lg uppercase">{sportLabel} player dynasty rankings</span>
              <span className="text-xs text-muted-foreground">Every player's long-term value: production carried over the age curve.</span>
            </span>
            <ArrowRight className="h-4 w-4 text-muted-foreground" />
          </Link>
          <Link to="/dynasty-mock" className="panel flex items-center justify-between p-4">
            <span>
              <span className="block font-display text-lg uppercase">{sportLabel} dynasty mock draft</span>
              <span className="text-xs text-muted-foreground">Practice a startup off these rankings against AI managers.</span>
            </span>
            <ArrowRight className="h-4 w-4 text-muted-foreground" />
          </Link>
        </div>
      )}
    </div>
  );
}

/** The rookie class (first-year players) ranked by dynasty value, with who has each one. */
function DailyRookies({ leagueId, teamName, myTeamId }: { leagueId: string; teamName: (id: string | null) => string; myTeamId: string | null }) {
  const q = useQuery(dailyRookieBoardQuery(leagueId));
  const rows = q.data ?? [];
  const free = rows.filter((r) => !r.teamId).length;
  return (
    <div className="panel overflow-hidden">
      <div className="flex items-center justify-between border-b border-border px-3 py-2">
        <p className="text-[10px] font-bold uppercase text-muted-foreground">Rookie class</p>
        <p className="text-[10px] text-muted-foreground">{free} unrostered</p>
      </div>
      {q.isLoading && <p className="p-4 text-center text-xs text-muted-foreground">Loading rookies…</p>}
      {!q.isLoading && rows.length === 0 && <p className="p-4 text-center text-xs text-muted-foreground">No first-year players in the feed yet. The new class shows up after the real draft.</p>}
      <div className="divide-y divide-border">
        {rows.slice(0, 60).map((r) => (
          <div key={r.id} className={`flex items-center gap-2 px-3 py-2 text-xs ${r.teamId && r.teamId === myTeamId ? "bg-primary/5" : ""}`}>
            <span className="num w-6 text-muted-foreground">{r.rank}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{r.name}</span>
              <span className="text-[11px] text-muted-foreground">{r.position || "—"}{r.team ? ` · ${r.team}` : ""}{r.age ? ` · ${r.age}` : ""}</span>
            </span>
            <span className={`truncate text-[11px] ${r.teamId ? "text-muted-foreground" : "font-semibold text-primary"}`}>{r.teamId ? teamName(r.teamId) : "Available"}</span>
            <span className="num w-10 text-right text-muted-foreground">{r.value.toFixed(1)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** One-tap copy of the whole league for an AI chat (League Snapshot). */
function SnapshotRow({ leagueId }: { leagueId: string | null }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-2xl border border-border bg-card px-3 py-2">
      <Link to="/snapshot" className="min-w-0 text-xs">
        <span className="font-semibold">Ask an AI about your league</span>
        <span className="block text-[11px] text-muted-foreground">Copies every roster, value, pick and trade in one tap</span>
      </Link>
      <LeagueSnapshotButton leagueId={leagueId} className="shrink-0" />
    </div>
  );
}
