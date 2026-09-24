import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, RefreshCw, Search, TrendingDown, TrendingUp, Zap } from "lucide-react";

import { useActiveLeague } from "@/lib/active-league";
import { FANTASY_SPORTS, canFill } from "@/lib/fantasy-sports";
import { easternDayKey, shiftDate, dayLabel } from "@/lib/sports-config";
import {
  getHoopsHubFn,
  getHoopsProjectionsFn,
  hoopsAddDropFn,
  makeHoopsPickFn,
  proposeHoopsTradeFn,
  respondHoopsTradeFn,
  saveHoopsLineupFn,
  startActiveHoopsFn,
  startHoopsDraftFn,
  startHoopsRookieDraftFn,
} from "@/lib/hoops.functions";
import type { HoopsHub as Hub, HoopsPlayer, HoopsProjections } from "@/lib/hoops.server";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type HoopsTab = "matchup" | "projections" | "lineup" | "draft" | "players" | "standings" | "playoffs" | "dynasty" | "trades";
const TABS: { key: HoopsTab; label: string }[] = [
  { key: "matchup", label: "Matchup" },
  { key: "lineup", label: "Lineup" },
  { key: "projections", label: "Projections" },
  { key: "players", label: "Players" },
  { key: "standings", label: "Standings" },
  { key: "playoffs", label: "Playoffs" },
  { key: "trades", label: "Trades" },
  { key: "draft", label: "Draft" },
];
const NBA = FANTASY_SPORTS.nba;

function useHub(leagueId: string | null, args: { day?: string | undefined; week?: number | undefined; viewTeamId?: string | undefined }) {
  const fn = useServerFn(getHoopsHubFn);
  return useQuery({
    queryKey: ["hoops", leagueId, args],
    queryFn: () => fn({ data: { leagueId: leagueId!, ...args } }) as Promise<Hub>,
    enabled: !!leagueId,
    refetchInterval: (q) => ((q.state.data as Hub | undefined)?.status === "drafting" ? 5000 : 60_000),
  });
}

