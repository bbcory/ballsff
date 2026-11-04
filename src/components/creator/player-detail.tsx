import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, X } from "lucide-react";

import type { LabPlayer } from "@/lib/lab";
import type { LabIntel } from "@/lib/lab-boards";
import { Button } from "@/components/ui/button";
import { PlayerPhoto } from "./player-photo";
import { ModelRead, useForecasts } from "@/components/forecast/model-read";

const f1 = (v: number | null | undefined) => (v === null || v === undefined || Number.isNaN(v) ? "—" : v.toFixed(1));
const pct = (v: number | null | undefined) => (v === null || v === undefined ? "—" : `${Math.round(v <= 1 ? v * 100 : v)}%`);
const signed = (v: number | null | undefined, d = 1) => (v === null || v === undefined ? "—" : `${v > 0 ? "+" : ""}${v.toFixed(d)}`);

function Section({ title, sub, children }: { title: string; sub?: string | undefined; children: ReactNode }) {
  return (
    <section className="mt-4 rounded-xl border border-border bg-surface-1 p-3">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h3 className="font-display text-lg uppercase leading-none">{title}</h3>
        {sub && <span className="text-[10px] uppercase text-muted-foreground">{sub}</span>}
      </div>
      {children}
    </section>
  );
}

function Stat({ label, value, tone = "" }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-lg bg-surface-2 px-2 py-2">
      <p className={`num font-mono text-base font-semibold leading-none ${tone}`}>{value}</p>
      <p className="mt-1 text-[9px] font-bold uppercase leading-tight text-muted-foreground">{label}</p>
    </div>
  );
}

