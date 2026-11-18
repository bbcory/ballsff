/**
 * The draft board, laid out like a real one: teams across the top (in draft order),
 * rounds down the side, each pick colored by position. Empty picks show only their
 * number; the pick on the clock glows; your column is lit; a traded pick shows who
 * owns it now. Used by the live room and mock drafts.
 */
import { useEffect, useMemo, useRef, useState } from "react";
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

type GridProps = {
  teams: DraftRoomTeam[];
  rounds: number;
  type: string;
  picks: DraftPickRow[];
  currentOverall: number | null;
  myTeamId: string | null;
  onCellTap?: (overall: number) => void;
};

const VIEW_KEY = "bb-draft-board-view";

/** The board, with a switch between the whole board on one screen and the detailed view. */
export function DraftGrid(props: GridProps) {
  const [view, setView] = useState<"whole" | "detail">(() => {
    try { return localStorage.getItem(VIEW_KEY) === "detail" ? "detail" : "whole"; } catch { return "whole"; }
  });
  const pick = (v: "whole" | "detail") => {
    setView(v);
    try { localStorage.setItem(VIEW_KEY, v); } catch { /* private mode */ }
  };
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 justify-end px-3 pb-1.5">
        <div className="inline-flex rounded-full border border-border bg-surface-2 p-0.5 text-[10px] font-bold uppercase tracking-wide">
          {(["whole", "detail"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => pick(v)}
              className={`rounded-full px-2.5 py-1 ${view === v ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >
              {v === "whole" ? "Whole board" : "Details"}
            </button>
          ))}
        </div>
      </div>
      {view === "whole" ? <WholeBoard {...props} /> : <DetailGrid {...props} />}
    </div>
  );
}

/**
 * Every team and round on one screen: small squares in the position's color with the
 * last name; tap one to see the pick in a bar at the bottom.
 */
function WholeBoard({ teams, rounds, type, picks, currentOverall, myTeamId }: GridProps) {
  const byOverall = useMemo(() => new Map(picks.map((p) => [p.overall, p])), [picks]);
  const ordered = useMemo(() => [...teams].sort((a, b) => (a.draftSlot ?? 99) - (b.draftSlot ?? 99)), [teams]);
  const teamById = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams]);
  const [selected, setSelected] = useState<number | null>(null);
  const n = ordered.length || 1;
  const cols = { gridTemplateColumns: `18px repeat(${n}, minmax(0, 1fr))` };

  const currentRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [currentOverall]);

  const sel = selected != null ? byOverall.get(selected) : undefined;
  const selRound = selected != null ? Math.ceil(selected / n) : 0;
  const selLabel = selected != null ? `${selRound}.${String(selected - (selRound - 1) * n).padStart(2, "0")}` : "";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-none px-1.5 pb-2" data-no-pull>
        <div className="sticky top-0 z-10 grid gap-[2px] bg-background pb-1" style={cols}>
          <span />
          {ordered.map((t) => (
            <span
              key={t.id}
              className={`truncate rounded px-0.5 py-0.5 text-center text-[8px] font-black uppercase leading-3 ${t.id === myTeamId ? "bg-primary/20 text-primary" : "text-muted-foreground"}`}
              title={t.name}
            >
              {teamShort(t)}
            </span>
          ))}
        </div>
        <div className="grid gap-[2px]" style={cols}>
          {Array.from({ length: rounds }, (_, r) => {
            const round = r + 1;
            return [
              <span key={`r${round}`} className="num flex items-center justify-center text-[8px] font-bold text-muted-foreground">{round}</span>,
              ...ordered.map((team, ti) => {
                const pir = pickInRound(ti, n, round, type);
                const overall = (round - 1) * n + pir;
                const p = byOverall.get(overall);
                const made = Boolean(p?.playerId);
                const isCurrent = currentOverall === overall;
                const traded = p && p.teamId !== team.id;
                const color = made ? POS_CELL[p!.position ?? ""] ?? POS_OTHER : null;
                return (
                  <button
                    key={`${round}-${team.id}`}
                    type="button"
                    ref={isCurrent ? currentRef : undefined}
                    onClick={() => setSelected((v) => (v === overall ? null : overall))}
                    className={`relative flex h-7 min-w-0 items-center justify-center overflow-hidden rounded-[4px] border px-[1px] ${
                      isCurrent
                        ? "border-primary bg-primary/25 bb-pulse"
                        : made
                          ? color!.cell
                          : team.id === myTeamId
                            ? "border-primary/25 bg-primary/[0.07]"
                            : "border-border/40 bg-surface-2/40"
                    } ${selected === overall ? "ring-2 ring-foreground/70" : ""}`}
                    aria-label={made ? `${p!.playerName}, pick ${overall}` : `Pick ${overall}`}
                  >
                    {made ? (
                      <span className="w-full truncate text-center text-[8px] font-bold leading-none text-foreground">{lastName(p!.playerName)}</span>
                    ) : isCurrent ? (
                      <span className="text-[8px] font-black text-primary">NOW</span>
                    ) : null}
                    {traded && <span className={`absolute right-[1px] top-[1px] h-1.5 w-1.5 rounded-full ${p!.teamId === myTeamId ? "bg-primary" : "bg-foreground/60"}`} />}
                  </button>
                );
              }),
            ];
          })}
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[9px] font-bold uppercase text-muted-foreground">
          {(["QB", "RB", "WR", "TE"] as const).map((pos) => (
            <span key={pos} className="inline-flex items-center gap-1"><span className={`h-2.5 w-2.5 rounded-sm border ${POS_CELL[pos]!.cell}`} />{pos}</span>
          ))}
          <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-foreground/60" />Traded pick</span>
        </div>
      </div>

      {/* The tapped pick. */}
      {selected != null && (
        <button type="button" onClick={() => setSelected(null)} className="flex shrink-0 items-center gap-2.5 border-t border-border bg-surface px-3 py-2 text-left">
          <span className="num shrink-0 rounded-md bg-surface-2 px-1.5 py-1 text-[11px] font-bold text-muted-foreground">{selLabel}</span>
          <span className="min-w-0 flex-1">
            {sel?.playerId ? (
              <>
                <span className="block truncate text-sm font-bold leading-tight">{sel.playerName}</span>
                <span className="block truncate text-[11px] text-muted-foreground">
                  <span className={POS_CELL[sel.position ?? ""]?.tag ?? ""}>{sel.position}</span> · {sel.nflTeam || "FA"} · {teamById.get(sel.teamId)?.name ?? ""}{sel.isAutopick ? " · autopick" : ""}
                </span>
              </>
            ) : (
              <>
                <span className="block truncate text-sm font-bold leading-tight">{currentOverall === selected ? "On the clock" : "Not picked yet"}</span>
                <span className="block truncate text-[11px] text-muted-foreground">{sel ? `${teamById.get(sel.teamId)?.name ?? ""}'s pick` : ""}</span>
              </>
            )}
          </span>
          <span className="shrink-0 text-[10px] font-bold uppercase text-muted-foreground">Close</span>
        </button>
      )}
    </div>
  );
}

function DetailGrid({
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
    // Two scroll areas, one per direction, so a swipe moves the board one way at a time:
    // the outer one only goes sideways, the inner one only up and down (team names stay pinned on top).
    <div className="min-h-0 w-full flex-1 overflow-x-auto overflow-y-hidden overscroll-none" data-no-tab-swipe data-no-pull>
      <div className="h-full w-max min-w-full overflow-y-auto overflow-x-hidden overscroll-none px-2 pb-2">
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
