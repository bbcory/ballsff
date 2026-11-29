import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, LockKeyhole, X } from "lucide-react";

import { DynastyRankChip } from "@/components/dynasty/dynasty-rank-chip";
import { PlayerAvatar } from "@/components/league/player-avatar";
import { MatchupGradeChip } from "@/components/league/matchup-grade-chip";
import { FinalTag, gameContextLabel, isDone } from "@/components/league/live-player-meta";
import type { PlayerRow } from "@/lib/lineup.server";
import { PointsBreakdownButton, notPlayingLabel } from "@/components/league/points-breakdown";

// Short labels only: the slot tag is a fixed 2.4rem box.
export const SLOT_LABEL: Record<string, string> = { DEF: "D/ST", BN: "BE", IR: "IR", SUPERFLEX: "SF", OP: "OP", WRRB: "W/R", RBWR: "W/R", WRTE: "W/T" };

const OUT = /^(O|OUT|IR|D|DOUBTFUL|PUP|SUS|SUSPENDED|NA)$/i;

/** Tone for the row's left status edge: live, red zone, out, questionable. */
function edgeTone(player: PlayerRow | null, starter: boolean) {
  if (!player) return starter ? "bg-destructive" : "bg-transparent";
  if (player.isRedZone && !player.isStale) return "bg-destructive";
  if (player.gameStatus === "in" && !player.isStale) return "bg-success";
  if (starter && (player.eliminated || player.gameStatus === "bye" || OUT.test(player.injury))) return "bg-destructive";
  if (/^(Q|QUESTIONABLE)$/i.test(player.injury)) return "bg-warning";
  if (player.gameStatus === "post") return "bg-muted-foreground/50";
  return "bg-transparent";
}

/** Rough share of the game played, from the period alone (clocks differ by sport). */
export function gameProgress(player: PlayerRow | null, totalPeriods: number): number | null {
  if (!player || player.gameStatus !== "in" || player.isStale || !player.period) return null;
  return Math.min(0.97, Math.max(0.03, (player.period - 0.5) / totalPeriods));
}

