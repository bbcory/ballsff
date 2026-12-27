import { askConfirm } from "@/components/confirm-host";
import { getAutoRankSettings, setAutoRank } from "@/lib/auto-rank.functions";
import { DesignSwitch, SpeedReadoutSwitch, SpeedSwitches } from "@/components/admin/design-switch";
import { ArcadeSwitch } from "@/components/admin/arcade-switch";
import { PhoneReport } from "@/components/admin/phone-report";
import { EspnFreshSwitch } from "@/components/admin/espn-fresh-switch";
import { QuietLineupSwitch } from "@/components/admin/quiet-lineup-switch";
import { PffSwitch } from "@/components/admin/pff-switch";
import { PointsAdjuster } from "@/components/admin/points-adjuster";
import { useState, type ReactNode } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ClaimsPanel } from "@/components/admin/claims-panel";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useActiveLeague } from "@/lib/active-league";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Archive, ChevronDown, ChevronRight, ChevronUp, HeartPulse, ListChecks, ListOrdered, Pencil, Shield, ShieldAlert, Gauge, Sigma, Users } from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/lib/auth";
import { adminLeagueDetail, adminLeagues, adminQuickTestLeague, adminUpdateLeague } from "@/lib/engine.functions";
import { formulasPublishedQuery } from "@/lib/site-settings";
import { setFormulasPublished } from "@/lib/site-settings.functions";
import { CheckInsPanel } from "@/components/league/check-ins-panel";
import { EspnRosterSyncPanel } from "@/components/league/espn-roster-sync-panel";
import { GradeBackfillPanel } from "@/components/league/grade-backfill-panel";
import { SportsMomentsPanel } from "@/components/admin/sports-moments-panel";
import { LiveAnimationSampler } from "@/components/admin/live-animation-sampler";

import { ProjectionAccuracyPanel } from "@/components/league/projection-accuracy-panel";
import { PredictTogglePanel } from "@/components/predict/predict-gate";
import { TradeOfferDisplayPanel } from "@/components/trade/trade-offer-display-panel";
import { ProjectionLearningPanel } from "@/components/league/projection-learning-panel";

import { ProjectionEnginePanel } from "@/components/league/projection-engine-panel";
import { PageHeader } from "@/components/league/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AdminTabs, Bars, Stat } from "@/components/admin/admin-shell";
import { adminOverviewQuery } from "@/lib/admin-insights.functions";
import { LoadingLine } from "@/components/loading";
import { supabase } from "@/integrations/supabase/client";
import { listSupportRequests } from "@/lib/feedback.functions";
import { useAdminIntent } from "@/lib/admin-intent";

function OverviewPanel() {
  const { data, isLoading } = useQuery(adminOverviewQuery);
  if (isLoading) return <LoadingLine className="text-sm text-muted-foreground">Loading overview…</LoadingLine>;
  if (!data) return null;
  return (
    <section className="panel space-y-3 p-4">
      <NeedsYou />
      <div className="grid grid-cols-4 gap-2">
        <Stat label="Today" value={data.activeToday} />
        <Stat label="7 days" value={data.activeWeek} />
        <Stat label="30 days" value={data.activeMonth} />
        <Stat label="New 7d" value={data.newWeek} />
      </div>
      <div>
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Daily active people, 30 days · {data.totalUsers} accounts
        </p>
        <Bars values={data.daily.map((d) => d.users)} labels={data.daily.map((d) => d.day)} />
      </div>
      <div className="grid grid-cols-2 gap-3 text-xs">
        <div>
          <p className="mb-1 font-semibold">Top features (7d)</p>
          {data.topScreens.map((s) => (
            <p key={s.name} className="flex justify-between text-muted-foreground">
              <span>{s.name}</span><span className="num">{s.count}</span>
            </p>
          ))}
        </div>
        <div>
          <p className="mb-1 font-semibold">Top actions (7d)</p>
          {data.topActions.length === 0 && <p className="text-muted-foreground">None yet</p>}
          {data.topActions.map((s) => (
            <p key={s.name} className="flex justify-between gap-2 text-muted-foreground">
              <span className="truncate">{s.name}</span><span className="num">{s.count}</span>
            </p>
          ))}
        </div>
      </div>
      {data.warnings.length > 0 && (
        <div className="space-y-1 rounded-lg border border-warning/40 bg-warning/10 p-2 text-xs text-warning">
          {data.warnings.map((w) => <p key={w}>{w}</p>)}
        </div>
      )}
    </section>
  );
}

