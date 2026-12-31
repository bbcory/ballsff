import { useAskBeforeLeaving } from "@/lib/leave-guard";
import { said } from "@/lib/shown-toasts";
import { DynastyCrown } from "@/components/league/dynasty-badge";
import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { createFileRoute, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plus, LogIn, Users, Shield, Settings2, Copy, Pencil, UserMinus, UserPlus } from "lucide-react";
import { ConfirmButton } from "@/components/league/confirm-button";
import { myLeaguesQuery, teamOwnersQuery } from "@/lib/engine-queries";
import { useActiveLeague } from "@/lib/active-league";
import { addBackRemovedMember, allowRemovedMember, assignTeamOwner, claimTeam, createLeague, makePracticeLeague, deleteLeague, joinLeague, listRemovedMembers, removeLeagueMember, resetInviteCode, transferCommissioner } from "@/lib/engine.functions";
import { useAuth } from "@/lib/auth";
import { DEFAULT_SETTINGS, settingsForSport, scoringLabel, starterCount, withKnockoutDefaults, type LeagueSettings } from "@/lib/league-settings";
import { FORMAT_LABELS } from "@/lib/dynasty";
import { LeagueSettingsForm } from "@/components/league/settings-form";
import { PickTeamSheet } from "@/components/league/pick-team-sheet";
import { PageHeader } from "@/components/league/page-header";
import { InviteMembersButton } from "@/components/league/invite-sheet";
import { askConfirm } from "@/components/confirm-host";
import { toast } from "sonner";
import { SleeperImport } from "@/components/league/sleeper-import";
import { TeamLogo } from "@/components/league/identity";
import { TeamEditDialog, type EditableTeam } from "@/components/league/team-edit-sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FANTASY_SPORTS, isDailySport, sportNoun, startWord, type DailySport } from "@/lib/fantasy-sports";
import { supabase } from "@/integrations/supabase/client";
import { setLeagueOpenListing } from "@/lib/growth.functions";
import { getPublicPageSwitch, savePublicPageSwitch } from "@/lib/public-league.functions";

