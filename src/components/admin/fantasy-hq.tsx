import { injuryInfo } from "@/lib/injury";
/**
 * Private Fantasy HQ screens (site admin only). Everything is computed on the
 * device from the lab board + schedule extras.
 */
import { ShapeRadar, Sparkline, TrendBars, WinMeter } from "@/components/charts/kit";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { AlertTriangle, ArrowDown, ArrowUp, Minus, Search, X } from "lucide-react";

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { hqBreakouts } from "@/lib/breakout-hq";
import { pickBoard } from "@/lib/breakout-model";
import { BreakoutCard, TierHeader } from "@/components/lab/breakout-card";
import { tradeValueGrade, type LabAsset, type LabBoard } from "@/lib/trade-lab";
import {
  bestTradesFor, changesSince, closeCalls, dropCandidate, faabRange, leagueReports, letter, lineupGain, matchupScore,
  matchupWinChance, playoffRow, playoffStrength, rosterOf, simulateSeason, snapshotOf, strengthOfSchedule, teamTakeaways, tiers, tone,
  tradeCall, weekProjection, weekSlot, type HqExtras, type Snapshot,
  envFlag, bracketByes, weeklyTeamStrength,
} from "@/lib/fantasy-hq";

/* ------------------------------ Model ------------------------------------ */

export function useHqModel(board: LabBoard, extras: HqExtras, teamId: string) {
  // League-wide work (reports, weekly strengths, 3k-season sim) only reruns
  // when the data changes — switching teams is instant.
  const league = useMemo(() => {
    const byId = new Map(board.assets.map((a) => [a.id, a]));
    const reports = leagueReports(board, extras);
    const strength = new Map([...reports].map(([id, r]) => [id, r.weekly]));
    const weekly = weeklyTeamStrength(board, extras);
    const sim = simulateSeason(board, extras, strength, 3000, 22, weekly);
    return { byId, reports, strength, weekly, sim };
  }, [board, extras]);
  return useMemo(() => {
    const { byId, reports, strength, weekly, sim } = league;
    const roster = rosterOf(board, teamId);
    const fas = board.assets.filter((a) => a.kind === "fa");
    const wk = (a: LabAsset) => weekProjection(a, board.week, board, extras);
    const opponentGame = extras.schedule.find((g) => g.week === board.week && (g.home === teamId || g.away === teamId));
    const opponentId = opponentGame ? (opponentGame.home === teamId ? opponentGame.away : opponentGame.home) : null;
    return { byId, reports, strength, weekly, sim, roster, fas, wk, opponentId, teamName: (id: string) => board.teams.find((t) => t.id === id)?.name ?? "Team" };
  }, [league, board, extras, teamId]);
}
export type HqModel = ReturnType<typeof useHqModel>;

/* --------------------------- Shared pieces -------------------------------- */

const PlayerCtx = createContext<(id: string) => void>(() => undefined);
export const useOpenHqPlayer = () => useContext(PlayerCtx);

export function HqPlayerProvider({ board, extras, children }: { board: LabBoard; extras: HqExtras; children: ReactNode }) {
  const [id, setId] = useState<string | null>(null);
  const a = id ? board.assets.find((x) => x.id === id) : null;
  return (
    <PlayerCtx.Provider value={setId}>
      {children}
      <Sheet open={Boolean(a)} onOpenChange={(o) => !o && setId(null)}>
        <SheetContent side="bottom" className="max-h-[88vh] overflow-y-auto">
          {a && <PlayerDetail a={a} board={board} extras={extras} />}
        </SheetContent>
      </Sheet>
    </PlayerCtx.Provider>
  );
}

export function Grade({ score, label, className }: { score: number; label?: string; className?: string }) {
  const t = tone(score);
  return (
    <span className={cn("inline-flex min-w-8 items-center justify-center rounded px-1.5 py-0.5 text-[11px] font-black",
      t === "good" ? "bg-success/15 text-success" : t === "ok" ? "bg-warning/15 text-warning" : "bg-destructive/15 text-destructive", className)}>
      {label ?? letter(score)}
    </span>
  );
}

function ValueChip({ v }: { v: number }) {
  const g = tradeValueGrade(v);
  return <Grade score={g} label={String(g)} />;
}

function Trend({ t }: { t: LabAsset["trend"] }) {
  if (t === "up") return <ArrowUp className="h-3 w-3 text-success" aria-label="Usage up" />;
  if (t === "down") return <ArrowDown className="h-3 w-3 text-destructive" aria-label="Usage down" />;
  return <Minus className="h-3 w-3 text-muted-foreground" aria-label="Steady" />;
}

export function Takeaway({ children }: { children: ReactNode }) {
  return <p className="rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-sm font-semibold">{children}</p>;
}

