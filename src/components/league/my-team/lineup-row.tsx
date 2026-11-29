import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, ChevronRight, Crown, LockKeyhole, X } from "lucide-react";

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

/** Position colors for the whole-roster tiles (same family as the Players screen). */
const POS_BAR: Record<string, string> = { QB: "bg-violet-500", RB: "bg-success", WR: "bg-sky-500", TE: "bg-warning" };
const POS_TEXT: Record<string, string> = { QB: "text-violet-300", RB: "text-success", WR: "text-sky-300", TE: "text-warning" };

export interface FullTaxiPlayer { playerId: string; name: string; position: string; nflTeam: string; headshot: string | null; letter: string }

/** One bench / IR player on the whole-roster screen: a small card with his photo, position color and number. */
function FullTile({ it, tone }: { it: CompactItem; tone: "bench" | "ir" }) {
  const p = it.player;
  if (!p) {
    return (
      <button type="button" onClick={it.onTap} className="flex h-full min-h-8 w-full items-center justify-center rounded-lg border border-dashed border-border text-[11px] text-muted-foreground active:bg-surface-2">
        Open {tone === "ir" ? "IR" : "bench"} spot
      </button>
    );
  }
  const pos = p.position.split("/")[0] ?? "";
  const played = p.gameStatus === "in" || p.gameStatus === "post";
  const live = p.gameStatus === "in" && !p.isStale;
  const injury = p.injury && !/^(ACTIVE|A)$/i.test(p.injury) ? p.injury : "";
  return (
    <button
      type="button"
      onClick={it.onTap}
      className={`relative flex h-full min-h-8 w-full items-center gap-1.5 overflow-hidden rounded-lg border pl-2.5 pr-1.5 text-left active:bg-surface-2 ${it.changed ? "border-primary" : live ? "border-success/50" : tone === "ir" ? "border-destructive/30" : "border-border"} ${isDone(p) ? "bg-muted/50" : "bg-card"}`}
    >
      <span className={`absolute inset-y-0 left-0 w-1 ${tone === "ir" ? "bg-destructive/70" : POS_BAR[pos] ?? "bg-border"}`} />
      <PlayerAvatar playerId={p.id} headshot={p.headshot} name={p.name} position={p.position} proTeam={p.nflTeam} size={22} />
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-1">
          <span className="truncate text-[12px] font-semibold leading-tight">{shortName(p.name)}</span>
          {it.locked && <LockKeyhole className="h-3 w-3 shrink-0 text-muted-foreground" />}
        </span>
        <span className="block truncate text-[10px] leading-tight text-muted-foreground">
          <span className={`font-bold ${POS_TEXT[pos] ?? ""}`}>{pos}</span> · {p.nflTeam || "FA"}
          {injury ? <span className="ml-1 font-bold text-destructive">{injury.slice(0, 3).toUpperCase()}</span> : null}
          {p.gameStatus === "bye" ? " · bye" : ""}
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span className={`block font-display text-[14px] leading-none tabular-nums ${played ? (live ? "text-success" : "") : "text-muted-foreground"}`}>{(played ? p.points : p.projected).toFixed(1)}</span>
        <span className="mt-0.5 block text-[8px] font-bold uppercase leading-none tracking-wide text-muted-foreground">{isDone(p) ? "Final" : live ? "Live" : "Proj"}</span>
      </span>
    </button>
  );
}

/**
 * The whole roster on one screen. A full-screen layer over the app (top bar,
 * sport tabs and bottom nav are covered): starters as slim rows, then bench, IR
 * and the taxi squad as small cards two across, each group in its own panel.
 * The rows stretch or tighten to fill the phone; only a very deep roster
 * scrolls. Players are still tappable to move them (the move sheet opens on
 * top); a taxi player opens the taxi sheet.
 */