function useAction() {
  const qc = useQueryClient();
  return async (p: Promise<unknown>, ok?: string) => {
    try {
      await p;
      if (ok) toast.success(ok);
      await qc.invalidateQueries({ queryKey: ["hoops"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong");
    }
  };
}

function Head({ p, size = 36 }: { p: HoopsPlayer | null; size?: number }) {
  return (
    <div className="shrink-0 overflow-hidden rounded-full bg-surface-2" style={{ width: size, height: size }}>
      {p?.headshot && <img src={p.headshot} alt="" className="h-full w-full object-cover" loading="lazy" />}
    </div>
  );
}

function Inj({ s }: { s: string | null }) {
  if (!s || /active/i.test(s)) return null;
  const short = /out/i.test(s) ? "O" : /doubt/i.test(s) ? "D" : /quest/i.test(s) ? "Q" : /day/i.test(s) ? "DTD" : s.slice(0, 3).toUpperCase();
  return <span className="rounded bg-destructive/15 px-1 text-[10px] font-bold text-destructive">{short}</span>;
}

function PlayerRow({ p, right, sub }: { p: HoopsPlayer | null; right?: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2.5 py-2">
      <Head p={p} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-sm font-semibold">{p?.name ?? "Empty"}</span>
          <Inj s={p?.injury ?? null} />
        </div>
        <div className="truncate text-[11px] text-muted-foreground">
          {p ? `${p.positions.join("/")} · ${p.team ?? "FA"}` : ""} {sub}
        </div>
      </div>
      {right}
    </div>
  );
}

const statLine = (a: Record<string, number>) =>
  `${(a["pts"] ?? 0).toFixed(1)} pts · ${(a["reb"] ?? 0).toFixed(1)} reb · ${(a["ast"] ?? 0).toFixed(1)} ast`;

export function HoopsHub({ initial = "matchup" }: { initial?: HoopsTab }) {
  const { activeLeagueId } = useActiveLeague();
  const today = easternDayKey();
  const [tab, setTab] = useState<HoopsTab>(initial);
  const [day, setDay] = useState(today);
  const [week, setWeek] = useState<number | undefined>(undefined);
  const q = useHub(activeLeagueId, { day, week });
  const hub = q.data;

  useEffect(() => {
    if (hub && hub.status !== "active" && tab !== "draft" && tab !== "players" && tab !== "dynasty" && tab !== "projections") setTab("draft");
  }, [hub?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!activeLeagueId || q.isLoading) {
    return <div className="py-16 text-center text-sm text-muted-foreground">Loading your basketball league…</div>;
  }
  if (q.isError || !hub) {
    return (
      <div className="py-16 text-center text-sm text-muted-foreground">
        Couldn't load the league. <button className="underline" onClick={() => q.refetch()}>Try again</button>
      </div>
    );
  }

  return (
    <div className="space-y-3 pb-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-lg font-bold leading-tight">{hub.league.name}</h1>
          <p className="text-[11px] uppercase tracking-widest text-muted-foreground">
            Basketball{hub.isDynasty ? " · Dynasty" : ""} · {hub.league.format === "categories" ? "Head-to-head categories" : "Points"}
          </p>
        </div>
        <button aria-label="Refresh" onClick={() => q.refetch()} className="rounded-full p-2 text-muted-foreground hover:text-foreground">
          <RefreshCw className={cn("h-4 w-4", q.isFetching && "animate-spin")} />
        </button>
      </div>
      <div className="-mx-1 flex gap-1 overflow-x-auto px-1 no-scrollbar">
        {[...TABS, ...(hub.isDynasty ? [{ key: "dynasty" as HoopsTab, label: "Dynasty" }] : [])].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              "h-8 shrink-0 rounded-full px-3 text-xs font-semibold",
              tab === t.key ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "draft" && <DraftTab hub={hub} />}
      {tab === "players" && <PlayersTab hub={hub} />}
      {tab === "dynasty" && <DynastyTab hub={hub} />}
      {hub.status !== "active" && tab !== "draft" && tab !== "players" && tab !== "dynasty" && tab !== "projections" && (
        <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">This opens once your draft is done.</p>
      )}
      {hub.status === "active" && tab === "matchup" && <MatchupTab hub={hub} week={week ?? hub.week} setWeek={setWeek} />}
      {hub.status === "active" && tab === "lineup" && <LineupTab hub={hub} day={day} setDay={setDay} />}
      {hub.status === "active" && tab === "standings" && <StandingsTab hub={hub} />}
      {tab === "projections" && <ProjectionsTab hub={hub} />}
      {hub.status === "active" && tab === "playoffs" && <PlayoffsTab hub={hub} />}
      {hub.status === "active" && tab === "trades" && <TradesTab hub={hub} />}
    </div>
  );
}

const teamName = (hub: Hub, id: string | null | undefined) => hub.teams.find((t) => t.id === id)?.name ?? "—";

/* ------------------------------ Draft ------------------------------ */

function DraftTab({ hub }: { hub: Hub }) {
  const act = useAction();
  const start = useServerFn(startHoopsDraftFn);
  const pick = useServerFn(makeHoopsPickFn);
  const [rounds, setRounds] = useState(hub.cap - 2);
  const [seconds, setSeconds] = useState(90);
  const [search, setSearch] = useState("");
  const [pos, setPos] = useState<string>("ALL");
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const d = hub.draft;
  const myTurn = d.onClock && d.onClock === hub.myTeamId;
  const left = d.expiresAt ? Math.max(0, Math.round((Date.parse(d.expiresAt) - now) / 1000)) : 0;
  const list = hub.available.filter((p) => (pos === "ALL" || p.positions.includes(pos)) && p.name.toLowerCase().includes(search.toLowerCase())).slice(0, 80);
  const mine = d.picks.filter((p: any) => p.team_id === hub.myTeamId);

  if (hub.status === "predraft") {
    return (
      <div className="space-y-3 rounded-xl border border-border bg-card p-4">
        <p className="text-sm">Snake draft · {hub.teams.length} teams. The order is randomized when it starts; anyone who runs out of time gets the best player left.</p>
        {hub.role === "commissioner" ? (
          <>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <label className="space-y-1">Rounds<Input type="number" value={rounds} min={5} max={20} onChange={(e) => setRounds(Number(e.target.value))} /></label>
              <label className="space-y-1">Seconds per pick<Input type="number" value={seconds} min={30} max={300} onChange={(e) => setSeconds(Number(e.target.value))} /></label>
            </div>
            <Button className="w-full" onClick={() => act(start({ data: { leagueId: hub.league.id, rounds, seconds } }), "Draft started")}>Start the draft</Button>
          </>
        ) : (
          <p className="text-xs text-muted-foreground">Waiting on the commissioner to start it.</p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {hub.status === "drafting" && (
        <div className={cn("flex items-center justify-between rounded-xl border p-3", myTurn ? "animate-pulse border-primary bg-primary/10" : "border-border bg-card")}>
          <div>
            <div className="text-[11px] uppercase tracking-widest text-muted-foreground">
              {hub.draftKind === "rookie" ? `Rookie draft · Pick ${d.currentPick + 1} of ${d.order.length}` : <>Round {Math.floor(d.currentPick / d.order.length) + 1} · Pick {d.currentPick + 1}</>}
            </div>
            <div className="font-semibold">{myTurn ? "You're on the clock" : `${teamName(hub, d.onClock)} is picking`}</div>
          </div>
          <div className={cn("font-display text-2xl font-bold tabular-nums", left < 15 && "text-destructive")}>
            {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
          </div>
        </div>
      )}
      {hub.status !== "drafting" && <p className="rounded-xl border border-border bg-card p-3 text-sm">The draft is done. Here's how it went.</p>}

      {hub.status === "drafting" && (
        <div className="rounded-xl border border-border bg-card p-3">
          <div className="mb-2 flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input className="pl-8" placeholder="Search players" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          </div>
          <PosFilter pos={pos} setPos={setPos} />
          <div className="max-h-[50vh] divide-y divide-border overflow-y-auto">
            {list.map((p) => (
              <PlayerRow
                key={p.id}
                p={p}
                sub={<>· {hub.boardRanks[p.id] ? `BB #${hub.boardRanks[p.id]}` : `#${p.rank}`}{hub.isDynasty && p.age ? ` · age ${p.age}` : ""} · {statLine(p.avg)}</>}
                right={
                  <Button size="sm" disabled={!myTurn && hub.role !== "commissioner"} onClick={() => act(pick({ data: { leagueId: hub.league.id, playerId: p.id } }), `Drafted ${p.name}`)}>
                    Draft
                  </Button>
                }
              />
            ))}
          </div>
        </div>
      )}

      <div className="rounded-xl border border-border bg-card p-3">
        <h3 className="mb-1 text-xs font-bold uppercase tracking-widest text-muted-foreground">Your picks ({mine.length})</h3>
        {mine.length === 0 ? <p className="text-xs text-muted-foreground">None yet.</p> : mine.map((p: any) => <PlayerRow key={p.overall} p={p.player} sub={<>· pick {p.overall + 1}</>} />)}
      </div>

      <div className="rounded-xl border border-border bg-card p-3">
        <h3 className="mb-1 text-xs font-bold uppercase tracking-widest text-muted-foreground">Board</h3>
        <div className="divide-y divide-border">
          {[...d.picks].reverse().slice(0, 40).map((p: any) => (
            <div key={p.overall} className="flex items-center gap-2 py-1.5 text-xs">
              <span className="w-8 tabular-nums text-muted-foreground">{p.overall + 1}</span>
              <Head p={p.player} size={24} />
              <span className="flex-1 truncate font-medium">{p.player?.name ?? "Player"}</span>
              <span className="truncate text-muted-foreground">{teamName(hub, p.team_id)}{p.auto ? " · auto" : ""}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function PosFilter({ pos, setPos }: { pos: string; setPos: (p: string) => void }) {
  return (
    <div className="mb-2 flex gap-1 overflow-x-auto no-scrollbar">
      {["ALL", ...NBA.positions].map((p) => (
        <button key={p} onClick={() => setPos(p)} className={cn("h-7 shrink-0 rounded-full px-2.5 text-[11px] font-semibold", pos === p ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground")}>
          {p}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------ Lineup ------------------------------ */

function LineupTab({ hub, day, setDay }: { hub: Hub; day: string; setDay: (d: string) => void }) {
  const act = useAction();
  const save = useServerFn(saveHoopsLineupFn);
  const auto = useServerFn(startActiveHoopsFn);
  const [moving, setMoving] = useState<number | null>(null);
  const l = hub.lineup!;
  const today = easternDayKey();
  const rows = l.slots;

  const swap = async (i: number) => {
    if (moving === null) return setMoving(i);
    const a = rows[moving]!, b = rows[i]!;
    setMoving(null);
    if (moving === i) return;
    const aOk = !a.player || canFill("nba", b.slot, a.player.positions);
    const bOk = !b.player || canFill("nba", a.slot, b.player.positions);
    if (!aOk || !bOk) return toast.error("Those positions don't fit.");
    const next = rows.map((r, idx) => ({ slot: r.slot, index: r.index, playerId: idx === moving ? b.playerId : idx === i ? a.playerId : r.playerId }));
    await act(save({ data: { leagueId: hub.league.id, teamId: l.teamId, day, slots: next } }));
  };

  const dayPts = rows.filter((r) => r.slot !== "BN" && r.slot !== "IR").reduce((s, r) => s + (r.fpts ?? 0), 0);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between rounded-xl border border-border bg-card p-2">
        <button aria-label="Previous day" onClick={() => setDay(shiftDate(day, -1))} className="p-2"><ChevronLeft className="h-4 w-4" /></button>
        <div className="text-center">
          <div className="text-sm font-semibold">{dayLabel(day)}</div>
          <div className="text-[11px] text-muted-foreground">{l.gamesToday} NBA games · {dayPts.toFixed(1)} pts</div>
        </div>
        <button aria-label="Next day" onClick={() => setDay(shiftDate(day, 1))} className="p-2"><ChevronRight className="h-4 w-4" /></button>
      </div>
      {l.canEdit && day >= today && (
        <Button variant="secondary" className="w-full" onClick={() => act(auto({ data: { leagueId: hub.league.id, teamId: l.teamId, day } }), "Lineup set")}>
          <Zap className="mr-1 h-4 w-4" /> Start active players
        </Button>
      )}
      {moving !== null && <p className="text-center text-xs text-primary">Tap another slot to swap.</p>}
      <div className="divide-y divide-border rounded-xl border border-border bg-card px-3">
        {rows.map((r, i) => {
          const canTap = l.canEdit && day >= today && !r.locked;
          return (
            <button
              key={`${r.slot}-${r.index}`}
              disabled={!canTap}
              onClick={() => swap(i)}
              className={cn("flex w-full items-center gap-2 text-left", moving === i && "bg-primary/10", r.slot === "BN" && "opacity-80")}
            >
              <span className={cn("w-10 shrink-0 rounded bg-surface-2 py-1 text-center text-[11px] font-bold", r.slot === "BN" || r.slot === "IR" ? "text-muted-foreground" : "text-primary")}>{r.slot === "BN" ? "BN" : r.slot}</span>
              <div className="min-w-0 flex-1">
                <PlayerRow
                  p={r.player}
                  sub={r.game ? <>· {r.game.home ? "vs" : "@"} {r.game.opp} {r.game.state === "pre" ? new Date(r.game.starts).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : r.game.state === "in" ? "· LIVE" : "· Final"}</> : r.player ? <>· no game</> : null}
                  right={
                    <div className="text-right">
                      <div className="text-sm font-bold tabular-nums">{r.fpts != null ? r.fpts.toFixed(1) : r.dayProj != null ? r.dayProj.toFixed(1) : r.player && r.game ? r.player.proj.toFixed(1) : r.player ? "—" : ""}</div>
                      <div className="text-[10px] text-muted-foreground">{r.fpts != null ? (r.dayProj != null ? `proj ${r.dayProj.toFixed(1)}` : r.locked ? "locked" : "pts") : r.locked ? "locked" : r.player && r.game ? "today's proj" : ""}</div>
                    </div>
                  }
                />
              </div>
            </button>
          );
        })}
      </div>
      <p className="text-[11px] text-muted-foreground">Each player locks at his own tip-off. Tap a player, then another slot, to swap.</p>
    </div>
  );
}

/* ------------------------------ Matchup ------------------------------ */

function MatchupTab({ hub, week, setWeek }: { hub: Hub; week: number; setWeek: (w: number) => void }) {
  const m = hub.matchup;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between rounded-xl border border-border bg-card p-2">
        <button aria-label="Previous week" disabled={week <= 1} onClick={() => setWeek(week - 1)} className="p-2"><ChevronLeft className="h-4 w-4" /></button>
        <div className="text-sm font-semibold">{week > hub.weeks ? `Playoffs · round ${week - hub.weeks}` : `Week ${week}`}{week === hub.curWeek ? " · this week" : ""}</div>
        <button aria-label="Next week" disabled={week >= hub.weeks + (hub.bracket?.rounds.length ?? 0)} onClick={() => setWeek(week + 1)} className="p-2"><ChevronRight className="h-4 w-4" /></button>
      </div>
      {!m ? (
        <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">No matchup this week.</p>
      ) : (
        <>
          <div className="rounded-xl border border-border bg-card px-3 py-2">
            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
              <Side hub={hub} id={m.a.teamId} big={hub.league.format === "categories" ? String(m.cats?.wins ?? 0) : m.a.points.toFixed(1)} left={m.a.remaining} proj={hub.league.format === "points" ? m.a.points + m.a.projRest : null} />
              <span className="text-[10px] font-bold uppercase text-muted-foreground">vs</span>
              {m.b ? <Side right hub={hub} id={m.b.teamId} big={hub.league.format === "categories" ? String(m.cats?.losses ?? 0) : m.b.points.toFixed(1)} left={m.b.remaining} proj={hub.league.format === "points" ? m.b.points + m.b.projRest : null} /> : <div className="text-right text-sm text-muted-foreground">Bye</div>}
            </div>
            {m.b && hub.league.format === "points" && (
              <div className="mt-1.5">
                <div className="flex h-1.5 overflow-hidden rounded-full bg-surface-2">
                  <div className="bg-primary" style={{ width: `${m.winA}%` }} />
                </div>
                <div className="mt-0.5 flex justify-between text-[10px] text-muted-foreground">
                  <span>{m.winA}% win</span><span>{100 - m.winA}% win</span>
                </div>
              </div>
            )}
            {m.cats && hub.league.format === "categories" && (
              <div className="mt-1.5 grid grid-cols-3 gap-x-2 gap-y-0.5 text-[11px] tabular-nums sm:grid-cols-5">
                {m.cats.results.map((r: any) => {
                  const f = (v: number | null) => (v == null ? "—" : r.key.endsWith("pct") ? (v * 100).toFixed(1) : Math.round(v).toString());
                  return (
                    <div key={r.key} className="flex items-center justify-between rounded bg-surface-2/60 px-1.5 py-0.5">
                      <span className={cn(r.winner === "a" && "font-bold text-primary")}>{f(r.a)}</span>
                      <span className="text-[9px] uppercase text-muted-foreground">{r.label}</span>
                      <span className={cn(r.winner === "b" && "font-bold text-primary")}>{f(r.b)}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          <CompactMatchupRows a={m.a.rows ?? []} b={m.b?.rows ?? []} day={m.a.focusDay} />
        </>
      )}
    </div>
  );
}

type MRow = NonNullable<Hub["matchup"]>["a"]["rows"][number];

function CompactMatchupRows({ a, b, day }: { a: MRow[]; b: MRow[]; day?: string }) {
  const isStart = (r: MRow) => r.slot !== "BN" && r.slot !== "IR";
  const section = (title: string, L: MRow[], R: MRow[]) => {
    const n = Math.max(L.length, R.length);
    if (!n) return null;
    return (
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="border-b border-border bg-surface-2 px-2 py-1 text-center text-[10px] font-bold uppercase tracking-widest text-primary">
          {title}{day ? ` · ${dayLabel(day)}` : ""}
        </div>
        {Array.from({ length: n }, (_, i) => {
          const l = L[i], r = R[i];
          return (
            <div key={i} className="grid h-11 grid-cols-[minmax(0,1fr)_2rem_minmax(0,1fr)] items-center gap-1 border-b border-border/50 px-1.5 last:border-0 odd:bg-surface-2/25">
              <HoopsCell row={l} />
              <span className="text-center text-[9px] font-bold uppercase text-muted-foreground">{r?.slot ?? l?.slot}</span>
              <HoopsCell row={r} right />
            </div>
          );
        })}
      </div>
    );
  };
  return (
    <>
      {section("Starters", a.filter(isStart), b.filter(isStart))}
      {section("Bench", a.filter((r) => !isStart(r)), b.filter((r) => !isStart(r)))}
    </>
  );
}

function HoopsCell({ row, right }: { row?: MRow; right?: boolean }) {
  const p = row?.player ?? null;
  if (!p) return <span className={cn("text-[11px] text-muted-foreground", right && "text-right")}>Empty</span>;
  const g = row!.game;
  const gameTxt = !g ? "No game" : g.state === "pre" ? `${g.home ? "vs" : "@"} ${g.opp} ${new Date(g.starts).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : `${g.home ? "vs" : "@"} ${g.opp}${g.state === "in" ? " · live" : " · final"}`;
  return (
    <div className={cn("flex min-w-0 items-center gap-1.5", right && "flex-row-reverse text-right")}>
      <Head p={p as HoopsPlayer} size={26} />
      <div className="min-w-0 flex-1">
        <div className={cn("flex items-center gap-1", right && "justify-end")}>
          <span className="truncate text-[11px] font-semibold leading-tight">{p.name}</span>
          <Inj s={p.injury} />
        </div>
        <div className={cn("truncate text-[9px] leading-tight text-muted-foreground", g?.state === "in" && "text-primary")}>
          {p.positions.join("/")} · {p.team ?? "FA"} · {gameTxt}
        </div>
      </div>
      <div className="shrink-0 text-right leading-tight tabular-nums">
        <div className="text-[13px] font-bold">{(row!.dayPts ?? row!.weekPts).toFixed(1)}</div>
        <div className="text-[9px] text-muted-foreground">{row!.dayProj != null ? `P ${row!.dayProj.toFixed(1)}` : `Wk ${row!.weekPts.toFixed(1)}`}</div>
      </div>
    </div>
  );
}

function Side({ hub, id, big, left, proj, right }: { hub: Hub; id: string; big: string; left: number; proj: number | null; right?: boolean }) {
  return (
    <div className={cn("min-w-0", right && "text-right")}>
      <div className="truncate text-[12px] font-semibold">{teamName(hub, id)}</div>
      <div className="font-display text-2xl font-bold leading-none tabular-nums">{big}</div>
      <div className="text-[10px] text-muted-foreground">{proj != null ? `Proj ${proj.toFixed(1)} · ` : ""}{left} left</div>
    </div>
  );
}

/* ------------------------------ Players ------------------------------ */

function PlayersTab({ hub }: { hub: Hub }) {
  const act = useAction();
  const add = useServerFn(hoopsAddDropFn);
  const [search, setSearch] = useState("");
  const [pos, setPos] = useState("ALL");
  const [adding, setAdding] = useState<HoopsPlayer | null>(null);
  const mine = hub.myTeamId ? hub.rosters[hub.myTeamId] ?? [] : [];
  const full = mine.length >= hub.cap;
  const list = hub.available.filter((p) => (pos === "ALL" || p.positions.includes(pos)) && p.name.toLowerCase().includes(search.toLowerCase())).slice(0, 100);
  const doAdd = (p: HoopsPlayer, drop: string | null) => {
    setAdding(null);
    return act(add({ data: { leagueId: hub.league.id, teamId: hub.myTeamId!, addId: p.id, dropId: drop } }), `Added ${p.name}`);
  };

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input className="pl-8" placeholder="Search free agents" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <PosFilter pos={pos} setPos={setPos} />
      {adding && (
        <div className="rounded-xl border border-primary bg-card p-3">
          <p className="mb-2 text-sm">Roster's full — drop someone for <b>{adding.name}</b>:</p>
          <div className="divide-y divide-border">
            {mine.map((p) => (
              <PlayerRow key={p.id} p={p} right={<Button size="sm" variant="destructive" onClick={() => doAdd(adding, p.id)}>Drop</Button>} />
            ))}
          </div>
          <Button variant="ghost" size="sm" className="mt-2 w-full" onClick={() => setAdding(null)}>Cancel</Button>
        </div>
      )}
      <div className="divide-y divide-border rounded-xl border border-border bg-card px-3">
        {list.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No players found. The player list fills in when the draft starts.</p>}
        {list.map((p) => (
          <PlayerRow
            key={p.id}
            p={p}
            sub={<>{hub.boardRanks[p.id] ? `· BB #${hub.boardRanks[p.id]} ` : ""}· {statLine(p.avg)}</>}
            right={
              hub.status === "active" && hub.myTeamId ? (
                <Button size="sm" variant="secondary" onClick={() => (full ? setAdding(p) : doAdd(p, null))}>Add</Button>
              ) : (
                <span className="text-xs tabular-nums text-muted-foreground">#{p.rank}</span>
              )
            }
          />
        ))}
      </div>
    </div>
  );
}

/* ------------------------------ Standings ------------------------------ */

function StandingsTab({ hub }: { hub: Hub }) {
  const cats = hub.league.format === "categories";
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="grid grid-cols-[1.5rem_1fr_3.5rem_4rem] gap-2 border-b border-border px-3 py-2 text-[11px] uppercase tracking-widest text-muted-foreground">
        <span>#</span><span>Team</span><span className="text-right">W-L-T</span><span className="text-right">{cats ? "Cats" : "PF"}</span>
      </div>
      {hub.standings.map((s: any, i: number) => (
        <div key={s.teamId} className={cn("grid grid-cols-[1.5rem_1fr_3.5rem_4rem] gap-2 px-3 py-2 text-sm", s.teamId === hub.myTeamId && "bg-primary/5")}>
          <span className="text-muted-foreground">{i + 1}</span>
          <span className="truncate font-medium">{teamName(hub, s.teamId)}</span>
          <span className="text-right tabular-nums">{s.w}-{s.l}-{s.t}</span>
          <span className="text-right tabular-nums">{cats ? `${s.cw}-${s.cl}-${s.ct}` : s.pf}</span>
        </div>
      ))}
      {hub.curWeek <= 1 && <p className="px-3 pb-3 text-xs text-muted-foreground">Records start counting after week 1 wraps.</p>}
    </div>
  );
}

/* ------------------------------ Trades ------------------------------ */

function TradesTab({ hub }: { hub: Hub }) {
  const act = useAction();
  const propose = useServerFn(proposeHoopsTradeFn);
  const respond = useServerFn(respondHoopsTradeFn);
  const others = hub.teams.filter((t) => t.id !== hub.myTeamId);
  const [partner, setPartner] = useState(others[0]?.id ?? "");
  const [send, setSend] = useState<string[]>([]);
  const [receive, setReceive] = useState<string[]>([]);
  const mine = hub.myTeamId ? hub.rosters[hub.myTeamId] ?? [] : [];
  const theirs = hub.rosters[partner] ?? [];
  const [sendPicks, setSendPicks] = useState<string[]>([]);
  const [receivePicks, setReceivePicks] = useState<string[]>([]);
  const dyn = hub.isDynasty;
  const pv = (p: HoopsPlayer) => (dyn ? hub.dynastyValue[p.id] ?? p.proj * 0.5 : p.proj);
  const pickVal = (id: string) => { const k = hub.futurePicks.find((x: any) => x.id === id); return k ? (k.round === 1 ? 32 : 12) * Math.pow(0.85, k.season - hub.season - 1) : 0; };
  const val = (ids: string[], pool: HoopsPlayer[]) => ids.reduce((s, id) => { const p = pool.find((x) => x.id === id); return s + (p ? pv(p) : 0); }, 0);
  const give = val(send, mine) + sendPicks.reduce((s, id) => s + pickVal(id), 0), get = val(receive, theirs) + receivePicks.reduce((s, id) => s + pickVal(id), 0);
  const myPicks = hub.futurePicks.filter((k: any) => k.owner_team === hub.myTeamId);
  const theirPicks = hub.futurePicks.filter((k: any) => k.owner_team === partner);
  const pickName = (k: any) => `${k.season} R${k.round}${k.original_team !== k.owner_team ? ` · via ${teamName(hub, k.original_team)}` : ""}`;
  const verdict = useMemo(() => {
    if (!send.length && !receive.length && !sendPicks.length && !receivePicks.length) return "";
    const diff = (get - give) / Math.max(give, get, 1);
    return Math.abs(diff) <= 0.05 ? "Fair" : diff > 0 ? (diff > 0.18 ? "Lopsided in your favour" : "Edge to you") : diff < -0.18 ? "Lopsided for them" : "Edge to them";
  }, [give, get, send.length, receive.length, sendPicks.length, receivePicks.length]);
  const toggle = (list: string[], set: (v: string[]) => void, id: string) => set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        {hub.trades.filter((t: any) => t.status === "pending").map((t: any) => {
          const incoming = t.to_team === hub.myTeamId;
          const outgoing = t.from_team === hub.myTeamId;
          return (
            <div key={t.id} className="rounded-xl border border-border bg-card p-3 text-sm">
              <div className="text-[11px] uppercase tracking-widest text-muted-foreground">{teamName(hub, t.from_team)} → {teamName(hub, t.to_team)}</div>
              <p className="mt-1"><b>Gives:</b> {[...t.sendPlayers, ...(t.sendPickLabels ?? [])].join(", ") || "nothing"}</p>
              <p><b>Gets:</b> {[...t.receivePlayers, ...(t.receivePickLabels ?? [])].join(", ") || "nothing"}</p>
              {t.note && <p className="mt-1 text-xs text-muted-foreground">"{t.note}"</p>}
              <div className="mt-2 flex gap-2">
                {incoming && <Button size="sm" onClick={() => act(respond({ data: { leagueId: hub.league.id, tradeId: t.id, action: "accept" } }), "Trade accepted")}>Accept</Button>}
                {incoming && <Button size="sm" variant="secondary" onClick={() => act(respond({ data: { leagueId: hub.league.id, tradeId: t.id, action: "reject" } }), "Declined")}>Decline</Button>}
                {outgoing && <Button size="sm" variant="secondary" onClick={() => act(respond({ data: { leagueId: hub.league.id, tradeId: t.id, action: "cancel" } }), "Cancelled")}>Cancel</Button>}
              </div>
            </div>
          );
        })}
      </div>

      {hub.myTeamId && others.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-3">
          <h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">Build an offer</h3>
          <div className="mb-2 flex gap-1 overflow-x-auto no-scrollbar">
            {others.map((t) => (
              <button key={t.id} onClick={() => { setPartner(t.id); setReceive([]); setReceivePicks([]); }} className={cn("h-8 max-w-[160px] shrink-0 truncate rounded-full px-3 text-xs font-semibold", partner === t.id ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground")}>
                {t.name}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <PickList title="You give" players={mine} picked={send} onToggle={(id) => toggle(send, setSend, id)} />
            <PickList title="You get" players={theirs} picked={receive} onToggle={(id) => toggle(receive, setReceive, id)} />
          </div>
          {dyn && (myPicks.length > 0 || theirPicks.length > 0) && (
            <div className="mt-2 grid grid-cols-2 gap-2">
              {[{ list: myPicks, sel: sendPicks, set: setSendPicks }, { list: theirPicks, sel: receivePicks, set: setReceivePicks }].map((c, i) => (
                <div key={i} className="flex flex-wrap gap-1">
                  {c.list.map((k: any) => (
                    <button key={k.id} onClick={() => toggle(c.sel, c.set, k.id)} className={cn("rounded-full px-2 py-1 text-[10px] font-semibold", c.sel.includes(k.id) ? "bg-primary/15 ring-1 ring-primary" : "bg-surface-2 text-muted-foreground")}>{pickName(k)}</button>
                  ))}
                </div>
              ))}
            </div>
          )}
          {verdict && <p className="mt-2 text-center text-sm">{give.toFixed(1)} vs {get.toFixed(1)} {dyn ? "dynasty value" : "proj/game"} · <b>{verdict}</b></p>}
          <Button
            className="mt-2 w-full"
            disabled={!send.length && !receive.length && !sendPicks.length && !receivePicks.length}
            onClick={async () => {
              await act(propose({ data: { leagueId: hub.league.id, fromTeam: hub.myTeamId!, toTeam: partner, send, receive, sendPicks, receivePicks, note: "" } }), "Offer sent");
              setSend([]); setReceive([]); setSendPicks([]); setReceivePicks([]);
            }}
          >
            Send offer
          </Button>
        </div>
      )}

      {hub.trades.some((t: any) => t.status !== "pending") && (
        <div className="rounded-xl border border-border bg-card p-3 text-xs">
          <h3 className="mb-1 font-bold uppercase tracking-widest text-muted-foreground">Recent</h3>
          {hub.trades.filter((t: any) => t.status !== "pending").slice(0, 10).map((t: any) => (
            <p key={t.id} className="py-1">{teamName(hub, t.from_team)} ↔ {teamName(hub, t.to_team)} · {t.status}</p>
          ))}
        </div>
      )}
    </div>
  );
}

function PickList({ title, players, picked, onToggle }: { title: string; players: HoopsPlayer[]; picked: string[]; onToggle: (id: string) => void }) {
  return (
    <div>
      <div className="mb-1 text-[11px] font-semibold text-muted-foreground">{title}</div>
      <div className="max-h-64 space-y-1 overflow-y-auto">
        {players.map((p) => (
          <button key={p.id} onClick={() => onToggle(p.id)} className={cn("flex w-full items-center gap-1.5 rounded-lg p-1.5 text-left text-xs", picked.includes(p.id) ? "bg-primary/15 ring-1 ring-primary" : "bg-surface-2")}>
            <Head p={p} size={22} />
            <span className="flex-1 truncate">{p.name}</span>
            <span className="tabular-nums text-muted-foreground">{p.age ? `${p.age}y · ` : ""}{p.proj.toFixed(0)}</span>
          </button>
        ))}
        {players.length === 0 && <p className="text-[11px] text-muted-foreground">No players.</p>}
      </div>
    </div>
  );
}

/* ------------------------------ Playoffs ------------------------------ */

function PlayoffsTab({ hub }: { hub: Hub }) {
  const br = hub.bracket;
  if (!br) return <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">Playoffs need at least two teams.</p>;
  const seedOf = (id: string | null | undefined) => br.rounds[0]?.games.flatMap((g) => [g.a, g.b]).find((x) => x?.teamId === id)?.seed;
  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-border bg-card p-3 text-sm">
        {br.champion ? (
          <p className="text-center font-display text-lg font-bold">🏆 {teamName(hub, br.champion)} are champions</p>
        ) : (
          <p className="text-xs text-muted-foreground">
            Top {br.field} make it · {br.projected ? `projected from current standings — seeds lock after week ${hub.weeks}` : "seeds locked"} · one week per round, weeks {hub.weeks + 1}–{hub.weeks + br.rounds.length}. Ties go to the higher seed.
          </p>
        )}
      </div>
      <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1 no-scrollbar">
        {br.rounds.map((r) => (
          <div key={r.round} className="w-44 shrink-0 space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">{r.name} · wk {r.week}</div>
            <div className="flex h-full flex-col justify-around gap-2">
              {r.games.map((g, i) => (
                <div key={i} className={cn("overflow-hidden rounded-xl border bg-card text-xs", g.status === "live" ? "border-primary" : "border-border")}>
                  {[g.a, g.b].map((side, k) => (
                    <div key={k} className={cn("flex items-center gap-1.5 px-2 py-1.5", k === 0 && "border-b border-border", side && g.winner === side.teamId && g.status !== "bye" && "bg-primary/10 font-bold", side?.teamId === hub.myTeamId && "text-primary")}>
                      <span className="w-4 tabular-nums text-muted-foreground">{side?.seed ?? seedOf(side?.teamId) ?? ""}</span>
                      <span className="flex-1 truncate">{side ? teamName(hub, side.teamId) : g.status === "bye" ? "Bye" : "TBD"}</span>
                      <span className="tabular-nums">{side?.score ?? ""}</span>
                    </div>
                  ))}
                  {g.status === "live" && <div className="bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">LIVE</div>}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------ Dynasty ------------------------------ */

function DynastyTab({ hub }: { hub: Hub }) {
  const act = useAction();
  const start = useServerFn(startHoopsRookieDraftFn);
  const [seconds, setSeconds] = useState(90);
  const seasons = [...new Set(hub.futurePicks.map((k: any) => k.season as number))].sort();
  const mine = hub.myTeamId ? hub.rosters[hub.myTeamId] ?? [] : [];
  const value = (id: string) => mine.filter(() => true).length && hub.dynastyValue[id];
  const core = [...mine].sort((a, b) => (hub.dynastyValue[b.id] ?? 0) - (hub.dynastyValue[a.id] ?? 0));
  const avgAge = mine.length ? mine.reduce((s, p) => s + (p.age ?? 26), 0) / mine.length : 0;
  const teamVal = (tid: string) => (hub.rosters[tid] ?? []).reduce((s, p) => s + (hub.dynastyValue[p.id] ?? 0), 0);
  const maxVal = Math.max(1, ...hub.teams.map((t) => teamVal(t.id)));
  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-border bg-card p-3 text-sm">
        <div className="text-[11px] uppercase tracking-widest text-muted-foreground">Season {hub.season}</div>
        <p className="mt-1 text-xs text-muted-foreground">Rosters carry over every year. Each offseason there's a two-round rookie draft — worst record picks first — and picks can be traded up to three seasons out from the Trades tab.</p>
        {hub.role === "commissioner" && hub.status === "active" && (
          <div className="mt-2 flex items-end gap-2">
            <label className="w-28 space-y-1 text-xs">Seconds per pick<Input type="number" min={30} max={300} value={seconds} onChange={(e) => setSeconds(Number(e.target.value))} /></label>
            <Button className="flex-1" onClick={() => { if (confirm(`Start the ${hub.season + 1} rookie draft? When it finishes, a new season schedule begins.`)) void act(start({ data: { leagueId: hub.league.id, seconds } }), "Rookie draft started"); }}>Start {hub.season + 1} rookie draft</Button>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-border bg-card p-3">
        <h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">Team value</h3>
        {[...hub.teams].sort((a, b) => teamVal(b.id) - teamVal(a.id)).map((t) => (
          <div key={t.id} className="mb-1.5">
            <div className="flex justify-between text-xs"><span className={cn("truncate", t.isMine && "font-bold text-primary")}>{t.name}</span><span className="tabular-nums text-muted-foreground">{Math.round(teamVal(t.id))}</span></div>
            <div className="h-1.5 overflow-hidden rounded-full bg-surface-2"><div className="h-full bg-primary" style={{ width: `${(teamVal(t.id) / maxVal) * 100}%` }} /></div>
          </div>
        ))}
      </div>

      {mine.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-3">
          <h3 className="mb-1 text-xs font-bold uppercase tracking-widest text-muted-foreground">Your core · avg age {avgAge.toFixed(1)}</h3>
          <div className="divide-y divide-border">
            {core.slice(0, 12).map((p) => (
              <PlayerRow key={p.id} p={p} sub={<>· age {p.age ?? "—"}</>} right={<span className="text-sm font-bold tabular-nums">{Math.round(value(p.id) || 0)}</span>} />
            ))}
          </div>
        </div>
      )}

      <div className="rounded-xl border border-border bg-card p-3">
        <h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">Rookie picks</h3>
        {seasons.map((yr) => (
          <div key={yr} className="mb-2">
            <div className="mb-1 text-xs font-semibold">{yr}</div>
            <div className="flex flex-wrap gap-1">
              {hub.futurePicks.filter((k: any) => k.season === yr).map((k: any) => (
                <span key={k.id} className={cn("rounded-full px-2 py-1 text-[10px]", k.owner_team === hub.myTeamId ? "bg-primary/15 font-bold text-primary" : "bg-surface-2 text-muted-foreground")}>
                  R{k.round} {teamName(hub, k.original_team)}{k.owner_team !== k.original_team ? ` → ${teamName(hub, k.owner_team)}` : ""}
                </span>
              ))}
            </div>
          </div>
        ))}
        {seasons.length === 0 && <p className="text-xs text-muted-foreground">Picks appear once the startup draft begins.</p>}
      </div>
    </div>
  );
}

/* ------------------------------ Daily projections ------------------------------ */

type ProjRow = HoopsProjections["rows"][number];

const pctChip = (label: string, v: number, invert = false) => {
  const d = Math.round((v - 1) * 100);
  if (!d) return null;
  const good = invert ? d < 0 : d > 0;
  return (
    <span key={label} className={cn("inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-semibold", good ? "bg-primary/15 text-primary" : "bg-destructive/15 text-destructive")}>
      {good ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}{label} {d > 0 ? "+" : ""}{d}%
    </span>
  );
};

function ProjectionsTab({ hub }: { hub: Hub }) {
  const today = easternDayKey();
  const [day, setDay] = useState(today);
  const [scope, setScope] = useState<"all" | "mine" | "fa">("all");
  const [pos, setPos] = useState("ALL");
  const [open, setOpen] = useState<string | null>(null);
  const fn = useServerFn(getHoopsProjectionsFn);
  const q = useQuery({
    queryKey: ["hoops-proj", hub.league.id, day],
    queryFn: () => fn({ data: { leagueId: hub.league.id, day } }) as Promise<HoopsProjections>,
    refetchInterval: 5 * 60_000,
  });
  const rows = (q.data?.rows ?? []).filter((r) =>
    (pos === "ALL" || r.positions.includes(pos)) &&
    (scope === "all" || (scope === "mine" ? r.ownerTeam === hub.myTeamId : !r.ownerTeam)),
  );
  const grades = q.data?.grades ?? [];
  const recent = grades.slice(0, 7);
  const mae = recent.length ? recent.reduce((s: number, g: any) => s + Number(g.mae), 0) / recent.length : null;
  const baseMae = recent.length ? recent.reduce((s: number, g: any) => s + Number(g.baseline_mae ?? g.mae), 0) / recent.length : null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between rounded-xl border border-border bg-card p-2">
        <button aria-label="Previous day" onClick={() => setDay(shiftDate(day, -1))} className="p-2"><ChevronLeft className="h-4 w-4" /></button>
        <div className="text-center">
          <div className="text-sm font-semibold">{dayLabel(day)}</div>
          <div className="text-[11px] text-muted-foreground">{q.data ? `${q.data.rows.length} players projected` : "Loading…"}</div>
        </div>
        <button aria-label="Next day" disabled={day >= shiftDate(today, 6)} onClick={() => setDay(shiftDate(day, 1))} className="p-2"><ChevronRight className="h-4 w-4" /></button>
      </div>
      <div className="flex gap-1">
        {([["all", "Everyone"], ["mine", "My team"], ["fa", "Free agents"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setScope(k)} className={cn("h-7 flex-1 rounded-full text-[11px] font-semibold", scope === k ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground")}>{l}</button>
        ))}
      </div>
      <PosFilter pos={pos} setPos={setPos} />
      {q.isLoading ? (
        <p className="py-10 text-center text-sm text-muted-foreground">Loading projections…</p>
      ) : rows.length === 0 ? (
        <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">No games projected for this day yet. Projections post as soon as the NBA schedule lists games, and refresh every 30 minutes up to tip-off.</p>
      ) : (
        <div className="divide-y divide-border rounded-xl border border-border bg-card px-3">
          {rows.slice(0, 150).map((r) => <ProjRowView key={r.id} r={r} hub={hub} open={open === r.id} onToggle={() => setOpen(open === r.id ? null : r.id)} />)}
        </div>
      )}
      <div className="rounded-xl border border-border bg-card p-3 text-xs">
        <h3 className="mb-1 font-bold uppercase tracking-widest text-muted-foreground">How the numbers are made</h3>
        <p className="text-muted-foreground">Every game gets its own projection: minutes from the season and recent games, per-minute production weighted toward the last ~10 games, the opponent's defense against that position, game pace, home or away, back-to-backs and rest, extra usage when rotation teammates are out, and injury status. After each night the engine grades itself and adjusts.</p>
        {mae != null && (
          <p className="mt-2"><b>Last {recent.length} nights:</b> off by {mae.toFixed(1)} pts per player on average{baseMae != null ? ` (season averages alone: ${baseMae.toFixed(1)})` : ""}.</p>
        )}
      </div>
    </div>
  );
}

function ProjRowView({ r, hub, open, onToggle }: { r: ProjRow; hub: Hub; open: boolean; onToggle: () => void }) {
  const f = r.factors as any;
  const diff = r.seasonFpts ? r.fpts - r.seasonFpts : 0;
  const owner = r.ownerTeam ? (r.ownerTeam === hub.myTeamId ? "Yours" : teamName(hub, r.ownerTeam)) : "FA";
  const s = r.stats as Record<string, number>;
  const n = (k: string) => (s[k] ?? 0).toFixed(1);
  return (
    <div>
      <button onClick={onToggle} className="w-full text-left">
        <PlayerRow
          p={{ id: r.id, name: r.name, team: r.team, positions: r.positions, headshot: r.headshot, injury: r.injury } as HoopsPlayer}
          sub={<>· {r.home ? "vs" : "@"} {r.opp}{r.starts ? ` ${new Date(r.starts).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : ""} · {owner}</>}
          right={
            <div className="text-right">
              <div className="font-display text-base font-bold tabular-nums">{r.fpts.toFixed(1)}</div>
              <div className={cn("text-[10px] tabular-nums", diff > 1 ? "text-primary" : diff < -1 ? "text-destructive" : "text-muted-foreground")}>
                {r.seasonFpts != null ? `${diff >= 0 ? "+" : ""}${diff.toFixed(1)} vs avg` : "proj"}
              </div>
            </div>
          }
        />
      </button>
      {open && (
        <div className="mb-2 space-y-2 rounded-lg bg-surface-2 p-2.5 text-xs">
          <div className="grid grid-cols-4 gap-1 text-center tabular-nums">
            {[["MIN", n("min")], ["PTS", n("pts")], ["REB", n("reb")], ["AST", n("ast")], ["STL", n("stl")], ["BLK", n("blk")], ["3PM", n("tpm")], ["TO", n("to")]].map(([l, v]) => (
              <div key={l}><div className="text-[10px] text-muted-foreground">{l}</div><div className="font-semibold">{v}</div></div>
            ))}
          </div>
          <div className="flex justify-between text-[11px]"><span>Floor <b>{r.floor.toFixed(1)}</b></span><span>Projection <b>{r.fpts.toFixed(1)}</b></span><span>Ceiling <b>{r.ceiling.toFixed(1)}</b></span></div>
          <div className="flex flex-wrap gap-1">
            {pctChip("Matchup", f.matchup)}
            {pctChip("Pace", f.pace)}
            {pctChip("Usage", f.usage)}
            {pctChip(f.b2b ? "Back-to-back" : "Rest", f.rest)}
            {pctChip(r.home ? "Home" : "Road", f.home)}
            {f.form && Math.abs(f.form - 1) >= 0.08 ? pctChip("Recent form", f.form) : null}
            {f.injuryLabel && <span className="rounded bg-destructive/15 px-1.5 py-0.5 text-[10px] font-semibold text-destructive">{f.injuryLabel} · minutes cut</span>}
          </div>
          {f.sample < 3 && <p className="text-[10px] text-muted-foreground">Few games this season — leaning on last season's numbers.</p>}
        </div>
      )}
    </div>
  );
}
