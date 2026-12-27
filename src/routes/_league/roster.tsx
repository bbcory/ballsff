import { notPlaying } from "@/lib/injury-status";
import { retrySafeSave, saveRetryDelay } from "@/lib/save-retry";
import { useTapTiming } from "@/lib/perf-client";
import { nflSlotAccepts, nflSlotBreadth } from "@/lib/nfl-slots";
import { weekList, weekName } from "@/lib/week-label";
import { useEffect, useMemo, useRef, useState } from "react";
import { ShareButton } from "@/components/chat/share-button";
import { createFileRoute, Link, useBlocker } from "@tanstack/react-router";
import { askConfirm } from "@/components/confirm-host";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { irEligible } from "@/lib/ir-rules";
import { ShortcutChips } from "@/components/league/league-pulse";
import { AutoSubRow } from "@/components/league/my-team/auto-sub-row";
import { AlertTriangle, ArrowLeftRight, CalendarDays, ChevronLeft, ChevronRight, Clock3, LockKeyhole, Maximize2, Newspaper, Pencil, Plus, Settings, ShieldCheck, Sparkles, Users, Wand2, ChevronDown } from "lucide-react";
import { toast } from "sonner";

import { TeamLogo } from "@/components/league/identity";
import { logAction } from "@/lib/activity";
import { TeamEditDialog, type EditableTeam } from "@/components/league/team-edit-sheet";
import { LiveStatusBar } from "@/components/league/live-status-bar";
import { lineupAlerts } from "@/components/league/lineup-alerts";
import { bestLineup } from "@/lib/lineup-fill";
import { benchPointsLeft } from "@/lib/bench-left";
import { DraftGradePopup } from "@/components/draft/draft-grade-popup";
import { CompactGroup, FullRoster, LineupRow, RowGroup, type CompactItem, type FullPick } from "@/components/league/my-team/lineup-row";
import { MoveSheet, type MoveOption } from "@/components/league/my-team/move-sheet";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useOpenPlayer } from "@/lib/player-sheet";
import { useActiveLeague } from "@/lib/active-league";
import { MyPlayoffOddsCard } from "@/components/league/playoff-odds";
import { TaxiButton, TaxiSheet, TaxiSquadSection, useTaxiBoard, useTaxiMoves } from "@/components/league/my-team/taxi-squad";
import { dynastyOverviewQuery, taxiBoardQuery } from "@/lib/dynasty-queries";
import {
  leagueBundleQuery,
  leagueSettingsQuery,
  leagueWaiversQuery,
  leagueWatchlistQuery,
  invalidateLineup,
  invalidateRosterMove,
  myMatchupQuery,
  myTeamOpenQuery,
  removePlayerFromTeamWeekCache,
  teamWeekQuery,
  weekInfoQuery,
} from "@/lib/engine-queries";
import { lastMyTeam, rememberMyTeam, storedActiveLeagueId } from "@/lib/my-team-cache";
import { startActiveHoopsWeekFn } from "@/lib/hoops.functions";
import { needsOverride, seatLineup } from "@/lib/commish-edit";
import { rosterAddDrop, saveTeamLineup, setPlayerTradeBlock } from "@/lib/engine.functions";
import { clearPendingAdd, getPendingAdd, type PendingAdd } from "@/lib/pending-add";
import type { PlayerRow } from "@/lib/lineup.server";
import { breakingNewsQuery } from "@/lib/news-queries";
import { winChance } from "@/lib/win-probability";
import { canFill, isDailySport, startWord, type DailySport } from "@/lib/fantasy-sports";
import { HoopsStreams, HoopsWeekGrid } from "@/components/league/hoops-planner";
import { haptic } from "@/lib/haptics";
import { CountUp } from "@/components/count-up";

