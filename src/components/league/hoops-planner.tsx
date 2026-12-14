/**
 * Daily-sport planner UI (basketball, hockey, baseball, college): week grid
 * (start/bench any day), streaming planner, today's board and the
 * commissioner's weekly limits. Server logic lives in
 * hoops.server.ts (getHoopsWeekGrid, setHoopsDayStart, getHoopsStreams,
 * getHoopsTonight, saveHoopsLimits).
 */
import { invalidateLineup, invalidateRosterMove } from "@/lib/engine-queries";
import { askConfirm } from "@/components/confirm-host";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, Flame, Plus, Wand2 } from "lucide-react";
import { toast } from "sonner";

import {
  getHoopsLimitsFn,
  getHoopsStreamsFn,
  getHoopsTonightFn,
  getHoopsWeekGridFn,
  hoopsAddDropFn,
  saveHoopsLimitsFn,
  setHoopsDayStartFn,
  startActiveHoopsWeekFn,
} from "@/lib/hoops.functions";
import { useOpenPlayer } from "@/lib/player-sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SectionCard } from "@/components/league/section-card";

const weekday = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, { weekday: "short", timeZone: "UTC" });
const last = (name: string) => name.split(" ").slice(-1)[0] ?? name;

/** Where a live game is: Q3 7:12, P2 14:05, Top 5th, 2OT. */
function periodLabel(sport: string | undefined, period: number, clock: string) {
  if (sport === "mlb") return clock && /top|bot|mid|end/i.test(clock) ? clock : `Inn ${period}`;
  if (sport === "nhl") return `${period > 3 ? (period === 4 ? "OT" : "SO") : `P${period}`} ${clock}`.trim();
  return `${period > 4 ? `${period - 4 > 1 ? period - 4 : ""}OT` : `Q${period}`} ${clock}`.trim();
}

/** A short live line per sport: minutes, ice time, hitting line or innings. */
function liveLine(sport: string | undefined, line: Record<string, number> | null) {
  if (!line) return "";
  if (sport === "mlb") {
    if ((line["ip"] ?? 0) > 0) { const ip = line["ip"]!; const outs = Math.round(ip * 3); return ` · ${Math.floor(outs / 3)}.${outs % 3} IP, ${line["pk"] ?? 0} K`; }
    return line["ab"] != null ? ` · ${line["h"] ?? 0}-${line["ab"]}` : "";
  }
  if (sport === "nhl") return line["min"] != null ? ` · ${Math.round(line["min"])} min TOI` : "";
  if (sport === "ncaaf") return "";
  return line["min"] != null ? ` · ${Math.round(line["min"])} min` : "";
}

/* ------------------------------ Week grid ------------------------------ */