/** One tight lineup row: slot, headshot, player, game, points and projection. */
export function LineupRow({
  slot,
  player,
  starter,
  locked,
  changed,
  onTap,
  totalPeriods = 4,
}: {
  slot: string;
  player: PlayerRow | null;
  starter: boolean;
  locked: boolean;
  changed?: boolean;
  onTap: () => void;
  /** 4 quarters, 3 hockey periods, 9 innings. */
  totalPeriods?: number;
}) {
  const live = player?.gameStatus === "in" && !player.isStale;
  const progress = gameProgress(player, totalPeriods);
  const injury = player?.injury && !/^(ACTIVE|A)$/i.test(player.injury) ? player.injury : "";
  return (
    <button
      type="button"
      onClick={onTap}
      className={`relative grid h-[46px] w-full grid-cols-[2.4rem_2.1rem_minmax(0,1fr)_auto] items-center gap-2 pl-2.5 pr-3 text-left transition-colors active:bg-surface-2 ${isDone(player) ? "bg-muted/50" : ""}`}
    >
      <span className={`absolute inset-y-1.5 left-0 w-[3px] rounded-r ${edgeTone(player, starter)}`} />
      {progress !== null && (
        <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-success/15">
          <span className="block h-full bg-success/70" style={{ width: `${Math.round(progress * 100)}%` }} />
        </span>
      )}
      <span
        className={`flex h-6 items-center justify-center rounded-md text-[10px] font-bold uppercase tracking-wide ${
          starter ? "bg-primary/15 text-primary" : "bg-surface-2 text-muted-foreground"
        } ${changed ? "ring-1 ring-primary" : ""}`}
      >
        {SLOT_LABEL[slot] ?? slot}
      </span>
      {player ? (
        <PlayerAvatar playerId={player.id} headshot={player.headshot} name={player.name} position={player.position} proTeam={player.nflTeam} size={32} />
      ) : (
        <span className="h-8 w-8 rounded-full border border-dashed border-border" />
      )}
      <span className="min-w-0">
        <span className="flex min-w-0 items-center gap-1">
          <span className={`truncate text-[13px] font-semibold leading-tight ${player ? "" : "text-muted-foreground"}`}>
            {player?.name ?? "Empty"}
          </span>
          <DynastyRankChip playerId={player?.id} position={player?.position} />
          {injury && <span className="shrink-0 rounded bg-destructive/15 px-1 text-[9px] font-bold uppercase leading-4 text-destructive">{injury}</span>}
          {locked && <LockKeyhole className="h-3 w-3 shrink-0 text-muted-foreground" />}
        </span>
        <span className="flex min-w-0 items-center gap-1 text-[11px] leading-tight text-muted-foreground">
          {player ? (
            <>
              <span className="shrink-0 font-medium text-foreground/70">{player.position} · {player.nflTeam || "FA"}</span>
              <span className={`truncate ${live ? "text-success" : ""}`}>
                {live && <span className="mr-1 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-success align-middle" />}
                {gameContextLabel(player)}
              </span>
            </>
          ) : (
            <span>Tap to fill this spot</span>
          )}
        </span>
      </span>
      <span className="flex flex-col items-end">
        <span className={`font-display text-base leading-none tabular-nums ${player && player.points > 0 ? "" : "text-muted-foreground"}`}>
          {player?.breakdown && (player.points !== 0 || player.gameStatus === "in" || player.gameStatus === "post") ? <PointsBreakdownButton player={player} /> : player ? player.points.toFixed(1) : "—"}
        </span>
        <span className="mt-0.5 flex items-center gap-1 text-[10px] tabular-nums text-muted-foreground">
          {notPlayingLabel(player) ? (
            <span className="font-bold uppercase text-destructive">{notPlayingLabel(player)}</span>
          ) : isDone(player) ? (
            <FinalTag />
          ) : (
            <>
              {player?.matchupDetail && <MatchupGradeChip detail={player.matchupDetail} interactive={false} />}
              {player ? player.liveProjected.toFixed(1) : ""}
              {player?.liveScript ? (
                <span className="font-bold uppercase text-warning" title={player.liveScript}>
                  {player.liveScript === "Overtime" ? "OT" : player.liveScript === "2-min drill" ? "2M" : player.liveScript === "Heading to OT" ? "OT?" : player.liveScript === "Blowout" ? "BLW" : player.liveScript === "Comeback mode" ? "CMB" : "CLK"}
                </span>
              ) : null}
            </>
          )}
        </span>
      </span>
    </button>
  );
}

export function RowGroup({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card">
      <header className="flex h-8 items-center justify-between border-b border-border bg-surface-2/40 px-3">
        <h2 className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{title}</h2>
        {right}
      </header>
      <ul className="divide-y divide-border/60">{children}</ul>
    </section>
  );
}

export interface CompactItem { key: string; slot: string; player: PlayerRow | null; locked: boolean; changed: boolean; onTap: () => void }