export function CreatorPlayerDetail({ player, intel, players, onClose }: { player: LabPlayer | undefined; intel?: LabIntel | null | undefined; players?: LabPlayer[] | undefined; onClose: () => void }) {
  const forecasts = useForecasts(players, intel);
  useEffect(() => {
    if (!player) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [player]);
  if (!player || typeof document === "undefined") return null;

  const usage = [...(intel?.usage[player.id] ?? [])].sort((a, b) => a.w - b.w);
  const extra = intel?.extra?.[player.id];
  const recent = usage.slice(-6);
  const maxPpr = Math.max(1, ...usage.map((u) => u.ppr));
  const last3 = usage.slice(-3);
  const avg = (xs: (number | null | undefined)[]) => {
    const v = xs.filter((x): x is number => typeof x === "number");
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  };
  const game = player.opp && intel?.games.find((g) => g.week === intel.week && (g.home === player.team || g.away === player.team));
  const home = game ? game.home : null;
  const odds = home ? intel?.odds.find((o) => o.home === home) : undefined;
  const implied = odds ? (home === player.team ? odds.impliedHome : odds.impliedAway) : null;
  const wx = home ? intel?.weather.find((w) => w.home === home) : undefined;
  const defense = player.opp ? intel?.allowed.find((a) => a.team === player.opp && a.pos === player.pos) : undefined;
  const posAllowed = intel?.allowed.filter((a) => a.pos === player.pos && a.season !== null) ?? [];
  const defRank = defense?.season != null ? posAllowed.filter((a) => (a.season ?? 0) > (defense.season ?? 0)).length + 1 : null;
  const profile = intel?.profile?.[player.id];
  const rostered = intel?.rostered[player.id];
  const started = intel?.started?.[player.id];
  const rosPrev = intel?.rosPrev[player.id];
  const isReceiver = player.pos === "WR" || player.pos === "TE" || player.pos === "RB";

  return createPortal(
    <div className="fixed inset-0 z-[130] overflow-y-auto bg-background px-3 pb-[max(1.5rem,var(--safe-bottom))] pt-[max(0.75rem,var(--safe-top))]" role="dialog" aria-modal="true" aria-label={`${player.name} player detail`}>
      <div className="mx-auto max-w-[620px]">
        <div className="sticky top-0 z-10 -mx-3 mb-2 flex items-center justify-between bg-background/95 px-3 py-1 backdrop-blur">
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Player intel</span>
          <Button variant="ghost" size="icon" aria-label="Back to presentation" onClick={onClose}><X /></Button>
        </div>

        <header className="relative overflow-hidden rounded-2xl border border-border bg-[image:var(--gradient-trade-hq)] p-3">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase">
            <span className="text-lab">{player.pos}{player.posRank ? `${player.posRank}` : ""} · {player.team}</span>
            {player.injury && <span className="rounded-full bg-destructive/15 px-2 py-0.5 text-destructive">{player.injury}</span>}
          </div>
          <div className="mt-2 flex items-end gap-3">
            <PlayerPhoto player={player} className="h-28 w-20 shrink-0" />
            <div className="min-w-0 flex-1 pb-1">
              <h2 className="break-words font-display text-4xl leading-[0.9]">{player.name}</h2>
              <p className="mt-1.5 text-xs text-muted-foreground">
                {player.opp ? `Week ${intel?.week ?? ""} vs ${player.opp}` : "No matchup this week"}
                {profile?.age ? ` · Age ${profile.age}` : ""}
                {profile?.exp != null ? ` · Yr ${profile.exp + 1}` : ""}
              </p>
            </div>
            <div className="shrink-0 pb-1 text-right">
              <p className="font-display text-5xl leading-none text-dynasty">{player.week.toFixed(1)}</p>
              <p className="text-[10px] uppercase text-muted-foreground">Projected</p>
              {player.projMove ? <p className={`text-[10px] font-bold ${player.projMove > 0 ? "text-success" : "text-destructive"}`}>{signed(player.projMove)} this week</p> : null}
            </div>
          </div>
          <div className="mt-3">
            <div className="relative h-2 rounded-full bg-surface-2">
              <span className="absolute inset-y-0 rounded-full bg-lab/40" style={{ left: `${(player.floor / Math.max(1, player.ceiling)) * 100}%`, right: 0 }} />
              <span className="absolute -top-1 h-4 w-1 rounded bg-dynasty" style={{ left: `calc(${Math.min(100, (player.week / Math.max(1, player.ceiling)) * 100)}% - 2px)` }} />
            </div>
            <div className="mt-1 flex justify-between text-[10px] text-muted-foreground"><span>Floor {f1(player.floor)}</span><span>Ceiling {f1(player.ceiling)}</span></div>
          </div>
        </header>

        {player.espnId && (
          <Link
            to="/live/player/$sport/$playerId"
            params={{ sport: "nfl", playerId: player.espnId }}
            search={{ date: undefined }}
            className="mt-2 flex items-center justify-center gap-1.5 rounded-xl border border-lab/40 bg-lab/10 py-2.5 text-xs font-bold uppercase tracking-wide text-lab"
          >
            Full player profile <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        )}

        <div className="mt-3 grid grid-cols-4 gap-1.5">
          <Stat label="Value /99" value={String(player.value)} tone="text-dynasty" />
          <Stat label="Pos rank" value={player.posRank ? `${player.pos}${player.posRank}` : "—"} />
          <Stat label="Rank move" value={player.rankMove ? signed(player.rankMove, 0) : "—"} tone={player.rankMove ? (player.rankMove > 0 ? "text-success" : "text-destructive") : ""} />
          <Stat label="Next week" value={f1(player.next)} />
          <Stat label="Season PPG" value={f1(player.ppg)} />
          <Stat label="ROS / week" value={f1(player.perWeek)} tone="text-lab" />
          <Stat label="Over waiver" value={signed(player.vor)} />
          <Stat label="Boom rate" value={pct(player.boom)} />
          <Stat label="Rostered" value={rostered != null ? `${Math.round(rostered)}%` : "—"} />
          <Stat label="Started" value={started != null ? `${Math.round(started)}%` : "—"} />
          <Stat label="Games" value={String(player.games)} />
          <Stat label="ROS rank prev" value={rosPrev ? `#${rosPrev}` : "—"} />
        </div>

        {players && <Section title="Model read" sub="Prediction engine"><ModelRead forecast={forecasts.get(player.id)} /></Section>}

        {player.why && player.why.length > 0 && (
          <Section title="Why this projection">
            <ul className="space-y-1.5">{player.why.map((w, i) => <li key={i} className="border-l-2 border-lab pl-2.5 text-sm">{w}</li>)}</ul>
          </Section>
        )}

        {player.opp && (
          <Section title={`Matchup vs ${player.opp}`} sub={player.kickoff ? new Date(player.kickoff).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" }) : undefined}>
            <div className="grid grid-cols-3 gap-1.5">
              <Stat label={`Allows to ${player.pos}`} value={f1(defense?.season)} />
              <Stat label="Last 3 allowed" value={f1(defense?.last3)} />
              <Stat label="Def rank (easiest=1)" value={defRank ? `#${defRank}` : "—"} tone={defRank ? (defRank <= 10 ? "text-success" : defRank >= 23 ? "text-destructive" : "") : ""} />
              <Stat label="Team implied pts" value={f1(implied)} />
              <Stat label="Game total" value={f1(odds?.total)} />
              <Stat label="Weather" value={wx ? (wx.dome ? "Dome" : `${wx.tempF != null ? `${Math.round(wx.tempF)}°` : ""}${wx.windMph != null ? ` ${Math.round(wx.windMph)}mph` : ""}`.trim() || "—") : "—"} />
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">Matchup adjustment {signed(player.matchup)} pts · fantasy points allowed per game to the position.</p>
          </Section>
        )}

        {usage.length > 0 && (
          <Section title="Weekly scoring" sub={`PPR · ${usage.length} games`}>
            <div className="flex h-24 items-end gap-1">
              {usage.map((u) => (
                <div key={u.w} className="flex min-w-0 flex-1 flex-col items-center gap-0.5">
                  <span className="text-[8px] font-mono text-muted-foreground">{u.ppr.toFixed(0)}</span>
                  <span className={`w-full rounded-t ${u.ppr >= player.ppg ? "bg-lab" : "bg-surface-2"}`} style={{ height: `${Math.max(4, (u.ppr / maxPpr) * 72)}px` }} />
                  <span className="text-[8px] text-muted-foreground">{u.w}</span>
                </div>
              ))}
            </div>
            <p className="mt-1 text-[10px] text-muted-foreground">Highlighted bars beat his season average of {f1(player.ppg)}.</p>
          </Section>
        )}

        {recent.length > 0 && (
          <Section title="Usage" sub={`Last 3: ${isReceiver ? `${pct(avg(last3.map((u) => u.tgtShare)))} tgt share` : `${f1(avg(last3.map((u) => u.ppr)))} PPR`}`}>
            <div className="-mx-1 overflow-x-auto">
              <table className="w-full min-w-[420px] text-right text-xs">
                <thead className="text-[9px] uppercase text-muted-foreground">
                  <tr><th className="px-1 py-1 text-left">Wk</th><th className="px-1">PPR</th><th className="px-1">Snap</th>{isReceiver && <><th className="px-1">Tgt</th><th className="px-1">Share</th><th className="px-1">Rec Yd</th></>}<th className="px-1">Car</th><th className="px-1">Rush Yd</th><th className="px-1">RZ</th></tr>
                </thead>
                <tbody className="font-mono">
                  {[...recent].reverse().map((u) => (
                    <tr key={u.w} className="border-t border-border">
                      <td className="px-1 py-1.5 text-left font-sans font-semibold">{u.w}</td>
                      <td className="px-1 text-dynasty">{u.ppr.toFixed(1)}</td>
                      <td className="px-1">{extra?.snap[u.w] != null ? pct(extra.snap[u.w]) : "—"}</td>
                      {isReceiver && <><td className="px-1">{u.tgt ?? "—"}</td><td className="px-1">{pct(u.tgtShare)}</td><td className="px-1">{u.recYd ?? "—"}</td></>}
                      <td className="px-1">{u.car}</td>
                      <td className="px-1">{u.rushYd ?? "—"}</td>
                      <td className="px-1">{extra?.rz[u.w] ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        )}

        <Section title="Playoff run" sub={`Schedule ease ${player.schedule}/100`}>
          <div className="mb-2 flex items-baseline justify-between"><span className="text-xs text-muted-foreground">Projected playoff points</span><span className="font-display text-3xl leading-none text-dynasty">{f1(player.playoffTotal)}</span></div>
          <div className="divide-y divide-border">
            {player.playoff.map((w) => (
              <div key={w.week} className="flex items-center justify-between py-2 text-sm">
                <span className="font-semibold">W{w.week} <span className="font-normal text-muted-foreground">· {w.opp ?? "BYE"}</span></span>
                <span className="font-mono">{w.proj.toFixed(1)} pts</span>
              </div>
            ))}
          </div>
        </Section>
        <p className="mt-3 text-center text-[10px] text-muted-foreground">Missing values mean the data feed has no record yet — nothing is estimated.</p>
      </div>
    </div>,
    document.body,
  );
}