function Panel({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="panel p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

function PlayerLine({ a, right, sub }: { a: LabAsset; right?: ReactNode; sub?: ReactNode }) {
  const open = useOpenHqPlayer();
  return (
    <button type="button" onClick={() => open(a.id)} className="flex w-full items-center gap-2 py-1.5 text-left">
      {a.headshot ? <img decoding="async" src={a.headshot} alt="" className="h-8 w-8 shrink-0 rounded-full bg-surface-2 object-cover" loading="lazy" /> : <div className="h-8 w-8 shrink-0 rounded-full bg-surface-2" />}
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1 truncate text-sm font-semibold">
          {a.name}
          {a.injury && <span className="rounded bg-destructive/15 px-1 text-[9px] font-black uppercase text-destructive">{a.injury.slice(0, 3)}</span>}
        </p>
        <p className="truncate text-[11px] text-muted-foreground">{a.position} · {a.nflTeam}{sub ? <> · {sub}</> : null}</p>
      </div>
      {right}
    </button>
  );
}

function Pills<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-1">
      {options.map((o) => (
        <button key={o.id} type="button" onClick={() => onChange(o.id)}
          className={cn("rounded-full border px-2.5 py-0.5 text-[11px] font-semibold", value === o.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface-1 text-muted-foreground")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Remembered per-device preference. */
function usePref<T>(key: string, initial: T) {
  const [v, setV] = useState<T>(initial);
  useEffect(() => { try { const s = localStorage.getItem(`bb-hq:${key}`); if (s) setV(JSON.parse(s)); } catch { /* ignore */ } }, [key]);
  return [v, (n: T) => { setV(n); try { localStorage.setItem(`bb-hq:${key}`, JSON.stringify(n)); } catch { /* ignore */ } }] as const;
}

const POS = ["ALL", "QB", "RB", "WR", "TE", "K", "DEF"] as const;
type Pos = (typeof POS)[number];
const posOptions = POS.map((p) => ({ id: p, label: p === "ALL" ? "All" : p }));

/* ------------------------------ Header ------------------------------------ */

export function HqHeader({ board, model, teamId, setTeamId, updatedAt }: { board: LabBoard; model: HqModel; teamId: string; setTeamId: (id: string) => void; updatedAt: string }) {
  const t = board.teams.find((x) => x.id === teamId);
  const sim = model.sim.get(teamId);
  const r = model.reports.get(teamId);
  const mins = Math.max(0, Math.round((Date.now() - new Date(updatedAt).getTime()) / 60000));
  return (
    <div className="sticky top-0 z-20 -mx-3 border-b border-border bg-background/95 px-3 py-2 backdrop-blur">
      <div className="flex items-center gap-2">
        <select value={teamId} onChange={(e) => setTeamId(e.target.value)} className="min-w-0 flex-1 truncate rounded-md border border-border bg-surface-2 px-2 py-1.5 text-sm font-bold" aria-label="Team">
          {board.teams.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
        {r && <Grade score={r.overall} className="text-sm" />}
      </div>
      <div className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-muted-foreground">
        <span><b className="text-foreground">{t?.wins ?? 0}-{t?.losses ?? 0}{t?.ties ? `-${t.ties}` : ""}</b> · seed {t?.seed ?? "—"}</span>
        <span>Playoffs <b className="text-foreground">{sim?.playoff ?? 0}%</b></span>
        <span>Title <b className="text-foreground">{sim?.title ?? 0}%</b></span>
        <span>Wk {board.week}</span>
        <span>Updated {mins < 1 ? "just now" : `${mins}m ago`}</span>
      </div>
    </div>
  );
}

export function GlobalSearch({ board }: { board: LabBoard }) {
  const open = useOpenHqPlayer();
  const [q, setQ] = useState("");
  const hits = q.length < 2 ? [] : board.assets.filter((a) => a.kind !== "pick" && a.name.toLowerCase().includes(q.toLowerCase())).slice(0, 8);
  return (
    <div className="relative">
      <Search className="absolute left-2 top-2 h-4 w-4 text-muted-foreground" />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search any player" className="w-full rounded-md border border-border bg-surface-1 py-1.5 pl-8 pr-8 text-sm" />
      {q && <button className="absolute right-2 top-2" onClick={() => setQ("")} aria-label="Clear"><X className="h-4 w-4 text-muted-foreground" /></button>}
      {hits.length > 0 && (
        <div className="absolute z-30 mt-1 w-full rounded-md border border-border bg-popover p-1 shadow-lg">
          {hits.map((a) => (
            <button key={a.id} onClick={() => { open(a.id); setQ(""); }} className="flex w-full justify-between rounded px-2 py-1.5 text-left text-sm hover:bg-surface-2">
              <span>{a.name} <span className="text-muted-foreground">{a.position} · {a.nflTeam}</span></span>
              <ValueChip v={a.value} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------ Briefing ---------------------------------- */

const SNAP_KEY = "bb-hq:snapshot";

export function Briefing({ board, extras, model, teamId, go }: { board: LabBoard; extras: HqExtras; model: HqModel; teamId: string; go: (tab: string) => void }) {
  const [prev, setPrev] = useState<Snapshot | null>(null);
  useEffect(() => {
    try { setPrev(JSON.parse(localStorage.getItem(SNAP_KEY) ?? "null")); } catch { /* ignore */ }
    const t = setTimeout(() => { try { localStorage.setItem(SNAP_KEY, JSON.stringify(snapshotOf(board.assets))); } catch { /* ignore */ } }, 4000);
    return () => clearTimeout(t);
  }, [board]);
  const roster = model.roster;
  const { lineup, close } = closeCalls(roster, board, model.wk);
  const starterIds = new Set(lineup.starters.map((s) => s.id));
  const todos: string[] = [];
  for (const a of roster) {
    if (starterIds.has(a.id) && /out|ir|doubt/i.test(a.injury)) todos.push(`${a.name} is ${a.injury} — replace him in your lineup.`);
    if (!weekSlot(extras, a.nflTeam, board.week) && Object.keys(extras.nfl).length && a.weekly > 6) todos.push(`${a.name} is on bye this week.`);
    const flag = starterIds.has(a.id) ? envFlag(extras, a.nflTeam) : null;
    if (flag && /wind|rain/.test(flag)) todos.push(`${a.name}'s game: ${flag}.`);
  }
  const needed = board.slots.filter((s) => !["BN", "IR"].includes(s.slot)).reduce((n, s) => n + s.count, 0);
  if (lineup.starters.length < needed) todos.push(`You can only fill ${lineup.starters.length} of ${needed} starting spots this week.`);

  const pickup = [...model.fas].map((f) => ({ f, g: lineupGain(roster, board, [f], [dropCandidate(roster, board)?.id ?? ""]) })).sort((a, b) => b.g - a.g)[0];
  const swap = close[0];
  const ids = new Set(roster.map((a) => a.id));
  const changes = changesSince(prev, board.assets, ids).slice(0, 8);
  const news = extras.news.filter((n) => n.playerIds.some((id) => ids.has(id))).slice(0, 6);
  const sim = model.sim.get(teamId);

  return (
    <div className="space-y-3">
      <Takeaway>
        {sim ? `${sim.playoff}% to make the playoffs, ${sim.title}% to win it all. ` : ""}
        {pickup && pickup.g > 0 ? `Best move: pick up ${pickup.f.name} (+${pickup.g} pts/wk).` : "Your lineup is already in good shape."}
      </Takeaway>

      <Panel title="To do this week">
        {todos.length ? <ul className="space-y-1 text-sm">{todos.map((t, i) => <li key={i} className="flex gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />{t}</li>)}</ul>
          : <p className="text-sm text-muted-foreground">Nothing urgent. Your lineup is set.</p>}
      </Panel>

      <Panel title="Top moves">
        <div className="space-y-2 text-sm">
          <MoveRow label="Pickup" onClick={() => go("waivers")} text={pickup && pickup.g > 0 ? `Add ${pickup.f.name}${dropCandidate(roster, board) ? `, drop ${dropCandidate(roster, board)!.name}` : ""}` : "No free agent beats your roster."} gain={pickup && pickup.g > 0 ? pickup.g : undefined} />
          <MoveRow label="Lineup" onClick={() => go("matchup")} text={swap ? `Close call: ${model.byId.get(swap.starter)?.name} vs ${model.byId.get(swap.bench)?.name} (${swap.gap} pts apart)` : "No close start/sit calls."} />
        </div>
      </Panel>

      {extras.env && Object.keys(extras.env).length > 0 && (
        <Panel title="Your starters' games">
          <div className="divide-y divide-border text-sm">
            {lineup.starters.map((st) => model.byId.get(st.id)).filter((a): a is LabAsset => Boolean(a && extras.env?.[a.nflTeam])).map((a) => {
              const e = extras.env![a.nflTeam]!;
              const u = extras.usage?.[a.id];
              return (
                <div key={a.id} className="flex items-center justify-between gap-2 py-1.5">
                  <span className="min-w-0 truncate"><b>{a.name}</b> <span className="text-xs text-muted-foreground">{a.nflTeam}{envFlag(extras, a.nflTeam) ? ` · ${envFlag(extras, a.nflTeam)}` : ""}</span></span>
                  <span className="shrink-0 text-right text-xs tabular-nums"><span className="font-bold">{e.implied ?? "—"}</span> <span className="text-muted-foreground">team pts{u?.snap != null ? ` · ${u.snap}% snaps` : ""}</span></span>
                </div>
              );
            })}
          </div>
        </Panel>
      )}

      <Panel title="Since your last visit">
        {!prev ? <p className="text-sm text-muted-foreground">Changes will show up here starting next visit.</p>
          : changes.length ? <ul className="space-y-1 text-sm">{changes.map((c, i) => <li key={i} className={cn(c.delta > 0 ? "text-success" : c.delta < 0 ? "text-destructive" : "")}>{c.text}</li>)}</ul>
          : <p className="text-sm text-muted-foreground">No big changes on your roster.</p>}
      </Panel>

      <Panel title="News on your players">
        {news.length ? <ul className="space-y-1.5 text-sm">{news.map((n, i) => (
          <li key={i}>{n.url ? <a href={n.url} target="_blank" rel="noreferrer" className="hover:underline">{n.headline}</a> : n.headline}
            {n.at && <span className="ml-1 text-[11px] text-muted-foreground">{new Date(n.at).toLocaleDateString()}</span>}</li>
        ))}</ul> : <p className="text-sm text-muted-foreground">No recent news on your players.</p>}
      </Panel>
    </div>
  );
}

function MoveRow({ label, text, gain, onClick }: { label: string; text: string; gain?: number | undefined; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-2 rounded-md bg-surface-2 px-2 py-2 text-left">
      <span className="w-14 shrink-0 text-[10px] font-black uppercase text-primary">{label}</span>
      <span className="min-w-0 flex-1">{text}</span>
      {gain !== undefined && <span className="num shrink-0 text-xs font-bold text-success">+{gain}</span>}
    </button>
  );
}

/* ------------------------------ My Team ----------------------------------- */

type TeamSort = "value" | "weekly" | "ppg" | "playoff";
export function MyTeam({ board, extras, model, teamId }: { board: LabBoard; extras: HqExtras; model: HqModel; teamId: string }) {
  const r = model.reports.get(teamId);
  const [sort, setSort] = usePref<TeamSort>("team-sort", "value");
  const rows = model.roster.map((a) => ({ a, po: playoffRow(a, board, extras), call: tradeCall(a) }));
  rows.sort((x, y) => sort === "weekly" ? y.a.weekly - x.a.weekly : sort === "ppg" ? (y.a.ppg ?? 0) - (x.a.ppg ?? 0) : sort === "playoff" ? y.po.total - x.po.total : y.a.value - x.a.value);
  const { holes, strengths } = r ? teamTakeaways(r) : { holes: [], strengths: [] };
  const starters = new Set(closeCalls(model.roster, board, (a) => a.weekly).lineup.starters.map((s) => s.id));
  const wasted = model.roster.filter((a) => !starters.has(a.id) && a.value < 400);
  const myRbs = model.roster.filter((a) => a.position === "RB" && starters.has(a.id));
  const handcuffs = model.fas.filter((f) => f.position === "RB" && myRbs.some((rb) => rb.nflTeam === f.nflTeam)).slice(0, 4);
  const byeWeeks = new Map<number, string[]>();
  for (const a of model.roster) for (const w of extras.weeks) if (Object.keys(extras.nfl).length && !weekSlot(extras, a.nflTeam, w) && starters.has(a.id)) byeWeeks.set(w, [...(byeWeeks.get(w) ?? []), a.name]);

  return (
    <div className="space-y-3">
      {r && <Takeaway>Team grade {r.letter}. {holes[0] ?? strengths[0] ?? "Balanced roster with no glaring hole."}</Takeaway>}
      {r && (
        <Panel title="Report card">
          <div className="mb-2 grid grid-cols-3 gap-2 text-center">
            {([["Starters", r.starters], ["Playoff schedule", r.playoff], ["Depth", r.depth]] as const).map(([l, s]) => (
              <div key={l} className="rounded-md bg-surface-2 p-2"><Grade score={s} className="text-base" /><p className="mt-1 text-[10px] text-muted-foreground">{l}</p></div>
            ))}
          </div>
          {r.groups.length >= 3 && <ShapeRadar height={200} axes={r.groups.map((g) => g.group)} series={[{ name: "Your team", values: r.groups.map((g) => (g.points / (g.best || 1)) * 100) }, { name: "League avg", values: r.groups.map((g) => (g.avg / (g.best || 1)) * 100) }]} />}
          <div className="divide-y divide-border">
            {r.groups.map((g) => (
              <div key={g.group} className="flex items-center gap-2 py-1.5 text-sm">
                <span className="w-12 font-bold">{g.group}</span>
                <Grade score={g.score} />
                <span className="num flex-1 text-right text-xs">{g.points} pts</span>
                <span className="num w-20 text-right text-[11px] text-muted-foreground">avg {g.avg}</span>
                <span className={cn("num w-12 text-right text-xs font-bold", g.diff >= 0 ? "text-success" : "text-destructive")}>{g.diff > 0 ? "+" : ""}{g.diff}</span>
              </div>
            ))}
          </div>
          {(strengths.length > 0 || holes.length > 0) && (
            <div className="mt-2 grid gap-1 text-xs">
              {strengths.map((s) => <p key={s} className="text-success">+ {s}</p>)}
              {holes.map((s) => <p key={s} className="text-destructive">− {s}</p>)}
            </div>
          )}
        </Panel>
      )}

      <Panel title="Roster" right={<Pills value={sort} onChange={setSort} options={[{ id: "value", label: "Value" }, { id: "weekly", label: "Proj" }, { id: "ppg", label: "Avg" }, { id: "playoff", label: "Playoffs" }]} />}>
        <div className="divide-y divide-border">
          {rows.map(({ a, po, call }) => (
            <PlayerLine key={a.id} a={a}
              sub={<>{a.weekly} proj · {a.ppg ?? "—"} avg{a.floor != null ? ` · ${a.floor}–${a.ceiling}` : ""}</>}
              right={<div className="flex shrink-0 items-center gap-1.5">
                <Trend t={a.trend} />
                <span className={cn("rounded px-1 text-[9px] font-black uppercase", call.call === "Sell high" || call.call === "Sell" ? "bg-warning/15 text-warning" : call.call === "Buy low" ? "bg-success/15 text-success" : "bg-surface-2 text-muted-foreground")}>{call.call}</span>
                <Grade score={po.schedule} />
                <ValueChip v={a.value} />
              </div>} />
          ))}
        </div>
        <p className="mt-2 text-[10px] text-muted-foreground">Badges: usage trend · trade call · playoff schedule grade · value (1–99). Range is floor–ceiling.</p>
      </Panel>

      <Panel title="Warnings">
        <ul className="space-y-1 text-sm">
          {[...byeWeeks].slice(0, 6).map(([w, names]) => <li key={w}>Week {w}: {names.join(", ")} on bye{names.length >= 2 ? " — plan ahead" : ""}.</li>)}
          {model.roster.filter((a) => a.injuryRisk === "high").map((a) => <li key={a.id} className="text-destructive">{a.name} is {a.injury || "injured"}.</li>)}
          {wasted.length > 0 && <li>Low-value roster spots: {wasted.map((a) => a.name).join(", ")}.</li>}
          {handcuffs.length > 0 && <li>Handcuffs on waivers: {handcuffs.map((a) => a.name).join(", ")}.</li>}
          {!byeWeeks.size && !wasted.length && !handcuffs.length && !model.roster.some((a) => a.injuryRisk === "high") && <li className="text-muted-foreground">No warnings.</li>}
        </ul>
      </Panel>
    </div>
  );
}

/* ------------------------------ Playoffs ---------------------------------- */

type Who = "mine" | "rostered" | "fa" | "all";
export function Playoffs({ board, extras, model, teamId }: { board: LabBoard; extras: HqExtras; model: HqModel; teamId: string }) {
  const [who, setWho] = usePref<Who>("po-who", "mine");
  const [pos, setPos] = usePref<Pos>("po-pos", "ALL");
  const [sort, setSort] = usePref<"strength" | "total" | "schedule">("po-sort2", "strength");
  const pool = board.assets.filter((a) => a.kind !== "pick")
    .filter((a) => who === "mine" ? a.teamId === teamId : who === "rostered" ? Boolean(a.teamId) : who === "fa" ? !a.teamId : true)
    .filter((a) => pos === "ALL" || a.position === pos);
  const rows = pool.map((a) => ({ a, po: playoffRow(a, board, extras) })).filter((r) => r.po.total > 0 || who === "mine")
    .sort((x, y) => sort === "schedule" ? y.po.schedule - x.po.schedule : sort === "total" ? y.po.total - x.po.total : playoffStrength(y.po) - playoffStrength(x.po)).slice(0, 80);

  const streams = board.playoffWeeks.map((w) => ({
    w,
    def: model.fas.filter((a) => a.position === "DEF").map((a) => ({ a, p: weekProjection(a, w, board, extras) })).sort((x, y) => y.p - x.p).slice(0, 3),
    k: model.fas.filter((a) => a.position === "K").map((a) => ({ a, p: weekProjection(a, w, board, extras) })).sort((x, y) => y.p - x.p).slice(0, 2),
  }));
  const mySim = model.sim.get(teamId);
  const likelySeed = mySim ? Math.round(mySim.avgSeed) : null;
  const mine = rosterOf(board, teamId).map((a) => ({ a, po: playoffRow(a, board, extras) }));
  const best = [...mine].sort((a, b) => playoffStrength(b.po) - playoffStrength(a.po))[0];
  const worst = [...mine].filter((x) => x.a.weekly > 8).sort((a, b) => a.po.schedule - b.po.schedule)[0];

  return (
    <div className="space-y-3">
      <Takeaway>
        Fantasy playoffs: weeks {board.playoffWeeks.join(", ")}.{likelySeed ? ` Most likely seed #${likelySeed}.` : ""} {best ? `${best.a.name} has your best playoff outlook.` : ""} {worst && worst.po.schedule < 40 ? `${worst.a.name}'s is tough — consider selling before then.` : ""}
      </Takeaway>
      <TitleRace board={board} model={model} teamId={teamId} />

      <Panel title="Playoff matchups">
        <div className="mb-2 space-y-1.5">
          <Pills value={who} onChange={setWho} options={[{ id: "mine", label: "My players" }, { id: "rostered", label: "Rostered" }, { id: "fa", label: "Free agents" }, { id: "all", label: "Everyone" }]} />
          <Pills value={pos} onChange={setPos} options={posOptions} />
          <Pills value={sort} onChange={setSort} options={[{ id: "strength", label: "Sort: skill + schedule" }, { id: "total", label: "Sort: playoff points" }, { id: "schedule", label: "Schedule only" }]} />
        </div>
        <div className="-mx-3 overflow-x-auto">
          <table className="w-full min-w-[520px] text-xs">
            <thead><tr className="text-[10px] uppercase text-muted-foreground">
              <th className="px-3 py-1 text-left">Player</th>
              {board.playoffWeeks.map((w) => <th key={w} className="px-1 py-1">Wk {w}</th>)}
              <th className="px-1 py-1">Sched</th><th className="px-3 py-1 text-right">Total</th>
            </tr></thead>
            <tbody>
              {rows.map(({ a, po }) => (
                <tr key={a.id} className="border-t border-border">
                  <td className="max-w-[160px] px-3 py-1"><PlayoffName a={a} owner={a.teamId && a.teamId !== teamId ? model.teamName(a.teamId) : a.teamId ? null : "FA"} /></td>
                  {po.cells.map((c) => (
                    <td key={c.week} className="px-1 py-1 text-center">
                      {c.opp ? <div className={cn("rounded px-1 py-0.5", tone(c.score) === "good" ? "bg-success/15" : tone(c.score) === "ok" ? "bg-warning/10" : "bg-destructive/15")}>
                        <p className="font-bold">{c.home ? "" : "@"}{c.opp}</p><p className="num text-[10px] text-muted-foreground">{c.proj}</p>
                      </div> : <span className="text-muted-foreground">BYE</span>}
                    </td>
                  ))}
                  <td className="px-1 text-center"><Grade score={po.schedule} /></td>
                  <td className="num px-3 text-right font-bold">{po.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-[10px] text-muted-foreground">Green = defense gives up a lot to that position, red = tough. Projections adjust for the matchup.</p>
      </Panel>

      <Panel title="Stream defenses & kickers">
        <div className="grid gap-2 sm:grid-cols-3">
          {streams.map((s) => (
            <div key={s.w} className="rounded-md bg-surface-2 p-2 text-xs">
              <p className="mb-1 font-bold">Week {s.w}</p>
              {s.def.map(({ a, p }) => <p key={a.id} className="flex justify-between"><span>DEF {a.name}</span><span className="num">{p}</span></p>)}
              {s.k.map(({ a, p }) => <p key={a.id} className="flex justify-between text-muted-foreground"><span>K {a.name}</span><span className="num">{p}</span></p>)}
              {!s.def.length && !s.k.length && <p className="text-muted-foreground">No options yet.</p>}
            </div>
          ))}
        </div>
        <p className="mt-2 text-[10px] text-muted-foreground">Grab them the week before so you aren't stuck behind waivers.</p>
      </Panel>
    </div>
  );
}

/* ------------------------------ Title race -------------------------------- */

function oddsTone(v: number) { return v >= 25 ? "bg-success" : v >= 10 ? "bg-primary" : v >= 3 ? "bg-warning" : "bg-muted-foreground/40"; }

/** One-line title odds strip under the HQ header — taps through to the full race. */
export function TitleRaceStrip({ board, model, teamId, onOpen }: { board: LabBoard; model: HqModel; teamId: string; onOpen: () => void }) {
  const me = model.sim.get(teamId);
  if (!me) return null;
  const rank = [...model.sim.values()].sort((a, b) => b.title - a.title).findIndex((s) => s.teamId === teamId) + 1;
  return (
    <button onClick={onOpen} className="flex w-full items-center gap-3 rounded-xl border border-primary/30 bg-gradient-to-r from-primary/15 via-surface-1 to-surface-1 px-3 py-2 text-left">
      <div><p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Title odds</p><p className="num text-xl font-black leading-none">{me.title}%</p></div>
      <div className="grid flex-1 grid-cols-3 gap-2 text-center text-[11px]">
        <div><p className="num font-bold">{me.playoff}%</p><p className="text-muted-foreground">Playoffs</p></div>
        <div><p className="num font-bold">#{me.playoffPowerRank}</p><p className="text-muted-foreground">Playoff power</p></div>
        <div><p className="num font-bold">#{rank}</p><p className="text-muted-foreground">of {board.teams.length}</p></div>
      </div>
      <span className="text-xs font-semibold text-primary">Race ›</span>
    </button>
  );
}

function TitleRace({ board, model, teamId }: { board: LabBoard; model: HqModel; teamId: string }) {
  const n = Math.min(board.playoffTeams, board.teams.length);
  const byes = bracketByes(n);
  const ranked = [...model.sim.values()].sort((a, b) => b.title - a.title);
  const me = model.sim.get(teamId);
  const roundNames = (len: number) => {
    const names = ["Make it", "Semis", "Final", "Champ"];
    if (len === 4) return ["Make it", "Quarters", "Semis", "Final"]; // 8 teams: R1 field, then 4 left, 2 left
    return names.slice(0, len);
  };
  const labels = me ? roundNames(me.rounds.length) : [];
  const avgPower = ranked.reduce((s, r) => s + r.playoffPower, 0) / Math.max(1, ranked.length);
  return (
    <Panel title="Title race" right={<span className="text-[10px] text-muted-foreground">{n}-team bracket · {byes ? `${byes} byes` : "no byes"}</span>}>
      {me && (
        <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <MiniStat label="Title" value={`${me.title}%`} strong />
          <MiniStat label="Reach final" value={`${me.finals}%`} />
          <MiniStat label="Playoff power" value={`#${me.playoffPowerRank}`} sub={`${me.playoffPower} pts/wk · ${me.playoffPower >= avgPower ? "+" : ""}${Math.round((me.playoffPower - avgPower) * 10) / 10} vs avg`} />
          <MiniStat label="Rest-of-season SOS" value={me.sosRank ? `#${me.sosRank}` : "—"} sub={me.sosRank ? "1 = easiest" : "Season done"} />
        </div>
      )}
      <div className="space-y-1.5">
        {ranked.map((s, i) => {
          const t = board.teams.find((x) => x.id === s.teamId);
          const mine = s.teamId === teamId;
          return (
            <div key={s.teamId} className={cn("rounded-lg border px-2 py-1.5", mine ? "border-primary/50 bg-primary/10" : "border-border bg-surface-2/50")}>
              <div className="flex items-center gap-2 text-sm">
                <span className="num w-4 text-xs font-bold text-muted-foreground">{i + 1}</span>
                <span className={cn("min-w-0 flex-1 truncate font-semibold", mine && "text-primary")}>{t?.name ?? "Team"}</span>
                <span className="text-[10px] text-muted-foreground">{t?.wins}-{t?.losses} · PP#{s.playoffPowerRank}</span>
                <span className="num w-12 text-right font-black">{s.title}%</span>
              </div>
              <div className="mt-1 flex items-center gap-1">
                {s.rounds.map((r, k) => (
                  <div key={k} className="flex-1" title={`${labels[k] ?? `Round ${k}`}: ${r}%`}>
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className={cn("h-full rounded-full", oddsTone(r))} style={{ width: `${Math.min(100, r)}%` }} /></div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-1 text-[9px] uppercase text-muted-foreground">{labels.map((l) => <span key={l} className="flex-1 text-center">{l}</span>)}</div>
      <p className="mt-2 text-[10px] text-muted-foreground">
        3,000 simulated seasons. Every remaining game uses both teams' projected lineups for that exact week (bye weeks, injuries, opponent defenses), and each playoff round uses that playoff week's matchups — record decides seeding, not the whole answer. PP = playoff power, avg lineup over weeks {board.playoffWeeks.join(", ")}.
      </p>
    </Panel>
  );
}

function MiniStat({ label, value, sub, strong }: { label: string; value: string; sub?: string; strong?: boolean }) {
  return (
    <div className={cn("rounded-lg border px-2 py-1.5", strong ? "border-primary/40 bg-primary/10" : "border-border bg-surface-2")}>
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={cn("num font-black", strong ? "text-2xl text-primary" : "text-lg")}>{value}</p>
      {sub && <p className="text-[10px] text-muted-foreground">{sub}</p>}
    </div>
  );
}

function PlayoffName({ a, owner }: { a: LabAsset; owner: string | null }) {
  const open = useOpenHqPlayer();
  return (
    <button onClick={() => open(a.id)} className="block w-full text-left">
      <p className="truncate font-semibold">{a.name}</p>
      <p className="truncate text-[10px] text-muted-foreground">{a.position} · {a.nflTeam}{owner ? ` · ${owner}` : ""}</p>
    </button>
  );
}

/* ------------------------------ Waivers ----------------------------------- */

export function Waivers({ board, extras, model, teamId }: { board: LabBoard; extras: HqExtras; model: HqModel; teamId: string }) {
  const [pos, setPos] = usePref<Pos>("wv-pos", "ALL");
  const drop = dropCandidate(model.roster, board);
  const budget = extras.waiver[teamId]?.faab ?? 0;
  const faab = board.waiverType === "faab";
  const outNow = (a: LabAsset) => injuryInfo(a.injury)?.out ?? false;
  const stashes = model.fas.filter((a) => outNow(a) && a.playoffValue > 0 && (pos === "ALL" || a.position === pos)).sort((x, y) => y.playoffValue - x.playoffValue).slice(0, 5);
  let kd = 0;
  const rows = model.fas.filter((a) => (pos === "ALL" || a.position === pos) && !outNow(a)).map((a) => {
    const gain = lineupGain(model.roster, board, [a], drop ? [drop.id] : []);
    const ros = lineupGain(model.roster, board, [a], drop ? [drop.id] : [], (x) => x.weekly + playoffRow(x, board, extras).total / 3);
    return { a, gain, ros, bid: faabRange(Math.max(gain, ros / 2), budget, board.weeksLeft) };
  }).sort((x, y) => y.ros - x.ros)
    // Streamers only matter when they beat yours — show at most two of each in the full list.
    .filter((r) => pos !== "ALL" || !["K", "DEF"].includes(r.a.position) || (r.gain > 0.5 && kd++ < 2))
    .slice(0, 40);
  const breakouts = model.fas.filter((a) => !outNow(a) && !["K", "DEF"].includes(a.position) && a.trend === "up" && a.weekly > 4).slice(0, 6);
  const nextWeek = board.week + 1;
  const early = model.fas.filter((a) => !outNow(a)).map((a) => ({ a, s: weekSlot(extras, a.nflTeam, nextWeek) })).filter((x) => x.s && matchupScore(extras.grades[`${x.s.opp}:${x.a.position}`]) >= 75 && x.a.weekly > 5).slice(0, 6);
  const order = board.teams.map((t) => ({ t, w: extras.waiver[t.id] })).sort((a, b) => faab ? (b.w?.faab ?? 0) - (a.w?.faab ?? 0) : (a.w?.priority ?? 99) - (b.w?.priority ?? 99));
  const top = rows[0];

  return (
    <div className="space-y-3">
      <Takeaway>
        {top && top.ros > 0 ? `Best add for you: ${top.a.name} (+${top.gain} pts/wk now${faab ? `, bid $${top.bid.low}–$${top.bid.high}` : ""})${drop ? `, dropping ${drop.name}` : ""}.` : "No free agent clearly beats your roster right now."}
      </Takeaway>
      <Panel title="Best free agents for you" right={<Pills value={pos} onChange={setPos} options={posOptions} />}>
        <div className="divide-y divide-border">
          {rows.map(({ a, gain, ros, bid }) => (
            <PlayerLine key={a.id} a={a} sub={<>{a.weekly} proj{a.ppg != null ? ` · ${a.ppg} avg` : ""}</>}
              right={<div className="shrink-0 text-right text-[11px]">
                <p className={cn("num font-bold", gain > 0 ? "text-success" : "text-muted-foreground")}>{gain > 0 ? "+" : ""}{gain}/wk</p>
                {faab && bid.high > 0 && <p className="num text-muted-foreground">${bid.low}–${bid.high}</p>}
                {!faab && ros > 0 && <p className="text-muted-foreground">rest of season +</p>}
              </div>} />
          ))}
        </div>
        {drop && <p className="mt-2 text-[11px] text-muted-foreground">Gains assume you drop <b>{drop.name}</b>, your lowest-value bench player.</p>}
      </Panel>
      {stashes.length > 0 && (
        <Panel title="Injured stashes (IR / out now)">
          <div className="divide-y divide-border">{stashes.map((a) => <PlayerLine key={a.id} a={a} sub={<>Out now · {a.playoffValue} playoff value</>} />)}</div>
          <p className="mt-2 text-[11px] text-muted-foreground">Kept out of the main list. Only worth it if you have an open IR spot.</p>
        </Panel>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        <Panel title="Breakouts (usage rising)">
          {breakouts.length ? <div className="divide-y divide-border">{breakouts.map((a) => <PlayerLine key={a.id} a={a} right={<Trend t={a.trend} />} />)}</div> : <p className="text-sm text-muted-foreground">None right now.</p>}
        </Panel>
        <Panel title={`Grab early for week ${nextWeek}`}>
          {early.length ? <div className="divide-y divide-border">{early.map(({ a, s }) => <PlayerLine key={a.id} a={a} sub={<>{s!.home ? "vs" : "@"} {s!.opp}</>} />)}</div> : <p className="text-sm text-muted-foreground">No standout matchups.</p>}
        </Panel>
      </div>
      <Panel title={faab ? "FAAB left by team" : "Waiver priority"}>
        <div className="divide-y divide-border text-sm">
          {order.map(({ t, w }, i) => (
            <div key={t.id} className={cn("flex justify-between py-1.5", t.id === teamId && "font-bold text-primary")}>
              <span>{faab ? "" : `${w?.priority ?? i + 1}. `}{t.name}</span>
              {faab && <span className="num">${w?.faab ?? 0} / ${board.faabBudget ?? 100}</span>}
            </div>
          ))}
        </div>
        {faab && <p className="mt-2 text-[11px] text-muted-foreground">Budget plan: keep about ${Math.round(budget * Math.min(1, board.playoffWeeks.length / Math.max(1, board.weeksLeft)))} for playoff-week streamers and injury replacements.</p>}
      </Panel>
    </div>
  );
}

/* ------------------------------ Matchup ----------------------------------- */

export function Matchup({ board, extras, model, teamId }: { board: LabBoard; extras: HqExtras; model: HqModel; teamId: string }) {
  const opp = model.opponentId;
  const me = closeCalls(model.roster, board, model.wk);
  const them = opp ? closeCalls(rosterOf(board, opp), board, model.wk) : null;
  const win = them ? matchupWinChance(me.lineup.total, them.lineup.total) : null;
  const spread = (ids: string[]) => {
    const as = ids.map((id) => model.byId.get(id)!).filter(Boolean);
    return { low: Math.round(as.reduce((s, a) => s + (a.floor ?? a.weekly * 0.6), 0)), high: Math.round(as.reduce((s, a) => s + (a.ceiling ?? a.weekly * 1.4), 0)) };
  };
  const mySpread = spread(me.lineup.starters.map((s) => s.id));
  const theirSpread = them ? spread(them.lineup.starters.map((s) => s.id)) : null;
  const swing = [...me.lineup.starters, ...(them?.lineup.starters ?? [])].map((s) => model.byId.get(s.id)!).filter(Boolean)
    .sort((a, b) => ((b.ceiling ?? 0) - (b.floor ?? 0)) - ((a.ceiling ?? 0) - (a.floor ?? 0))).slice(0, 4);

  const Side = ({ title, lineup }: { title: string; lineup: ReturnType<typeof closeCalls>["lineup"] }) => (
    <div>
      <p className="mb-1 text-xs font-bold">{title} · <span className="num">{lineup.total}</span></p>
      <div className="divide-y divide-border">
        {lineup.starters.map((s) => {
          const a = model.byId.get(s.id)!;
          const slot = weekSlot(extras, a.nflTeam, board.week);
          return <PlayerLine key={s.id} a={a} sub={<>{s.slot}{slot?.kickoff ? ` · ${new Date(slot.kickoff).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}` : ""}</>} right={<span className="num text-xs font-bold">{s.points}</span>} />;
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-3">
      <Takeaway>{opp && win !== null ? `${win}% to beat ${model.teamName(opp)} — projected ${me.lineup.total} to ${them!.lineup.total}.` : "No matchup this week."}</Takeaway>
      {opp && them && (
        <Panel title={`Week ${board.week}`}>
          {win !== null && <div className="mb-3"><WinMeter left={win} leftLabel="You" rightLabel={model.teamName(opp)} /></div>}
          <div className="mb-2 grid grid-cols-2 gap-2 text-center text-xs">
            <div className="rounded-md bg-surface-2 p-2"><p className="num text-xl font-black">{me.lineup.total}</p><p className="text-muted-foreground">range {mySpread.low}–{mySpread.high}</p></div>
            <div className="rounded-md bg-surface-2 p-2"><p className="num text-xl font-black">{them.lineup.total}</p><p className="text-muted-foreground">range {theirSpread!.low}–{theirSpread!.high}</p></div>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <Side title="Your best lineup" lineup={me.lineup} />
            <Side title={model.teamName(opp)} lineup={them.lineup} />
          </div>
        </Panel>
      )}
      <Panel title="Start / sit close calls">
        {me.close.length ? <ul className="space-y-1 text-sm">{me.close.map((c, i) => <li key={i}>Start <b>{model.byId.get(c.starter)?.name}</b> over {model.byId.get(c.bench)?.name} <span className="text-muted-foreground">({c.gap} pts)</span></li>)}</ul>
          : <p className="text-sm text-muted-foreground">Your starters are clear-cut this week.</p>}
      </Panel>
      {swing.length > 0 && (
        <Panel title="Players who could swing it">
          <div className="divide-y divide-border">{swing.map((a) => <PlayerLine key={a.id} a={a} sub={<>{a.floor ?? "—"}–{a.ceiling ?? "—"} range{a.teamId !== teamId ? ` · ${model.teamName(a.teamId!)}` : ""}</>} />)}</div>
        </Panel>
      )}
    </div>
  );
}

/* ------------------------------ League ------------------------------------ */

export function League({ board, extras, model, teamId, history }: { board: LabBoard; extras: HqExtras; model: HqModel; teamId: string; history: { id: string; a: { teamId?: string }; b: { teamId?: string } }[] }) {
  const power = [...model.reports.values()].sort((a, b) => b.weekly - a.weekly);
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="space-y-3">
      <Takeaway>Power #{power.findIndex((p) => p.teamId === teamId) + 1} of {power.length} by true lineup strength.</Takeaway>
      <Panel title="Power rankings">
        <div className="divide-y divide-border">
          {power.map((r, i) => {
            const t = board.teams.find((x) => x.id === r.teamId)!;
            const s = model.sim.get(r.teamId);
            const sos = strengthOfSchedule(r.teamId, board, extras, model.strength);
            const roster = rosterOf(board, r.teamId).sort((a, b) => b.value - a.value);
            const needs = [...r.groups].sort((a, b) => a.diff - b.diff).slice(0, 2).filter((g) => g.diff < 0);
            const surplus = [...r.groups].sort((a, b) => b.diff - a.diff).slice(0, 1).filter((g) => g.diff > 0);
            const trades = history.filter((h) => h.a.teamId === r.teamId || h.b.teamId === r.teamId).length;
            return (
              <div key={r.teamId} className={cn("py-1.5", r.teamId === teamId && "text-primary")}>
                <button className="flex w-full items-center gap-2 text-left text-sm" onClick={() => setOpen(open === r.teamId ? null : r.teamId)}>
                  <span className="num w-5 font-bold">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate font-semibold">{t?.name}</span>
                  <span className="text-[11px] text-muted-foreground">{t?.wins}-{t?.losses}</span>
                  <Grade score={r.overall} />
                  <span className="flex w-16 items-center gap-1"><span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2"><span className="block h-full rounded-full bg-primary" style={{ width: `${s?.playoff ?? 0}%` }} /></span><span className="num w-7 text-right text-[10px]">{s?.playoff ?? 0}%</span></span>
                </button>
                {open === r.teamId && (
                  <div className="ml-7 mt-1 space-y-0.5 text-[11px] text-muted-foreground">
                    <p>Weekly strength {r.weekly} · title {s?.title ?? 0}% · avg wins {s?.avgWins ?? 0}{sos ? ` · schedule ${sos} opp pts/wk` : ""}</p>
                    <p>Needs: {needs.map((g) => g.group).join(", ") || "none"} · Surplus: {surplus.map((g) => g.group).join(", ") || "none"}</p>
                    <p>{board.waiverType === "faab" ? `FAAB $${extras.waiver[r.teamId]?.faab ?? 0} · ` : ""}{trades} trades this season</p>
                    <p>Top assets: {roster.slice(0, 3).map((a) => a.name).join(", ")}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-[10px] text-muted-foreground">Tap a team for needs, surplus and schedule. Last column = playoff odds.</p>
      </Panel>
    </div>
  );
}

/* ------------------------------ Players ----------------------------------- */

type PSort = "value" | "weekly" | "playoff" | "ppg" | "market";
export function Players({ board, extras, teamId }: { board: LabBoard; extras: HqExtras; teamId: string }) {
  const [pos, setPos] = usePref<Pos>("pl-pos", "ALL");
  const [who, setWho] = usePref<Who>("pl-who", "all");
  const [sort, setSort] = usePref<PSort>("pl-sort", "value");
  const [view, setView] = useState<"board" | "tiers" | "compare">("board");
  const [cmp, setCmp] = useState<string[]>([]);
  const pool = board.assets.filter((a) => a.kind !== "pick" && (pos === "ALL" || a.position === pos))
    .filter((a) => who === "mine" ? a.teamId === teamId : who === "rostered" ? Boolean(a.teamId) : who === "fa" ? !a.teamId : true);
  const po = (a: LabAsset) => playoffRow(a, board, extras).total;
  const gap = (a: LabAsset) => (a.modelRank && a.marketRank ? a.marketRank - a.modelRank : 0);
  const rows = [...pool].sort((x, y) => sort === "weekly" ? y.weekly - x.weekly : sort === "playoff" ? po(y) - po(x) : sort === "ppg" ? (y.ppg ?? 0) - (x.ppg ?? 0) : sort === "market" ? gap(y) - gap(x) : y.value - x.value).slice(0, 120);
  const toggle = (id: string) => setCmp(cmp.includes(id) ? cmp.filter((x) => x !== id) : cmp.length >= 4 ? cmp : [...cmp, id]);
  const cmpAssets = cmp.map((id) => board.assets.find((a) => a.id === id)!).filter(Boolean);
  const open = useOpenHqPlayer();

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Pills value={view} onChange={setView} options={[{ id: "board", label: "Board" }, { id: "tiers", label: "Tiers" }, { id: "compare", label: `Compare (${cmp.length}/4)` }]} />
        <Pills value={pos} onChange={setPos} options={posOptions} />
        <Pills value={who} onChange={setWho} options={[{ id: "all", label: "Everyone" }, { id: "mine", label: "Mine" }, { id: "rostered", label: "Rostered" }, { id: "fa", label: "Free agents" }]} />
        {view === "board" && <Pills value={sort} onChange={setSort} options={[{ id: "value", label: "Value" }, { id: "weekly", label: "ROS/wk" }, { id: "playoff", label: "Playoffs" }, { id: "ppg", label: "Avg" }, { id: "market", label: "Market gap" }]} />}
      </div>

      {view === "board" && (
        <Panel title={`${rows.length} players`}>
          <div className="divide-y divide-border">
            {rows.map((a) => (
              <div key={a.id} className="flex items-center gap-1">
                <input type="checkbox" checked={cmp.includes(a.id)} onChange={() => toggle(a.id)} aria-label={`Compare ${a.name}`} className="shrink-0" />
                <div className="min-w-0 flex-1">
                  <PlayerLine a={a} sub={<>{a.weekly}/wk · {po(a)} playoffs</>} right={<div className="flex shrink-0 items-center gap-1"><Trend t={a.trend} />{a.signal && <span className="text-[9px] font-black uppercase text-warning">{a.signal === "sell-high" ? "Sell" : "Buy"}</span>}<ValueChip v={a.value} /></div>} />
                </div>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {view === "tiers" && (
        <Panel title={pos === "ALL" ? "Pick a position for tiers" : `${pos} tiers`}>
          {pos === "ALL" ? <p className="text-sm text-muted-foreground">Choose QB, RB, WR, TE, K or DEF above.</p> : tiers(pool.slice(0, 60)).map((t, i) => (
            <div key={i} className="mb-2">
              <p className="text-[10px] font-black uppercase text-primary">Tier {i + 1}</p>
              <div className="flex flex-wrap gap-1">{t.map((a) => <button key={a.id} onClick={() => open(a.id)} className={cn("rounded-md border border-border px-2 py-0.5 text-xs", a.teamId === teamId && "border-primary text-primary")}>{a.name}</button>)}</div>
            </div>
          ))}
        </Panel>
      )}

      {view === "compare" && (
        <Panel title="Side by side">
          {cmpAssets.length < 2 ? <p className="text-sm text-muted-foreground">Tick 2–4 players on the Board to compare them.</p> : (
            <div className="-mx-3 overflow-x-auto">
              <table className="w-full min-w-[420px] text-xs">
                <thead><tr><th className="px-3 text-left text-[10px] uppercase text-muted-foreground">Stat</th>{cmpAssets.map((a) => <th key={a.id} className="px-2 text-right">{a.name}</th>)}</tr></thead>
                <tbody>
                  {([
                    ["Value", (a: LabAsset) => tradeValueGrade(a.value)],
                    ["Proj / wk", (a: LabAsset) => a.weekly],
                    ["Avg", (a: LabAsset) => a.ppg ?? "—"],
                    ["Floor", (a: LabAsset) => a.floor ?? "—"],
                    ["Ceiling", (a: LabAsset) => a.ceiling ?? "—"],
                    ["Boom %", (a: LabAsset) => a.boomRate ?? "—"],
                    ["Bust %", (a: LabAsset) => a.bustRate ?? "—"],
                    ["Playoff pts", (a: LabAsset) => po(a)],
                    ["Playoff sched", (a: LabAsset) => letter(playoffRow(a, board, extras).schedule)],
                    ["Model rank", (a: LabAsset) => a.modelRank ?? "—"],
                    ["Market rank", (a: LabAsset) => a.marketRank ?? "—"],
                    ["Last 5", (a: LabAsset) => (a.recent ?? []).join(" · ") || "—"],
                  ] as const).map(([l, f]) => (
                    <tr key={l} className="border-t border-border"><td className="px-3 py-1 text-muted-foreground">{l}</td>{cmpAssets.map((a) => <td key={a.id} className="num px-2 py-1 text-right font-semibold">{f(a)}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}
    </div>
  );
}

/* --------------------------- Player detail -------------------------------- */

function PlayerDetail({ a, board, extras }: { a: LabAsset; board: LabBoard; extras: HqExtras }) {
  const po = playoffRow(a, board, extras);
  const call = tradeCall(a);
  const owner = a.teamId ? board.teams.find((t) => t.id === a.teamId)?.name : "Free agent";
  const upcoming = extras.weeks.slice(0, 6);
  const news = extras.news.filter((n) => n.playerIds.includes(a.id)).slice(0, 4);
  return (
    <div className="space-y-3 pb-6">
      <SheetHeader>
        <div className="flex items-center gap-3">
          {a.headshot && <img loading="lazy" decoding="async" src={a.headshot} alt="" className="h-14 w-14 rounded-full bg-surface-2 object-cover" />}
          <div className="text-left">
            <SheetTitle>{a.name}</SheetTitle>
            <p className="text-xs text-muted-foreground">{a.position} · {a.nflTeam} · {owner}{a.injury ? ` · ${a.injury}` : ""}</p>
          </div>
          <div className="ml-auto"><ValueChip v={a.value} /></div>
        </div>
      </SheetHeader>
      <div className="grid grid-cols-4 gap-2 text-center text-xs">
        {([["Proj/wk", a.weekly], ["Avg", a.ppg ?? "—"], ["Floor", a.floor ?? "—"], ["Ceiling", a.ceiling ?? "—"]] as const).map(([l, v]) => (
          <div key={l} className="rounded-md bg-surface-2 p-2"><p className="num text-base font-black">{v}</p><p className="text-[10px] text-muted-foreground">{l}</p></div>
        ))}
      </div>
      {(() => {
        const u = extras.usage?.[a.id];
        const e = extras.env?.[a.nflTeam];
        const cells: [string, string | number][] = [
          ["Snaps", u?.snap != null ? `${u.snap}%` : "—"],
          ["Red zone", u ? `${u.rzLast} / ${u.rz}` : "—"],
          ["Goal line", u ? `${u.glLast} / ${u.gl}` : "—"],
          [u?.started != null ? "Started" : "Rostered", u?.started != null ? `${Math.round(u.started)}%` : u?.rostered != null ? `${Math.round(u.rostered)}%` : "—"],
        ];
        return (
          <>
            <div className="grid grid-cols-4 gap-2 text-center text-xs">
              {cells.map(([l, v]) => <div key={l} className="rounded-md bg-surface-2 p-2"><p className="num text-base font-black">{v}</p><p className="text-[10px] text-muted-foreground">{l}</p></div>)}
            </div>
            <p className="text-[10px] text-muted-foreground">Red zone / goal line: last week / season.{e ? ` This week: ${e.implied ?? "—"} implied team pts${envFlag(extras, a.nflTeam) ? ` · ${envFlag(extras, a.nflTeam)}` : ""}.` : ""}</p>
          </>
        );
      })()}
      <p className="rounded-md bg-surface-2 px-3 py-2 text-sm"><b>{call.call}.</b> {call.why}</p>
      <div className="text-xs">
        <p className="mb-1 font-bold">Why this value</p>
        <ul className="space-y-0.5 text-muted-foreground">
          <li>Value range {a.low}–{a.high} on the 10,000 scale.</li>
          <li>Our position rank {a.modelRank ?? "—"} · market rank {a.marketRank ?? "—"}.</li>
          <li className="flex items-center gap-2">Usage last 4 games: {a.usage.join(", ") || "—"} ({a.trend === "up" ? "rising" : a.trend === "down" ? "falling" : "steady"}) <Sparkline values={a.usage.map(Number)} width={48} height={16} className={a.trend === "down" ? "text-destructive" : "text-success"} /></li>
          <li>Boom {a.boomRate ?? "—"}% · bust {a.bustRate ?? "—"}% · injury risk {a.injuryRisk}.</li>
          {a.recent?.length ? <li>Last games: {a.recent.join(" · ")}</li> : null}
        </ul>
      </div>
      {upcoming.length > 1 && (
        <div className="rounded-xl bg-surface-2/60 p-2">
          <p className="mb-1 text-xs font-bold">Projection by week</p>
          <TrendBars height={110} data={upcoming.map((w) => { const sl = weekSlot(extras, a.nflTeam, w); return { label: `W${w}`, value: sl ? weekProjection(a, w, board, extras) : null, tip: sl ? `Wk ${w} ${sl.home ? "vs" : "@"} ${sl.opp}` : `Wk ${w} bye` }; })} average={a.weekly} />
        </div>
      )}
      <div>
        <p className="mb-1 text-xs font-bold">Upcoming</p>
        <div className="flex gap-1 overflow-x-auto">
          {upcoming.map((w) => {
            const s = weekSlot(extras, a.nflTeam, w);
            const sc = s ? matchupScore(extras.grades[`${s.opp}:${a.position}`]) : 0;
            return (
              <div key={w} className={cn("min-w-14 rounded-md p-1.5 text-center text-[10px]", !s ? "bg-surface-2" : tone(sc) === "good" ? "bg-success/15" : tone(sc) === "ok" ? "bg-warning/10" : "bg-destructive/15")}>
                <p className="text-muted-foreground">Wk {w}</p><p className="font-bold">{s ? `${s.home ? "" : "@"}${s.opp}` : "BYE"}</p><p className="num">{weekProjection(a, w, board, extras)}</p>
              </div>
            );
          })}
        </div>
      </div>
      <div>
        <p className="mb-1 text-xs font-bold">Fantasy playoffs · {po.total} pts · schedule {letter(po.schedule)}</p>
        <div className="flex gap-1">
          {po.cells.map((c) => <div key={c.week} className="flex-1 rounded-md bg-surface-2 p-1.5 text-center text-[10px]"><p className="text-muted-foreground">Wk {c.week}</p><p className="font-bold">{c.opp ? `${c.home ? "" : "@"}${c.opp}` : "BYE"}</p><p className="num">{c.proj}</p></div>)}
        </div>
      </div>
      {news.length > 0 && (
        <div className="text-xs"><p className="mb-1 font-bold">News</p>{news.map((n, i) => <p key={i}>{n.url ? <a href={n.url} target="_blank" rel="noreferrer" className="underline">{n.headline}</a> : n.headline}</p>)}</div>
      )}
    </div>
  );
}

/* ------------------------- Best trades for me ----------------------------- */

export function BestTrades({ board, model, teamId, onLoad }: { board: LabBoard; model: HqModel; teamId: string; onLoad: (partner: string, give: string[], get: string[]) => void }) {
  const ideas = useMemo(() => bestTradesFor(board, teamId), [board, teamId]);
  const deadline = board.deadlineWeek;
  return (
    <Panel title="Best trades for me" right={deadline ? <span className="text-[11px] text-muted-foreground">{deadline >= board.week ? `Deadline in ${deadline - board.week} wk` : "Deadline passed"}</span> : undefined}>
      {ideas.length ? (
        <div className="space-y-1.5">
          {ideas.map((t, i) => (
            <button key={i} onClick={() => onLoad(t.partnerId, t.give, t.get)} className="w-full rounded-md bg-surface-2 px-2 py-1.5 text-left text-xs">
              <p><b>Get</b> {t.get.map((id) => model.byId.get(id)?.name).join(", ")} <span className="text-muted-foreground">from {model.teamName(t.partnerId)}</span></p>
              <p><b>Give</b> {t.give.map((id) => model.byId.get(id)?.name).join(" + ")}</p>
              <p className="num text-[10px]"><span className="text-success">You +{t.myGain}/wk</span> · <span className={t.theirGain >= 0 ? "text-success" : "text-warning"}>them {t.theirGain >= 0 ? "+" : ""}{t.theirGain}/wk</span>{t.give.length > t.get.length ? ` · frees ${t.give.length - t.get.length} roster spot${t.give.length - t.get.length > 1 ? "s" : ""} for them to fill` : ""}</p>
            </button>
          ))}
          <p className="text-[10px] text-muted-foreground">Tap one to load it into the machine. Each deal gives them at least 95% of the value back.</p>
        </div>
      ) : <p className="text-sm text-muted-foreground">No deal both helps you and looks fair to the other team right now.</p>}
    </Panel>
  );
}

/* ------------------------------ Breakouts --------------------------------- */

export function HqBreakouts({ board, extras, model, teamId }: { board: LabBoard; extras: HqExtras; model: HqModel; teamId: string }) {
  const [mode, setMode] = useState<"next" | "ros">("ros");
  const [scope, setScope] = useState<"fa" | "all">("fa");
  const assets = useMemo(() => (scope === "fa" ? model.fas : board.assets.filter((a) => a.kind !== "pick")), [scope, model.fas, board.assets]);
  const picks = useMemo(() => hqBreakouts(assets, extras.usage, mode), [assets, extras.usage, mode]);
  const tiers = useMemo(() => pickBoard(picks, 8), [picks]);
  const faab = extras.waiver[teamId]?.faab ?? 0;
  const weeksLeft = Math.max(1, board.weeksLeft);
  const owner = (a: LabAsset) => board.teams.find((t) => t.id === a.teamId)?.name ?? null;
  return (
    <div className="space-y-2">
      <Takeaway>Private model: your values vs the market, private projections vs production, touches trend, red-zone work and schedule. {scope === "fa" ? "Showing players free in your league." : "Showing everyone, with owners."}</Takeaway>
      <div className="flex flex-wrap gap-2">
        <Pills value={mode} onChange={setMode} options={[{ id: "next", label: "Next 3 weeks" }, { id: "ros", label: "Rest of season" }]} />
        <Pills value={scope} onChange={setScope} options={[{ id: "fa", label: "Available" }, { id: "all", label: "Everyone" }]} />
      </div>
      {(["safe", "bold", "long"] as const).map((t) => tiers[t].length ? (
        <div key={t}>
          <TierHeader tier={t} count={tiers[t].length} />
          {tiers[t].map((p) => {
            const gain = Math.max(0, p.ceilingRate - p.nowRate);
            const bid = faabRange(gain, faab, weeksLeft);
            const o = owner(p.player);
            return <BreakoutCard key={p.id} pick={p} trendLabel="touches" head={<PlayerLine a={p.player} sub={o ? `Owned by ${o}` : <span className="font-semibold text-success">Available{bid.high ? ` · FAAB $${bid.low}–${bid.high}` : ""}</span>} />} />;
          })}
        </div>
      ) : null)}
      {!picks.length && <p className="text-sm text-muted-foreground">No breakout calls right now.</p>}
    </div>
  );
}
