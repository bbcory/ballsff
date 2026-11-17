/**
 * The draft board, laid out like a real one: teams across the top (in draft order),
 * rounds down the side, each pick colored by position. Empty picks show only their
 * number; the pick on the clock glows; your column is lit; a traded pick shows who
 * owns it now. Used by the live room and mock drafts.
 */
import { useEffect, useMemo, useRef } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { DraftPickRow } from "@/lib/engine.server";
import type { DraftRoomTeam } from "@/lib/draft-room.functions";
import { pickInRound } from "./shared";
import { ManagerLink } from "@/components/account/manager-link";

const COL = "w-[84px]";
const ROUND_COL = "w-9";

/** Whole-cell position colors (same families as POS_ACCENT chips). */
const POS_CELL: Record<string, { cell: string; tag: string }> = {
  QB: { cell: "border-violet-500/45 bg-violet-500/20", tag: "text-violet-300" },
  RB: { cell: "border-success/45 bg-success/20", tag: "text-success" },
  WR: { cell: "border-sky-500/45 bg-sky-500/20", tag: "text-sky-300" },
  TE: { cell: "border-warning/45 bg-warning/20", tag: "text-warning" },
  PG: { cell: "border-violet-500/45 bg-violet-500/20", tag: "text-violet-300" },
  SG: { cell: "border-sky-500/45 bg-sky-500/20", tag: "text-sky-300" },
  SF: { cell: "border-success/45 bg-success/20", tag: "text-success" },
  PF: { cell: "border-warning/45 bg-warning/20", tag: "text-warning" },
  C: { cell: "border-destructive/45 bg-destructive/20", tag: "text-destructive" },
};
const POS_OTHER = { cell: "border-border bg-surface-2", tag: "text-muted-foreground" };

function teamShort(t: DraftRoomTeam | undefined): string {
  if (!t) return "?";
  if (t.abbr) return t.abbr.slice(0, 4).toUpperCase();
  const words = t.name.split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words.map((w) => w[0]).join("") : t.name).slice(0, 4).toUpperCase();
}