export const Route = createFileRoute("/_league/leagues")({
  head: () => ({
    meta: [
      { title: "Your Leagues — BB Sports" },
      { name: "description", content: "Create a league or join one with an invite code." },
      { property: "og:title", content: "Your Leagues — BB Sports" },
      { property: "og:description", content: "Create a league or join one with an invite code." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LeaguesPage,
});

function LeaguesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data } = useQuery(myLeaguesQuery);
  const create = useServerFn(createLeague);
  const join = useServerFn(joinLeague);

  const [name, setName] = useState("");
  const [teamName, setTeamName] = useState("");
  const [settings, setSettings] = useState<LeagueSettings>(DEFAULT_SETTINGS);
  const [showSettings, setShowSettings] = useState(false);
  const requestedSport = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("sport") : null;
  const initialSport: "nfl" | DailySport = isDailySport(requestedSport) ? requestedSport : "nfl";
  const [sport, setSport] = useState<"nfl" | DailySport>(initialSport);
  // Most new people were invited: show Join first until they have a league.
  const [mode, setMode] = useState<"join" | "create" | null>(null);
  const activeLeagueCtx = useActiveLeague();
  const searchSport = useRouterState({ select: (st) => (st.location.search as { sport?: string }).sport });
  useEffect(() => {
    if (searchSport === "nfl" || isDailySport(searchSport)) {
      setSport(searchSport);
      setMode("create");
      document.getElementById("create-league")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [searchSport]);
  const [format, setFormat] = useState<"points" | "categories" | "roto">("points");
  // Each sport starts from its own defaults; switching sport or format resets them.
  useEffect(() => {
    setSettings((prev) => ({ ...settingsForSport(sport, format), teamCount: prev.teamCount }));
  }, [sport, format]);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"create" | "join" | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState<string | null>(null);

  const [picking, setPicking] = useState<{ leagueId: string; name: string } | null>(null);
  const settingsMoved = JSON.stringify(settings) !== JSON.stringify({ ...settingsForSport(sport, format), teamCount: settings.teamCount }) || settings.teamCount !== DEFAULT_SETTINGS.teamCount;
  useAskBeforeLeaving(!busy && !picking && (name.trim() !== "" || teamName.trim() !== "" || (mode === "create" && settingsMoved)), "The league you were setting up hasn't been made.");

  async function finish(leagueId: string, opts: { created?: boolean } = {}) {
    // Refresh the league list first so the new league is known, then switch
    // the active league in context (not just storage) — otherwise the draft
    // room renders the previously active league (e.g. Big Balls).
    await queryClient.refetchQueries({ queryKey: ["engine", "leagues"] });
    activeLeagueCtx.switchLeague(leagueId);
    // A brand-new league: ask the commissioner to invite people the moment the draft room opens.
    if (opts.created) {
      try { sessionStorage.setItem("bb-invite-prompt", leagueId); } catch { /* private mode */ }
    }
    // New leagues haven't drafted yet: land straight on the draft room
    // (pre-draft rankings/queue) while the rest of the league data warms up.
    void navigate({ to: "/draft" });
  }

  async function submitCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy("create");
    setError("");
    try {
      const res = await create({ data: { name, settings, teamName, sport, scoringFormat: format } });
      await finish(res.leagueId, { created: true });
    } catch (err) {
      setError(err instanceof Error ? (said(err.message) as string) : "Could not create the league.");
      setBusy(null);
    }
  }

  async function submitJoin(e: React.FormEvent) {
    e.preventDefault();
    setBusy("join");
    setError("");
    try {
      const res = await join({ data: { inviteCode: code } });
      await queryClient.refetchQueries({ queryKey: ["engine", "leagues"] });
      activeLeagueCtx.switchLeague(res.leagueId);
      setBusy(null);
      // Same step as invite links: pick a team before anything else.
      setPicking({ leagueId: res.leagueId, name: res.leagueName });
    } catch (err) {
      setError(err instanceof Error ? (said(err.message) as string) : "Could not join that league.");
      setBusy(null);
    }
  }

  const leagues = (data?.leagues ?? []).filter((l) => ((l as { sport?: string }).sport ?? "nfl") === sport);
  const shown = mode ?? ((data?.leagues ?? []).length === 0 && searchSport == null ? "join" : "create");
  const activeLeagueIdForSport = activeLeagueCtx.activeLeagueId;
  const sportName = FANTASY_SPORTS[sport].label;

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <PickTeamSheet
        open={Boolean(picking)}
        leagueId={picking?.leagueId ?? null}
        leagueName={picking?.name ?? "the league"}
        onDone={() => { setPicking(null); void navigate({ to: "/" }); }}
      />
      <PageHeader title={`${sportName} leagues`} description={`Start your own ${sportName.toLowerCase()} league or join one with an invite code.`} />

      {leagues.length > 0 && (
        <div className="panel divide-y divide-border">
          {leagues.map((l) => (
            <div key={l.id} className="flex items-center gap-3 px-4 py-3">
              <Users className="h-4 w-4 shrink-0 text-primary" />
              <button
                type="button"
                onClick={() => {
                  if (activeLeagueCtx.activeLeagueId !== l.id) activeLeagueCtx.switchLeague(l.id);
                  void navigate({ to: "/" });
                }}
                className="min-w-0 flex-1 text-left active:opacity-70"
                aria-label={`Open ${l.name}`}
              >
                <span className="flex items-center gap-1.5"><span className="truncate text-sm font-semibold">{l.name}</span>{l.isDynasty && <DynastyCrown />}</span>
                <span className="block text-[11px] uppercase text-muted-foreground">
                  {l.isTest ? "Test league" : `${l.season} season`} · {l.role === "member" ? "Member" : "Commissioner"}
                  {l.myTeamName ? ` · ${l.myTeamName}` : " · No team yet"}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(l.inviteCode);
                  setCopied(l.id);
                  window.setTimeout(() => setCopied(null), 1600);
                }}
                className="flex shrink-0 items-center gap-1 rounded-md bg-surface-2 px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wide"
              >
                <Copy className="h-3 w-3" />
                {copied === l.id ? "Copied" : l.inviteCode}
              </button>
              <InviteMembersButton leagueId={l.id} leagueName={l.name} inviteCode={l.inviteCode} label="" className="h-7 w-8 px-0" />
            </div>
          ))}
        </div>
      )}

      {leagues.some((l) => l.id === activeLeagueIdForSport) && (
        <>
          <TeamsPanel />
          <DangerZone />
        </>
      )}
      

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1" role="tablist" aria-label="Join or create">
        {(["join", "create"] as const).map((m) => (
          <button key={m} type="button" role="tab" aria-selected={shown === m} onClick={() => setMode(m)}
            className={`h-10 rounded-lg text-xs font-bold uppercase ${shown === m ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
            {m === "join" ? "Join with a code" : `Create a ${sportNoun(sport)} league`}
          </button>
        ))}
      </div>

      {shown === "create" && sport === "nfl" && (
        <SleeperImport onOpen={(leagueId) => { activeLeagueCtx.switchLeague(leagueId); void navigate({ to: "/" }); }} />
      )}
      {shown === "create" && <form id="create-league" onSubmit={submitCreate} className="scroll-mt-24 space-y-4">
        <div className="panel space-y-3 p-4">
          <div className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-bold uppercase tracking-wide">Create a {sportNoun(sport)} league</h2>
          </div>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="League name"
            className="h-11 bg-surface-2"
            maxLength={60}
          />
          <Input
            value={teamName}
            onChange={(e) => setTeamName(e.target.value)}
            placeholder="Your team name (optional)"
            className="h-11 bg-surface-2"
            maxLength={40}
          />
          {isDailySport(sport) && (
            <div className="space-y-1.5">
              <div className={`grid gap-1.5 ${sport === "ncaaf" ? "grid-cols-2" : "grid-cols-3"}`}>
                {(sport === "ncaaf" ? (["points", "categories"] as const) : (["points", "categories", "roto"] as const)).map((f) => (
                  <button key={f} type="button" onClick={() => setFormat(f)}
                    className={`h-9 rounded-md text-xs font-semibold uppercase ${format === f ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>
                    {f === "points" ? "Points" : f === "categories" ? "Categories" : "Roto"}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-muted-foreground">
                {format === "points" ? "Head-to-head points per stat." : format === "roto" ? `Season-long: every team is ranked in ${FANTASY_SPORTS[sport].defaultCategories.map((k) => FANTASY_SPORTS[sport].categories.find((c) => c.key === k)?.label ?? k).join(", ")} on its season totals; the best in a category earns one point per team, and the most points wins.` : `Win ${FANTASY_SPORTS[sport].defaultCategories.map((k) => FANTASY_SPORTS[sport].categories.find((c) => c.key === k)?.label ?? k).join(", ")} each week.`} Daily lineups lock at each player's {startWord(sport)}.
              </p>
            </div>
          )}
          <div className="space-y-1.5">
            <div className={`grid gap-1.5 ${sport !== "ncaaf" ? "grid-cols-3" : "grid-cols-2"}`}>
              {(sport !== "ncaaf" ? (["redraft", "dynasty", "knockout"] as const) : (["redraft", "dynasty"] as const)).map((f) => (
                <button key={f} type="button" onClick={() => setSettings(f === "knockout" ? withKnockoutDefaults(settings) : { ...settings, format: f })}
                  className={`h-9 rounded-md text-xs font-semibold uppercase ${settings.format === f ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>
                  {f === "redraft" ? "Redraft" : f === "dynasty" ? "Dynasty" : "Knockout"}
                </button>
              ))}
            </div>
            {settings.format === "knockout" && <p className="text-[11px] text-muted-foreground">No head-to-head. The lowest score each week is knocked out and its whole roster goes to waivers. 1,000 FAAB season budget, 3-spot bench, trades off. Last teams standing play for the title.</p>}
            {settings.format === "dynasty" && <p className="text-[11px] text-muted-foreground">Keep your roster every year. Startup draft ranked by long-term value, then a two-round rookie draft each offseason with picks tradable three years out.</p>}
          </div>
          <p className="text-[11px] text-muted-foreground">
            {sport === "nfl"
              ? `${settings.teamCount} teams · ${FORMAT_LABELS[settings.format]} · ${scoringLabel(settings.scoring)} · ${settings.draft.type === "snake" ? "Snake" : "Linear"} draft · ${starterCount(settings.slots)} starters. You become the commissioner.`
              : `${settings.teamCount} teams · ${settings.draft.type === "snake" ? "Snake" : "Linear"} draft · ${starterCount(settings.slots)} starters with daily lineups. You become the commissioner.`}
          </p>
          <div>
            <span className="text-sm font-semibold">League size</span>
            <div className="no-scrollbar mt-1.5 flex gap-1.5 overflow-x-auto" role="radiogroup" aria-label="Number of teams">
              {(settings.format === "knockout" ? [8, 10, 12, 13, 14, 15, 16, 17, 18] : [4, 6, 8, 10, 12, 14, 16]).map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={settings.teamCount === n}
                  onClick={() => setSettings({ ...settings, teamCount: n, schedule: { ...settings.schedule, playoff_teams: Math.min(settings.schedule.playoff_teams, n) } })}
                  className={`h-10 min-w-11 shrink-0 rounded-lg px-3 text-sm font-semibold ${settings.teamCount === n ? "bg-primary text-primary-foreground" : "bg-surface-2"}`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
          {(
            <Button
              type="button"
              variant="outline"
              className="h-10 w-full"
              onClick={() => setShowSettings((v) => !v)}
            >
              <Settings2 className="mr-1.5 h-4 w-4" />
              {showSettings ? "Hide league settings" : "Customize league settings"}
            </Button>
          )}
          <Button type="submit" className="h-11 w-full" disabled={busy !== null || name.trim().length < 2}>
            {busy === "create" ? "Creating…" : "Create league"}
          </Button>
        </div>

        {showSettings && <LeagueSettingsForm value={settings} onChange={setSettings} sport={sport} scoringFormat={format} />}
      </form>}


      {shown === "join" && <form onSubmit={submitJoin} className="panel space-y-3 p-4">
        <div className="flex items-center gap-2">
          <LogIn className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-bold uppercase tracking-wide">Join a league</h2>
        </div>
        <Input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Invite code (e.g. X7K2Q9)"
          className="h-11 bg-surface-2 uppercase"
          maxLength={12}
        />
        <p className="text-[11px] text-muted-foreground">
          Ask the league's commissioner for the invite code — it's in their commissioner settings.
        </p>
        <Button type="submit" variant="outline" className="h-11 w-full" disabled={busy !== null || code.trim().length < 4}>
          {busy === "join" ? "Joining…" : "Join league"}
        </Button>
      </form>}
      {shown === "join" && (
        <Link to="/open-leagues" className="panel flex items-center gap-3 p-3">
          <Users className="h-5 w-5 shrink-0 text-primary" />
          <span className="min-w-0 flex-1"><span className="block text-[13px] font-bold">No code? Find an open league</span><span className="block text-[11px] text-muted-foreground">Leagues with open teams that anyone can join.</span></span>
        </Link>
      )}

      <p className="flex items-center justify-center gap-1.5 pb-2 text-[11px] text-muted-foreground">
        <Shield className="h-3 w-3" /> Every league is private and separate.
      </p>
    </div>
  );
}

/** Claim an open team, or (as commissioner) hand teams out to members. */
function TeamsPanel() {
  const { activeLeagueId, activeLeague, isCommish, switchLeague } = useActiveLeague();
  const { user } = useAuth();
  const [editTeam, setEditTeam] = useState<EditableTeam | null>(null);
  const queryClient = useQueryClient();
  const owners = useQuery(teamOwnersQuery(activeLeagueId));
  const claim = useServerFn(claimTeam);
  const assign = useServerFn(assignTeamOwner);
  const removeMember = useServerFn(removeLeagueMember);
  const [busyTeam, setBusyTeam] = useState<string | null>(null);
  const [err, setErr] = useState("");

  if (!activeLeagueId || !owners.data) return null;
  const { teams, members } = owners.data;

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ["engine"] });
  }

  async function run(teamId: string, fn: () => Promise<unknown>) {
    setBusyTeam(teamId);
    setErr("");
    try {
      await fn();
      await refresh();
    } catch (e) {
      setErr(e instanceof Error ? (said(e.message) as string) : "That didn't work.");
    }
    setBusyTeam(null);
  }

  return (
    <div className="panel space-y-3 p-4">
      <div className="flex items-center gap-2">
        <Users className="h-4 w-4 text-primary" />
        <h2 className="text-sm font-bold uppercase tracking-wide">Teams in {activeLeague?.name ?? "this league"}</h2>
      </div>
      {err && <p className="text-sm text-destructive">{err}</p>}
      {isCommish && <NeedsTeam teams={teams} members={members} busy={busyTeam} onAssign={(teamId, userId) => void run(teamId, () => assign({ data: { leagueId: activeLeagueId, teamId, userId } }))} />}
      <div className="divide-y divide-border">
        {teams.map((t) => (
          <div key={t.id} className="flex items-center gap-2 py-2.5">
            <TeamLogo name={t.name} path={t.logo_url} size={34} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{t.name}</span>
              <span className="block truncate text-[11px] text-muted-foreground">
                {(t.ownerId
                  ? [t.ownerUsername ? `@${t.ownerUsername}` : null, t.ownerName && t.ownerName !== t.ownerUsername ? t.ownerName : null, t.slogan]
                  : ["Open team", t.slogan]
                ).filter(Boolean).join(" · ")}
              </span>
            </span>
            {(isCommish || (user && t.ownerId === user.id)) && (
              <Button
                size="sm"
                variant="ghost"
                className="h-9 px-2"
                aria-label={`Edit ${t.name}`}
                onClick={() => setEditTeam({ id: t.id, name: t.name, abbr: t.abbr ?? "", slogan: t.slogan, logo_url: t.logo_url })}
              >
                <Pencil className="h-4 w-4" />
              </Button>
            )}
            {isCommish ? (
              <select
                value={t.ownerId ?? ""}
                disabled={busyTeam === t.id}
                onChange={(e) => void run(t.id, () => assign({ data: { leagueId: activeLeagueId, teamId: t.id, userId: e.target.value || null } }))}
                className="h-9 max-w-[46%] rounded-md bg-surface-2 px-2 text-xs"
              >
                <option value="">Open team</option>
                {members.map((m) => (
                  <option key={m.userId} value={m.userId}>{m.name}</option>
                ))}
              </select>
            ) : !t.ownerId ? (
              <Button
                size="sm"
                variant="outline"
                className="h-9"
                disabled={busyTeam === t.id}
                onClick={() => void run(t.id, () => claim({ data: { leagueId: activeLeagueId, teamId: t.id } }))}
              >
                Claim
              </Button>
            ) : null}
          </div>
        ))}
      </div>
      {isCommish && <InviteAccessTools leagueId={activeLeagueId} inviteCode={activeLeague?.inviteCode} openTeams={teams.filter((t) => !t.ownerId).map((t) => ({ id: t.id, name: t.name }))} />}
      {isCommish && activeLeagueId && <OpenListingToggle leagueId={activeLeagueId} />}
      {isCommish && activeLeagueId && (activeLeague?.sport ?? "nfl") === "nfl" && <PublicPageToggle leagueId={activeLeagueId} />}
      {isCommish && activeLeagueId && activeLeague?.isDynasty && (activeLeague?.sport ?? "nfl") === "nfl" && !activeLeague?.isTest && <PracticeCopy leagueId={activeLeagueId} onOpen={(id) => switchLeague(id)} />}
      {editTeam && activeLeagueId && (
        <TeamEditDialog
          leagueId={activeLeagueId}
          team={editTeam}
          open={Boolean(editTeam)}
          onOpenChange={(o) => !o && setEditTeam(null)}
        />
      )}
      <p className="text-[11px] text-muted-foreground">
        {isCommish ? "Pick an owner for each team, or choose Open team to take a manager off it. Everyone can hold one team per league." : "Open teams are yours to claim."}
      </p>
      {isCommish && (
        <div className="space-y-1 border-t border-border pt-3">
          <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Members</h3>
          <div className="divide-y divide-border">
            {members.map((m) => {
              const team = teams.find((t) => t.ownerId === m.userId);
              const removable = m.userId !== user?.id && m.role !== "commissioner";
              return (
                <div key={m.userId} className="flex items-center gap-2 py-2">
                  <Link to="/people/$userId" params={{ userId: m.userId }} className="min-w-0 flex-1 active:opacity-70">
                    <span className="block truncate text-sm font-semibold">{m.name} <span className="text-[11px] font-normal text-primary">View ›</span></span>
                    <span className="block truncate text-[11px] text-muted-foreground">
                      {m.role === "member" ? "Manager" : m.role === "co_commissioner" ? "Co-commish" : "Commish"} · {team?.name ?? "No team"}
                    </span>
                  </Link>
                  {removable && (
                    <ConfirmButton
                      title={`Remove ${m.name}?`}
                      description={`They'll leave the league${team ? ` and ${team.name} becomes an open team (roster stays)` : ""}. To bring them back, tap Add back under Removed and pick a team.`}
                      confirmLabel="Remove"
                      className="h-9 px-2 text-destructive"
                      disabled={busyTeam === m.userId}
                      onConfirm={() => void run(m.userId, () => removeMember({ data: { leagueId: activeLeagueId, userId: m.userId } }))}
                    >
                      <UserMinus className="h-4 w-4" />
                    </ConfirmButton>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/** Commissioner-only: hand the league over, or delete it for good. */
function DangerZone() {
  const { activeLeagueId, activeLeague, isCommish } = useActiveLeague();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const owners = useQuery(teamOwnersQuery(activeLeagueId));
  const { user } = useAuth();
  const remove = useServerFn(deleteLeague);
  const handOver = useServerFn(transferCommissioner);

  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [confirmName, setConfirmName] = useState("");
  const [newOwner, setNewOwner] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  if (!activeLeagueId || !isCommish) return null;
  const leagueName = activeLeague?.name ?? "this league";
  const others = (owners.data?.members ?? []).filter((m) => m.userId !== user?.id);

  function reset() {
    setStep(0);
    setConfirmName("");
    setNewOwner("");
    setErr("");
  }

  async function doTransfer() {
    if (!newOwner) {
      setErr("Pick who should run the league.");
      return;
    }
    setBusy(true);
    setErr("");
    try {
      await handOver({ data: { leagueId: activeLeagueId!, userId: newOwner } });
      await queryClient.invalidateQueries({ queryKey: ["engine"] });
      reset();
    } catch (e) {
      setErr(e instanceof Error ? (said(e.message) as string) : "That didn't work.");
    }
    setBusy(false);
  }

  async function doDelete() {
    setBusy(true);
    setErr("");
    try {
      await remove({ data: { leagueId: activeLeagueId!, confirmName } });
      window.localStorage.removeItem("bb-active-league");
      await queryClient.invalidateQueries();
      reset();
      void navigate({ to: "/leagues" });
    } catch (e) {
      setErr(e instanceof Error ? (said(e.message) as string) : "Couldn't delete the league.");
    }
    setBusy(false);
  }

  return (
    <div className="panel space-y-3 border-destructive/40 p-4">
      <div className="flex items-center gap-2">
        <Shield className="h-4 w-4 text-destructive" />
        <h2 className="text-sm font-bold uppercase tracking-wide text-destructive">Delete this league</h2>
      </div>
      <p className="text-[11px] text-muted-foreground">
        Deleting {leagueName} wipes its teams, rosters, draft, scores, trades and chat for everyone. It can't be
        undone.
      </p>
      {err && <p className="text-sm text-destructive">{err}</p>}

      {step === 0 && (
        <Button
          variant="outline"
          className="h-11 w-full border-destructive/50 text-destructive"
          onClick={() => setStep(1)}
        >
          Delete league
        </Button>
      )}

      {step === 1 && (
        <div className="space-y-2">
          <p className="text-sm font-semibold">Are you sure you want to delete {leagueName}?</p>
          <div className="flex gap-2">
            <Button variant="outline" className="h-11 flex-1" onClick={reset}>
              Cancel
            </Button>
            <Button variant="destructive" className="h-11 flex-1" onClick={() => setStep(2)}>
              Yes, continue
            </Button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-3">
          <p className="text-sm font-semibold">Would you rather hand the league to someone else?</p>
          <p className="text-[11px] text-muted-foreground">
            Everyone keeps their teams and history, and they take over as commissioner.
          </p>
          <div className="flex gap-2">
            <select
              value={newOwner}
              onChange={(e) => setNewOwner(e.target.value)}
              className="h-11 min-w-0 flex-1 rounded-md bg-surface-2 px-2 text-sm"
            >
              <option value="">Choose a member</option>
              {others.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.name}
                </option>
              ))}
            </select>
            <Button variant="outline" className="h-11" disabled={busy} onClick={() => void doTransfer()}>
              Transfer
            </Button>
          </div>

          <div className="space-y-2 border-t border-border pt-3">
            <p className="text-sm font-semibold text-destructive">No, delete it forever</p>
            <Input
              value={confirmName}
              onChange={(e) => setConfirmName(e.target.value)}
              placeholder={`Type ${leagueName} to confirm`}
              className="h-11 bg-surface-2"
            />
            <div className="flex gap-2">
              <Button variant="outline" className="h-11 flex-1" onClick={reset}>
                Keep league
              </Button>
              <Button
                variant="destructive"
                className="h-11 flex-1"
                disabled={busy || confirmName.trim().toLowerCase() !== leagueName.trim().toLowerCase()}
                onClick={() => void doDelete()}
              >
                Delete forever
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Commissioner: change the invite code, and let removed members back in. */
function InviteAccessTools({ leagueId, inviteCode, openTeams }: { leagueId: string; inviteCode?: string | undefined; openTeams: { id: string; name: string }[] }) {
  const qc = useQueryClient();
  const loadRemoved = useServerFn(listRemovedMembers);
  const allow = useServerFn(allowRemovedMember);
  const addBack = useServerFn(addBackRemovedMember);
  const [pickFor, setPickFor] = useState<Record<string, string>>({});
  async function bringBack(userId: string, name: string) {
    setBusy(true);
    try {
      const res = await addBack({ data: { leagueId, userId, teamId: pickFor[userId] || openTeams[0]?.id || null } });
      toast.success(res.teamName ? `${name} is back on ${res.teamName}.` : `${name} is back in the league. No open team, so give them one from the list.`);
      await qc.invalidateQueries({ queryKey: ["engine"] });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't add them back."); }
    finally { setBusy(false); }
  }
  const reset = useServerFn(resetInviteCode);
  const removed = useQuery({ queryKey: ["engine", "removed-members", leagueId], queryFn: () => loadRemoved({ data: { leagueId } }) });
  const [busy, setBusy] = useState(false);

  async function newCode() {
    const ok = await askConfirm({
      title: "Make a new invite code?",
      description: `The current code${inviteCode ? ` (${inviteCode})` : ""} and old invite links stop working. Anyone already in the league stays in.`,
      confirmLabel: "New code",
    });
    if (!ok) return;
    setBusy(true);
    try {
      const res = await reset({ data: { leagueId } });
      await qc.invalidateQueries({ queryKey: ["engine", "leagues"] });
      toast.success(`New invite code: ${res.inviteCode}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't change the code.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2 rounded-xl border border-border bg-surface-2/50 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0">
          <span className="block text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Invite code</span>
          <span className="num font-semibold tracking-widest">{inviteCode ?? "—"}</span>
        </span>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => void newCode()}>New code</Button>
      </div>
      {(removed.data?.removed.length ?? 0) > 0 && (
        <div>
          <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Removed — can't rejoin with the code</p>
          {removed.data!.removed.map((r) => (
            <div key={r.userId} className="space-y-1.5 py-1.5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-semibold">{r.name}</span>
                <Button size="sm" variant="ghost" disabled={busy} onClick={() => void allow({ data: { leagueId, userId: r.userId } }).then(() => { toast.success(`${r.name} can rejoin with the code.`); return removed.refetch(); })}>Let rejoin</Button>
              </div>
              <div className="flex items-center gap-2">
                {openTeams.length > 1 && (
                  <select aria-label={`Team for ${r.name}`} value={pickFor[r.userId] ?? openTeams[0]!.id} onChange={(e) => setPickFor((p) => ({ ...p, [r.userId]: e.target.value }))} className="h-9 min-w-0 flex-1 rounded-md bg-surface-2 px-2 text-xs">
                    {openTeams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                )}
                <Button size="sm" className="h-9 flex-1" disabled={busy} onClick={() => void bringBack(r.userId, r.name)}>
                  <UserPlus className="h-4 w-4" />{openTeams.length === 1 ? `Add back on ${openTeams[0]!.name}` : openTeams.length ? "Add back on team" : "Add back"}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Commissioner: list the league on Open leagues while it has empty teams. */
function OpenListingToggle({ leagueId }: { leagueId: string }) {
  const qc = useQueryClient();
  const row = useQuery({
    queryKey: ["league-open-listing", leagueId],
    queryFn: async () => {
      const { data } = await supabase.from("leagues").select("*").eq("id", leagueId).maybeSingle();
      const r = (data ?? {}) as { open_listing?: boolean; open_note?: string };
      return { open: !!r.open_listing, note: r.open_note ?? "", supported: data ? "open_listing" in data : false };
    },
  });
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!row.data?.supported) return null;
  const save = async (open: boolean) => {
    setBusy(true);
    try {
      await setLeagueOpenListing({ data: { leagueId, open, note: note ?? row.data?.note ?? "" } });
      await qc.invalidateQueries({ queryKey: ["league-open-listing", leagueId] });
      toast.success(open ? "Listed on Open leagues." : "Taken off Open leagues.");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't save."); }
    finally { setBusy(false); }
  };
  return (
    <section className="panel space-y-2 p-3">
      <div className="flex items-center gap-2">
        <Users className="h-4 w-4 text-primary" />
        <p className="flex-1 text-[13px] font-bold">Open to anyone</p>
        <span className={`text-[11px] font-semibold ${row.data.open ? "text-success" : "text-muted-foreground"}`}>{row.data.open ? "Listed" : "Private"}</span>
      </div>
      <p className="text-[11px] text-muted-foreground">List this league on Open leagues so people without a code can take an empty team. It only shows while you have empty teams.</p>
      <Input value={note ?? row.data.note} onChange={(e) => setNote(e.target.value.slice(0, 140))} placeholder="Short note (draft night, vibe, rules)" className="h-9" />
      <Button size="sm" variant={row.data.open ? "outline" : "default"} disabled={busy} onClick={() => void save(!row.data!.open)}>{row.data.open ? "Make private" : "List it"}</Button>
    </section>
  );
}

/** Commissioner: a private practice copy of the league to rehearse the offseason in (practice-league.server). */
function PracticeCopy({ leagueId, onOpen }: { leagueId: string; onOpen: (id: string) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const make = async () => {
    if (!(await askConfirm({ title: "Make a practice copy?", description: "You get a private copy of this league as it stands now. You're the only one in it. End the season, run the rookie draft and roll over there to see what will happen, without touching the real league. A copy you made before is replaced.", confirmLabel: "Make the copy" }))) return;
    setBusy(true);
    try {
      const r = await makePracticeLeague({ data: { leagueId } });
      await qc.invalidateQueries({ queryKey: ["engine"] });
      toast.success(`${r.name} is ready: ${r.teams} teams, ${r.players} players, ${r.picks} picks.`);
      onOpen(r.leagueId);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't make the copy."); }
    finally { setBusy(false); }
  };
  return (
    <section className="panel space-y-2 p-3">
      <div className="flex items-center gap-2">
        <Settings2 className="h-4 w-4 text-primary" />
        <p className="flex-1 text-[13px] font-bold">Practice copy</p>
      </div>
      <p className="text-[11px] text-muted-foreground">Rehearse the offseason before it counts. A private copy of this league where you can end the season, run the rookie draft (empty teams pick on their own) and start the next season. Your league never sees it. Delete it like any league when you're done.</p>
      <Button size="sm" disabled={busy} onClick={() => void make()}>{busy ? "Copying…" : "Make a practice copy"}</Button>
    </section>
  );
}

/** Commissioner: a public, read-only standings and scores page for this league (public-league.server). */
function PublicPageToggle({ leagueId }: { leagueId: string }) {
  const qc = useQueryClient();
  const key = ["public-page-switch", leagueId];
  const q = useQuery({ queryKey: key, queryFn: () => getPublicPageSwitch({ data: { leagueId } }) });
  const [busy, setBusy] = useState(false);
  if (!q.data) return null;
  const link = `https://bbsports.app/l/${leagueId}`;
  const save = async (on: boolean) => {
    if (on && !(await askConfirm({ title: "Make a public page?", description: "Anyone with the link can see team names, records, points and this week's scores without signing in. Rosters, trades, chat and manager names stay private.", confirmLabel: "Make it public" }))) return;
    setBusy(true);
    try { await savePublicPageSwitch({ data: { leagueId, on } }); await qc.invalidateQueries({ queryKey: key }); toast.success(on ? "Public page is on." : "Public page is off."); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't save."); }
    finally { setBusy(false); }
  };
  return (
    <section className="panel space-y-2 p-3">
      <div className="flex items-center gap-2">
        <Shield className="h-4 w-4 text-primary" />
        <p className="flex-1 text-[13px] font-bold">Public standings page</p>
        <span className={`text-[11px] font-semibold ${q.data.on ? "text-success" : "text-muted-foreground"}`}>{q.data.on ? "On" : "Off"}</span>
      </div>
      <p className="text-[11px] text-muted-foreground">A link anyone can open without an account: standings and this week's scores, team names only. Good for sharing your league.</p>
      {q.data.on && (
        <button type="button" onClick={() => { void navigator.clipboard?.writeText(link).then(() => toast.success("Link copied")); }} className="flex w-full items-center gap-2 rounded-lg bg-surface-2 px-3 py-2 text-left text-[12px]">
          <Copy className="h-3.5 w-3.5 shrink-0 text-muted-foreground" /><span className="min-w-0 flex-1 truncate">{link}</span>
        </button>
      )}
      <Button size="sm" variant={q.data.on ? "outline" : "default"} disabled={busy} onClick={() => void save(!q.data!.on)}>{q.data.on ? "Turn it off" : "Turn it on"}</Button>
    </section>
  );
}

/** Commissioner: members who are in the league but hold no team, with a one-tap fix. */
function NeedsTeam({ teams, members, busy, onAssign }: { teams: { id: string; name: string; ownerId: string | null }[]; members: { userId: string; name: string }[]; busy: string | null; onAssign: (teamId: string, userId: string) => void }) {
  const open = teams.filter((t) => !t.ownerId);
  const homeless = members.filter((m) => !teams.some((t) => t.ownerId === m.userId));
  const [pick, setPick] = useState<Record<string, string>>({});
  if (!homeless.length) return null;
  return (
    <div className="space-y-2 rounded-xl border border-warning/50 bg-warning/5 p-3">
      <p className="text-[11px] font-bold uppercase tracking-wide text-warning">{homeless.length === 1 ? "1 member has no team" : `${homeless.length} members have no team`}</p>
      {homeless.map((m) => {
        const teamId = pick[m.userId] ?? open[0]?.id ?? "";
        return (
          <div key={m.userId} className="flex flex-wrap items-center gap-2">
            <span className="min-w-0 flex-1 truncate text-sm font-semibold">{m.name}</span>
            {open.length === 0 ? (
              <span className="text-[11px] text-muted-foreground">No open teams. Clear one below or raise the league size.</span>
            ) : (
              <>
                {open.length > 1 && (
                  <select aria-label={`Team for ${m.name}`} value={teamId} onChange={(e) => setPick((p) => ({ ...p, [m.userId]: e.target.value }))} className="h-9 max-w-[45%] rounded-md bg-surface-2 px-2 text-xs">
                    {open.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                )}
                <Button size="sm" className="h-9" disabled={busy === teamId} onClick={() => onAssign(teamId, m.userId)}>
                  {open.length === 1 ? `Put on ${open[0]!.name}` : "Put on team"}
                </Button>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
