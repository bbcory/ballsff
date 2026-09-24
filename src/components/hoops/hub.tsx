import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, RefreshCw, Search, Zap } from "lucide-react";

import { useActiveLeague } from "@/lib/active-league";
import { FANTASY_SPORTS, canFill } from "@/lib/fantasy-sports";
import { easternDayKey, shiftDate, dayLabel } from "@/lib/sports-config";
import {
  getHoopsHubFn,
  hoopsAddDropFn,
  makeHoopsPickFn,
  proposeHoopsTradeFn,
  respondHoopsTradeFn,
  saveHoopsLineupFn,
  startActiveHoopsFn,
  startHoopsDraftFn,
} from "@/lib/hoops.functions";
import type { HoopsHub as Hub, HoopsPlayer } from "@/lib/hoops.server";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type HoopsTab = "matchup" | "lineup" | "draft" | "players" | "standings" | "trades";
const TABS: { key: HoopsTab; label: string }[] = [
  { key: "matchup", label: "Matchup" },
  { key: "lineup", label: "Lineup" },
  { key: "players", label: "Players" },
  { key: "standings", label: "Standings" },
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
    if (hub && hub.status !== "active" && tab !== "draft" && tab !== "players") setTab("draft");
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
            Basketball · {hub.league.format === "categories" ? "Head-to-head categories" : "Points"}
          </p>
        </div>
        <button aria-label="Refresh" onClick={() => q.refetch()} className="rounded-full p-2 text-muted-foreground hover:text-foreground">
          <RefreshCw className={cn("h-4 w-4", q.isFetching && "animate-spin")} />
        </button>
      </div>
      <div className="-mx-1 flex gap-1 overflow-x-auto px-1 no-scrollbar">
        {TABS.map((t) => (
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
      {hub.status !== "active" && tab !== "draft" && tab !== "players" && (
        <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">This opens once your draft is done.</p>
      )}
      {hub.status === "active" && tab === "matchup" && <MatchupTab hub={hub} week={week ?? hub.week} setWeek={setWeek} />}
      {hub.status === "active" && tab === "lineup" && <LineupTab hub={hub} day={day} setDay={setDay} />}
      {hub.status === "active" && tab === "standings" && <StandingsTab hub={hub} />}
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
              Round {Math.floor(d.currentPick / d.order.length) + 1} · Pick {d.currentPick + 1}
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
                sub={<>· #{p.rank} · {statLine(p.avg)}</>}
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
                      <div className="text-sm font-bold tabular-nums">{r.fpts != null ? r.fpts.toFixed(1) : r.player ? r.player.proj.toFixed(1) : ""}</div>
                      <div className="text-[10px] text-muted-foreground">{r.locked ? "locked" : r.fpts != null ? "pts" : r.player ? "proj" : ""}</div>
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
        <div className="text-sm font-semibold">Week {week}{week === hub.curWeek ? " · this week" : ""}</div>
        <button aria-label="Next week" disabled={week >= hub.weeks} onClick={() => setWeek(week + 1)} className="p-2"><ChevronRight className="h-4 w-4" /></button>
      </div>
      {!m ? (
        <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">No matchup this week.</p>
      ) : (
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-center">
            <Side hub={hub} id={m.a.teamId} big={hub.league.format === "categories" ? String(m.cats?.wins ?? 0) : m.a.points.toFixed(1)} left={m.a.remaining} />
            <span className="text-xs text-muted-foreground">vs</span>
            {m.b ? <Side hub={hub} id={m.b.teamId} big={hub.league.format === "categories" ? String(m.cats?.losses ?? 0) : m.b.points.toFixed(1)} left={m.b.remaining} /> : <div className="text-sm text-muted-foreground">Bye</div>}
          </div>
          {m.b && hub.league.format === "points" && (
            <div className="mt-3">
              <div className="flex h-2 overflow-hidden rounded-full bg-surface-2">
                <div className="bg-primary" style={{ width: `${m.winA}%` }} />
              </div>
              <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
                <span>{m.winA}% win chance</span><span>{100 - m.winA}%</span>
              </div>
              <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
                <span>Proj {(m.a.points + m.a.projRest).toFixed(1)}</span><span>Proj {(m.b.points + m.b.projRest).toFixed(1)}</span>
              </div>
            </div>
          )}
          {m.cats && hub.league.format === "categories" && (
            <>
              <p className="mt-2 text-center text-xs text-muted-foreground">{m.cats.wins}-{m.cats.losses}-{m.cats.ties}</p>
              <div className="mt-2 divide-y divide-border text-sm">
                {m.cats.results.map((r: any) => {
                  const f = (v: number | null) => (v == null ? "—" : r.key.endsWith("pct") ? (v * 100).toFixed(1) + "%" : Math.round(v).toString());
                  return (
                    <div key={r.key} className="grid grid-cols-3 py-1.5 text-center tabular-nums">
                      <span className={cn(r.winner === "a" && "font-bold text-primary")}>{f(r.a)}</span>
                      <span className="text-xs text-muted-foreground">{r.label}</span>
                      <span className={cn(r.winner === "b" && "font-bold text-primary")}>{f(r.b)}</span>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function Side({ hub, id, big, left }: { hub: Hub; id: string; big: string; left: number }) {
  return (
    <div className="min-w-0">
      <div className="truncate text-sm font-semibold">{teamName(hub, id)}</div>
      <div className="font-display text-3xl font-bold tabular-nums">{big}</div>
      <div className="text-[11px] text-muted-foreground">{left} games left</div>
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
            sub={<>· {statLine(p.avg)}</>}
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
  const val = (ids: string[], pool: HoopsPlayer[]) => ids.reduce((s, id) => s + (pool.find((p) => p.id === id)?.proj ?? 0), 0);
  const give = val(send, mine), get = val(receive, theirs);
  const verdict = useMemo(() => {
    if (!send.length && !receive.length) return "";
    const diff = (get - give) / Math.max(give, get, 1);
    return Math.abs(diff) <= 0.05 ? "Fair" : diff > 0 ? (diff > 0.18 ? "Lopsided in your favour" : "Edge to you") : diff < -0.18 ? "Lopsided for them" : "Edge to them";
  }, [give, get, send.length, receive.length]);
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
              <p className="mt-1"><b>Gives:</b> {t.sendPlayers.join(", ") || "nothing"}</p>
              <p><b>Gets:</b> {t.receivePlayers.join(", ") || "nothing"}</p>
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
              <button key={t.id} onClick={() => { setPartner(t.id); setReceive([]); }} className={cn("h-8 max-w-[160px] shrink-0 truncate rounded-full px-3 text-xs font-semibold", partner === t.id ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground")}>
                {t.name}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <PickList title="You give" players={mine} picked={send} onToggle={(id) => toggle(send, setSend, id)} />
            <PickList title="You get" players={theirs} picked={receive} onToggle={(id) => toggle(receive, setReceive, id)} />
          </div>
          {verdict && <p className="mt-2 text-center text-sm">{give.toFixed(1)} vs {get.toFixed(1)} proj/game · <b>{verdict}</b></p>}
          <Button
            className="mt-2 w-full"
            disabled={!send.length && !receive.length}
            onClick={async () => {
              await act(propose({ data: { leagueId: hub.league.id, fromTeam: hub.myTeamId!, toTeam: partner, send, receive, note: "" } }), "Offer sent");
              setSend([]); setReceive([]);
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
            <span className="tabular-nums text-muted-foreground">{p.proj.toFixed(0)}</span>
          </button>
        ))}
        {players.length === 0 && <p className="text-[11px] text-muted-foreground">No players.</p>}
      </div>
    </div>
  );
}
