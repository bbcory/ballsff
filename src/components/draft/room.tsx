/** The full-screen draft room: grid, players, team tabs, clock, queue, picks. */
import { buzzOff } from "@/lib/switches";
import { clockLabel } from "@/lib/draft-rules";
import { askConfirm } from "@/components/confirm-host";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { leagueSettingsQuery, teamOwnersQuery } from "@/lib/engine-queries";
import { supabase } from "@/integrations/supabase/client";
import { haptic } from "@/lib/haptics";
import { useServerFn } from "@tanstack/react-start";
import { Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, FastForward, ListOrdered, Pause, Play, RotateCcw, Zap } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { adminFinishDraft } from "@/lib/engine.functions";

import { getDraftRoom, getDraftRoomBoard, getDraftRoomGrades, type DraftRoomState } from "@/lib/draft-room.functions";
import {
  auctionActionFn,
  autopickNow,
  makeDraftPick,
  startAuctionDraftFn,
  saveDraftQueue,
  setDraftOrderFn,
  setDraftStatus,
  cancelLeagueDraft,
  startLeagueDraft,
  tickDraftClock,
} from "@/lib/engine.functions";
import { startRookieDraftFn } from "@/lib/dynasty.functions";
import { hoopsDraftActionFn } from "@/lib/hoops.functions";
import type { DraftBoardPlayer } from "@/lib/draft-board.server";
import { toast } from "sonner";
import type { TouchEvent as ReactTouchEvent } from "react";
import { isTabSwipe, touchBlocked, type SwipeStart } from "@/lib/tab-swipe";

import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { TeamLogo } from "@/components/league/identity";
import { ClockRing } from "./clock-ring";
import { DraftGrid } from "./grid";
import { PlayerList } from "./player-list";
import { QueueList } from "./queue-panel";
import { TeamTab } from "./team-tab";
import { DraftSetup, type DraftStartOptions } from "./setup";
import { AuctionBlock } from "./auction-block";
import { NOMINATION_SECONDS } from "@/lib/auction";
import { InjuryTag, PlayerHead, PosChip, TierChip } from "./shared";
import { ExportBoardButton } from "./export-board";

type Tab = "grid" | "players" | "team";

/** What the board is ranked for, so nobody wonders whether it knows the league is superflex. */
function boardNote(board: DraftBoardPlayer[], slots: { label: string; accepts: string[] }[] | undefined) {
  if (!board.length) return undefined;
  // Two spots that can hold a QB (a superflex spot or a second QB spot) = superflex.
  const qbSpots = (slots ?? []).filter((s) => s.accepts.includes("QB")).length;
  const qb = qbSpots >= 2 ? "superflex" : "1QB";
  if (board.some((p) => p.rookieLabel)) return `Rookie board · ${qb}`;
  return board.some((p) => p.basis === "dynasty") ? `Dynasty board · ${qb} values` : `Redraft board · ${qb} · your scoring`;
}