export function DraftGrid({
  teams,
  rounds,
  type,
  picks,
  currentOverall,
  myTeamId,
  onCellTap,
}: {
  teams: DraftRoomTeam[];
  rounds: number;
  type: string;
  picks: DraftPickRow[];
  currentOverall: number | null;
  myTeamId: string | null;
  onCellTap?: (overall: number) => void;
}) {
  const byOverall = useMemo(() => {
    const m = new Map<number, DraftPickRow>();
    for (const p of picks) m.set(p.overall, p);
    return m;
  }, [picks]);
  const ordered = useMemo(() => [...teams].sort((a, b) => (a.draftSlot ?? 99) - (b.draftSlot ?? 99)), [teams]);
  const teamById = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams]);

  const currentRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: "center", inline: "center", behavior: "smooth" });
  }, [currentOverall]);

  return (
    <div className="min-h-0 w-full flex-1 overflow-auto overscroll-contain pb-2" data-no-tab-swipe data-no-pull>
      <div className="inline-block min-w-full px-2">
        {/* Teams across the top, in draft order. */}
        <div className="sticky top-0 z-20 flex bg-background pb-1.5">
          <div className={`${ROUND_COL} sticky left-0 z-30 shrink-0 bg-background`} />
          {ordered.map((team, ti) => {
            const mine = team.id === myTeamId;
            return (
              <div key={team.id} className={`${COL} shrink-0 px-0.5`}>
                <div className={`flex h-full flex-col items-center gap-1 rounded-lg px-1 pb-1 pt-1.5 text-center ${mine ? "bg-primary/15" : ""}`}>
                  <div className="flex items-center gap-1">
                    <span className="num text-[9px] font-bold text-muted-foreground">{team.draftSlot ?? ti + 1}</span>
                    <ManagerLink teamId={team.id} size={20} />
                  </div>
                  <span className={`line-clamp-2 w-full break-words text-[10px] font-bold leading-tight ${mine ? "text-primary" : "text-foreground"}`}>
                    {team.name}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Rounds down the side. */}
        <div className="space-y-1">
          {Array.from({ length: rounds }, (_, r) => {
            const round = r + 1;
            const reversed = type === "snake" && round % 2 === 0;
            return (
              <div key={round} className="flex">
                <div className={`${ROUND_COL} sticky left-0 z-10 flex shrink-0 flex-col items-center justify-center bg-background`}>
                  <span className="num text-[10px] font-bold text-muted-foreground">R{round}</span>
                  {type === "snake" && (reversed ? <ArrowLeft className="h-2.5 w-2.5 text-muted-foreground/60" /> : <ArrowRight className="h-2.5 w-2.5 text-muted-foreground/60" />)}
                </div>
                {ordered.map((team, ti) => {
                  const pir = pickInRound(ti, ordered.length, round, type);
                  const overall = (round - 1) * ordered.length + pir;
                  const pick = byOverall.get(overall);
                  const made = Boolean(pick?.playerId);
                  const isCurrent = currentOverall === overall;
                  const mineCol = team.id === myTeamId;
                  // A traded pick: the slot sits in this team's column but someone else owns it.
                  const owner = pick && pick.teamId !== team.id ? teamById.get(pick.teamId) : undefined;
                  const ownerMine = pick?.teamId === myTeamId;
                  const color = made ? POS_CELL[pick!.position ?? ""] ?? POS_OTHER : null;
                  const label = `${round}.${String(pir).padStart(2, "0")}`;
                  return (
                    <div key={team.id} className={`${COL} shrink-0 px-0.5 ${mineCol ? "bg-primary/[0.06]" : ""}`}>
                      <button
                        type="button"
                        ref={isCurrent ? currentRef : undefined}
                        onClick={() => onCellTap?.(overall)}
                        className={`relative flex h-[58px] w-full flex-col justify-between overflow-hidden rounded-lg border px-1.5 py-1 text-left ${
                          isCurrent
                            ? "border-primary bg-primary/15 ring-2 ring-primary/40"
                            : made
                              ? color!.cell
                              : ownerMine
                                ? "border-dashed border-primary/50 bg-primary/5"
                                : "border-dashed border-border/60 bg-transparent"
                        }`}
                      >
                        {made ? (
                          <>
                            <span className="flex items-start justify-between gap-1">
                              <span className="min-w-0 truncate text-[9px] leading-3 text-foreground/75">{firstName(pick!.playerName)}</span>
                              <span className="num shrink-0 text-[8px] leading-3 text-foreground/45">{label}</span>
                            </span>
                            <span className="truncate text-[12px] font-bold leading-tight text-foreground">{lastName(pick!.playerName)}</span>
                            <span className="flex items-center justify-between gap-1 text-[9px] font-bold leading-3">
                              <span className={color!.tag}>
                                {pick!.position}
                                <span className="font-semibold text-foreground/60"> · {pick!.nflTeam || "FA"}</span>
                              </span>
                              {pick!.isAutopick && <span className="text-[8px] font-bold text-foreground/45" title="Autopick">A</span>}
                            </span>
                          </>
                        ) : isCurrent ? (
                          <span className="flex h-full flex-col items-center justify-center text-center">
                            <span className="text-[9px] font-black uppercase tracking-wide text-primary">On the clock</span>
                            <span className="num text-[10px] text-primary/80">{label}</span>
                          </span>
                        ) : (
                          <span className="flex h-full items-center justify-center">
                            <span className="num text-[11px] font-semibold text-muted-foreground/60">{label}</span>
                          </span>
                        )}
                        {owner && (
                          <span
                            className={`absolute bottom-0 right-0 rounded-tl-md px-1 text-[8px] font-black leading-3 ${
                              ownerMine ? "bg-primary text-primary-foreground" : "bg-foreground/15 text-foreground/80"
                            }`}
                            title={`Owned by ${owner.name}`}
                          >
                            {ownerMine ? "YOURS" : teamShort(owner)}
                          </span>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function firstName(name: string | null): string {
  if (!name) return "";
  const parts = name.split(" ");
  return parts.length > 1 ? parts[0]! : "";
}

function lastName(name: string | null): string {
  if (!name) return "—";
  const parts = name.split(" ");
  if (parts.length === 1) return name;
  // Keep suffixes with the last name ("Harrison Jr.").
  const last = parts[parts.length - 1]!;
  return /^(jr\.?|sr\.?|ii|iii|iv|v)$/i.test(last) && parts.length > 2 ? `${parts[parts.length - 2]} ${last}` : last;
}