export const Route = createFileRoute("/_league/roster")({
  head: () => ({
    meta: [
      { title: "My Team — BB Sports" },
      { name: "description", content: "Set your starters, check live points and manage Bench and IR for your fantasy team." },
      { property: "og:title", content: "My Team — BB Sports" },
      { property: "og:description", content: "Set your starters, check live points and manage Bench and IR for your fantasy team." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  // ?team=<id> opens any team in the league in this same view (read-only unless it's yours).
  // ?edit=1 (Commissioner → Lineups → Edit) opens that team in commissioner edit mode.
  // ?league=<id> (injury alerts) switches to that league first.
  validateSearch: (s: Record<string, unknown>): { team?: string; edit?: number; league?: string } => ({
    ...(typeof s["team"] === "string" && /^[0-9a-f-]{36}$/i.test(s["team"]) ? { team: s["team"] } : {}),
    ...(typeof s["league"] === "string" && /^[0-9a-f-]{36}$/i.test(s["league"]) ? { league: s["league"] } : {}),
    ...(s["edit"] === 1 || s["edit"] === "1" ? { edit: 1 } : {}),
  }),
  // Start loading the lineup the moment the tab is touched (intent preload).
  loader: ({ context }) => {
    if (typeof window === "undefined") return;
    const leagueId = storedActiveLeagueId();
    if (leagueId) void context.queryClient.prefetchQuery(myTeamOpenQuery(context.queryClient, leagueId));
  },
  component: MyTeamPage,
});


function slotAccepts(slot: string, position: string, sport: "nfl" | DailySport) {
  if (slot === "BN") return true;
  if (isDailySport(sport)) {
    if (slot === "IR") return true;
    return canFill(sport, slot, position.split("/"));
  }
  return nflSlotAccepts(slot, position);
}


function compactTime(iso: string) {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (!Number.isFinite(minutes) || minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `${hours}h` : `${Math.round(hours / 24)}d`;
}

/** His game is on or over. */
const hasStarted = (p: PlayerRow | null | undefined) => Boolean(p && (p.gameStatus === "in" || p.gameStatus === "post"));
const isStarterSlot = (slot: string) => slot !== "BN" && slot !== "IR";
const PERIODS: Record<string, number> = { nhl: 3, mlb: 9 };

function MyTeamPage() {
  const { activeLeagueId, activeLeague } = useActiveLeague();
  const sport: "nfl" | DailySport = isDailySport(activeLeague?.sport) ? (activeLeague!.sport as DailySport) : "nfl";
  const openPlayer = useOpenPlayer();
  const qc = useQueryClient();

  // Paint the last-seen lineup instantly, then refresh behind it.
  const [snapshot, setSnapshot] = useState<ReturnType<typeof lastMyTeam<unknown>>>(undefined);
  useEffect(() => {
    const snap = lastMyTeam(activeLeagueId);
    setSnapshot(snap);
    if (snap) {
      const key = ["engine", "teamweek", activeLeagueId, snap.teamId, snap.week];
      if (!qc.getQueryData(key)) qc.setQueryData(key, snap.data, { updatedAt: 0 });
    }
  }, [activeLeagueId, qc]);

  const [hoopsView, setHoopsView] = useState<"day" | "week">("day");
  const open = useQuery(myTeamOpenQuery(qc, activeLeagueId));
  const bundle = useQuery(leagueBundleQuery(activeLeagueId));
  const info = useQuery(weekInfoQuery(activeLeagueId));
  const waivers = useQuery(leagueWaiversQuery(activeLeagueId));
  const role = bundle.data?.role ?? null;
  const isCommish = role === "commissioner" || role === "co_commissioner";
  const leagueTeams = bundle.data?.teams ?? [];
  const myTeamId = bundle.data?.myTeamId ?? open.data?.teamId ?? snapshot?.teamId ?? null;
  const routeSearch = Route.useSearch();
  const { leagues: myLeagues, switchLeague } = useActiveLeague();
  useEffect(() => {
    const l = routeSearch.league;
    if (l && l !== activeLeagueId && myLeagues.some((x) => x.id === l)) switchLeague(l);
  }, [routeSearch.league, activeLeagueId, myLeagues]); // eslint-disable-line react-hooks/exhaustive-deps
  const urlTeam = routeSearch.team ?? null;
  const urlEdit = routeSearch.edit === 1;
  const [pickedTeamId, setPickedTeamId] = useState<string | null>(urlTeam);
  // Commissioner editing (from Commissioner tools) vs just looking at another team.
  const [commishEdit, setCommishEdit] = useState(urlEdit);
  // The team list opens inside the commissioner menu. As a fly-out it opened to the left of the menu and ran off the screen on phones (Dec 12, 2026).
  const [pickTeamOpen, setPickTeamOpen] = useState(false);
  useEffect(() => { if (urlTeam) { setPickedTeamId(urlTeam); setCommishEdit(urlEdit); } }, [urlTeam, urlEdit]);
  const [override, setOverride] = useState(false);
  const teamId = pickedTeamId ?? myTeamId ?? (isCommish ? leagueTeams[0]?.id ?? null : null);
  const editingOther = Boolean(teamId && myTeamId && teamId !== myTeamId && isCommish && commishEdit);
  /** Someone else's team, opened to look: same screen, nothing editable, taps open the player card. */
  const viewOnly = Boolean(teamId && teamId !== myTeamId && !(isCommish && (commishEdit || !myTeamId)));
  const lookAt = (id: string) => { setPickedTeamId(id); setCommishEdit(false); setPickedWeek(null); };
  const [pickedWeek, setPickedWeek] = useState<number | null>(null);
  const currentWeek = info.data?.week ?? open.data?.week ?? snapshot?.week ?? null;
  const week = pickedWeek ?? currentWeek;
  const totalWeeks = info.data?.weeks ?? snapshot?.weeks ?? 14;
  const firstWeek = info.data?.first ?? 1;
  const [teamEditOpen, setTeamEditOpen] = useState(false);
  const editableTeam = (leagueTeams.find((t) => t.id === teamId) ?? null) as EditableTeam | null;
  const canEditTeam = Boolean(editableTeam && !viewOnly && (teamId === myTeamId || isCommish));

  // The one-trip open request fills the default view; only extra views fetch on their own.
  const isPastWeek = (w: number | null) => Boolean(w && currentWeek && w < currentWeek);
  const twOptions = teamWeekQuery(activeLeagueId, teamId, week, isPastWeek(week));
  const teamWeek = useQuery({ ...twOptions, enabled: Boolean(twOptions.enabled && (open.isFetched || pickedTeamId || pickedWeek || bundle.data?.myTeamId === null)) });
  useTapTiming("my team", teamWeek.isPlaceholderData ? undefined : teamWeek.dataUpdatedAt, activeLeagueId);
  const matchup = useQuery({ ...myMatchupQuery(activeLeagueId), enabled: Boolean(activeLeagueId && !editingOther && week === currentWeek) });
  // Load the weeks either side once this one is in, so the week arrows switch at once.
  const teamWeekReady = Boolean(teamWeek.data);
  // Two weeks each way, nearest first, ONE AT A TIME (Dec 25, 2026). They used to go out together with the screen's
  // own reads: 8 weeks and 2 teams at once is 60-odd trips to a small database, and every one of them, including
  // the screen you were waiting for, came back slower. Not while a commissioner goes team to team on one week.
  useEffect(() => {
    if (!teamWeekReady || !activeLeagueId || !teamId || !week || commishEdit) return;
    let stop = false;
    const order = [week + 1, week - 1, week + 2, week - 2].filter((w) => w >= firstWeek && w <= totalWeeks);
    const t = window.setTimeout(async () => {
      for (const w of order) {
        if (stop || document.visibilityState !== "visible") return;
        await qc.prefetchQuery({ ...teamWeekQuery(activeLeagueId, teamId, w, isPastWeek(w)), staleTime: isPastWeek(w) ? 30 * 60_000 : 60_000 });
      }
    }, 900);
    return () => { stop = true; window.clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teamWeekReady, activeLeagueId, teamId, week, firstWeek, totalWeeks, currentWeek, commishEdit, qc]);
  // The team on each side, so flipping doesn't wait: right away while a commissioner is going team to team (the
  // next one first), later and one at a time otherwise. Only two: every team on every visit (Dec 5) was a lot of
  // extra server work for the whole league on a Sunday morning; don't widen this again without measuring.
  const teamIdsKey = leagueTeams.map((t) => t.id).join(",");
  useEffect(() => {
    if (!teamWeekReady || !activeLeagueId || !teamId || !week || leagueTeams.length < 2 || leagueTeams.length > 16) return;
    let stop = false;
    const at = Math.max(0, leagueTeams.findIndex((t) => t.id === teamId));
    const near = (d: number) => leagueTeams[(at + d + leagueTeams.length) % leagueTeams.length]!.id;
    const ids = [...new Set([near(1), near(-1)])].filter((id) => id !== teamId);
    const dynastyTaxi = sport === "nfl" && activeLeague?.isDynasty !== false;
    const t = window.setTimeout(async () => {
      for (const id of ids) {
        if (stop || document.visibilityState !== "visible") return;
        await qc.prefetchQuery({ ...teamWeekQuery(activeLeagueId, id, week, isPastWeek(week)), staleTime: isPastWeek(week) ? 30 * 60_000 : 60_000 });
        if (dynastyTaxi && !stop) { const tq = taxiBoardQuery(activeLeagueId, id, true); await qc.prefetchQuery({ queryKey: tq.queryKey, queryFn: tq.queryFn!, staleTime: 60_000 }); }
      }
    }, commishEdit ? 0 : 3_500);
    return () => { stop = true; window.clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teamWeekReady, activeLeagueId, teamId, week, teamIdsKey, commishEdit, qc]);
  const rosterNews = useQuery(breakingNewsQuery(30, sport));
  const watch = useQuery(leagueWatchlistQuery(activeLeagueId));
  const leagueRules = useQuery(leagueSettingsQuery(activeLeagueId));
  const bestBall = Boolean(leagueRules.data?.settings?.schedule?.best_ball);
  // Week grid: sports with games most days. College plays once a week, so its single day view is the week.
  // Best ball leagues have no lineup to plan.
  // Weekly-lock leagues set one lineup for the week, so there's no day-by-day grid or daily streaming either.
  const weeklyLock = sport !== "nfl" && sport !== "ncaaf" && (leagueRules.data?.settings?.lockLineupsAt === "weekly" || leagueRules.data?.settings?.lockLineupsAt === "weekly_time");
  const weekPlanner = (sport === "nba" || sport === "nhl" || sport === "mlb") && !bestBall && !weeklyLock;

  // Dynasty taxi squad (football): shown for whichever team is on screen; the moves only on a team you manage.
  const taxiBoard = useTaxiBoard(activeLeagueId, teamId ?? null, sport === "nfl" && activeLeague?.isDynasty !== false).data;
  const taxiMoves = useTaxiMoves(activeLeagueId, teamId ?? null);
  const [taxiOpen, setTaxiOpen] = useState(false);
  const [draft, setDraft] = useState<Record<string, string | null>>({});
  const [sheet, setSheet] = useState<{ kind: "slot" | "free"; id: string } | null>(null);
  const [dropPlayer, setDropPlayer] = useState<PlayerRow | null>(null);
  const [fullOpen, setFullOpen] = useState(false);
  // The team's draft picks for the whole-roster screen (dynasty and keeper leagues): what it
  // holds, and its own picks that now belong to someone else. Loaded when that screen opens.
  const overview = useQuery({ ...dynastyOverviewQuery(activeLeagueId), enabled: fullOpen && sport === "nfl" && activeLeague?.isDynasty !== false });
  const fullPicks = useMemo((): FullPick[] | null => {
    const d = overview.data as unknown as { enabled?: boolean; picks?: { id: string; season: number; round: number; slot: number | null; projectedSlot?: number | null; originalTeamId: string; currentTeamId: string; used: boolean }[] } | undefined;
    if (!d?.enabled || !d.picks || !teamId) return null;
    const abbr = (id: string) => (leagueTeams.find((t) => t.id === id) as { abbr?: string; name?: string } | undefined)?.abbr ?? "?";
    const ord = (r: number) => (r === 1 ? "1st" : r === 2 ? "2nd" : r === 3 ? "3rd" : `${r}th`);
    const label = (k: { round: number; slot: number | null; projectedSlot?: number | null }) => (k.slot ? `${k.round}.${String(k.slot).padStart(2, "0")}` : k.projectedSlot ? `${ord(k.round)} ~${k.round}.${String(k.projectedSlot).padStart(2, "0")}` : ord(k.round));
    return d.picks
      .filter((k) => !k.used && (k.currentTeamId === teamId || k.originalTeamId === teamId))
      .sort((a, b) => a.season - b.season || a.round - b.round || (a.slot ?? a.projectedSlot ?? 99) - (b.slot ?? b.projectedSlot ?? 99))
      .map((k) => ({ id: k.id, season: k.season, label: label(k), from: k.currentTeamId === teamId && k.originalTeamId !== teamId ? abbr(k.originalTeamId) : undefined, away: k.currentTeamId !== teamId ? abbr(k.currentTeamId) : undefined }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overview.data, teamId, teamIdsKey]);

  const blockToggle = useServerFn(setPlayerTradeBlock);
  const blockedIds = useMemo(
    () => new Set((watch.data?.tradeBlock ?? []).filter((b) => b.teamId === teamId).map((b) => b.playerId)),
    [watch.data, teamId],
  );
  async function toggleBlock(playerId: string, onBlock: boolean) {
    if (!activeLeagueId) return;
    try {
      await blockToggle({ data: { leagueId: activeLeagueId, playerId, onBlock } });
      await qc.invalidateQueries({ queryKey: ["engine", "watchlist", activeLeagueId] });
      toast.success(onBlock ? "Listed on the trade block." : "Removed from the trade block.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update the trade block.");
    }
  }

  const data = teamWeek.data;
  const viewKey = `${teamId ?? ""}:${week ?? ""}`;
  const serverOriginal = useMemo(
    () => Object.fromEntries((data?.slots ?? []).map((s) => [s.slotId, s.player?.id ?? null])) as Record<string, string | null>,
    [data],
  );
  // A lineup you just saved is the truth until the server's copy catches up. Without this, a copy of the team
  // that was built a moment before the save could arrive after it and snap the screen back to the old lineup,
  // which looked exactly like the save not working.
  // One per team and week, so a commissioner can save one team, fix the next and come back.
  const [savedAll, setSavedAll] = useState<Record<string, { slots: Record<string, string | null>; until: number }>>({});
  const saved = savedAll[viewKey] ?? null;
  const setSaved = (key: string, v: { slots: Record<string, string | null>; until: number } | null) =>
    setSavedAll((cur) => {
      const next = { ...cur };
      if (v) next[key] = v; else delete next[key];
      return next;
    });
  // Someone in the saved lineup has since left the team (dropped, traded): the server's copy is the better one.
  const allHere = useMemo(() => {
    if (!saved || !data) return true;
    const here = new Set([...data.slots.flatMap((x) => (x.player ? [x.player.id] : [])), ...(data.unassigned ?? []).map((p) => p.id)]);
    return Object.values(saved.slots).every((id) => !id || here.has(id));
  }, [saved, data]);
  const holding = Boolean(saved && allHere && Date.now() < saved.until && sameSpots(saved.slots, serverOriginal) === false);
  const original = holding && saved ? saved.slots : serverOriginal;
  useEffect(() => {
    if (!saved) return;
    const state = Date.now() >= saved.until ? null : sameSpots(saved.slots, serverOriginal);
    // Caught up, a different screen, a different set of spots, or it has been long enough: back to the server's copy.
    if (state === null || !allHere) return setSaved(viewKey, null);
    // On screen it matches, but that can be the copy this phone just filled in itself: a slower, older answer may
    // still arrive, so keep holding until the time is up.
    if (state === true) return;
    const t = setTimeout(() => {
      void teamWeek.refetch();
      setSavedAll((cur) => ({ ...cur }));
    }, 2500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedAll, allHere, serverOriginal, viewKey]);
  // Live games refetch this screen every 10 s. Keep the moves you've made but
  // haven't saved; take the server's copy for every slot you didn't touch.
  // A different team or week starts clean.
  const lastOriginal = useRef<{ key: string; slots: Record<string, string | null> } | null>(null);
  useEffect(() => {
    const prev = lastOriginal.current;
    lastOriginal.current = { key: viewKey, slots: original };
    if (!prev || prev.key !== viewKey) {
      setDraft(original);
      setSheet(null);
      return;
    }
    const onRoster = new Set<string>([
      ...(data?.slots ?? []).flatMap((s) => (s.player ? [s.player.id] : [])),
      ...(data?.unassigned ?? []).map((p) => p.id),
    ]);
    setDraft((cur) => {
      const next: Record<string, string | null> = {};
      const used = new Set<string>();
      // Slots you changed win, as long as the player is still on the roster.
      for (const slotId of Object.keys(original)) {
        const mine = cur[slotId] ?? null;
        const moved = (prev.slots[slotId] ?? null) !== mine;
        if (moved && (mine === null || onRoster.has(mine))) {
          next[slotId] = mine;
          if (mine) used.add(mine);
        }
      }
      for (const slotId of Object.keys(original)) {
        if (slotId in next) continue;
        const server = original[slotId] ?? null;
        next[slotId] = server && !used.has(server) ? server : null;
        if (server) used.add(server);
      }
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [original, viewKey]);

  // Keep the device copy fresh for the next open (own team, current week only).
  useEffect(() => {
    if (!data || !teamId || !week || teamId !== myTeamId || week !== currentWeek) return;
    rememberMyTeam(activeLeagueId, { teamId, week, weeks: totalWeeks, season: data.season, data });
  }, [data, teamId, week, myTeamId, currentWeek, activeLeagueId, totalWeeks]);

  const roster = useMemo(() => {
    const rows = (data?.slots ?? []).flatMap((s) => (s.player ? [s.player] : []));
    return [...rows, ...(data?.unassigned ?? [])];
  }, [data]);
  const playerById = useMemo(() => new Map(roster.map((player) => [player.id, player])), [roster]);

  // Nobody waits on a lineup save (Dec 27, 2026, Cory: "needs to be instant"; it used to follow the quickSaves switch).
  type LineupSave = { key: string; seq: number; teamId: string; week: number; name: string; override: boolean; slots: Record<string, string | null> };
  // Saves can overlap now. They reach the server one at a time, in the order tapped (`scope`), and only the newest one
  // for a team and week speaks for the screen. `base` is the last lineup the server is known to have: what a refused
  // save goes back to, even when an earlier one was still on its way.
  const seqs = useRef<Record<string, number>>({});
  const base = useRef<Record<string, { slots: Record<string, string | null> | null; copy: unknown }>>({});
  const viewNow = useRef(viewKey);
  viewNow.current = viewKey;
  const save = useMutation({
    meta: { speedLabel: "Lineup save" },
    scope: { id: `lineup:${activeLeagueId ?? ""}` },
    // A save that never reached the server (signal dropped) is sent again by itself, twice at most.
    // Safe to repeat: it writes the whole lineup. A save the server refused is never retried.
    retry: retrySafeSave,
    retryDelay: saveRetryDelay,
    // The lineup counts as saved the moment Save is tapped, so the bar
    // goes away at once. If the server then says no, onError puts the unsaved changes back.
    onMutate: (sent: LineupSave) => {
      const before = lastOriginal.current;
      // The phone's own copy of that team shows the new lineup too, so flipping away and back does as well.
      const copyKey = ["engine", "teamweek", activeLeagueId, sent.teamId, sent.week];
      const copy = qc.getQueryData<NonNullable<typeof data>>(copyKey);
      base.current[sent.key] ??= { slots: before?.key === sent.key ? before.slots : null, copy };
      if (copy) qc.setQueryData(copyKey, seatLineup(copy as never, sent.slots));
      lastOriginal.current = { key: sent.key, slots: sent.slots };
      setSaved(sent.key, { slots: sent.slots, until: Date.now() + 60_000 });
      return { copyKey };
    },
    // Everything the save needs travels with it. It used to read the screen when it ran, so a retry after
    // flipping to the next team would have sent the wrong team's lineup.
    mutationFn: async (sent: LineupSave) => {
      await saveTeamLineup({
        data: {
          leagueId: activeLeagueId!,
          teamId: sent.teamId,
          week: sent.week,
          override: sent.override,
          assignments: Object.entries(sent.slots).map(([slotId, playerId]) => ({ slotId, playerId })),
        },
      });
      return sent;
    },
    onSuccess: (sent) => {
      // A newer save is right behind this one: it will do the talking.
      if (seqs.current[sent.key] !== sent.seq) {
        const was = base.current[sent.key]?.copy;
        base.current[sent.key] = { slots: sent.slots, copy: was ? seatLineup(was as never, sent.slots) : was };
        return;
      }
      delete base.current[sent.key];
      logAction("Lineup saved", { week: sent.week });
      haptic("success"); toast.success(sent.key === viewNow.current ? "Lineup saved." : `${sent.name}: lineup saved.`);
      // Saved: what was sent is now the lineup, whatever copy of the team arrives next.
      setSaved(sent.key, { slots: sent.slots, until: Date.now() + 45_000 });
      if (sent.key === viewNow.current) lastOriginal.current = { key: sent.key, slots: sent.slots };
      void invalidateLineup(qc, activeLeagueId);
    },
    onError: (e: Error, sent, ctx) => {
      // A newer save, holding the whole lineup, is right behind this one: its answer is the one that counts.
      if (seqs.current[sent.key] !== sent.seq) return;
      const back = base.current[sent.key];
      delete base.current[sent.key];
      if (ctx) {
        setSaved(sent.key, null);
        if (back?.copy) qc.setQueryData(ctx.copyKey, back.copy);
        haptic("warning");
        // Already on another team: that team's changes are gone from the screen, so say whose it was.
        if (sent.key !== viewNow.current) {
          void qc.invalidateQueries({ queryKey: ["engine", "teamweek", activeLeagueId, sent.teamId] });
          toast.error(`${sent.name} didn't save. ${e.message || "Go back and try again."}`, { duration: 10_000 });
          return;
        }
        // Roll back: the screen compares against the lineup from before the tap again, so every
        // move made is still there and shows as unsaved.
        if (back?.slots) lastOriginal.current = { key: sent.key, slots: back.slots };
        toast.error(`${e.message || "Your lineup didn't save."} Your changes are still here: tap Save to try again.`, { duration: 8000 });
        return;
      }
      toast.error(e.message || "Your lineup didn't save. Try again.");
    },
  });
  /** Save what's on screen, then do `next` straight away. */
  function saveNow(next?: () => void) {
    if (!teamId || !week) return;
    const byId = new Map(roster.map((p) => [p.id, p]));
    const auto = isCommish && commishEdit && needsOverride({
      before: original,
      after: draft,
      started: (id) => hasStarted(byId.get(id)),
      lineupStatus: data?.status,
      pastWeek: isPastWeek(week),
    });
    const seq = (seqs.current[viewKey] ?? 0) + 1;
    seqs.current[viewKey] = seq;
    const sent: LineupSave = { key: viewKey, seq, teamId, week, name: data?.team?.name ?? "That team", override: isCommish && (override || auto), slots: { ...draft } };
    save.mutate(sent);
    next?.();
  }

  const fillWeekFn = useServerFn(startActiveHoopsWeekFn);
  const fillWeek = useMutation({
    mutationFn: () => fillWeekFn({ data: { leagueId: activeLeagueId!, teamId: teamId!, week: week! } }),
    onSuccess: (r) => {
      if (r.days) toast.success(`Best lineup set for ${r.days} day${r.days === 1 ? "" : "s"}.`);
      else toast.info("This week is already over.");
      void invalidateLineup(qc, activeLeagueId);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // A player someone tried to add from the Players tab while their roster was full.
  const [pending, setPending] = useState<PendingAdd | null>(null);
  useEffect(() => {
    setPending(getPendingAdd(activeLeagueId));
  }, [activeLeagueId]);

  const drop = useMutation({
    meta: { speedLabel: "Drop player" },
    mutationFn: (playerId: string) =>
      rosterAddDrop({
        data: {
          leagueId: activeLeagueId!,
          teamId: teamId!,
          dropPlayerId: playerId,
          addPlayerId: pending && teamId === myTeamId ? pending.playerId : null,
        },
      }),
    onMutate: (playerId) => {
      removePlayerFromTeamWeekCache(qc, activeLeagueId, teamId, playerId);
    },
    onSuccess: () => {
      toast.success(pending ? `Dropped and added ${pending.playerName}.` : "Player dropped.");
      if (pending) {
        clearPendingAdd();
        setPending(null);
      }
      void invalidateRosterMove(qc, activeLeagueId);
    },
    onError: (e: Error) => {
      void qc.invalidateQueries({ queryKey: ["engine", "teamweek", activeLeagueId, teamId] });
      toast.error(e.message);
    },
  });

  const slots = data?.slots ?? [];
  const slotById = new Map(slots.map((slot) => [slot.slotId, slot]));
  const occupant = (slotId: string) => {
    const id = draft[slotId];
    return id ? playerById.get(id) ?? null : null;
  };

  // Editing as commissioner is past the locks already: no separate "override" to find first.
  const locksOff = isCommish && (override || commishEdit);
  function playerLocked(player: PlayerRow | null | undefined) {
    return !locksOff && hasStarted(player);
  }
  function canMove(player: PlayerRow | null | undefined, destination: string) {
    if (!player) return true;
    if (playerLocked(player)) return false;
    if (!slotAccepts(destination, player.position, sport)) return false;
    // The league's IR rule (ir-rules.ts); basketball has no separate IR list, so "IR only" means Out there.
    const rule = leagueRules.data?.settings?.waivers?.ir_rule;
    return destination !== "IR" || irEligible(player.injury, sport !== "nfl" && sport !== "ncaaf" && rule === "ir_only" ? "out" : rule);
  }

  function applyBestLineup() {
    const meta = new Map(
      roster.map((p) => [
        p.id,
        {
          id: p.id,
          projected: p.projected ?? 0,
          available: p.gameStatus === "pre" && !notPlaying(p.injury ?? ""),
          // "Best lineup" never benches someone for having played, even with the locks off.
          locked: hasStarted(p),
        },
      ]),
    );
    const next = bestLineup(
      slots.map((s) => ({ id: s.slotId, slot: s.slot, playerId: draft[s.slotId] ?? null })),
      meta,
      (slot, id) => slotAccepts(slot, playerById.get(id)?.position ?? "", sport),
      (slot) => (slot === "UTIL" ? 3 : slot === "G" || slot === "F" ? 2 : nflSlotBreadth(slot)),
    );
    setDraft(Object.fromEntries(next.map((s) => [s.id, s.playerId])));
    toast.success("Best lineup set — tap Save to keep it.");
  }

  const assignedIds = new Set(Object.values(draft).filter(Boolean) as string[]);
  const dirtyNow = slots.some((s) => (draft[s.slotId] ?? null) !== (original[s.slotId] ?? null));
  // Don't lose an unsaved lineup to a stray tab tap.
  useBlocker({
    shouldBlockFn: async () => {
      if (!dirtyNow) return false;
      const leave = await askConfirm({
        title: "Leave without saving?",
        description: "Your lineup changes haven't been saved.",
        confirmLabel: "Leave",
        cancelLabel: "Stay",
        destructive: true,
      });
      return !leave;
    },
    enableBeforeUnload: () => dirtyNow,
  });
  const needsSpot = roster.filter((p) => !assignedIds.has(p.id));
  const dirty = slots.some((s) => (draft[s.slotId] ?? null) !== (original[s.slotId] ?? null));
  const changedSlots = new Set(slots.filter((s) => (draft[s.slotId] ?? null) !== (original[s.slotId] ?? null)).map((s) => s.slotId));

  // ---- Move sheet options -------------------------------------------------
  const sheetSlot = sheet?.kind === "slot" ? slotById.get(sheet.id) ?? null : null;
  const sheetPlayer = sheet?.kind === "slot" ? (sheetSlot ? occupant(sheetSlot.slotId) : null) : sheet ? playerById.get(sheet.id) ?? null : null;
  const sheetOptions: MoveOption[] = useMemo(() => {
    if (!sheet) return [];
    const out: MoveOption[] = [];
    if (sheet.kind === "free") {
      const p = playerById.get(sheet.id);
      for (const t of slots) {
        const occ = occupant(t.slotId);
        if (canMove(p, t.slot) && !playerLocked(occ)) out.push({ slotId: t.slotId, slot: t.slot, occupant: occ });
      }
    } else if (sheetSlot) {
      const p = occupant(sheetSlot.slotId);
      for (const t of slots) {
        if (t.slotId === sheetSlot.slotId) continue;
        const occ = occupant(t.slotId);
        if (!p && !occ) continue;
        if (canMove(p, t.slot) && canMove(occ, sheetSlot.slot) && !playerLocked(occ)) out.push({ slotId: t.slotId, slot: t.slot, occupant: occ });
      }
      if (!p) {
        for (const f of needsSpot) if (canMove(f, sheetSlot.slot)) out.push({ slotId: `free:${f.id}`, slot: "NEW", occupant: f });
      }
    }
    // One "empty" choice per slot type is enough.
    const seenEmpty = new Set<string>();
    for (let i = out.length - 1; i >= 0; i--) {
      const o = out[i]!;
      if (o.occupant) continue;
      if (seenEmpty.has(o.slot)) out.splice(i, 1);
      else seenEmpty.add(o.slot);
    }
    // Mark the single best move: strongest player into a starting spot, or weakest starter out.
    const fromStarter = sheetSlot ? isStarterSlot(sheetSlot.slot) : false;
    const mineProj = sheetPlayer?.liveProjected ?? 0;
    let best: MoveOption | null = null;
    for (const o of out) {
      const proj = o.occupant?.liveProjected ?? 0;
      const available = o.occupant && o.occupant.gameStatus === "pre" && !notPlaying(o.occupant.injury);
      if (fromStarter || !sheetPlayer) {
        if (available && proj > (sheetPlayer && !notPlaying(sheetPlayer.injury) ? mineProj : -1) && (!best || proj > (best.occupant?.liveProjected ?? 0))) best = o;
      } else if (isStarterSlot(o.slot) && proj < mineProj && sheetPlayer.gameStatus === "pre" && !notPlaying(sheetPlayer.injury)) {
        if (!best || proj < (best.occupant?.liveProjected ?? Infinity)) best = o;
      }
    }
    return out
      .map((o) => ({ ...o, best: o === best }))
      .sort((a, b) => Number(b.best) - Number(a.best) || Number(isStarterSlot(b.slot)) - Number(isStarterSlot(a.slot)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheet, draft, slots, playerById, override, commishEdit]);

  function applyMove(targetId: string) {
    if (!sheet) return;
    if (sheet.kind === "free") {
      setDraft((cur) => ({ ...cur, [targetId]: sheet.id }));
    } else if (targetId.startsWith("free:")) {
      setDraft((cur) => ({ ...cur, [sheet.id]: targetId.slice(5) }));
    } else {
      setDraft((cur) => ({ ...cur, [sheet.id]: cur[targetId] ?? null, [targetId]: cur[sheet.id] ?? null }));
    }
    setSheet(null);
  }

  if (!teamId) {
    if (open.isPending || bundle.isPending) return <MyTeamSkeleton />;
    return <div className="mx-auto max-w-sm px-1 py-8 text-center">
      <p className="text-sm font-semibold">You're viewing this league without a team</p>
      <p className="mt-1 text-xs text-muted-foreground">You can still follow along: standings, matchups, trades and awards are all open. Setting a lineup, adding players and trading need a team — ask the commissioner for an invite to an open team.</p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Link to="/standings" className="rounded-lg border border-border bg-surface-2 py-2 text-xs font-semibold">Standings</Link>
        <Link to="/matchups" className="rounded-lg border border-border bg-surface-2 py-2 text-xs font-semibold">Matchups</Link>
        <Link to="/trades" className="rounded-lg border border-border bg-surface-2 py-2 text-xs font-semibold">Trades</Link>
        <Link to="/superlatives" className="rounded-lg border border-border bg-surface-2 py-2 text-xs font-semibold">Superlatives</Link>
      </div>
      <Link to="/leagues" className="mt-3 block text-xs font-semibold text-primary">Back to my leagues</Link>
    </div>;
  }

  const starters = slots.filter((s) => isStarterSlot(s.slot));
  const bench = slots.filter((s) => s.slot === "BN");
  const ir = slots.filter((s) => s.slot === "IR");
  const alerts = lineupAlerts(
    starters.map((s) => ({ slot: s.slot, player: occupant(s.slotId) })),
    bench.flatMap((s) => {
      const p = occupant(s.slotId);
      return p ? [p] : [];
    }),
  ).filter((a) => a.tone !== "info").slice(0, 2);
  // Players sitting on IR who no longer qualify under the league's rule (ir-rules.ts). With the
  // healthy-IR lock on, the team can't add anyone until they move; without it this is just a heads-up.
  const irRuleNow = leagueRules.data?.settings?.waivers?.ir_rule;
  const irLock = Boolean(leagueRules.data?.settings?.waivers?.ir_healthy_lock) && sport === "nfl";
  const healthyOnIrNow = sport === "nfl" ? ir.flatMap((s) => { const p = occupant(s.slotId); return p && !irEligible(p.injury, irRuleNow) ? [p] : []; }) : [];
  if (healthyOnIrNow.length && teamId === myTeamId) {
    const names = healthyOnIrNow.map((p) => p.name).join(", ");
    alerts.unshift(irLock
      ? { tone: "bad" as const, text: `${names} no longer ${healthyOnIrNow.length === 1 ? "qualifies" : "qualify"} for IR. Move ${healthyOnIrNow.length === 1 ? "him" : "them"} off IR before you can add players.` }
      : { tone: "warn" as const, text: `${names} no longer ${healthyOnIrNow.length === 1 ? "qualifies" : "qualify"} for IR. ${healthyOnIrNow.length === 1 ? "He" : "They"} can stay, but can't be moved back on once moved off.` });
  }

  const depthPositions = sport === "nba" ? ["G", "F", "C"] : sport === "nhl" ? ["F", "D", "G"] : sport === "mlb" ? ["IF", "OF", "SP", "RP"] : ["QB", "RB", "WR", "TE"];
  const depth = depthPositions.map((position) => {
    const players = roster.filter((p) => {
      const pos = p.position.split("/");
      if (sport === "nba") return position === "G" ? /PG|SG/.test(p.position) : position === "F" ? /SF|PF/.test(p.position) : pos.includes("C");
      if (sport === "nhl") return position === "G" ? pos.includes("G") : position === "D" ? pos.includes("D") : pos.some((x) => ["C", "LW", "RW"].includes(x));
      if (sport === "mlb") return position === "OF" ? pos.includes("OF") : position === "SP" ? pos.includes("SP") : position === "RP" ? pos.includes("RP") && !pos.includes("SP") : pos.some((x) => ["C", "1B", "2B", "3B", "SS", "DH"].includes(x));
      return p.position === position;
    });
    const healthy = players.filter((p) => !notPlaying(p.injury ?? "")).length;
    return { position, count: players.length, healthy, thin: healthy < (position === "RB" || position === "WR" ? 2 : 1) };
  });
  // Match by player id only (NFL wire ids, ESPN athlete ids for daily sports) —
  // last-name matching put every "Brown" headline under your team.
  const rosterIds = new Set(roster.map((p) => p.id));
  const relevantNews = (rosterNews.data?.items ?? []).filter((item) =>
    [...(item.playerIds ?? []), ...(item.athleteIds ?? [])].some((id) => rosterIds.has(id)),
  ).slice(0, 3);

  // Header matchup (own team, current week).
  const game = matchup.data?.game ?? null;
  const mySide = game ? (game.home.id === teamId ? game.home : game.away.id === teamId ? game.away : null) : null;
  const oppSide = game && mySide ? (mySide === game.home ? game.away : game.home) : null;
  // Moves show in the totals and win odds the moment you make them, not after the save and
  // reload (Nov 29, 2026, Cory: "doesn't update the visual side fast enough"). The change is
  // the projection of who's starting now minus who the server's copy starts.
  const starterProj = (lineup: Record<string, string | null>) =>
    slots.reduce((t, sl) => {
      if (!isStarterSlot(sl.slot)) return t;
      const id = lineup[sl.slotId];
      return t + (id ? playerById.get(id)?.liveProjected ?? 0 : 0);
    }, 0);
  const projShift = slots.length ? Math.round((starterProj(draft) - starterProj(serverOriginal)) * 10) / 10 : 0;
  const myProj = (data?.liveProjected ?? data?.projected ?? 0) + projShift;
  const chance = mySide && oppSide ? winChance(projShift ? { ...mySide, liveProjected: mySide.liveProjected + projShift } : mySide, oppSide) : null;
  const teamName = data?.team?.name ?? editableTeam?.name ?? "My team";
  const logo = (data?.team?.logo_url as string | null | undefined) ?? editableTeam?.logo_url ?? null;
  const loadingFirst = !data && (teamWeek.isPending || open.isPending);
  // Finished weekly-lineup weeks: how many points the best lineup would have scored.
  const benchLeft = data && week && currentWeek && week < currentWeek && (sport === "nfl" || sport === "ncaaf") && !bestBall
    ? benchPointsLeft(
        slots.map((sl) => ({ slotId: sl.slotId, slot: sl.slot, playerId: original[sl.slotId] ?? null })),
        new Map(roster.map((p) => [p.id, p.points])),
        (slot, id) => slotAccepts(slot, playerById.get(id)?.position ?? "", sport),
        (slot) => (slot === "UTIL" ? 3 : nflSlotBreadth(slot)),
      )
    : null;

  // Commissioner editing: flip team to team and stay in edit mode ("look, fix, next").
  const commishCycling = Boolean(isCommish && commishEdit && leagueTeams.length > 1);
  const teamIndex = Math.max(0, leagueTeams.findIndex((t) => t.id === teamId));
  async function flipTo(id: string, skipAsk = false) {
    // Unsaved lineup changes: ask before flipping away.
    if (!skipAsk && dirty && !(await askConfirm({ title: "Leave without saving?", description: "Your lineup changes haven't been saved.", confirmLabel: "Leave", cancelLabel: "Stay", destructive: true }))) return;
    // Stay on the week you're looking at (Dec 15, 2026): flipping teams on Week 12 shows everyone's Week 12.
    if (isCommish && commishEdit) { setPickedTeamId(id); return; }
    if (id === myTeamId) { setPickedTeamId(myTeamId); setCommishEdit(false); } else { setPickedTeamId(id); setCommishEdit(false); }
  }
  const step = (d: number, skipAsk = false) => flipTo(leagueTeams[(teamIndex + d + leagueTeams.length) % leagueTeams.length]!.id, skipAsk);
  const tile = (s: { slotId: string; slot: string }): CompactItem => {
    const p = occupant(s.slotId);
    return { key: s.slotId, slot: s.slot, player: p ?? null, locked: playerLocked(p), changed: changedSlots.has(s.slotId), onTap: () => (viewOnly ? (p ? openPlayer(p.id) : undefined) : setSheet({ kind: "slot", id: s.slotId })) };
  };

  return (
    <div className="space-y-2.5 pb-4">
      <DraftGradePopup />
      {commishCycling && (
        <div className="sticky top-0 z-20 -mx-1 flex items-center gap-1.5 rounded-xl border border-primary/40 bg-surface-1/95 px-2 py-1.5 shadow-sm backdrop-blur">
          <Button variant="outline" size="sm" className="h-9 w-9 shrink-0 p-0" aria-label="Previous team" onClick={() => void step(-1)}><ChevronLeft className="h-4 w-4" /></Button>
          <div className="min-w-0 flex-1 text-center">
            <p className="text-[9px] font-bold uppercase tracking-widest text-primary">{teamIndex + 1} of {leagueTeams.length} · locks off</p>
            <p className="truncate text-[13px] font-bold">{teamName}</p>
          </div>
          {dirty ? (
            <Button size="sm" className="h-9 shrink-0 px-3 text-xs" onClick={() => saveNow(() => void step(1, true))}>
              Save & next <ChevronRight className="ml-0.5 h-3.5 w-3.5" />
            </Button>
          ) : (
            <Button size="sm" className="h-9 shrink-0 px-3 text-xs" onClick={() => void step(1)}>Next <ChevronRight className="ml-0.5 h-3.5 w-3.5" /></Button>
          )}
          <Button variant="ghost" size="sm" className="h-9 shrink-0 px-2 text-[11px]" asChild><Link to="/commish">Done</Link></Button>
        </div>
      )}
      {editableTeam && activeLeagueId && (
        <TeamEditDialog leagueId={activeLeagueId} team={editableTeam} open={teamEditOpen} onOpenChange={setTeamEditOpen} />
      )}

      {/* ---- Team card ---- */}
      <section className="overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-primary/20 via-card to-card shadow-[var(--shadow-glow)]">
        <div className="flex items-center gap-2.5 px-3 pt-2.5">
          <TeamLogo name={teamName} path={logo} size={36} />
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-1">
              <h1 className="truncate font-display text-xl leading-none tracking-wide [html[data-design=premium]_&]:text-[26px] [html[data-design=premium]_&]:uppercase">{teamName}</h1>
              {canEditTeam && (
                <button type="button" className="shrink-0 rounded-full p-1 text-muted-foreground active:bg-surface-2" onClick={() => setTeamEditOpen(true)} aria-label="Edit team">
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
              {editingOther ? <span className="font-semibold text-primary">Editing as commissioner</span> : viewOnly ? <span className="font-semibold text-primary">Viewing only · {(leagueTeams.findIndex((t) => t.id === teamId) + 1)} of {leagueTeams.length}</span> : editableTeam?.slogan || activeLeague?.name || "Your lineup"}
            </p>
          </div>
          {leagueTeams.length > 1 && (
            <TeamFlipper teams={leagueTeams} teamId={teamId} myTeamId={myTeamId} onPick={flipTo} />
          )}
          {data && (
            <ShareButton
              size="sm"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground active:bg-surface-2"
              share={() => {
                const f1 = (n: number) => (Math.round(n * 10) / 10).toFixed(1);
                const starterIds = new Set(
                  slots.filter((sl) => sl.slot !== "BN" && sl.slot !== "IR").map((sl) => sl.player?.id).filter((id): id is string => Boolean(id)),
                );
                const top = roster.filter((pl) => starterIds.has(pl.id)).sort((a, b) => b.points - a.points).slice(0, 5);
                return {
                  kind: "team",
                  path: "/roster",
                  leagueId: activeLeagueId,
                  kicker: `${week ? weekName(week) : ""} · ${activeLeague?.name ?? "Fantasy"}`.trim(),
                  title: teamName,
                  subtitle: editableTeam?.slogan || null,
                  stats: [
                    { label: "Points", value: f1(data.actual ?? 0) },
                    { label: "Proj", value: f1(myProj) },
                    ...(chance ? [{ label: "Win odds", value: `${Math.round(chance.mine)}%` }] : benchLeft ? [{ label: "Left on bench", value: f1(benchLeft.left) }] : []),
                  ],
                  rows: top.map((pl) => ({ label: pl.name, sub: [pl.position, pl.nflTeam].filter(Boolean).join(" · ") || null, image: pl.headshot || null, value: f1(pl.points) })),
                };
              }}
            />
          )}
          {isCommish && leagueTeams.length > 0 && (
            <DropdownMenu onOpenChange={(open) => { if (!open) setPickTeamOpen(false); }}>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0 rounded-full" aria-label="Commissioner tools"><ShieldCheck className="h-4 w-4" /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" collisionPadding={12} className="max-h-[80dvh] w-72 max-w-[calc(100vw-24px)] overflow-y-auto">
                <DropdownMenuLabel>Commissioner tools</DropdownMenuLabel>
                <DropdownMenuItem asChild><Link to="/league-settings"><Settings />League settings</Link></DropdownMenuItem>
                <DropdownMenuItem asChild><Link to="/commish"><ShieldCheck />Commissioner console</Link></DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={(event) => { event.preventDefault(); setPickTeamOpen((v) => !v); }} aria-expanded={pickTeamOpen}>
                  <Users />
                  <span className="min-w-0 flex-1 truncate">Edit a roster: <span className="font-semibold">{editableTeam?.name ?? "—"}</span></span>
                  <ChevronDown className={`ml-auto h-4 w-4 shrink-0 transition-transform ${pickTeamOpen ? "rotate-180" : ""}`} aria-hidden />
                </DropdownMenuItem>
                {pickTeamOpen && (
                  <div className="my-1 max-h-[38dvh] overflow-y-auto rounded-lg bg-surface-2/60 py-1">
                    {leagueTeams.map((t) => (
                      <DropdownMenuItem key={t.id} onSelect={() => { setPickedTeamId(t.id); setCommishEdit(true); setPickTeamOpen(false); }} className={`pl-9 ${t.id === teamId ? "font-semibold text-primary" : ""}`}>
                        <span className="min-w-0 truncate">{t.name}{t.id === myTeamId ? " (you)" : ""}</span>
                      </DropdownMenuItem>
                    ))}
                  </div>
                )}
                <DropdownMenuCheckboxItem checked={override} onCheckedChange={(checked) => setOverride(checked === true)} onSelect={(event) => event.preventDefault()}>
                  <LockKeyhole className="h-4 w-4 shrink-0" /><span className="ml-2">Override {startWord(sport)} locks</span>
                </DropdownMenuCheckboxItem>
                {editingOther ? <DropdownMenuItem onSelect={() => { setPickedTeamId(myTeamId ?? ""); setCommishEdit(false); }}><Users />Return to my team</DropdownMenuItem> : null}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        {/* Week switcher + score */}
        <div className="mt-2 flex items-center gap-1 px-3">
          <button type="button" aria-label="Previous week" disabled={!week || week <= firstWeek} onClick={() => setPickedWeek((week ?? 1) - 1)} className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-2/70 disabled:opacity-30"><ChevronLeft className="h-3.5 w-3.5" /></button>
          <label className="relative flex items-center gap-1 rounded-full bg-surface-2/70 px-2.5 py-1 text-[11px] font-semibold">
            <CalendarDays className="h-3 w-3 text-primary" />
            <select value={week ?? ""} onChange={(e) => setPickedWeek(Number(e.target.value))} className="appearance-none bg-transparent font-semibold" aria-label="Choose week">
              {weekList({ weeks: totalWeeks, first: firstWeek }).map((w) => <option key={w} value={w}>{weekName(w, info.data)}{w === currentWeek ? " · now" : ""}</option>)}
            </select>
          </label>
          <button type="button" aria-label="Next week" disabled={!week || week >= totalWeeks} onClick={() => setPickedWeek((week ?? 0) + 1)} className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-2/70 disabled:opacity-30"><ChevronRight className="h-3.5 w-3.5" /></button>
          <span className="ml-auto text-[10px] tabular-nums text-muted-foreground">
            {data ? <>{data.yetToPlay} to play{data.inPlay ? <> · <span className="text-success">{data.inPlay} live</span></> : null}{data.emptyStarters ? <> · <span className="text-destructive">{data.emptyStarters} empty</span></> : null}</> : "—"}
          </span>
        </div>

        <div className="mx-3 mt-2 rounded-2xl bg-background/40 px-3 py-2">
          <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
            <div>
              <div className="font-display text-3xl leading-none tabular-nums [html[data-design=premium]_&]:text-[42px]">{loadingFirst ? "—" : <CountUp value={data?.actual ?? mySide?.actual ?? 0} decimals={1} />}</div>
              <div className="text-[10px] tabular-nums text-muted-foreground">proj {loadingFirst ? "—" : myProj.toFixed(1)}{projShift ? <span className={projShift > 0 ? "text-success" : "text-destructive"}> ({projShift > 0 ? "+" : ""}{projShift.toFixed(1)})</span> : null}</div>
            </div>
            {chance && oppSide ? (
              <Link to="/scores" className="min-w-0">
                <div className="mb-1 flex items-center justify-between text-[10px]">
                  <span className="font-bold tabular-nums text-primary">{chance.mine}%</span>
                  <span className="truncate px-1 text-muted-foreground">vs {oppSide.name}</span>
                  <span className="tabular-nums text-muted-foreground">{chance.theirs}%</span>
                </div>
                <div className="flex h-1.5 overflow-hidden rounded-full bg-surface-2"><div className="bg-primary transition-all" style={{ width: `${chance.mine}%` }} /></div>
              </Link>
            ) : (
              <div className="text-center text-[10px] uppercase tracking-wider text-muted-foreground">{editingOther ? "Team total" : week !== currentWeek ? weekName(week) : "This week"}</div>
            )}
            <div className="text-right">
              {oppSide ? (
                <>
                  <div className="font-display text-3xl leading-none tabular-nums text-muted-foreground [html[data-design=premium]_&]:text-[42px]">{oppSide.actual.toFixed(1)}</div>
                  <div className="text-[10px] tabular-nums text-muted-foreground">proj {oppSide.liveProjected.toFixed(1)}</div>
                </>
              ) : null}
            </div>
          </div>
        </div>

        {benchLeft && benchLeft.left > 0.05 ? (
          <p className="mx-3 mt-2 rounded-lg border border-warning/40 bg-warning/10 px-2.5 py-1.5 text-[11px]">
            <b className="tabular-nums">{benchLeft.left.toFixed(1)}</b> points left on the bench — your best lineup would have scored <span className="tabular-nums">{benchLeft.best.toFixed(1)}</span>.
          </p>
        ) : benchLeft ? (
          <p className="mx-3 mt-2 rounded-lg border border-success/40 bg-success/10 px-2.5 py-1.5 text-[11px]">Perfect lineup this week — nobody on your bench outscored a starter.</p>
        ) : null}

        {viewOnly ? (
          <div className="flex items-center gap-2 px-3 py-2">
            <Button variant="outline" size="sm" className="h-8 flex-1 text-xs" onClick={() => { setPickedTeamId(myTeamId); setPickedWeek(null); }} disabled={!myTeamId}><Users className="mr-1 h-3.5 w-3.5" />Back to my team</Button>
            <Button size="sm" className="h-8 flex-1 text-xs" asChild><Link to="/trades" search={{ tab: "build", with: teamId ?? undefined } as never}><ArrowLeftRight className="mr-1 h-3.5 w-3.5" />Propose trade</Link></Button>
            <TaxiButton board={taxiBoard} onOpen={() => setTaxiOpen(true)} />
          </div>
        ) : (
        <div className="flex items-center gap-2 px-3 py-2">
          <Button variant="outline" size="sm" className="h-8 w-8 shrink-0 p-0" asChild aria-label="Add player"><Link to="/players"><Plus className="h-4 w-4" /></Link></Button>
          {bestBall ? (
            <span className="flex h-8 flex-1 items-center justify-center rounded-md border border-border text-[11px] font-semibold text-muted-foreground">Lineup sets itself</span>
          ) : weeklyLock ? (
            <Button variant="outline" size="sm" className="h-8 flex-1 text-xs" disabled={fillWeek.isPending || !teamId || !week} onClick={() => fillWeek.mutate()}><Wand2 className="mr-1 h-3.5 w-3.5" />{fillWeek.isPending ? "Setting…" : "Best lineup for the week"}</Button>
          ) : sport !== "nfl" ? (
            <>
              <Button variant="outline" size="sm" className="h-8 flex-1 text-xs" onClick={applyBestLineup} disabled={!data}><Sparkles className="mr-1 h-3.5 w-3.5" />Optimize today</Button>
              <Button variant="outline" size="sm" className="h-8 flex-1 text-xs" disabled={fillWeek.isPending || !teamId || !week} onClick={() => fillWeek.mutate()}><Wand2 className="mr-1 h-3.5 w-3.5" />{fillWeek.isPending ? "Setting…" : "Optimize week"}</Button>
            </>
          ) : (
            <Button variant="outline" size="sm" className="h-8 flex-1 text-xs [html[data-design=premium]_&]:h-9 [html[data-design=premium]_&]:border-transparent [html[data-design=premium]_&]:bg-primary [html[data-design=premium]_&]:text-[13px] [html[data-design=premium]_&]:font-bold [html[data-design=premium]_&]:text-primary-foreground" onClick={applyBestLineup} disabled={!data}><Sparkles className="mr-1 h-3.5 w-3.5" />Best lineup</Button>
          )}
          <TaxiButton board={taxiBoard} onOpen={() => setTaxiOpen(true)} />
          <Link to="/lab/start-sit" search={{ ids: undefined }} className="shrink-0 px-1 text-[11px] font-semibold text-lab">Start/sit ›</Link>
        </div>
        )}
        {viewOnly ? (
          <p className="px-3 pb-1 text-[10px] text-muted-foreground">Looking only. Tap a player for his card, or use the arrows to flip through every team.</p>
        ) : bestBall ? (
          <p className="mx-3 mb-1 rounded-md border border-primary/40 bg-primary/10 px-2 py-1.5 text-[11px]">Best ball league: your highest scorers start automatically every {sport === "nfl" || sport === "ncaaf" ? "week" : "day"}. No lineup to set{sport !== "nfl" ? " — IR is the only spot you manage" : ""}.</p>
        ) : weeklyLock ? (
          <p className="mx-3 mb-1 rounded-md border border-border bg-surface-2 px-2 py-1.5 text-[11px]">Weekly lineups: set once for the week (Mon–Sun). It locks at the week's first game and unlocks Monday. Best lineup ranks players by their projected points for the whole week, so two-start {sport === "nhl" ? "goalies" : sport === "mlb" ? "pitchers" : "players"} count for more.</p>
        ) : teamId === myTeamId && <p className="px-3 pb-1 text-[10px] text-muted-foreground">Tap any player to move or swap them. Best lineup fills your starters — then tap Save.</p>}
        <div className="px-2 pb-1"><LiveStatusBar live={data?.live} stale={data?.liveStale} syncedAt={data?.liveSyncedAt} refreshing={teamWeek.isFetching || Boolean((data as { refreshing?: boolean } | undefined)?.refreshing)} onRefresh={() => teamWeek.refetch()} /></div>
      </section>

      {teamId === myTeamId && <ShortcutChips keys={["roster-value", "rosters", "schedule", "position-ranks", "dynasty"]} className="mb-3" />}

      {/* ---- Needs attention ---- */}
      {pending && teamId === myTeamId && (
        <div className="flex items-center gap-3 rounded-2xl border border-primary/40 bg-primary/[0.08] px-3 py-2.5">
          <span className="min-w-0 flex-1 text-xs">
            <span className="block font-semibold">Drop someone to add {pending.playerName}</span>
            <span className="block text-muted-foreground">Tap a player, then Drop — {pending.playerName} joins in the same step.</span>
          </span>
          <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => { clearPendingAdd(); setPending(null); }}>Cancel</Button>
        </div>
      )}
      {teamId === myTeamId && sport === "nfl" && <AutoSubRow leagueId={activeLeagueId} teamId={teamId} allowed={Boolean(leagueRules.data?.settings?.schedule?.auto_sub) && !bestBall} />}
      {alerts.length > 0 && (
        <ul className="space-y-1">
          {alerts.map((a) => (
            <li key={a.text} className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs ${a.tone === "bad" ? "bg-destructive/10 text-destructive" : "bg-warning/10 text-warning"}`}>
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />{a.text}
            </li>
          ))}
        </ul>
      )}

      {weekPlanner && teamId && week && activeLeagueId ? (
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface-2/60 p-1">
          {(["day", "week"] as const).map((v) => (
            <button key={v} type="button" onClick={() => setHoopsView(v)} className={`h-8 rounded-lg text-xs font-semibold ${hoopsView === v ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>{v === "day" ? "Today's lineup" : "Week grid"}</button>
          ))}
        </div>
      ) : null}

      {weekPlanner && hoopsView === "week" && teamId && week && activeLeagueId ? (
        <HoopsWeekGrid leagueId={activeLeagueId} teamId={teamId} week={week} canEdit={!viewOnly && (teamId === myTeamId || isCommish)} />
      ) : loadingFirst ? (
        <MyTeamSkeleton rowsOnly />
      ) : (
        <>
          {needsSpot.length > 0 && (
            <RowGroup title={`Needs a spot (${needsSpot.length})`}>
              {needsSpot.map((p) => (
                <li key={p.id}><LineupRow totalPeriods={PERIODS[sport] ?? 4} slot="NEW" player={p} starter={false} locked={playerLocked(p)} onTap={() => setSheet({ kind: "free", id: p.id })} /></li>
              ))}
            </RowGroup>
          )}

          <RowGroup
            title={`Starters · ${starters.length}`}
            right={<button type="button" onClick={() => setFullOpen(true)} className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-primary"><Maximize2 className="h-3.5 w-3.5" />Whole roster</button>}
          >
            {starters.map((s) => {
              const p = occupant(s.slotId);
              return <li key={s.slotId}><LineupRow totalPeriods={PERIODS[sport] ?? 4} slot={s.slot} player={p} starter locked={playerLocked(p)} changed={changedSlots.has(s.slotId)} onTap={() => (viewOnly ? (p ? openPlayer(p.id) : undefined) : setSheet({ kind: "slot", id: s.slotId }))} /></li>;
            })}
          </RowGroup>

          <FullRoster
            open={fullOpen}
            onClose={() => setFullOpen(false)}
            title={teamName}
            sub={viewOnly ? `${week ? `Week ${week} · ` : ""}viewing only, tap a player for his card` : week ? `Week ${week} · tap a player to move him` : "Tap a player to move him"}
            points={data?.actual ?? 0}
            projected={myProj}
            starters={starters.map(tile)}
            bench={bench.map(tile)}
            ir={ir.map(tile)}
            taxi={taxiBoard?.enabled ? {
              size: taxiBoard.size,
              players: taxiBoard.taxi.map((t) => ({ playerId: t.playerId, name: t.name, position: t.position, nflTeam: t.nflTeam, headshot: t.headshot, letter: t.grade.letter })),
              onOpen: () => setTaxiOpen(true),
            } : null}
            picks={fullPicks}
            dirty={dirty && !viewOnly}
            saving={false}
            onSave={() => saveNow()}
          />
          {bench.length > 0 && (
            <CompactGroup
              title={`Bench · ${bench.filter((s) => draft[s.slotId]).length}`}
              storageKey="bb-myteam-bench-open"
              totalPeriods={PERIODS[sport] ?? 4}
              items={bench.map(tile)}
            />
          )}
          {ir.length > 0 && (
            <CompactGroup
              title={`Injured reserve · ${ir.filter((s) => draft[s.slotId]).length}/${ir.length}`}
              storageKey="bb-myteam-ir-open"
              totalPeriods={PERIODS[sport] ?? 4}
              items={ir.map(tile)}
            />
          )}
        </>
      )}

      {/* Taxi squad sits with the roster, right under the bench and IR, for any team you look at. */}
      <TaxiSquadSection board={taxiBoard} onOpen={() => setTaxiOpen(true)} weekLive={(data as { taxiWeek?: Record<string, { points: number; projected: number; statLine: string; gameStatus: "pre" | "in" | "post" | "bye"; opponent: string; kickoff: string | null; gameLabel: string }> } | undefined)?.taxiWeek} />

      {sport !== "nfl" && !weeklyLock && teamId === myTeamId && activeLeagueId && myTeamId && week === currentWeek ? <HoopsStreams leagueId={activeLeagueId} teamId={myTeamId} sport={sport} canEdit /> : null}

      {teamId === myTeamId && <MyPlayoffOddsCard leagueId={activeLeagueId} teamId={myTeamId} />}


      {/* ---- Waivers ---- */}
      {teamId === myTeamId && waivers.data && (
        <section className="overflow-hidden rounded-2xl border border-border bg-card">
          <header className="flex h-9 items-center gap-2 border-b border-border px-3">
            <Clock3 className="h-3.5 w-3.5 text-primary" />
            <h2 className="flex-1 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Waivers</h2>
            <span className="text-[11px] text-muted-foreground">{waivers.data.type === "faab" ? `$${waivers.data.myTeam?.faab ?? 0} FAAB` : waivers.data.type === "none" ? "Free agency" : `Priority ${waivers.data.myTeam?.priority ?? "—"}`}</span>
          </header>
          <div className="flex gap-2 border-b border-border px-3 py-2">
            <Button size="sm" className="h-9 flex-1 text-xs" asChild><Link to="/players"><Plus className="mr-1 h-3.5 w-3.5" />{waivers.data.type === "none" ? "Add a player" : "Claim a player"}</Link></Button>
            <Button size="sm" variant="outline" className="h-9 flex-1 text-xs" asChild><Link to="/waivers">{waivers.data.claims.filter((c) => c.status === "pending").length ? `My claims · ${waivers.data.claims.filter((c) => c.status === "pending").length}` : "Waiver wire"}</Link></Button>
          </div>
          {waivers.data.claims.length === 0 ? (
            <p className="px-3 py-2 text-[11px] text-muted-foreground">No active claims. Players on waivers show a W tag in Players — tap + to claim. Only you can see your claims.</p>
          ) : (
            <ul className="divide-y divide-border/60">
              {waivers.data.claims.slice(0, 3).map((claim) => (
                <li key={claim.id} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span className="min-w-0"><span className="block truncate text-xs font-semibold">{claim.playerName}</span><span className="block text-[10px] text-muted-foreground">{claim.movesNote ? claim.movesNote : claim.dropPlayerName ? `Drop ${claim.dropPlayerName}` : "Open roster spot"}</span></span>
                  <span className={`shrink-0 text-[10px] font-bold uppercase ${claim.status === "won" ? "text-success" : claim.status === "failed" || claim.status === "lost" ? "text-destructive" : "text-primary"}`}>{claim.status}{waivers.data.type === "faab" && claim.status === "pending" ? ` · $${claim.bid}` : ""}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* ---- Depth + news ---- */}
      {roster.length > 0 && (
        <section className="rounded-2xl border border-border bg-card px-3 py-2.5">
          <h2 className="mb-2 flex items-baseline justify-between text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Depth<span className="font-normal normal-case tracking-normal">healthy / on your roster · not a limit</span></h2>
          <div className="grid grid-cols-4 gap-1.5">
            {depth.map((d) => (
              <div key={d.position} className={`rounded-xl border px-2 py-1.5 text-center ${d.thin ? "border-warning/40 bg-warning/10" : "border-border bg-surface-2/50"}`}>
                <div className="text-[10px] font-bold text-muted-foreground">{d.position}</div>
                <div className={`font-display text-lg leading-none tabular-nums ${d.thin ? "text-warning" : ""}`}>{d.healthy}<span className="text-xs text-muted-foreground"> of {d.count}</span></div>
              </div>
            ))}
          </div>
          {relevantNews.length > 0 && (
            <div className="mt-3 border-t border-border/60 pt-2">
              <div className="mb-1 flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground"><Newspaper className="h-3 w-3" /> Your players in the news</div>
              {relevantNews.map((item) => (
                <a key={item.id} href={item.url || undefined} target="_blank" rel="noreferrer" className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 py-1.5 text-xs">
                  <span className="line-clamp-2">{item.headline}</span><span className="text-[10px] text-muted-foreground">{compactTime(item.publishedAt)}</span>
                </a>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ---- Unsaved changes ---- */}
      {dirty && (
        <div className="sticky bottom-2 z-20">
          <div className="flex items-center gap-2 rounded-2xl border border-primary/50 bg-card/95 p-2 shadow-[var(--shadow-glow)] backdrop-blur">
            <span className="flex-1 pl-1 text-xs"><b>{changedSlots.size}</b> unsaved change{changedSlots.size === 1 ? "" : "s"}</span>
            <Button variant="ghost" size="sm" className="h-9 text-xs" onClick={() => setDraft(original)}>Undo</Button>
            <Button className="h-9 px-5 text-xs" onClick={() => saveNow()}>Save lineup</Button>
          </div>
        </div>
      )}

      <MoveSheet
        open={Boolean(sheet)}
        onOpenChange={(o) => !o && setSheet(null)}
        player={sheetPlayer}
        fromSlot={sheetSlot?.slot ?? null}
        options={sheetOptions}
        locked={playerLocked(sheetPlayer)}
        onBlock={sheetPlayer ? blockedIds.has(sheetPlayer.id) : false}
        onMove={applyMove}
        onDetails={() => { if (sheetPlayer) { setSheet(null); openPlayer(sheetPlayer.id); } }}
        onToggleBlock={() => sheetPlayer && toggleBlock(sheetPlayer.id, !blockedIds.has(sheetPlayer.id))}
        onDrop={() => { if (sheetPlayer) { setDropPlayer(sheetPlayer); setSheet(null); } }}
        taxi={
          sheetPlayer && taxiBoard?.enabled && taxiBoard.mine
            ? {
                eligible: taxiBoard.candidates.some((c) => c.playerId === sheetPlayer.id),
                closed: (taxiBoard.cantReturn ?? []).includes(sheetPlayer.id) ? "He already came off your taxi squad. In this league he can't go back on it." : taxiBoard.closed,
                full: taxiBoard.taxi.length >= taxiBoard.size,
                squad: taxiBoard.taxi.map((t) => ({ playerId: t.playerId, name: t.name, position: t.position, letter: t.grade.letter })),
                busy: taxiMoves.busy,
                onStash: () => { const p = sheetPlayer; setSheet(null); void taxiMoves.stash(p.id, p.name); },
                onSwap: (promoteId, promoteName) => { const p = sheetPlayer; setSheet(null); void taxiMoves.swap(promoteId, promoteName, p.id, p.name); },
              }
            : null
        }
      />

      <TaxiSheet open={taxiOpen} onOpenChange={setTaxiOpen} board={taxiBoard} teamName={teamName} leagueId={activeLeagueId} teamId={teamId ?? null} />

      <AlertDialog open={Boolean(dropPlayer)} onOpenChange={(o) => !o && setDropPlayer(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Drop {dropPlayer?.name}?</AlertDialogTitle><AlertDialogDescription>{pending && teamId === myTeamId ? `${dropPlayer?.name} leaves your roster and ${pending.playerName} is added in his place.` : "This removes the player from your roster and applies your league's waiver rules."}</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Keep player</AlertDialogCancel><AlertDialogAction onClick={() => { if (dropPlayer) drop.mutate(dropPlayer.id); setDropPlayer(null); }}>{pending && teamId === myTeamId ? "Drop and add" : "Drop player"}</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function MyTeamSkeleton({ rowsOnly = false }: { rowsOnly?: boolean }) {
  return (
    <div className="space-y-3">
      {!rowsOnly && <div className="h-48 animate-pulse rounded-3xl bg-card" />}
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        {Array.from({ length: 9 }, (_, i) => (
          <div key={i} className="flex h-[46px] items-center gap-2 border-b border-border/60 px-3 last:border-0">
            <div className="h-6 w-9 animate-pulse rounded-md bg-surface-2" />
            <div className="h-8 w-8 animate-pulse rounded-full bg-surface-2" />
            <div className="flex-1 space-y-1"><div className="h-3 w-2/5 animate-pulse rounded bg-surface-2" /><div className="h-2.5 w-1/3 animate-pulse rounded bg-surface-2" /></div>
            <div className="h-4 w-8 animate-pulse rounded bg-surface-2" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Prev / next arrows plus a list of every team, so any roster is one tap away. */
function TeamFlipper({ teams, teamId, myTeamId, onPick }: { teams: { id: string; name: string }[]; teamId: string | null; myTeamId: string | null; onPick: (id: string) => void | Promise<void> }) {
  const i = Math.max(0, teams.findIndex((t) => t.id === teamId));
  const go = (d: number) => void onPick(teams[(i + d + teams.length) % teams.length]!.id);
  return (
    <div className="mr-1 flex shrink-0 items-center rounded-full bg-surface-2/70">
      <button type="button" aria-label="Previous team" onClick={() => go(-1)} className="flex h-10 w-10 items-center justify-center rounded-full active:bg-surface-2"><ChevronLeft className="h-4 w-4" /></button>
      <label className="relative flex h-8 items-center px-1">
        <Users className="h-3.5 w-3.5 text-primary" />
        <select value={teamId ?? ""} onChange={(e) => void onPick(e.target.value)} aria-label="View a team" className="absolute inset-0 cursor-pointer opacity-0">
          {teams.map((t) => <option key={t.id} value={t.id}>{t.name}{t.id === myTeamId ? " (you)" : ""}</option>)}
        </select>
      </label>
      <button type="button" aria-label="Next team" onClick={() => go(1)} className="flex h-10 w-10 items-center justify-center rounded-full active:bg-surface-2"><ChevronRight className="h-4 w-4" /></button>
    </div>
  );
}

/** Do two lineups seat the same players in the same spots? null = they don't even have the same spots (the roster changed). */
function sameSpots(a: Record<string, string | null>, b: Record<string, string | null>): boolean | null {
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length || keys.some((k) => !(k in b))) return null;
  return keys.every((k) => (a[k] ?? null) === (b[k] ?? null));
}