export function DraftRoom({ leagueId }: { leagueId: string }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const roomFn = useServerFn(getDraftRoom);
  const boardFn = useServerFn(getDraftRoomBoard);
  const gradesFn = useServerFn(getDraftRoomGrades);
  const makePickFnNfl = useServerFn(makeDraftPick);
  const autopickFnNfl = useServerFn(autopickNow);
  const tickFnNfl = useServerFn(tickDraftClock);
  const saveQueueFnNfl = useServerFn(saveDraftQueue);
  const setOrderFn = useServerFn(setDraftOrderFn);
  const startFnNfl = useServerFn(startLeagueDraft);
  const setStatusFnNfl = useServerFn(setDraftStatus);
  const cancelFn = useServerFn(cancelLeagueDraft);
  const startRookieFnNfl = useServerFn(startRookieDraftFn);
  const hoopsFn = useServerFn(hoopsDraftActionFn);
  const finishFn = useServerFn(adminFinishDraft);
  const startAuctionFn = useServerFn(startAuctionDraftFn);
  const auctionFn = useServerFn(auctionActionFn);
  const [openingBid, setOpeningBid] = useState("1");
  const { isSiteAdmin, user } = useAuth();
  const [finishing, setFinishing] = useState(false);

  // Around the draft time the waiting room checks every few seconds, so it flips to the
  // live draft as soon as the commissioner (or the auto-start) starts it.
  const roomSettings = useQuery({ ...leagueSettingsQuery(leagueId), staleTime: 60_000 });
  const scheduledMs = roomSettings.data?.settings.draft.scheduled_at ? Date.parse(roomSettings.data.settings.draft.scheduled_at) : NaN;
  // Fast part (draft, picks, clock, teams, queue) refreshes often and live; the heavy
  // player list comes from its own query and drafted players are hidden from it at once.
  // Bumped when the app comes back from the background: live connections are rebuilt
  // (the phone often drops them while the app is away) and the room shows "Catching up".
  const [resumedAt, setResumedAt] = useState(0);
  const { data: liveData, error: roomError, refetch: refetchRoom, isFetching: roomFetching, dataUpdatedAt: roomUpdatedAt } = useQuery<DraftRoomState>({
    queryKey: ["draft-room", leagueId],
    retry: 1,
    // A refresh that hangs must fail (and be retried), never block every later one.
    queryFn: () => Promise.race([
      roomFn({ data: { leagueId, board: false, grades: false } }),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("The draft took too long to answer. Retrying…")), 10_000)),
    ]),
    // Auctions move on short bid clocks, so they refresh faster.
    refetchInterval: (q) => {
      const st = q.state.data?.draft?.status;
      if (st === "live") return q.state.data?.draft?.type === "auction" ? 2000 : 5000;
      const near = Number.isFinite(scheduledMs) && Date.now() >= scheduledMs - 5 * 60_000 && Date.now() <= scheduledMs + 60 * 60_000;
      if (!q.state.data) return 6000; // still loading or failed: keep trying
      return near && st !== "complete" ? 5000 : 20000;
    },
  });
  const footballRoom = Boolean(liveData) && (liveData?.sport ?? "nfl") === "nfl";
  const boardQ = useQuery({
    queryKey: ["draft-room-board", leagueId],
    queryFn: () => boardFn({ data: { leagueId } }),
    enabled: footballRoom,
    staleTime: 60_000,
    refetchInterval: liveData?.draft?.status === "live" ? 90_000 : false,
    retry: 2,
  });
  const data = useMemo<DraftRoomState | undefined>(() => {
    if (!liveData) return undefined;
    if (!footballRoom) return liveData;
    const taken = new Set(liveData.picks.map((p) => p.playerId).filter((x): x is string => Boolean(x)));
    return { ...liveData, board: (boardQ.data?.board ?? []).filter((p) => !taken.has(p.id)) };
  }, [liveData, footballRoom, boardQ.data]);

  // Same room for every sport — basketball just routes actions to its own engine.
  const nba = data?.sport === "nba" || data?.sport === "nhl" || data?.sport === "mlb";
  const makePickFn = (a: { data: { leagueId: string; teamId: string; playerId: string } }) =>
    nba ? hoopsFn({ data: { leagueId, action: { kind: "pick", playerId: a.data.playerId } } }) : makePickFnNfl(a);
  const autopickFn = (a: { data: { leagueId: string; teamId: string } }) =>
    nba ? hoopsFn({ data: { leagueId, action: { kind: "autopick" } } }) : autopickFnNfl(a);
  const tickFn = (a: { data: { leagueId: string } }) =>
    nba ? hoopsFn({ data: { leagueId, action: { kind: "tick" } } }) : tickFnNfl(a);
  const saveQueueFn = (a: { data: { leagueId: string; playerIds: string[] } }) =>
    nba ? hoopsFn({ data: { leagueId, action: { kind: "queue", playerIds: a.data.playerIds } } }) : saveQueueFnNfl(a);
  const startFn = (a: { data: { leagueId: string; rounds: number; secondsPerPick: number; auction?: DraftStartOptions["auction"] } }) =>
    a.data.auction && !nba
      ? startAuctionFn({ data: { leagueId, rounds: a.data.rounds, bidSeconds: a.data.secondsPerPick, budget: a.data.auction.budget } })
      : nba ? hoopsFn({ data: { leagueId, action: { kind: "start", rounds: a.data.rounds, seconds: a.data.secondsPerPick } } }) : startFnNfl(a);
  const setStatusFn = (a: { data: { leagueId: string; status: "live" | "paused" } }) =>
    nba ? hoopsFn({ data: { leagueId, action: { kind: "status", status: a.data.status } } }) : setStatusFnNfl(a);
  const startRookieFn = (a: { data: { leagueId: string } }) =>
    nba ? hoopsFn({ data: { leagueId, action: { kind: "rookie" } } }) : startRookieFnNfl(a);

  const [tab, setTab] = useState<Tab>("players");
  const gradesQ = useQuery({
    queryKey: ["draft-room-grades", leagueId, liveData?.picks.filter((p) => p.playerId).length ?? 0],
    queryFn: () => gradesFn({ data: { leagueId } }),
    enabled: footballRoom && tab === "team",
    staleTime: 30_000,
    placeholderData: (prev) => prev,
  });
  const [confirming, setConfirming] = useState<DraftBoardPlayer | null>(null);
  const [queueOpen, setQueueOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [starting, setStarting] = useState(false);
  const swipe = useRef<(SwipeStart & { tab: Tab }) | null>(null);
  const panelsRef = useRef<HTMLDivElement | null>(null);
  const wasMyTurn = useRef(false);

  const draft = data?.draft ?? null;
  const live = draft?.status === "live";
  const paused = draft?.status === "paused";
  const complete = draft?.status === "complete";
  const rookie = draft?.kind === "rookie";
  const auction = draft?.type === "auction" ? data?.auction ?? null : null;
  const myAuctionTeam = auction?.teams.find((t) => t.teamId === data?.myTeamId) ?? null;

  const onClockTeam = useMemo(
    () => data?.teams.find((t) => t.id === draft?.currentTeamId) ?? null,
    [data, draft],
  );
  // In an auction "my turn" means it's my nomination and nobody is on the block.
  const myTurn = !!live && !!data?.myTeamId && draft?.currentTeamId === data.myTeamId && (!auction || !auction.player);
  // How many picks until mine (snake/linear only).
  const myNextIn = useMemo(() => {
    if (!data?.myTeamId || !draft || auction || draft.status === "complete") return null;
    const cur = draft.currentOverallPick ?? 1;
    const next = data.picks.find((p) => p.teamId === data.myTeamId && !p.playerId && p.overall > cur);
    return next ? next.overall - cur : null;
  }, [data, draft, auction]);

  // Who's in the room right now (live presence, one entry per team), and owner names.
  const owners = useQuery(teamOwnersQuery(leagueId));
  const ownerOf = useMemo(() => new Map((owners.data?.teams ?? []).map((t: { id: string; ownerName?: string | null }) => [t.id, t.ownerName ?? null])), [owners.data]);
  const [onlineTeams, setOnlineTeams] = useState<Set<string>>(() => new Set());
  const myTeamForPresence = data?.myTeamId ?? null;
  useEffect(() => {
    if (!user) return;
    const ch = supabase.channel(`draft-presence-${leagueId}`, { config: { presence: { key: user.id } } });
    ch.on("presence", { event: "sync" }, () => {
      const st = ch.presenceState<{ teamId: string | null }>();
      const ids = new Set<string>();
      for (const k of Object.keys(st)) for (const m of st[k] ?? []) if (m.teamId) ids.add(m.teamId);
      setOnlineTeams(ids);
    }).subscribe((status) => {
      if (status === "SUBSCRIBED") void ch.track({ teamId: myTeamForPresence });
    });
    return () => { void supabase.removeChannel(ch); };
  }, [leagueId, user, myTeamForPresence, resumedAt]);
  const boardById = useMemo(
    () => new Map((data?.board ?? []).map((p) => [p.id, p])),
    [data],
  );
  const queue = data?.queue ?? [];

  // Refresh without cancelling a refresh already on its way. Cancelling made every new
  // trigger (each pick, each clock check, from every phone) throw away the one in flight,
  // so during a busy stretch the room never finished a refresh and showed old picks.
  const invalidate = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ["draft-room", leagueId] }, { cancelRefetch: false });
  }, [queryClient, leagueId]);

  // Live: any pick, clock change, start or pause in this league refreshes everyone's room
  // right away (not on the next 5-second check).
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const key = ["draft-room", leagueId];
    const bump = () => {
      if (timer) return;
      timer = setTimeout(() => { timer = null; void queryClient.invalidateQueries({ queryKey: key }, { cancelRefetch: false }); }, 400);
    };
    // Put the change on screen straight from the live message (no waiting on a refresh),
    // then refresh in the background to fill in anything else.
    const onDraft = (msg: { new?: Record<string, unknown> }) => {
      const row = msg.new;
      if (row && row["league_id"] === leagueId) {
        queryClient.setQueryData<DraftRoomState>(key, (d) => (d && d.draft ? {
          ...d,
          draft: {
            ...d.draft,
            status: typeof row["status"] === "string" ? (row["status"] as string) : d.draft.status,
            currentOverallPick: (row["current_overall_pick"] as number | null | undefined) ?? d.draft.currentOverallPick,
            currentTeamId: (row["current_team_id"] as string | null | undefined) ?? d.draft.currentTeamId,
            pickExpiresAt: "pick_expires_at" in row ? ((row["pick_expires_at"] as string | null) ?? null) : d.draft.pickExpiresAt,
          },
        } : d));
      }
      bump();
    };
    const onPick = (msg: { new?: Record<string, unknown> }) => {
      const row = msg.new;
      const pid = row ? (row["player_id"] as string | null | undefined) : undefined;
      if (row && typeof row["id"] === "string") {
        const board = queryClient.getQueryData<{ board: DraftBoardPlayer[] }>(["draft-room-board", leagueId])?.board ?? [];
        const p = pid ? board.find((b) => b.id === pid) : undefined;
        queryClient.setQueryData<DraftRoomState>(key, (d) => (d ? {
          ...d,
          picks: d.picks.map((x) => (x.id === row["id"] ? {
            ...x,
            playerId: pid ?? null,
            playerName: pid ? p?.name ?? x.playerName : null,
            position: pid ? p?.position ?? x.position : null,
            nflTeam: pid ? p?.nflTeam ?? x.nflTeam : null,
            headshot: pid ? p?.headshot ?? x.headshot : null,
            isAutopick: Boolean(row["is_autopick"]),
            pickedAt: (row["picked_at"] as string | null | undefined) ?? x.pickedAt,
          } : x)),
        } : d));
      }
      bump();
    };
    const channel = supabase
      .channel(`draft-room-${leagueId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "drafts", filter: `league_id=eq.${leagueId}` }, onDraft)
      .on("postgres_changes", { event: "*", schema: "public", table: "draft_picks_v2", filter: `league_id=eq.${leagueId}` }, onPick)
      .subscribe();
    return () => { if (timer) clearTimeout(timer); void supabase.removeChannel(channel); };
  }, [leagueId, queryClient, resumedAt]);

  // The room fills the screen: the page behind it must never scroll (a swipe on the player
  // list at its top or bottom used to move the whole screen instead of the list).
  useEffect(() => {
    const html = document.documentElement, body = document.body;
    const prev = [html.style.overflow, body.style.overflow, html.style.overscrollBehavior, body.style.overscrollBehavior];
    html.style.overflow = "hidden"; body.style.overflow = "hidden";
    html.style.overscrollBehavior = "none"; body.style.overscrollBehavior = "none";
    return () => { [html.style.overflow, body.style.overflow, html.style.overscrollBehavior, body.style.overscrollBehavior] = prev as [string, string, string, string]; };
  }, []);

  // Coming back to the app: throw away any refresh that was frozen when the app went to
  // the background (waiting on it used to leave the old board up for ~10 s, eating your
  // clock), fetch fresh right away, and reconnect the live updates.
  useEffect(() => {
    let hiddenAt = document.visibilityState === "hidden" ? Date.now() : 0;
    let lastResume = 0;
    const key = ["draft-room", leagueId];
    const resume = () => {
      const now = Date.now();
      if (now - lastResume < 800) return; // focus + visibilitychange + pageshow fire together
      lastResume = now;
      const away = hiddenAt ? now - hiddenAt : 0;
      hiddenAt = 0;
      if (away > 1500) {
        setResumedAt(now);
        void queryClient.cancelQueries({ queryKey: key }).then(() => queryClient.refetchQueries({ queryKey: key }));
      } else {
        void queryClient.invalidateQueries({ queryKey: key }, { cancelRefetch: false });
      }
    };
    const onVis = () => { if (document.visibilityState === "hidden") hiddenAt = Date.now(); else resume(); };
    const onPageShow = (e: PageTransitionEvent) => { if (e.persisted) hiddenAt = hiddenAt || Date.now() - 2000; resume(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", resume);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("focus", resume);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [leagueId, queryClient]);
  const catchingUp = resumedAt > 0 && roomUpdatedAt < resumedAt && !roomError;

  const cancelDraft = async () => {
    const ok = await askConfirm({
      title: complete ? "Reset this finished draft?" : "Reset the draft?",
      description: complete
        ? "Every pick is erased and every drafted player comes off every roster. The league goes back to before the draft so you can draft again. Settings and the schedule stay."
        : "Every pick so far is erased and drafted players come off rosters. The league goes back to the draft setup. Your settings and draft time stay, and you can start again any time.",
      confirmLabel: "Reset draft",
      destructive: true,
    });
    if (!ok) return;
    try {
      await cancelFn({ data: { leagueId } });
      toast.success("Draft reset. Start it again when you're ready.");
      invalidate();
      void queryClient.invalidateQueries({ queryKey: ["my-league-drafts"] });
    } catch (e) {
      toast.error(String((e as Error).message ?? e));
    }
  };

  // Keep the clock honest: the server autopicks whoever ran out of time.
  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => void tickFn({ data: { leagueId } }).then(invalidate).catch(() => null), auction ? 3000 : 15000);
    return () => clearInterval(t);
  }, [live, leagueId, nba, invalidate, !!auction]); // eslint-disable-line react-hooks/exhaustive-deps

  // Once a pick's clock has run out, keep showing "Auto" for that pick (the server holds
  // the clock for a few seconds while it makes the autopick; that isn't new time).
  const [expiredFor, setExpiredFor] = useState<number | null>(null);
  // Phone clocks can be seconds off: measure against the server's time on each refresh.
  const serverNow = data?.now ?? null;
  const skewMs = useMemo(() => (serverNow ? Date.parse(serverNow) - Date.now() : 0), [serverNow]);
  useEffect(() => {
    const exp = draft?.pickExpiresAt ? Date.parse(draft.pickExpiresAt) : NaN;
    const pickNum = draft?.currentOverallPick ?? null;
    if (!live || pickNum == null || !Number.isFinite(exp) || expiredFor === pickNum) return;
    const t = setTimeout(() => setExpiredFor(pickNum), Math.max(0, exp - (Date.now() + skewMs)));
    return () => clearTimeout(t);
  }, [live, draft?.pickExpiresAt, draft?.currentOverallPick, expiredFor, skewMs]);

  // The moment the clock runs out, ask for the autopick (then every 2 s until it lands),
  // instead of waiting for the 15-second check or the server's minute job.
  const expiresAt = draft?.pickExpiresAt ?? null;
  useEffect(() => {
    if (!live || auction || !expiresAt) return;
    const due = Date.parse(expiresAt);
    if (!Number.isFinite(due)) return;
    let repeat: ReturnType<typeof setInterval> | null = null;
    const fire = () => void tickFn({ data: { leagueId } }).then(invalidate).catch(() => null);
    const first = setTimeout(() => {
      fire();
      repeat = setInterval(fire, 2000);
    }, Math.max(0, due - (Date.now() + skewMs)) + 150);
    return () => { clearTimeout(first); if (repeat) clearInterval(repeat); };
  }, [live, auction, expiresAt, leagueId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Draft just finished while watching: head to my team, where the grade pops up.
  const sawOpenDraft = useRef(false);
  useEffect(() => {
    if (draft && !complete) sawOpenDraft.current = true;
    if (complete && sawOpenDraft.current) {
      sawOpenDraft.current = false;
      void queryClient.invalidateQueries();
      setTimeout(() => void navigate({ to: "/roster" }), 1500);
    }
  }, [draft, complete, navigate, queryClient]);

  // My turn: buzz once.
  useEffect(() => {
    if (myTurn && !wasMyTurn.current) {
      try {
        if (!buzzOff()) navigator.vibrate?.([120, 60, 120]);
      } catch {
        /* no haptics on this device */
      }
      toast(auction ? "Your turn to nominate" : "You're on the clock!", { description: auction ? "Pick a player to put up for bid." : onClockTeam ? `${onClockTeam.name} — pick ${draft?.currentOverallPick ?? ""}` : undefined });
    }
    wasMyTurn.current = myTurn;
  }, [myTurn, onClockTeam, draft]);

  const toggleQueue = (playerId: string) => {
    if (!data?.myTeamId) {
      toast.error("Claim a team before building a queue.");
      return;
    }
    // Show it at once (the room refresh is slow), then save; put it back if saving fails.
    const key = ["draft-room", leagueId];
    const current = queryClient.getQueryData<DraftRoomState>(key)?.queue ?? queue;
    const adding = !current.includes(playerId);
    const next = adding ? [...current, playerId] : current.filter((id) => id !== playerId);
    void queryClient.cancelQueries({ queryKey: key });
    queryClient.setQueryData<DraftRoomState>(key, (d) => (d ? { ...d, queue: next } : d));
    haptic("light");
    void saveQueueFn({ data: { leagueId, playerIds: next } })
      .then(() => { if (adding) toast.success("Added to your queue", { duration: 1200 }); })
      .catch((e) => {
        queryClient.setQueryData<DraftRoomState>(key, (d) => (d ? { ...d, queue: current } : d));
        toast.error(String(e.message ?? e));
      });
  };

  const bid = async (amount: number) => {
    setBusy(true);
    try {
      await auctionFn({ data: { leagueId, action: { kind: "bid", amount } } });
      invalidate();
    } catch (e) {
      toast.error(String((e as Error).message ?? e));
    } finally {
      setBusy(false);
    }
  };

  const nominatePlayer = async (player: DraftBoardPlayer) => {
    setBusy(true);
    try {
      await auctionFn({ data: { leagueId, action: { kind: "nominate", playerId: player.id, amount: Number(openingBid) || 1 } } });
      toast.success(`${player.name} is up for bid`);
      setConfirming(null);
      setOpeningBid("1");
      invalidate();
    } catch (e) {
      toast.error(String((e as Error).message ?? e));
    } finally {
      setBusy(false);
    }
  };

  const doPick = async (player: DraftBoardPlayer) => {
    if (auction) return nominatePlayer(player);
    if (!data?.myTeamId) return;
    if (!myTurn) { toast.error("It's not your pick."); return; }
    const teamId = data.myTeamId;
    setBusy(true);
    try {
      await makePickFn({ data: { leagueId, teamId, playerId: player.id } });
      toast.success(`${player.name} drafted`);
      setConfirming(null);
      invalidate();
    } catch (e) {
      toast.error(String((e as Error).message ?? e));
    } finally {
      setBusy(false);
    }
  };

  // Only a deliberate, flat, quick sideways flick changes tabs; scrolling never does.
  const onSwipeStart = (e: ReactTouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) { swipe.current = null; return; }
    const t = e.touches[0]!;
    swipe.current = { x: t.clientX, y: t.clientY, t: Date.now(), blocked: touchBlocked(e.target, panelsRef.current), tab };
  };
  const onSwipeEnd = (e: ReactTouchEvent<HTMLDivElement>) => {
    const start = swipe.current;
    swipe.current = null;
    if (!start) return;
    const t = e.changedTouches[0]!;
    const dir = isTabSwipe(start, { x: t.clientX, y: t.clientY, t: Date.now() }, window.innerWidth);
    if (!dir) return;
    const order: Tab[] = draft ? ["grid", "players", "team"] : ["players", "team"];
    const next = order[order.indexOf(start.tab) + dir];
    if (next) setTab(next);
  };

  if (!data) {
    return (
      <div className="flex h-[100dvh] flex-col items-center justify-center gap-3 bg-background px-8 text-center">
        <span className="font-display text-sm uppercase tracking-widest text-muted-foreground">{roomError ? "The draft room didn't load" : "Loading draft…"}</span>
        {roomError && (
          <>
            <p className="max-w-xs text-xs text-muted-foreground">{String((roomError as Error).message ?? roomError).slice(0, 200)}</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => void refetchRoom()} disabled={roomFetching} className="h-11 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground disabled:opacity-60">{roomFetching ? "Trying…" : "Try again"}</button>
              <Link to="/" className="flex h-11 items-center rounded-xl border border-border bg-surface-2 px-5 text-sm font-semibold">Home</Link>
            </div>
          </>
        )}
      </div>
    );
  }

  const pickNo = draft?.currentOverallPick ?? 1;
  const round = Math.floor((pickNo - 1) / Math.max(1, data.teams.length)) + 1;

  return (
    <div className="relative flex h-[100dvh] flex-col overflow-hidden overscroll-none bg-background">
      {/* my-turn pulse */}
      {myTurn && <div className="pointer-events-none fixed inset-0 z-40 bb-pulse ring-2 ring-inset ring-primary/60" />}

      {/* header */}
      <header className="shrink-0 border-b border-border pt-[var(--safe-top)]">
        <div className="flex items-center gap-2 px-2 py-2">
          <Link
            to="/"
            aria-label="Back"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-surface-2 text-muted-foreground"
          >
            <ChevronLeft className="h-5 w-5" />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
              {rookie ? "Rookie draft" : data.leagueName}
            </p>
            {draft && (
              <>
                <p className="num truncate text-sm font-bold leading-tight">
                  {auction ? <>Auction · Player {auction.lotNo}</> : <>Round {round} · Pick {pickNo}</>}
                  {paused && <span className="ml-2 text-warning">PAUSED</span>}
                </p>
                {/* Its own line, so it never wraps mid-phrase ("30s from Rd / 9"). */}
                {!auction && !complete && draft.lateClock && round < draft.lateClock.fromRound && (
                  <p className="num truncate text-[10px] font-semibold leading-tight text-muted-foreground">Clock drops to {clockLabel(draft.lateClock.seconds)} in Rd {draft.lateClock.fromRound}</p>
                )}
              </>
            )}
            {!draft && <p className="text-sm font-bold leading-tight">Pre-draft</p>}
          </div>
          {draft && !complete && (
            <ClockRing expiresAt={draft.pickExpiresAt} secondsPerPick={auction ? (auction.player ? auction.bidSeconds : NOMINATION_SECONDS) : draft.secondsPerPick} paused={!live} autopicking={!auction && expiredFor === draft.currentOverallPick} skewMs={skewMs} />
          )}
          {(data.sport ?? "nfl") === "nfl" && !auction && (
            <ExportBoardButton
              leagueId={leagueId}
              leagueName={data.leagueName}
              boardLabel={boardNote(data.board, data.slots) ?? "Draft board"}
              teamCount={data.teams.length}
              rounds={draft?.rounds || Math.max(0, ...(data.startupPicks ?? []).map((p) => p.round))}
              picks={data.picks}
              teams={data.teams}
            />
          )}
          <button
            type="button"
            onClick={() => setQueueOpen(true)}
            aria-label="Open queue"
            className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-surface-2 text-muted-foreground"
          >
            <ListOrdered className="h-4 w-4" />
            {queue.length > 0 && (
              <span className="num absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground">
                {queue.length}
              </span>
            )}
          </button>
        </div>

        {/* Who's here: every team, green when its manager has the room open; the team picking is ringed. */}
        {draft && !complete && data.teams.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto border-t border-border px-3 py-1.5" data-no-tab-swipe>
            <span className="num shrink-0 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">In room {data.teams.filter((t) => onlineTeams.has(t.id)).length}/{data.teams.length}</span>
            {[...data.teams].sort((a, b) => (a.draftSlot ?? 99) - (b.draftSlot ?? 99)).map((t) => {
              const on = onlineTeams.has(t.id);
              const picking = t.id === draft.currentTeamId;
              return (
                <span key={t.id} title={`${t.name}${ownerOf.get(t.id) ? ` (${ownerOf.get(t.id)})` : ""}${on ? " · in the room" : ""}`} className={`relative shrink-0 rounded-full ${picking ? "ring-2 ring-primary ring-offset-1 ring-offset-background" : ""} ${on ? "" : "opacity-40"}`}>
                  <TeamLogo name={t.name} path={t.logoUrl} size={24} />
                  <span className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-background ${on ? "bg-success" : "bg-muted-foreground"}`} />
                </span>
              );
            })}
          </div>
        )}

        {/* Just came back to the app: the board below may be a moment old. */}
        {catchingUp && (
          <div className="flex w-full items-center gap-2 border-t border-primary/40 bg-primary/10 px-3 py-1.5 text-[11px] font-semibold text-primary">
            <span className="h-2 w-2 shrink-0 rounded-full bg-primary bb-pulse" />
            <span className="min-w-0 flex-1 truncate">Catching up on picks…</span>
          </div>
        )}
        {/* The last refresh failed: say so instead of quietly showing old picks. */}
        {roomError && (
          <button type="button" onClick={() => void refetchRoom()} className="flex w-full items-center gap-2 border-t border-warning/40 bg-warning/10 px-3 py-1.5 text-left text-[11px] font-semibold text-warning">
            <span className="h-2 w-2 shrink-0 rounded-full bg-warning bb-pulse" />
            <span className="min-w-0 flex-1 truncate">Can't reach the draft right now. Picks may be out of date. {roomFetching ? "Retrying…" : "Tap to retry."}</span>
          </button>
        )}

        {/* Draft exists but nobody is on the clock (stuck): the commissioner can still call it off. */}
        {draft && !complete && !onClockTeam && data.isCommish && !nba && !rookie && (
          <div className="flex items-center gap-2 border-t border-border px-3 py-1.5">
            <p className="min-w-0 flex-1 text-xs text-muted-foreground">This draft isn't moving.</p>
            <button type="button" onClick={() => void cancelDraft()} className="rounded-lg border border-destructive/40 bg-surface-2 px-2.5 py-1.5 text-[11px] font-bold uppercase text-destructive">Reset draft</button>
          </div>
        )}

        {/* on the clock */}
        {draft && !complete && onClockTeam && (
          <div className={`flex items-center gap-2 border-t px-3 ${myTurn ? "border-primary bg-primary py-2.5 text-primary-foreground" : "border-border py-1.5"}`}>
            <TeamLogo name={onClockTeam.name} path={onClockTeam.logoUrl} size={myTurn ? 28 : 22} />
            {myTurn ? (
              <p className="min-w-0 flex-1">
                <span className="block font-display text-xl font-black uppercase leading-none tracking-wide">Your pick</span>
                <span className="block text-[11px] font-semibold opacity-80">{paused ? "Draft paused" : auction ? (auction.player ? "Bidding is open" : "Put a player up for bid") : "Choose a player on the Players tab"}</span>
              </p>
            ) : (
              <p className="min-w-0 flex-1">
                <span className="block truncate text-xs font-semibold">
                  <span className="text-muted-foreground">On the clock: </span>{onClockTeam.name}
                  {ownerOf.get(onClockTeam.id) && <span className="text-muted-foreground"> ({ownerOf.get(onClockTeam.id)})</span>}
                  <span className={`ml-1.5 inline-block h-2 w-2 rounded-full align-middle ${onlineTeams.has(onClockTeam.id) ? "bg-success" : "bg-muted-foreground/40"}`} aria-label={onlineTeams.has(onClockTeam.id) ? "in the room" : "not in the room"} />
                  {auction && <span className="ml-1 font-normal text-muted-foreground">{auction.player ? "nominated" : "is nominating"}</span>}
                </span>
                {myNextIn != null && <span className="block text-[11px] font-bold text-primary">{myNextIn === 1 ? "You're up next" : `You pick in ${myNextIn} picks`}</span>}
              </p>
            )}
            {isSiteAdmin && (
              <button
                type="button"
                disabled={finishing}
                onClick={async () => {
                  if (!(await askConfirm({ title: "Make every remaining pick now?", description: "Admin test tool.", confirmLabel: "Finish draft", destructive: true }))) return;
                  setFinishing(true);
                  void finishFn({ data: { leagueId } })
                    .then((r) => { toast.success(`Draft finished — ${r.picks} picks made`); return invalidate(); })
                    .catch((e) => toast.error(String(e.message ?? e)))
                    .finally(() => setFinishing(false));
                }}
                className="flex shrink-0 items-center gap-1 rounded-lg border border-border bg-surface-2 px-2 py-1.5 text-[10px] font-bold uppercase text-muted-foreground disabled:opacity-50"
              >
                <FastForward className="h-3.5 w-3.5" /> {finishing ? "…" : "Finish"}
              </button>
            )}
            {data.isCommish && (
              <span className="flex shrink-0 gap-1">
                <button
                  type="button"
                  aria-label={paused ? "Resume draft" : "Pause draft"}
                  onClick={() =>
                    void setStatusFn({ data: { leagueId, status: paused ? "live" : "paused" } })
                      .then(invalidate).catch((e) => toast.error(String(e.message ?? e)))
                  }
                  className="rounded-lg border border-border bg-surface-2 p-1.5 text-muted-foreground"
                >
                  {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                </button>
                {!nba && !rookie && (
                  <button
                    type="button"
                    aria-label="Reset draft"
                    onClick={() => void cancelDraft()}
                    className="flex items-center gap-1 rounded-lg border border-destructive/40 bg-surface-2 px-2 py-1.5 text-[10px] font-bold uppercase text-destructive"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Reset
                  </button>
                )}
                {!auction && (
                <button
                  type="button"
                  aria-label="Force autopick"
                  onClick={async () => {
                    if (!(await askConfirm({ title: `Autopick for ${onClockTeam.name}?`, description: "Makes this team's pick now from their queue, or the best player left.", confirmLabel: "Autopick now" }))) return;
                    void autopickFn({ data: { leagueId, teamId: onClockTeam.id } })
                      .then(invalidate).catch((e) => toast.error(String(e.message ?? e)));
                  }}
                  className="rounded-lg border border-border bg-surface-2 p-1.5 text-muted-foreground"
                >
                  <Zap className="h-3.5 w-3.5" />
                </button>
                )}
              </span>
            )}
          </div>
        )}

        {complete && (
          <div className="flex items-center gap-2 border-t border-border px-3 py-2">
            <p className="min-w-0 flex-1 text-xs font-semibold text-muted-foreground">Draft complete</p>
            {data.isCommish && !nba && !rookie && (
              <button type="button" onClick={() => void cancelDraft()} className="flex h-8 items-center gap-1 rounded-lg border border-destructive/40 bg-surface-2 px-2.5 text-[11px] font-bold uppercase text-destructive">
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </button>
            )}
            <button
              type="button"
              onClick={() => void navigate({ to: "/draft-recap" })}
              className="h-8 rounded-lg bg-primary px-3 text-xs font-bold uppercase tracking-wide text-primary-foreground"
            >
              Grades
            </button>
          </div>
        )}
      </header>

      {auction && live && (
        <AuctionBlock auction={auction} teams={data.teams} myTeamId={data.myTeamId} nominatorId={draft?.currentTeamId ?? null} busy={busy} onBid={(n) => void bid(n)} />
      )}

      {/* tabs */}
      <div className="flex shrink-0 gap-1 border-b border-border px-3 py-1.5">
        {(draft ? (["grid", "players", "team"] as const) : (["players", "team"] as const)).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`h-8 flex-1 rounded-lg text-xs font-bold uppercase tracking-wide ${
              tab === t ? "bg-primary/15 text-primary ring-1 ring-primary/40" : "text-muted-foreground"
            }`}
          >
            {t === "grid" ? "Board" : t === "players" ? "Players" : "Team"}
          </button>
        ))}
      </div>

      {/* panels (swipeable) */}
      <div
        className="flex min-h-0 flex-1 flex-col"
        ref={panelsRef}
        onTouchStart={onSwipeStart}
        onTouchMove={(e) => { const st = swipe.current; const t = e.touches[0]; if (st && t && Math.abs(t.clientY - st.y) > 45) swipe.current = null; }}
        onTouchEnd={onSwipeEnd}
      >
        {!draft ? (
          <DraftSetup
            teams={data.teams}
            isCommish={data.isCommish}
            isDynasty={data.rookieMode}
            myTeamId={data.myTeamId}
            starting={starting}
            allowAuction={!nba}
            onStart={(rounds, seconds, options) => {
              setStarting(true);
              void startFn({ data: { leagueId, rounds, secondsPerPick: seconds, auction: options.auction } })
                .then(() => {
                  invalidate();
                  setTab("players");
                })
                .catch((e) => toast.error(String(e.message ?? e)))
                .finally(() => setStarting(false));
            }}
            onSetOrder={(teamIds) =>
              void setOrderFn({ data: { leagueId, teamIds } }).catch((e) => toast.error(String(e.message ?? e)))
            }
            onStartRookie={() => {
              setStarting(true);
              void startRookieFn({ data: { leagueId } })
                .then(() => {
                  invalidate();
                  setTab("players");
                })
                .catch((e) => toast.error(String(e.message ?? e)))
                .finally(() => setStarting(false));
            }}
          />
        ) : tab === "grid" ? (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden overscroll-none pt-2">
            <DraftGrid
              teams={data.teams}
              rounds={draft.rounds}
              type={draft.type}
              picks={data.picks}
              currentOverall={live || paused ? draft.currentOverallPick : null}
              myTeamId={data.myTeamId}
              onCellTap={() => setTab("players")}
            />
          </div>
        ) : tab === "team" ? (
          <TeamTab slots={data.slots} teams={data.teams} picks={data.picks} grades={gradesQ.data?.grades ?? data.grades} myTeamId={data.myTeamId} />
        ) : null}
        {/* Players stays mounted so its scroll spot, search and filter survive a trip to Board or Team. */}
        {draft && (
          <div className={tab === "players" ? "flex min-h-0 flex-1 flex-col" : "hidden"}>
            <PlayerList
              note={(data.sport ?? "nfl") === "nfl" ? boardNote(data.board, data.slots) : undefined}
              board={data.board}
              positions={data.positions}
              queue={queue}
              onQueueToggle={toggleQueue}
              myTurn={myTurn}
              onDraft={(p) => setConfirming(p)}
            />
          </div>
        )}
      </div>

      {/* confirm card */}
      <Dialog open={!!confirming} onOpenChange={(o) => !o && setConfirming(null)}>
        {confirming && (
          <DialogContent
            className="mx-auto max-w-sm rounded-2xl border-border bg-background p-4"
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <DialogHeader>
              <DialogTitle className="text-left text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
                {auction ? (myTurn ? "Nominate" : "Not your turn to nominate") : myTurn ? "Confirm pick" : data.isCommish && draft?.currentTeamId ? `Draft for ${onClockTeam?.name ?? "team"}` : "Not your pick"}
              </DialogTitle>
            </DialogHeader>
            <div className="flex items-center gap-3 py-2">
              <PlayerHead
                name={confirming.name}
                headshot={confirming.headshot}
                position={confirming.position}
                nflTeam={confirming.nflTeam}
                size={64}
              />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 truncate text-base font-bold leading-tight">
                  {confirming.name}
                  <InjuryTag status={confirming.injury} />
                </p>
                <p className="num mt-0.5 text-xs text-muted-foreground">
                  {confirming.position} · {confirming.nflTeam || "FA"}
                  {confirming.bye != null ? ` · Bye ${confirming.bye}` : ""}
                </p>
                <p className="mt-1 flex items-center gap-1.5">
                  <PosChip position={confirming.position} />
                  <TierChip tier={confirming.tier} label={confirming.rookieLabel ?? confirming.tierLabel} />
                </p>
                {confirming.intel && (
                  <p className="mt-1.5 text-[12px] leading-snug text-foreground/85">
                    <span className="font-semibold">{[confirming.intel.college, confirming.intel.classYear, confirming.intel.size].filter(Boolean).join(" · ")}</span>
                    {confirming.intel.grade ? <span className="text-primary"> · BB grade {confirming.intel.grade}</span> : null}
                    {confirming.intel.boardRank ? <span className="text-muted-foreground"> · board #{confirming.intel.boardRank}</span> : null}
                    {confirming.intel.note ? <span className="block text-muted-foreground">{confirming.intel.note}</span> : null}
                  </p>
                )}
              </div>
            </div>
            <div className="num grid grid-cols-3 gap-2 text-center">
              <Stat label="Proj/gm" value={confirming.proj.toFixed(1)} />
              <Stat label="ADP" value={confirming.adp != null ? String(Math.round(confirming.adp)) : "—"} />
              <Stat label="Value" value={`+${confirming.vor.toFixed(0)}`} />
            </div>
            {auction && myTurn && (
              <label className="flex items-center gap-2 text-xs">
                <span className="text-muted-foreground">Opening bid $</span>
                <input inputMode="numeric" value={openingBid} onChange={(e) => setOpeningBid(e.target.value.replace(/\D/g, ""))} className="num h-10 w-20 rounded-lg border border-border bg-surface-2 px-2 text-sm" />
                {myAuctionTeam && <span className="text-muted-foreground">max ${myAuctionTeam.maxBid}</span>}
              </label>
            )}
            <button
              type="button"
              disabled={busy || !myTurn}
              onClick={() => void doPick(confirming)}
              className="h-12 w-full rounded-xl bg-primary text-sm font-bold uppercase tracking-widest text-primary-foreground disabled:opacity-40"
            >
              {busy ? (auction ? "Nominating…" : "Drafting…") : !myTurn ? "Not your pick" : auction ? `Nominate for $${Number(openingBid) || 1}` : `Draft ${confirming.name.split(" ").pop()}`}
            </button>
          </DialogContent>
        )}
      </Dialog>

      {/* queue drawer */}
      <Drawer open={queueOpen} onOpenChange={setQueueOpen}>
        <DrawerContent className="bg-background">
          <div className="mx-auto w-full max-w-md px-3 pb-[calc(var(--safe-bottom)+1rem)] pt-1">
            <DrawerHeader className="px-0 pt-1">
              <DrawerTitle className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
                My queue — autopick follows this order
              </DrawerTitle>
            </DrawerHeader>
            <QueueList
              queue={queue}
              byId={boardById}
              onChange={(ids) =>
                void saveQueueFn({ data: { leagueId, playerIds: ids } }).then(invalidate).catch(() => null)
              }
            />
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-surface-2 px-2 py-1.5">
      <p className="text-sm font-bold">{value}</p>
      <p className="text-[9px] uppercase tracking-wide text-muted-foreground">{label}</p>
    </div>
  );
}