const adminLeaguesQuery = queryOptions({
  queryKey: ["admin", "leagues"],
  queryFn: () => adminLeagues(),
  staleTime: 30_000,
});

const adminDetailQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["admin", "league", leagueId],
    queryFn: () => adminLeagueDetail({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 30_000,
  });

export const Route = createFileRoute("/_league/admin")({
  head: () => ({
    meta: [
      { title: "Site Admin — BB Sports" },
      { name: "description", content: "Platform-wide league oversight." },
      { property: "og:title", content: "Site Admin — BB Sports" },
      { property: "og:description", content: "Platform-wide league oversight." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const [claimsOpen, setClaimsOpen] = useState(false);
  const { ready, isSiteAdmin } = useAuth();
  const [editMode, setEditMode] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [openSection, setOpenSection] = useState<string | null>("leagues");
  const toggle = (id: string) => setOpenSection((cur) => (cur === id ? null : id));
  // Admin search: open the section a result lives in (the highlighter then finds the setting).
  useAdminIntent("admin-section:", (id) => {
    if (!ADMIN_SECTIONS.some((s) => s.id === id)) return;
    setOpenSection(id);
    requestAnimationFrame(() => document.getElementById(`admin-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  });
  const { data, error } = useQuery({ ...adminLeaguesQuery, enabled: ready && isSiteAdmin });

  if (!ready) return null;
  if (!isSiteAdmin) {
    return (
      <div className="mx-auto max-w-sm pt-10">
        <div className="panel p-6">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-surface-2">
            <Shield className="h-5 w-5 text-primary" />
          </span>
          <h1 className="mt-4 text-xl font-extrabold">Site admin only</h1>
          <p className="mt-1 text-sm text-muted-foreground">This area belongs to the platform owner.</p>
        </div>
      </div>
    );
  }

  const leagues = data?.leagues ?? [];

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader title="Site admin" description="How the app is doing, plus every league and tool." />
      <AdminTabs />
      <Link to={"/admin/injuries" as never} className="flex items-center gap-3 rounded-2xl border border-primary/50 bg-primary/5 px-4 py-3 active:bg-primary/10">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground"><HeartPulse className="h-5 w-5" aria-hidden /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-extrabold">Injury desk</span>
          <span className="block text-xs text-muted-foreground">Saw the news first? Set a player Out, Doubtful, Questionable or Active yourself.</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
      <button type="button" onClick={() => setClaimsOpen(true)} className="flex w-full items-center gap-3 rounded-2xl border border-border bg-surface px-4 py-3 text-left active:bg-surface-2">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-primary"><ListChecks className="h-5 w-5" aria-hidden /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-extrabold">Waiver claims</span>
          <span className="block text-xs text-muted-foreground">Every claim waiting to process in every league, with bids and drops.</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      </button>
      <Sheet open={claimsOpen} onOpenChange={setClaimsOpen}>
        <SheetContent side="bottom" className="h-[92dvh] overflow-y-auto rounded-t-2xl pb-[calc(var(--safe-bottom,0px)+1rem)]">
          <SheetHeader><SheetTitle>Waiver claims</SheetTitle></SheetHeader>
          <p className="mb-3 mt-1 text-xs text-muted-foreground">Every claim waiting to process, in every league, with bids. Refreshes every 30 seconds.</p>
          {claimsOpen ? <ClaimsPanel /> : null}
        </SheetContent>
      </Sheet>
      <OverviewPanel />
      <p className="pt-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">Tools</p>
      <nav className="sticky top-0 z-10 -mx-1 flex gap-1.5 overflow-x-auto bg-background/95 px-1 py-1.5 backdrop-blur [scrollbar-width:none]">
        {ADMIN_SECTIONS.map((sec) => (
          <button
            key={sec.id}
            type="button"
            onClick={() => {
              setOpenSection(sec.id);
              requestAnimationFrame(() => document.getElementById(`admin-${sec.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }));
            }}
            className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-semibold ${
              openSection === sec.id ? "border-primary bg-primary/15 text-primary" : "border-border bg-surface-2 text-muted-foreground"
            }`}
          >
            {sec.label}
          </button>
        ))}
      </nav>

      {error && <p className="text-sm text-red-400">{error.message}</p>}

      <AdminSection id="leagues" title="Leagues" blurb={`${leagues.length} leagues · edit mode, test leagues, point fixes, quiet lineup edits`} open={openSection} onToggle={toggle}>
      <QuietLineupSwitch />
      <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
            editMode ? "border-amber-500/50 bg-amber-500/10" : "border-border bg-surface-2"
          }`}
        >
          <div className="flex items-center gap-2 text-sm">
            {editMode ? <ShieldAlert className="h-4 w-4 text-amber-400" /> : <Shield className="h-4 w-4 text-primary" />}
            <span className={editMode ? "font-semibold text-amber-300" : "text-muted-foreground"}>
              {editMode ? "Edit mode ON — changes save to other leagues" : "Read-only"}
            </span>
          </div>
          <Button size="sm" variant={editMode ? "default" : "outline"} onClick={() => setEditMode((v) => !v)}>
            {editMode ? "Exit edit mode" : "Enter edit mode"}
          </Button>
        </div>
  
  
        <div className="panel divide-y divide-border">
          {leagues.map((l) => (
            <div key={l.id}>
              <button
                type="button"
                onClick={() => setOpenId((cur) => (cur === l.id ? null : l.id))}
                className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">
                    {l.name}
                    {l.isTest && <span className="ml-2 text-[10px] uppercase text-muted-foreground">test</span>}
                  </span>
                  <span className="block text-[11px] text-muted-foreground">
                    {l.memberCount} members · {l.teamCount} teams · {l.status}
                    {l.draftStatus ? ` · draft ${l.draftStatus}` : ""}
                  </span>
                </span>
                {openId === l.id ? (
                  <ChevronUp className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                )}
              </button>
              {openId === l.id && <LeagueDetail leagueId={l.id} editMode={editMode} />}
            </div>
          ))}
          {leagues.length === 0 && <p className="px-4 py-6 text-sm text-muted-foreground">No leagues yet.</p>}
        </div>
  
        <QuickTestLeague />
        <PointsAdjuster />
      </AdminSection>

      <AdminSection id="sync" title="Data & sync" blurb="ESPN roster sync, trade grade backfill, check-ins, moments" open={openSection} onToggle={toggle}>
        <EspnRosterSyncPanel />
        <GradeBackfillPanel />
        <SportsMomentsPanel />
        <CheckInsPanel />
      </AdminSection>

      <AdminSection id="projections" title="Projections" blurb="Engine, accuracy and learning" open={openSection} onToggle={toggle}>
        <ProjectionEnginePanel />
        <ProjectionAccuracyPanel />
        <ProjectionLearningPanel />
      </AdminSection>

      <AdminSection id="rankings" title="Rankings & formulas" blurb="Ranking boards, archive, formulas, BB Score" open={openSection} onToggle={toggle}>
        <AutoRankPanel />
        <OwnerTools />
      </AdminSection>

      <AdminSection id="app" title="App features" blurb="Predict toggle, trade offer grades and live animations" open={openSection} onToggle={toggle}>
        <PredictTogglePanel />
        <TradeOfferDisplayPanel />
        <LiveAnimationSampler />
      </AdminSection>
    </div>
  );
}

const ADMIN_SECTIONS = [
  { id: "leagues", label: "Leagues" },
  { id: "sync", label: "Data & sync" },
  { id: "projections", label: "Projections" },
  { id: "rankings", label: "Rankings" },
  { id: "app", label: "App features" },
] as const;

function AdminSection({
  id,
  title,
  blurb,
  open,
  onToggle,
  children,
}: {
  id: string;
  title: string;
  blurb: string;
  open: string | null;
  onToggle: (id: string) => void;
  children: ReactNode;
}) {
  const isOpen = open === id;
  return (
    <section id={`admin-${id}`} className="scroll-mt-14 rounded-xl panel">
      <button type="button" onClick={() => onToggle(id)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold">{title}</span>
          <span className="block truncate text-[11px] text-muted-foreground">{blurb}</span>
        </span>
        {isOpen ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
      </button>
      {isOpen && <div className="space-y-4 border-t border-border p-3">{children}</div>}
    </section>
  );
}

const STATUS_OPTIONS = ["setup", "drafting", "in_season", "complete"];

function LeagueDetail({ leagueId, editMode }: { leagueId: string; editMode: boolean }) {
  const queryClient = useQueryClient();
  const { data, error } = useQuery(adminDetailQuery(leagueId));
  const update = useServerFn(adminUpdateLeague);
  const [name, setName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  if (error) return <p className="px-4 pb-4 text-sm text-red-400">{error.message}</p>;
  if (!data) return <LoadingLine className="px-4 pb-4 text-sm text-muted-foreground">Loading…</LoadingLine>;

  const { league, teams, members, draft, picksMade } = data;
  const commish = members.filter((m) => m.role !== "member" && m.status === "active").length;

  async function saveName() {
    if (name === null) return;
    setBusy(true);
    setMsg("");
    try {
      await update({ data: { leagueId, name } });
      setName(null);
      setMsg("Saved.");
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(status: string) {
    setBusy(true);
    setMsg("");
    try {
      await update({ data: { leagueId, status } });
      setMsg("Saved.");
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 px-4 pb-4 pt-1">
      <div className="grid grid-cols-2 gap-2 text-[12px] text-muted-foreground sm:grid-cols-4">
        <span>{members.length} members ({commish} commish)</span>
        <span>{teams.length} teams</span>
        <span>Season {league.season_year}</span>
        <span>{draft ? `Draft ${draft.status} · ${picksMade} picks` : "No draft"}</span>
      </div>
      <p className="text-[12px] text-muted-foreground">
        Invite code: <span className="font-mono font-semibold text-foreground">{league.invite_code}</span>
      </p>

      <div className="space-y-1">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Teams</p>
        <div className="grid grid-cols-2 gap-1">
          {teams.map((t) => (
            <div key={t.id} className="rounded-lg bg-surface-2 px-2.5 py-1.5 text-[12px]">
              <span className="font-medium">{t.name}</span>
              <span className="ml-1.5 text-muted-foreground">{t.owner_user_id ? "claimed" : "open"}</span>
            </div>
          ))}
        </div>
      </div>

      {editMode && (
        <div className="space-y-2 rounded-xl border border-amber-500/40 bg-amber-500/5 p-3">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-amber-300">
            <Pencil className="h-3 w-3" /> Edit mode
          </p>
          <div className="flex gap-2">
            <Input
              value={name ?? league.name}
              onChange={(e) => setName(e.target.value)}
              className="h-10 bg-surface-2"
              maxLength={60}
            />
            <Button size="sm" className="h-10" disabled={busy || name === null} onClick={saveName}>
              Rename
            </Button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {STATUS_OPTIONS.map((s) => (
              <Button
                key={s}
                size="sm"
                variant={league.status === s ? "default" : "outline"}
                disabled={busy || league.status === s}
                onClick={() => setStatus(s)}
              >
                {s.replace("_", " ")}
              </Button>
            ))}
          </div>
        </div>
      )}
      {msg && <p className="text-[12px] text-muted-foreground">{msg}</p>}
    </div>
  );
}

/* ---------------- Owner-only tools ---------------- */

const OWNER_LINKS = [
  { to: "/admin/people", label: "People & activity", icon: Users, blurb: "Every account — and add anyone to a league." },
  { to: "/rank-board", label: "Player ranking board", icon: ListOrdered, blurb: "Your master overall and positional order." },
  { to: "/nba-rank-board", label: "Basketball · hockey · baseball boards", icon: ListOrdered, blurb: "Your draft order for each daily sport — every draft room in that sport uses it." },
  { to: "/archive", label: "Rankings archive", icon: Archive, blurb: "Saved boards and past power ranking weeks." },
  { to: "/formulas", label: "Formulas & trade logic", icon: Sigma, blurb: "How every number on the site is produced." },
  { to: "/bb-score", label: "BB Score internals", icon: Gauge, blurb: "Private weights, curve anchors and the talking points." },
] as const;

const AUTO_LABELS = [
  { sport: "nfl", label: "Football", how: "Sleeper market + engine + production" },
  { sport: "nba", label: "Basketball", how: "Engine season value" },
  { sport: "nhl", label: "Hockey", how: "Engine season value" },
  { sport: "mlb", label: "Baseball", how: "Engine season value" },
] as const;

function AutoRankPanel() {
  const queryClient = useQueryClient();
  const load = useServerFn(getAutoRankSettings);
  const save = useServerFn(setAutoRank);
  const { data } = useQuery({ queryKey: ["auto-rank"], queryFn: () => load() });
  const [busy, setBusy] = useState<string | null>(null);
  return (
    <div className="panel space-y-3 p-4">
      <div>
        <p className="text-sm font-semibold">Auto-update my rankings</p>
        <p className="text-xs text-muted-foreground">
          When on, that sport's ranking board rewrites itself every Tuesday morning to follow the market. Turning one on updates it right away and replaces your manual order.
        </p>
      </div>
      <div className="divide-y divide-border/60">
        {AUTO_LABELS.map((s) => {
          const on = Boolean(data?.enabled?.[s.sport]);
          const ran = data?.ran?.[s.sport];
          return (
            <div key={s.sport} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className="text-sm font-semibold">{s.label}</p>
                <p className="text-[11px] text-muted-foreground">
                  {s.how}
                  {on && ran ? ` · updated ${new Date(ran.at).toLocaleDateString("en-US", { month: "short", day: "numeric" })} (${ran.count} players)` : ""}
                </p>
              </div>
              <Button
                size="sm"
                variant={on ? "default" : "outline"}
                disabled={busy !== null}
                onClick={async () => {
                  if (!on && !(await askConfirm({ title: `Replace your ${s.label.toLowerCase()} rankings with the auto board?`, description: "It will keep updating weekly.", confirmLabel: "Replace" }))) return;
                  setBusy(s.sport);
                  try {
                    const next = await save({ data: { sport: s.sport, enabled: !on } });
                    queryClient.setQueryData(["auto-rank"], next);
                    queryClient.invalidateQueries();
                    toast.success(on ? `${s.label}: auto-update off` : `${s.label} rankings updated`);
                  } catch (e) {
                    toast.error(e instanceof Error ? e.message : "Couldn't update");
                  } finally {
                    setBusy(null);
                  }
                }}
              >
                {busy === s.sport ? "Updating…" : on ? "On" : "Off"}
              </Button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function OwnerTools() {
  const queryClient = useQueryClient();
  const { data: published = false } = useQuery(formulasPublishedQuery);
  const publish = useServerFn(setFormulasPublished);
  const [saving, setSaving] = useState(false);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {OWNER_LINKS.map((item) => (
          <Link key={item.label} to={item.to} className="panel p-4 transition-colors hover:border-primary/60">
            <item.icon className="h-4.5 w-4.5 text-primary" />
            <p className="mt-3 font-bold">{item.label}</p>
            <p className="text-xs text-muted-foreground">{item.blurb}</p>
          </Link>
        ))}
      </div>

      <ArcadeSwitch />
      <PhoneReport />
      <DesignSwitch />
      <SpeedReadoutSwitch />
      <SpeedSwitches />
      <PffSwitch />
      <EspnFreshSwitch />


      <div className="panel flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold">Publish formulas to league members</p>
          <p className="text-xs text-muted-foreground">
            {published
              ? "Every signed-in member can read the formulas page."
              : "Hidden. Only you can open the formulas page."}
          </p>
        </div>
        <Button
          size="sm"
          variant={published ? "default" : "outline"}
          disabled={saving}
          onClick={async () => {
            setSaving(true);
            try {
              await publish({ data: { enabled: !published } });
              await queryClient.invalidateQueries({ queryKey: ["site-settings"] });
              toast.success(published ? "Formulas hidden" : "Formulas published");
            } catch (e) {
              toast.error(e instanceof Error ? e.message : "Could not save");
            } finally {
              setSaving(false);
            }
          }}
        >
          {published ? "Unpublish" : "Publish"}
        </Button>
      </div>

    </div>
  );
}

/* ---------------- Quick test league ---------------- */

function QuickTestLeague() {
  const make = useServerFn(adminQuickTestLeague);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { switchLeague } = useActiveLeague();
  const [sport, setSport] = useState<"nfl" | "nba" | "nhl" | "mlb">("nfl");
  const [format, setFormat] = useState<"redraft" | "dynasty">("redraft");
  const [scoring, setScoring] = useState<"points" | "categories">("points");
  const [busy, setBusy] = useState(false);

  async function go() {
    setBusy(true);
    try {
      const { leagueId } = await make({ data: { sport, format, scoringFormat: scoring, teams: 10 } });
      window.localStorage.setItem("bb-active-league", leagueId);
      window.localStorage.setItem(`bb-active-league-${sport}`, leagueId);
      await queryClient.invalidateQueries();
      switchLeague(leagueId);
      window.localStorage.setItem(`bb-active-league-${sport}`, leagueId);
      toast.success("Test league ready — opening it");
      void navigate({ to: "/" });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not create the test league");
      setBusy(false);
    }
  }

  const chip = (on: boolean) =>
    `h-8 rounded-lg border px-3 text-xs font-semibold ${on ? "border-primary bg-primary/15 text-primary" : "border-border bg-surface-2 text-muted-foreground"}`;

  return (
    <div className="panel space-y-3 p-4">
      <div>
        <p className="text-sm font-semibold">Quick test league</p>
        <p className="text-xs text-muted-foreground">
          Makes a 10-team league with you as commissioner and drafts every team instantly. Marked as a test league.
          Any running draft also has a Finish button (only you see it).
        </p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" className={chip(sport === "nfl")} onClick={() => setSport("nfl")}>Football</button>
        <button type="button" className={chip(sport === "nba")} onClick={() => setSport("nba")}>Basketball</button>
        <button type="button" className={chip(sport === "nhl")} onClick={() => setSport("nhl")}>Hockey</button>
        <button type="button" className={chip(sport === "mlb")} onClick={() => setSport("mlb")}>Baseball</button>
        <span className="w-2" />
        <button type="button" className={chip(format === "redraft")} onClick={() => setFormat("redraft")}>Redraft</button>
        <button type="button" className={chip(format === "dynasty")} onClick={() => setFormat("dynasty")}>Dynasty</button>
        {sport !== "nfl" && (
          <>
            <span className="w-2" />
            <button type="button" className={chip(scoring === "points")} onClick={() => setScoring("points")}>Points</button>
            <button type="button" className={chip(scoring === "categories")} onClick={() => setScoring("categories")}>Categories</button>
          </>
        )}
      </div>
      <Button size="sm" disabled={busy} onClick={go}>
        {busy ? "Creating and drafting…" : "Create & draft instantly"}
      </Button>
    </div>
  );
}

/** The things waiting on the admin right now, each tapping through to its page. */
function NeedsYou() {
  const fb = useQuery({
    queryKey: ["admin", "needs-you", "feedback"],
    queryFn: async () => {
      const { count } = await supabase.from("feedback_submissions").select("id", { count: "exact", head: true }).eq("status", "new");
      return count ?? 0;
    },
  });
  const locked = useQuery({ queryKey: ["admin", "support-requests"], queryFn: () => listSupportRequests() });
  const sc = useQuery({
    queryKey: ["admin", "scoring-check"],
    queryFn: async () => {
      const { data } = await supabase.from("site_settings").select("value").eq("key", "scoring_check").maybeSingle();
      return (data?.value ?? null) as { week: number; diffs: unknown[] } | null;
    },
  });
  const items = [
    { n: fb.data ?? 0, label: "new feedback", to: "/admin/feedback" },
    { n: locked.data?.requests.length ?? 0, label: "locked out", to: "/admin/feedback" },
    { n: sc.data?.diffs.length ?? 0, label: `score mismatch${(sc.data?.diffs.length ?? 0) === 1 ? "" : "es"} vs ESPN`, to: "/admin/health" },
  ].filter((i) => i.n > 0);
  if (items.length === 0) return <p className="text-xs text-success">Nothing waiting on you.</p>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((i) => (
        <Link key={i.label} to={i.to} className="rounded-full bg-warning/15 px-2.5 py-1 text-xs font-semibold text-warning">{i.n} {i.label} ›</Link>
      ))}
    </div>
  );
}