export function FullRoster({ open, onClose, title, sub, points, projected, starters, bench, ir, taxi, dirty, saving, onSave }: {
  open: boolean;
  onClose: () => void;
  title: string;
  sub: string;
  points: number;
  projected: number;
  starters: CompactItem[];
  bench: CompactItem[];
  ir: CompactItem[];
  /** Dynasty leagues with a taxi squad. */
  taxi?: { players: FullTaxiPlayer[]; size: number; onOpen: () => void } | null | undefined;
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
  const head = (text: string, count: string, dot: string, right?: ReactNode) => (
    <div className="flex h-5 shrink-0 items-center gap-1.5 px-1">
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-foreground/80">{text}</span>
      <span className="text-[10px] tabular-nums text-muted-foreground">{count}</span>
      <span className="ml-auto">{right}</span>
    </div>
  );
  const tiles = (items: CompactItem[], tone: "bench" | "ir") => (
    <ul className="grid shrink-0 grid-cols-2 gap-1" style={{ flexGrow: Math.ceil(items.length / 2), gridAutoRows: "minmax(32px, 1fr)" }}>
      {items.map((it) => <li key={it.key} className="min-h-0"><FullTile it={it} tone={tone} /></li>)}
    </ul>
  );
  const benchFilled = bench.filter((b) => b.player).length;
  return createPortal(
    <div className="fixed inset-0 z-[45] flex flex-col bg-background pb-[var(--safe-bottom,0px)] pt-[var(--safe-top,0px)]" role="dialog" aria-label="Full roster">
      <header className="flex shrink-0 items-center gap-2 border-b border-primary/30 px-3 pb-2 pt-1.5">
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-xl uppercase leading-none">{title}</span>
          <span className="mt-0.5 block truncate text-[10px] text-muted-foreground">{sub}</span>
        </span>
        <span className="shrink-0 rounded-xl border border-border bg-card px-2.5 py-1 text-right">
          <span className="block font-display text-xl leading-none tabular-nums text-primary">{points.toFixed(1)}</span>
          <span className="block text-[9px] tabular-nums text-muted-foreground">{projected.toFixed(1)} proj</span>
        </span>
        {dirty && <button type="button" onClick={onSave} disabled={saving} className="h-9 shrink-0 rounded-lg bg-primary px-3 text-[12px] font-bold text-primary-foreground disabled:opacity-60">{saving ? "Saving…" : "Save"}</button>}
        <button type="button" onClick={onClose} aria-label="Close full roster" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface-2 text-muted-foreground"><X className="h-4 w-4" /></button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-none">
        <div className="flex min-h-full flex-col gap-0.5 px-2 pb-1.5 pt-1">
          {head("Starters", `${starters.filter((x) => x.player).length}/${starters.length}`, "bg-primary")}
          <ul className="grid shrink-0 divide-y divide-border/60 overflow-hidden rounded-xl border border-border bg-card" style={{ flexGrow: starters.length * 1.15, gridAutoRows: "minmax(31px, 1fr)" }}>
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
                    {p ? <PlayerAvatar playerId={p.id} headshot={p.headshot} name={p.name} position={p.position} proTeam={p.nflTeam} size={24} /> : <span className="h-6 w-6 rounded-full border border-dashed border-border" />}
                    <span className="min-w-0">
                      <span className="flex min-w-0 items-center gap-1">
                        <span className={`truncate text-[13px] font-semibold leading-tight ${p ? "" : "text-muted-foreground"}`}>{p?.name ?? "Empty"}</span>
                        <DynastyRankChip playerId={p?.id} position={p?.position} />
                        {injury && <span className="shrink-0 rounded bg-destructive/15 px-1 text-[9px] font-bold uppercase leading-4 text-destructive">{injury.slice(0, 3)}</span>}
                        {it.locked && <LockKeyhole className="h-3 w-3 shrink-0 text-muted-foreground" />}
                      </span>
                      <span className={`block truncate text-[10px] leading-tight ${live ? "text-success" : "text-muted-foreground"}`}>{p ? <><span className={`font-bold ${POS_TEXT[p.position.split("/")[0] ?? ""] ?? ""}`}>{p.position}</span>{` · ${p.nflTeam || "FA"} · ${gameContextLabel(p)}`}</> : "Tap to fill this spot"}</span>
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
          {bench.length > 0 && <>{head("Bench", `${benchFilled}/${bench.length}`, "bg-muted-foreground")}{tiles(bench, "bench")}</>}
          {ir.length > 0 || taxi ? (
            <>
              {head(
                [ir.length > 0 ? "IR" : "", taxi ? "Taxi squad" : ""].filter(Boolean).join(" · "),
                [ir.length > 0 ? `${ir.filter((b) => b.player).length}/${ir.length}` : "", taxi ? `${taxi.players.length}/${taxi.size}` : ""].filter(Boolean).join(" · "),
                "bg-destructive",
                taxi ? <button type="button" onClick={taxi.onOpen} className="flex items-center text-[10px] font-semibold text-dynasty">Taxi grades<ChevronRight className="h-3 w-3" /></button> : undefined,
              )}
              <ul className="grid shrink-0 grid-cols-2 gap-1" style={{ flexGrow: Math.ceil((ir.length + (taxi ? Math.max(1, taxi.players.length) : 0)) / 2), gridAutoRows: "minmax(32px, 1fr)" }}>
                {ir.map((it) => <li key={it.key} className="min-h-0"><FullTile it={it} tone="ir" /></li>)}
                {taxi && taxi.players.length === 0 ? (
                  <li className="min-h-0"><button type="button" onClick={taxi.onOpen} className="h-full min-h-8 w-full rounded-lg border border-dashed border-dynasty/40 text-[11px] text-muted-foreground active:bg-surface-2">Taxi: nobody stashed</button></li>
                ) : null}
                {taxi?.players.map((t) => {
                  const pos = t.position.split("/")[0] ?? "";
                  return (
                    <li key={t.playerId} className="min-h-0">
                      <button type="button" onClick={taxi.onOpen} className="relative flex h-full min-h-8 w-full items-center gap-1.5 overflow-hidden rounded-lg border border-dynasty/35 bg-card pl-2.5 pr-1.5 text-left active:bg-surface-2">
                        <span className="absolute inset-y-0 left-0 w-1 bg-dynasty/80" />
                        <PlayerAvatar playerId={t.playerId} headshot={t.headshot} name={t.name} position={t.position} proTeam={t.nflTeam} size={22} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[12px] font-semibold leading-tight">{shortName(t.name)}</span>
                          <span className="block truncate text-[10px] leading-tight text-muted-foreground"><span className={`font-bold ${POS_TEXT[pos] ?? ""}`}>{pos}</span> · {t.nflTeam || "FA"} · <span className="font-bold text-dynasty">Taxi</span></span>
                        </span>
                        <span className="flex shrink-0 flex-col items-center">
                          <span className="flex items-center gap-0.5 font-display text-[14px] leading-none text-dynasty"><Crown className="h-2.5 w-2.5" fill="currentColor" />{t.letter}</span>
                          <span className="mt-0.5 text-[8px] font-bold uppercase leading-none tracking-wide text-muted-foreground">Grade</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}