const shortName = (name: string) => {
  const parts = name.trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]![0]}. ${parts.slice(1).join(" ")}` : name;
};

/**
 * Bench / IR that fits the screen: closed, every player is a small tile (name,
 * position, team, and his points or projection) two across, still tappable to
 * move him. "Details" opens the same full rows the starters use. The choice is
 * remembered on the device per group.
 */
export function CompactGroup({ title, storageKey, items, totalPeriods = 4 }: { title: string; storageKey: string; items: CompactItem[]; totalPeriods?: number }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    try { setOpen(window.localStorage.getItem(storageKey) === "1"); } catch { /* private mode */ }
  }, [storageKey]);
  const toggle = () => {
    const next = !open;
    setOpen(next);
    try { window.localStorage.setItem(storageKey, next ? "1" : "0"); } catch { /* private mode */ }
  };
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card">
      <button type="button" onClick={toggle} aria-expanded={open} className="flex h-8 w-full items-center justify-between border-b border-border bg-surface-2/40 px-3">
        <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{title}</span>
        <span className="flex items-center gap-1 text-[10px] font-semibold text-primary">{open ? "Compact" : "Details"}<ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} /></span>
      </button>
      {open ? (
        <ul className="divide-y divide-border/60">
          {items.map((it) => (
            <li key={it.key}><LineupRow totalPeriods={totalPeriods} slot={it.slot} player={it.player} starter={false} locked={it.locked} changed={it.changed} onTap={it.onTap} /></li>
          ))}
        </ul>
      ) : (
        <ul className="grid grid-cols-2 gap-px bg-border/60">
          {items.map((it) => <li key={it.key} className="bg-card"><BenchTile it={it} /></li>)}
          {items.length % 2 === 1 && <li className="bg-card" aria-hidden />}
        </ul>
      )}
    </section>
  );
}

/** A bench player as a small tile: position, name, team, injury tag, points or projection. */
function BenchTile({ it }: { it: CompactItem }) {
  const p = it.player;
  const played = p ? p.gameStatus === "in" || p.gameStatus === "post" : false;
  const injury = p?.injury && !/^(ACTIVE|A)$/i.test(p.injury) ? p.injury : "";
  return (
    <button type="button" onClick={it.onTap} className={`relative flex h-full min-h-10 w-full items-center gap-1.5 pl-2.5 pr-2 text-left active:bg-surface-2 ${it.changed ? "ring-1 ring-inset ring-primary" : ""} ${isDone(p) ? "bg-muted/50" : ""}`}>
      <span className={`absolute inset-y-2 left-0 w-[3px] rounded-r ${edgeTone(p, false)}`} />
      {p ? (
        <>
          <span className="w-7 shrink-0 text-[10px] font-bold uppercase text-primary">{it.slot === "IR" ? "IR" : p.position.split("/")[0]}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[12px] font-semibold leading-tight">{shortName(p.name)}</span>
            <span className="block truncate text-[10px] leading-tight text-muted-foreground">
              {it.slot === "IR" ? `${p.position.split("/")[0]} · ` : ""}{p.nflTeam || "FA"}{injury ? <span className="ml-1 font-bold text-destructive">{injury.slice(0, 3).toUpperCase()}</span> : null}{p.gameStatus === "bye" ? " · bye" : ""}{isDone(p) ? <FinalTag className="ml-1 align-middle" /> : null}
            </span>
          </span>
          {it.locked && <LockKeyhole className="h-3 w-3 shrink-0 text-muted-foreground" />}
          <span className={`shrink-0 text-[12px] tabular-nums ${played ? "font-bold" : "text-muted-foreground"}`}>{(played ? p.points : p.projected).toFixed(1)}</span>
        </>
      ) : (
        <span className="text-[11px] text-muted-foreground">Empty {SLOT_LABEL[it.slot] ?? it.slot}</span>
      )}
    </button>
  );
}

/**
 * The whole roster on one screen. A full-screen layer over the app (top bar,
 * sport tabs and bottom nav are covered): starters as slim rows, bench and IR
 * as tiles two across. The rows stretch or tighten to fill the phone exactly;
 * only a very deep roster scrolls. Players are still tappable to move them, and
 * the move sheet opens on top.
 */
export function FullRoster({ open, onClose, title, sub, points, projected, starters, bench, ir, dirty, saving, onSave }: {
  open: boolean;
  onClose: () => void;
  title: string;
  sub: string;
  points: number;
  projected: number;
  starters: CompactItem[];
  bench: CompactItem[];
  ir: CompactItem[];
  dirty: boolean;
  saving: boolean;
  onSave: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = overflow; };
  }, [open]);
  if (!open || typeof document === "undefined") return null;
  const label = (text: string) => <p className="shrink-0 border-y border-border bg-surface-2/50 px-3 py-0.5 text-[9px] font-bold uppercase tracking-[0.18em] text-muted-foreground">{text}</p>;
  const tiles = (items: CompactItem[]) => (
    <ul className="grid shrink-0 grid-cols-2 gap-px bg-border/60" style={{ flexGrow: Math.ceil(items.length / 2), gridAutoRows: "minmax(34px, 1fr)" }}>
      {items.map((it) => <li key={it.key} className="min-h-0 bg-background"><BenchTile it={it} /></li>)}
      {items.length % 2 === 1 && <li className="bg-background" aria-hidden />}
    </ul>
  );
  return createPortal(
    <div className="fixed inset-0 z-[45] flex flex-col bg-background pb-[var(--safe-bottom,0px)] pt-[var(--safe-top,0px)]" role="dialog" aria-label="Full roster">
      <header className="flex h-11 shrink-0 items-center gap-2 px-3">
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-lg uppercase leading-none">{title}</span>
          <span className="block truncate text-[10px] text-muted-foreground">{sub}</span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block font-display text-xl leading-none tabular-nums">{points.toFixed(1)}</span>
          <span className="block text-[10px] tabular-nums text-muted-foreground">{projected.toFixed(1)} proj</span>
        </span>
        {dirty && <button type="button" onClick={onSave} disabled={saving} className="h-8 shrink-0 rounded-lg bg-primary px-3 text-[12px] font-bold text-primary-foreground disabled:opacity-60">{saving ? "Saving…" : "Save"}</button>}
        <button type="button" onClick={onClose} aria-label="Close full roster" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-surface-2 text-muted-foreground"><X className="h-4 w-4" /></button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-none">
        <div className="flex min-h-full flex-col">
          {label(`Starters · ${starters.length}`)}
          <ul className="grid shrink-0 divide-y divide-border/60" style={{ flexGrow: starters.length * 1.3, gridAutoRows: "minmax(36px, 1fr)" }}>
            {starters.map((it) => {
              const p = it.player;
              const live = p?.gameStatus === "in" && !p.isStale;
              const injury = p?.injury && !/^(ACTIVE|A)$/i.test(p.injury) ? p.injury : "";
              const out = notPlayingLabel(p);
              return (
                <li key={it.key} className="min-h-0">
                  <button type="button" onClick={it.onTap} className={`relative grid h-full w-full grid-cols-[2.2rem_1.75rem_minmax(0,1fr)_auto] items-center gap-2 pl-2.5 pr-3 text-left active:bg-surface-2 ${isDone(p) ? "bg-muted/50" : ""}`}>
                    <span className={`absolute inset-y-1 left-0 w-[3px] rounded-r ${edgeTone(p, true)}`} />
                    <span className={`flex h-5 items-center justify-center rounded bg-primary/15 text-[9px] font-bold uppercase text-primary ${it.changed ? "ring-1 ring-primary" : ""}`}>{SLOT_LABEL[it.slot] ?? it.slot}</span>
                    {p ? <PlayerAvatar playerId={p.id} headshot={p.headshot} name={p.name} position={p.position} proTeam={p.nflTeam} size={28} /> : <span className="h-7 w-7 rounded-full border border-dashed border-border" />}
                    <span className="min-w-0">
                      <span className="flex min-w-0 items-center gap-1">
                        <span className={`truncate text-[13px] font-semibold leading-tight ${p ? "" : "text-muted-foreground"}`}>{p?.name ?? "Empty"}</span>
                        <DynastyRankChip playerId={p?.id} position={p?.position} />
                        {injury && <span className="shrink-0 rounded bg-destructive/15 px-1 text-[9px] font-bold uppercase leading-4 text-destructive">{injury.slice(0, 3)}</span>}
                        {it.locked && <LockKeyhole className="h-3 w-3 shrink-0 text-muted-foreground" />}
                      </span>
                      <span className={`block truncate text-[10px] leading-tight ${live ? "text-success" : "text-muted-foreground"}`}>{p ? `${p.position} · ${p.nflTeam || "FA"} · ${gameContextLabel(p)}` : "Tap to fill this spot"}</span>
                    </span>
                    <span className="flex flex-col items-end">
                      <span className={`font-display text-[15px] leading-none tabular-nums ${p && p.points > 0 ? "" : "text-muted-foreground"}`}>{p ? p.points.toFixed(1) : "—"}</span>
                      <span className="mt-0.5 flex items-center gap-1 text-[10px] tabular-nums text-muted-foreground">
                        {out ? <span className="font-bold uppercase text-destructive">{out}</span> : isDone(p) ? <FinalTag /> : <>{p?.matchupDetail && <MatchupGradeChip detail={p.matchupDetail} interactive={false} />}{p ? p.liveProjected.toFixed(1) : ""}</>}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {bench.length > 0 && <>{label(`Bench · ${bench.filter((b) => b.player).length}`)}{tiles(bench)}</>}
          {ir.length > 0 && <>{label(`Injured reserve · ${ir.filter((b) => b.player).length}/${ir.length}`)}{tiles(ir)}</>}
        </div>
      </div>
    </div>,
    document.body,
  );
}