export function HoopsWeekGrid({ leagueId, teamId, week, canEdit }: { leagueId: string; teamId: string; week: number; canEdit: boolean }) {
  const qc = useQueryClient();
  const gridFn = useServerFn(getHoopsWeekGridFn);
  const setFn = useServerFn(setHoopsDayStartFn);
  const fillFn = useServerFn(startActiveHoopsWeekFn);
  const openPlayer = useOpenPlayer();
  const q = useQuery({ queryKey: ["engine", "hoops-grid", leagueId, teamId, week], queryFn: () => gridFn({ data: { leagueId, teamId, week } }), staleTime: 30_000 });
  const toggle = useMutation({
    mutationFn: (v: { day: string; playerId: string; start: boolean }) => setFn({ data: { leagueId, teamId, ...v } }),
    onSuccess: () => void Promise.all([qc.invalidateQueries({ queryKey: ["engine", "hoops-grid", leagueId] }), invalidateLineup(qc, leagueId)]),
    onError: (e: Error) => toast.error(e.message),
  });
  const fill = useMutation({
    mutationFn: () => fillFn({ data: { leagueId, teamId, week } }),
    onSuccess: (r) => { if (r.days) toast.success(`Best lineup set for ${r.days} day${r.days === 1 ? "" : "s"}.`); else toast.info("This week is over."); void Promise.all([qc.invalidateQueries({ queryKey: ["engine", "hoops-grid", leagueId] }), invalidateLineup(qc, leagueId)]); },
    onError: (e: Error) => toast.error(e.message),
  });
  const g = q.data;
  if (q.isLoading) return <p className="px-1 py-6 text-center text-sm text-muted-foreground">Loading the week…</p>;
  if (!g) return null;
  const missed = g.summary.reduce((n, d) => n + (d.day >= g.today ? d.missed : 0), 0);
  return (
    <section className="panel overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-border/60 px-3 py-2">
        <div className="min-w-0">
          <h3 className="text-[12px] font-bold uppercase tracking-wide">Week {g.week} grid</h3>
          <p className="truncate text-[10px] text-muted-foreground">
            Tap a game to start or bench him that day.{missed ? <span className="text-warning"> {missed} game{missed === 1 ? "" : "s"} on your bench.</span> : null}
            {g.limits.maxAdds != null ? ` · Adds ${g.limits.addsUsed ?? 0}/${g.limits.maxAdds}` : ""}{g.limits.maxGames != null ? ` · Cap ${g.limits.maxGames} games` : ""}{g.limits.maxStarts != null ? ` · ${g.limits.maxStarts} ${g.sport === "nhl" ? "goalie" : "pitcher"} starts max` : ""}
          </p>
        </div>
        {canEdit ? <Button size="sm" variant="outline" className="h-8 shrink-0 text-xs" disabled={fill.isPending} onClick={() => fill.mutate()}><Wand2 className="mr-1 h-3.5 w-3.5" />{fill.isPending ? "Setting…" : "Optimize week"}</Button> : null}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-[11px]">
          <thead>
            <tr className="text-[9px] uppercase text-muted-foreground">
              <th className="sticky left-0 z-10 bg-card px-2 py-1 text-left">Player</th>
              {g.days.map((d) => <th key={d} className={`px-0.5 py-1 text-center ${d === g.today ? "text-primary" : ""}`}>{weekday(d)}</th>)}
            </tr>
          </thead>
          <tbody>
            {g.players.map((p) => (
              <tr key={p.id} className="border-t border-border/40">
                <td className="sticky left-0 z-10 max-w-[7.5rem] bg-card px-2 py-1">
                  <button type="button" onClick={() => openPlayer(p.id)} className="block w-full truncate text-left font-semibold">{last(p.name)}</button>
                  <span className="block truncate text-[9px] text-muted-foreground">{p.positions.join("/")} · {p.team}{p.injury ? ` · ${p.injury}` : ""}</span>
                </td>
                {g.days.map((d) => {
                  const c = p.cells[d];
                  if (!c) return <td key={d} className="px-0.5 text-center text-muted-foreground/40">·</td>;
                  const starting = c.slot != null && c.slot !== "BN" && c.slot !== "IR";
                  const tone = starting ? "border-primary/60 bg-primary/15" : c.locked ? "border-border bg-surface-2/40" : "border-warning/50 bg-warning/10";
                  return (
                    <td key={d} className="px-0.5 py-1 text-center">
                      <button
                        type="button"
                        disabled={!canEdit || c.locked || toggle.isPending}
                        onClick={() => toggle.mutate({ day: d, playerId: p.id, start: !starting })}
                        className={`flex w-full min-w-[3.1rem] flex-col items-center rounded-md border px-0.5 py-0.5 leading-tight ${tone}`}
                        aria-label={`${starting ? "Bench" : "Start"} ${p.name} ${weekday(d)}`}
                      >
                        <span className="text-[9px] text-muted-foreground">{c.home ? "" : "@"}{c.opp}</span>
                        <span className="font-semibold tabular-nums">{c.pts != null ? c.pts.toFixed(0) : c.proj != null ? c.proj.toFixed(0) : "—"}</span>
                        <span className="text-[8px] uppercase text-muted-foreground">{starting ? c.slot : c.slot ?? "—"}</span>
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
            <tr className="border-t border-border/60 text-[10px] text-muted-foreground">
              <td className="sticky left-0 bg-card px-2 py-1 font-semibold">Starts</td>
              {g.summary.map((s) => <td key={s.day} className="text-center tabular-nums">{s.starts}{s.empty ? <span className="text-destructive"> ·{s.empty} open</span> : null}</td>)}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="px-3 pb-2 text-[10px] text-muted-foreground">Gold = starting, yellow = has a game but benched. Numbers are points (played) or projection.</p>
    </section>
  );
}

/* ------------------------------ Streaming ------------------------------ */

export function HoopsStreams({ leagueId, teamId, canEdit, sport }: { leagueId: string; teamId: string; canEdit: boolean; sport?: string }) {
  const qc = useQueryClient();
  const fn = useServerFn(getHoopsStreamsFn);
  const addFn = useServerFn(hoopsAddDropFn);
  const openPlayer = useOpenPlayer();
  const q = useQuery({ queryKey: ["engine", "hoops-streams", leagueId, teamId], queryFn: () => fn({ data: { leagueId, teamId } }), staleTime: 5 * 60_000 });
  const add = useMutation({
    mutationFn: (v: { addId: string; dropId: string | null }) => addFn({ data: { leagueId, teamId, ...v } }),
    onSuccess: () => { toast.success("Added."); void Promise.all([qc.invalidateQueries({ queryKey: ["engine", "hoops-streams", leagueId] }), qc.invalidateQueries({ queryKey: ["engine", "hoops-grid", leagueId] }), invalidateRosterMove(qc, leagueId)]); },
    onError: (e: Error) => toast.error(e.message),
  });
  const d = q.data;
  if (!d || (!d.streams.length && !q.isLoading)) return null;
  const left = d.limits?.maxAdds != null ? Math.max(0, d.limits.maxAdds - (d.limits.addsUsed ?? 0)) : null;
  return (
    <SectionCard title={sport === "ncaaf" ? "Best adds this week" : "Best streams this week"} eyebrow={left != null ? `${left} add${left === 1 ? "" : "s"} left` : "Free agents"} icon={Plus} collapsible defaultOpen weight="quiet">
      {q.isLoading ? <p className="text-sm text-muted-foreground">Finding streams…</p> : (
        <>
          <p className="mb-2 text-[11px] text-muted-foreground">Extra lineup points from now through Sunday if you swap {d.drop ? <b>{d.drop.name}</b> : "your weakest player"} for him — counting only days he'd actually start for you.</p>
          <ul className="divide-y divide-border/60">
            {d.streams.map((s) => (
              <li key={s.id} className="flex items-center gap-2 py-2">
                {s.headshot ? <img decoding="async" src={s.headshot} alt="" loading="lazy" className="h-8 w-8 shrink-0 rounded-full object-cover" /> : <span className="h-8 w-8 shrink-0 rounded-full bg-surface-2" />}
                <button type="button" onClick={() => openPlayer(s.id)} className="min-w-0 flex-1 text-left">
                  <span className="block truncate text-[13px] font-semibold">{s.name}</span>
                  <span className="block truncate text-[10px] text-muted-foreground">{s.positions.join("/")} · {s.team} · {s.games} game{s.games === 1 ? "" : "s"} · starts {s.days.map(weekday).join(", ")}{s.owned != null ? ` · ${s.owned}% ESPN` : ""}</span>
                </button>
                <span className="shrink-0 text-right">
                  <span className="block font-display text-base leading-none tabular-nums text-success">+{s.gain.toFixed(0)}</span>
                  <span className="text-[9px] uppercase text-muted-foreground">pts</span>
                </span>
                {canEdit && d.drop ? (
                  <Button size="sm" variant="outline" className="h-8 shrink-0 px-2 text-[11px]" disabled={add.isPending || left === 0} onClick={async () => { if (await askConfirm({ title: `Add ${s.name}?`, description: `${d.drop!.name} is dropped to make room.`, confirmLabel: "Swap" })) add.mutate({ addId: s.id, dropId: d.drop!.id }); }}>Swap</Button>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      )}
    </SectionCard>
  );
}

/* ------------------------------ Tonight ------------------------------ */

export function HoopsTonight({ leagueId }: { leagueId: string }) {
  const fn = useServerFn(getHoopsTonightFn);
  const openPlayer = useOpenPlayer();
  const q = useQuery({ queryKey: ["engine", "hoops-tonight", leagueId], queryFn: () => fn({ data: { leagueId } }), staleTime: 30_000, refetchInterval: 60_000 });
  const d = q.data as Awaited<ReturnType<typeof getHoopsTonightFn>> | undefined;
  const sport = (d as { sport?: string } | undefined)?.sport;
  const players = ((d?.players ?? []) as any[]).filter((p) => p.game);
  const seasonStart = (d as { seasonStart?: string | null } | undefined)?.seasonStart ?? null;
  if (!players.length) {
    // Before opening week: a countdown instead of an empty card.
    if (!seasonStart || seasonStart <= (d?.day ?? "")) return null;
    const days = Math.round((Date.parse(`${seasonStart}T12:00:00Z`) - Date.parse(`${d?.day}T12:00:00Z`)) / 86_400_000);
    return (
      <SectionCard title="Opening week" eyebrow={`${days} day${days === 1 ? "" : "s"}`} icon={Flame} collapsible defaultOpen weight="quiet">
        <p className="text-[12px] text-muted-foreground">Week 1 starts {new Date(`${seasonStart}T12:00:00Z`).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" })}. Until then, projections and trade values use last season. This card shows your live lineup on game days.</p>
      </SectionCard>
    );
  }
  const total = players.reduce((s, p) => s + (p.pts ?? 0), 0);
  const proj = players.reduce((s, p) => s + (p.game?.state === "post" ? p.pts ?? 0 : Math.max(p.pts ?? 0, p.proj ?? 0)), 0);
  const benchBetter = ((d?.bench ?? []) as any[]).filter((b) => (b.pts ?? 0) > 0 && players.some((p) => (p.pts ?? 0) < (b.pts ?? 0) && p.game?.state === "post"));
  return (
    <SectionCard title={sport === "nba" || sport === "nhl" ? "Tonight" : "Today"} eyebrow={`${total.toFixed(1)} pts · proj ${proj.toFixed(0)}`} icon={Flame} collapsible defaultOpen>
      <ul className="divide-y divide-border/60">
        {players.map((p) => (
          <li key={p.id} className="flex items-center gap-2 py-1.5">
            <span className="w-9 shrink-0 text-center text-[9px] font-bold uppercase text-muted-foreground">{p.slot}</span>
            <button type="button" onClick={() => openPlayer(p.id)} className="min-w-0 flex-1 text-left">
              <span className="flex items-center gap-1.5">
                <span className="truncate text-[13px] font-semibold">{p.name}</span>
                {p.blowout ? <span className={`shrink-0 rounded px-1 text-[9px] font-bold uppercase ${p.blowout === "high" ? "bg-destructive/15 text-destructive" : "bg-warning/15 text-warning"}`}>{p.blowout === "high" ? "Blowout" : "Lopsided"}</span> : null}
                {p.injury ? <span className="shrink-0 text-[9px] font-bold uppercase text-warning">{p.injury}</span> : null}
              </span>
              <span className="block truncate text-[10px] text-muted-foreground">
                {p.game.home ? "vs" : "@"} {p.game.opp}
                {p.score ? ` · ${p.score.mine}-${p.score.theirs}${p.game.state === "in" ? ` · ${periodLabel(sport, p.score.period, p.score.clock)}` : p.game.state === "post" ? " · Final" : ""}` : p.game.state === "pre" ? ` · ${new Date(p.game.starts).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}` : ""}
                {liveLine(sport, p.line)}
              </span>
            </button>
            <span className="shrink-0 text-right tabular-nums">
              <span className={`block font-display text-base leading-none ${p.game.state === "in" ? "text-success" : ""}`}>{p.pts != null ? p.pts.toFixed(1) : "—"}</span>
              <span className="text-[9px] text-muted-foreground">proj {p.proj?.toFixed(0) ?? "—"}</span>
            </span>
          </li>
        ))}
      </ul>
      {benchBetter.length ? <p className="mt-2 flex items-center gap-1.5 rounded-lg bg-warning/10 px-2 py-1.5 text-[11px] text-warning"><AlertTriangle className="h-3.5 w-3.5 shrink-0" />{benchBetter.map((b) => `${b.name} ${b.pts?.toFixed(0)}`).join(", ")} on your bench today.</p> : null}
    </SectionCard>
  );
}

/* ------------------------------ Limits (commissioner) ------------------------------ */

export function HoopsLimitsCard({ leagueId, canEdit }: { leagueId: string; canEdit: boolean }) {
  const qc = useQueryClient();
  const getFn = useServerFn(getHoopsLimitsFn);
  const saveFn = useServerFn(saveHoopsLimitsFn);
  const q = useQuery({ queryKey: ["engine", "hoops-limits", leagueId], queryFn: () => getFn({ data: { leagueId } }) });
  const [adds, setAdds] = useState("");
  const [games, setGames] = useState("");
  const [starts, setStarts] = useState("");
  const sport = q.data?.sport ?? null;
  // Baseball limits pitcher starts, hockey limits goalie games — the classic ESPN/Yahoo weekly caps.
  const startsKind = sport === "mlb" ? "pitcher" : sport === "nhl" ? "goalie" : null;
  useEffect(() => {
    if (!q.data) return;
    setAdds(q.data.maxAdds == null ? "" : String(q.data.maxAdds));
    setGames(q.data.maxGames == null ? "" : String(q.data.maxGames));
    setStarts(q.data.maxStarts == null ? "" : String(q.data.maxStarts));
  }, [q.data]);
  const save = useMutation({
    mutationFn: () => saveFn({ data: { leagueId, maxAdds: adds.trim() === "" ? null : Number(adds), maxGames: games.trim() === "" ? null : Number(games), ...(startsKind ? { maxStarts: starts.trim() === "" ? null : Number(starts) } : {}) } }),
    onSuccess: () => { toast.success("Limits saved."); void qc.invalidateQueries({ queryKey: ["engine"] }); },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <section className="panel space-y-3 p-3">
      <div>
        <h3 className="text-[12px] font-bold uppercase tracking-wide">Weekly limits</h3>
        <p className="text-[11px] text-muted-foreground">Leave blank for no limit. Weeks run Monday–Sunday.</p>
      </div>
      <label className="flex items-center justify-between gap-3 text-sm">
        <span>Adds per team per week<span className="block text-[10px] text-muted-foreground">Free agents and waiver claims both count.</span></span>
        <Input inputMode="numeric" value={adds} onChange={(e) => setAdds(e.target.value.replace(/\D/g, ""))} disabled={!canEdit} className="h-9 w-20 text-center" placeholder="None" />
      </label>
      <label className="flex items-center justify-between gap-3 text-sm">
        <span>Games played per team per week<span className="block text-[10px] text-muted-foreground">Starters' games count in start-time order; games past the cap don't score.</span></span>
        <Input inputMode="numeric" value={games} onChange={(e) => setGames(e.target.value.replace(/\D/g, ""))} disabled={!canEdit} className="h-9 w-20 text-center" placeholder="None" />
      </label>
      {startsKind ? (
        <label className="flex items-center justify-between gap-3 text-sm">
          <span>{startsKind === "pitcher" ? "Pitcher starts per week" : "Goalie starts per week"}<span className="block text-[10px] text-muted-foreground">{startsKind === "pitcher" ? "Starting pitchers' starts count in order; starts past the cap don't score. Relief outings never count. ESPN's default is 7." : "Goalie games count in order; games past the cap don't score. A common setting is 4–5."}</span></span>
          <Input inputMode="numeric" value={starts} onChange={(e) => setStarts(e.target.value.replace(/\D/g, ""))} disabled={!canEdit} className="h-9 w-20 text-center" placeholder="None" />
        </label>
      ) : null}
      {canEdit ? <Button className="h-10 w-full" variant="outline" disabled={save.isPending} onClick={() => save.mutate()}>{save.isPending ? "Saving…" : "Save limits"}</Button> : null}
    </section>
  );
}
