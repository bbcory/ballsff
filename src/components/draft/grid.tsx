/** The classic draft board: teams down the side, rounds across, tap a cell. */
import { useEffect, useMemo, useRef } from "react";
import type { DraftPickRow } from "@/lib/engine.server";
import type { DraftRoomTeam } from "@/lib/draft-room.functions";
import { pickInRound, PosChip } from "./shared";
import { ManagerLink } from "@/components/account/manager-link";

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

  const currentRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [currentOverall]);

  const ordered = [...teams].sort((a, b) => (a.draftSlot ?? 99) - (b.draftSlot ?? 99));

  return (
    <div className="overflow-x-auto overscroll-x-contain">
      <div className="inline-block min-w-full">
        {/* header row of round numbers */}
        <div className="flex">
          <div className="sticky left-0 z-10 w-24 shrink-0 bg-background" />
          {Array.from({ length: rounds }, (_, r) => (
            <div
              key={r}
              className="num w-24 shrink-0 px-1 pb-1.5 text-center text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
            >
              R{r + 1}
            </div>
          ))}
        </div>

        <div className="space-y-1">
          {ordered.map((team, ti) => (
            <div key={team.id} className="flex items-center">
              <div
                className={`sticky left-0 z-10 flex w-24 shrink-0 items-center gap-1.5 bg-background py-0.5 pr-2 ${
                  team.id === myTeamId ? "text-primary" : ""
                }`}
              >
                <span className="num w-4 shrink-0 text-[10px] text-muted-foreground">
                  {team.draftSlot ?? ti + 1}
                </span>
                <span className="min-w-0 flex-1 truncate text-[11px] font-semibold leading-tight">
                  {team.name}
                </span>
                <ManagerLink teamId={team.id} />
              </div>
              {Array.from({ length: rounds }, (_, r) => {
                const round = r + 1;
                const pir = pickInRound(ti, ordered.length, round, type);
                const overall = (round - 1) * ordered.length + pir;
                const pick = byOverall.get(overall);
                const isCurrent = currentOverall === overall;
                const mine = team.id === myTeamId;
                const ref = isCurrent ? currentRef : undefined;
                return (
                  <div key={r} className="w-24 shrink-0 px-0.5 py-0.5">
                    <button
                      type="button"
                      ref={ref}
                      onClick={() => onCellTap?.(overall)}
                      className={`h-12 w-full overflow-hidden rounded-lg border px-1 text-left transition-colors ${
                        isCurrent
                          ? "border-primary bg-primary/15 ring-1 ring-primary/60"
                          : pick
                            ? "border-border bg-surface-2"
                            : "border-border/50 bg-surface-2/40"
                      } ${mine && !isCurrent ? "ring-1 ring-primary/25" : ""}`}
                    >
                      {pick ? (
                        <span className="flex h-full items-center gap-1">
                          {pick.headshot ? (
                            <img
                              src={pick.headshot}
                              alt=""
                              className="h-8 w-8 shrink-0 rounded-full border border-border object-cover"
                              onError={(e) => (e.currentTarget.style.visibility = "hidden")}
                            />
                          ) : (
                            <span className="h-8 w-8 shrink-0 rounded-full border border-border bg-surface-2" />
                          )}
                          <span className="min-w-0">
                            <span className="block truncate text-[10px] font-semibold leading-3">
                              {shortName(pick.playerName)}
                            </span>
                            <span className="mt-0.5 block">
                              <PosChip position={pick.position ?? "?"} className="scale-90" />
                            </span>
                          </span>
                        </span>
                      ) : (
                        <span className="num flex h-full items-center justify-center text-[10px] text-muted-foreground">
                          {round}.{String(pir).padStart(2, "0")}
                        </span>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function shortName(name: string | null): string {
  if (!name) return "—";
  const parts = name.split(" ");
  return parts.length > 1 ? `${parts[0]![0]}. ${parts[parts.length - 1]}` : name;
}
