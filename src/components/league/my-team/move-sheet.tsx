import { ArrowLeftRight, Crown, Info, Sparkles, Tag, Trash2 } from "lucide-react";

import { PlayerAvatar } from "@/components/league/player-avatar";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { gameContextLabel } from "@/components/league/live-player-meta";
import type { PlayerRow } from "@/lib/lineup.server";
import { SLOT_LABEL } from "./lineup-row";

export interface MoveOption {
  /** Destination slot id, or null when the option is a roster player who holds no seat. */
  slotId: string;
  slot: string;
  occupant: PlayerRow | null;
  best?: boolean;
}

/** Taxi squad moves for the player in the sheet (dynasty football, your own team). */
export interface TaxiMoves {
  /** He is young enough for the taxi squad. */
  eligible: boolean;
  /** Why nobody can be stashed right now (deadline, locked in season); null when open. */
  closed: string | null;
  full: boolean;
  squad: { playerId: string; name: string; position: string; letter: string }[];
  busy: boolean;
  onStash: () => void;
  onSwap: (promoteId: string, promoteName: string) => void;
}

/** Bottom sheet for one player: only legal moves, best one marked, plus row actions. */
export function MoveSheet({
  open,
  onOpenChange,
  player,
  fromSlot,
  options,
  locked,
  onBlock,
  onMove,
  onDetails,
  onToggleBlock,
  onDrop,
  taxi,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  player: PlayerRow | null;
  fromSlot: string | null;
  options: MoveOption[];
  locked: boolean;
  onBlock: boolean;
  onMove: (slotId: string) => void;
  onDetails: () => void;
  onToggleBlock: () => void;
  onDrop: () => void;
  taxi?: TaxiMoves | null | undefined;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent quick side="bottom" className="max-h-[80vh] overflow-y-auto rounded-t-3xl border-border bg-card px-0 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" />
        <SheetHeader className="pl-4 pr-12 text-left">
          <div className="flex items-center gap-3">
            {player ? (
              <PlayerAvatar playerId={player.id} headshot={player.headshot} name={player.name} position={player.position} proTeam={player.nflTeam} size={48} />
            ) : (
              <span className="h-12 w-12 rounded-full border border-dashed border-border" />
            )}
            <div className="min-w-0 flex-1">
              <SheetTitle className="truncate text-base">{player?.name ?? `Empty ${SLOT_LABEL[fromSlot ?? ""] ?? fromSlot ?? ""} spot`}</SheetTitle>
              <SheetDescription className="truncate text-xs">
                {player ? `${player.position} · ${player.nflTeam || "FA"} · ${gameContextLabel(player)}` : "Pick who should fill it."}
              </SheetDescription>
            </div>
            {player && (
              <div className="text-right">
                <div className="font-display text-2xl leading-none tabular-nums">{player.points.toFixed(1)}</div>
                <div className="text-[10px] text-muted-foreground">Proj {player.liveProjected.toFixed(1)}</div>
              </div>
            )}
          </div>
        </SheetHeader>

        {player && (
          <div className="mt-3 grid grid-cols-3 gap-2 px-4">
            <Button variant="outline" size="sm" className="h-9 text-xs" onClick={onDetails}><Info className="mr-1 h-3.5 w-3.5" />Details</Button>
            <Button variant="outline" size="sm" className={`h-9 text-xs ${onBlock ? "border-primary text-primary" : ""}`} onClick={onToggleBlock}><Tag className="mr-1 h-3.5 w-3.5" />{onBlock ? "On block" : "Trade block"}</Button>
            <Button variant="outline" size="sm" className="h-9 text-xs text-destructive" disabled={locked} onClick={onDrop}><Trash2 className="mr-1 h-3.5 w-3.5" />Drop</Button>
          </div>
        )}

        <div className="mt-4 px-4">
          <h3 className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
            <ArrowLeftRight className="h-3.5 w-3.5" /> {player ? "Move to" : "Fill with"}
          </h3>
          {locked ? (
            <p className="rounded-xl bg-surface-2 px-3 py-3 text-xs text-muted-foreground">His game has started, so he's locked in this spot.</p>
          ) : options.length === 0 ? (
            <p className="rounded-xl bg-surface-2 px-3 py-3 text-xs text-muted-foreground">No legal moves right now.</p>
          ) : (
            <ul className="overflow-hidden rounded-xl border border-border">
              {options.map((o) => {
                const who = player ? o.occupant : o.occupant;
                return (
                  <li key={o.slotId} className="border-t border-border first:border-t-0">
                    <button
                      type="button"
                      onClick={() => onMove(o.slotId)}
                      className={`grid h-12 w-full grid-cols-[2.4rem_2rem_minmax(0,1fr)_auto] items-center gap-2 px-3 text-left active:bg-surface-2 ${o.best ? "bg-primary/10" : ""}`}
                    >
                      <span className={`flex h-6 items-center justify-center rounded-md text-[10px] font-bold uppercase ${o.slot === "BN" || o.slot === "IR" ? "bg-surface-2 text-muted-foreground" : "bg-primary/15 text-primary"}`}>
                        {SLOT_LABEL[o.slot] ?? o.slot}
                      </span>
                      {who ? (
                        <PlayerAvatar playerId={who.id} headshot={who.headshot} name={who.name} position={who.position} proTeam={who.nflTeam} size={28} />
                      ) : (
                        <span className="h-7 w-7 rounded-full border border-dashed border-border" />
                      )}
                      <span className="min-w-0">
                        <span className="block truncate text-[13px] font-semibold">{who?.name ?? "Empty spot"}</span>
                        <span className="block truncate text-[11px] text-muted-foreground">{who ? `${who.position} · ${gameContextLabel(who)}` : player ? "Move him here" : ""}</span>
                      </span>
                      <span className="flex items-center gap-1.5 text-right">
                        {o.best && <span className="flex items-center gap-0.5 rounded-full bg-primary px-1.5 py-0.5 text-[9px] font-bold uppercase text-primary-foreground"><Sparkles className="h-2.5 w-2.5" />Best</span>}
                        <span className="text-xs tabular-nums text-muted-foreground">{who ? who.liveProjected.toFixed(1) : ""}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        {player && taxi && (
          <div className="mt-4 px-4">
            <h3 className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
              <Crown className="h-3.5 w-3.5 text-dynasty" fill="currentColor" /> Taxi squad
            </h3>
            {!taxi.eligible ? (
              <p className="rounded-xl bg-surface-2 px-3 py-3 text-xs text-muted-foreground">He's past the taxi squad's experience limit.</p>
            ) : taxi.closed ? (
              <p className="rounded-xl bg-surface-2 px-3 py-3 text-xs text-muted-foreground">{taxi.closed}</p>
            ) : (
              <ul className="overflow-hidden rounded-xl border border-dynasty/40">
                {!taxi.full && (
                  <li>
                    <button type="button" disabled={taxi.busy} onClick={taxi.onStash} className="flex h-12 w-full items-center gap-2 px-3 text-left text-[13px] font-semibold active:bg-surface-2 disabled:opacity-50">
                      <Crown className="h-4 w-4 text-dynasty" /> Send to taxi squad
                    </button>
                  </li>
                )}
                {taxi.squad.map((t) => (
                  <li key={t.playerId} className="border-t border-border first:border-t-0">
                    <button type="button" disabled={taxi.busy} onClick={() => taxi.onSwap(t.playerId, t.name)} className="grid h-12 w-full grid-cols-[1.25rem_minmax(0,1fr)_auto] items-center gap-2 px-3 text-left active:bg-surface-2 disabled:opacity-50">
                      <ArrowLeftRight className="h-4 w-4 text-dynasty" />
                      <span className="min-w-0">
                        <span className="block truncate text-[13px] font-semibold">Swap with {t.name}</span>
                        <span className="block truncate text-[11px] text-muted-foreground">He goes down, {t.position} {t.name} comes up</span>
                      </span>
                      <span className="text-[11px] font-bold text-muted-foreground">{t.letter}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-1.5 text-[10px] text-muted-foreground">Taxi moves happen right away. They don't wait for Save.</p>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
