import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeftRight, ChevronDown, Zap } from "lucide-react";

import { useActiveLeague } from "@/lib/active-league";
import { tradeNewsQuery } from "@/lib/engine-queries";
import { useOpenPlayer } from "@/lib/player-sheet";
import { cn } from "@/lib/utils";
import { ValueGrade } from "@/components/trade/value-grade";

interface NewsPlayer {
  id: string;
  name: string;
  position: string;
  nflTeam: string;
  headshot: string | null;
  vor: number;
}

interface NewsSide {
  teamId: string;
  teamName: string;
  letter: string;
  receives: NewsPlayer[];
  gives: NewsPlayer[];
  deltaPerWeek: number;
  note: string;
  receivesPicks?: { id: string; label: string; vor: number }[];
  dynastyLabel?: string;
}

function gradeTone(letter: string) {
  if (letter.startsWith("A")) return "bg-success/15 text-success border-success/40";
  if (letter.startsWith("B")) return "bg-sky-500/15 text-sky-400 border-sky-500/40";
  if (letter.startsWith("C")) return "bg-warning/15 text-warning border-warning/40";
  return "bg-destructive/15 text-destructive border-destructive/40";
}

function PlayerChip({ p, onOpen }: { p: NewsPlayer; onOpen: (id: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(p.id)}
      className="flex min-h-[40px] w-full items-center gap-2 rounded-lg border border-border/60 bg-surface-2 px-2 py-1.5 text-left"
    >
      {p.headshot ? (
        <img decoding="async" src={p.headshot} alt="" loading="lazy" className="h-7 w-7 shrink-0 rounded-full object-cover" />
      ) : (
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-3 text-[10px] font-semibold">
          {p.position}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-semibold">{p.name}</span>
        <span className="block truncate text-[10px] uppercase text-muted-foreground">
          {p.position}
          {p.nflTeam ? ` · ${p.nflTeam}` : ""}
        </span>
      </span>
      <ValueGrade value={p.vor} compact />
    </button>
  );
}

/** Auto-generated "Trade Alert" story with a letter grade for each side. */
export function TradeAlertCard({ limit = 2, mode = "promoted" }: { limit?: number; mode?: "promoted" | "archive" | "all" }) {
  const { activeLeagueId } = useActiveLeague();
  const { data } = useQuery(tradeNewsQuery(activeLeagueId, limit, mode));
  const openPlayer = useOpenPlayer();
  const [openId, setOpenId] = useState<string | null>(null);

  const stories = (data?.rows ?? []).filter((s) => (s.sides?.length ?? 0) === 2);
  if (stories.length === 0) return null;

  return (
    <div className="mb-4 space-y-3">
      {stories.map((story) => {
        const sides = story.sides as unknown as NewsSide[];
        const expanded = openId === story.id;
        return (
          <article
            key={story.id}
            className="panel overflow-hidden rounded-xl border border-primary/40 bg-gradient-to-br from-primary/[0.14] via-surface-1 to-surface-1"
          >
            <div className="flex items-center gap-2 border-b border-primary/25 bg-primary/10 px-3 py-2">
              <Zap className="h-3.5 w-3.5 text-primary" />
              <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-primary">{mode === "promoted" ? "Trade Alert" : "Trade Story"}</span>
              <span className="ml-auto rounded-full border border-border/60 bg-surface-2 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                {story.verdict}
              </span>
            </div>

            <div className="px-3 pt-3">
              <h3 className="text-sm font-semibold leading-snug">{story.headline}</h3>
            </div>

            <div className="grid grid-cols-2 gap-2 p-3">
              {sides.map((side) => (
                <div key={side.teamId} className="rounded-lg border border-border/60 bg-surface-1/60 p-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-sm font-black",
                        gradeTone(side.letter),
                      )}
                    >
                      {side.letter}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-semibold">{side.teamName}</span>
                      <span
                        className={cn(
                          "block text-[10px] font-semibold",
                          side.deltaPerWeek > 0
                            ? "text-success"
                            : side.deltaPerWeek < 0
                              ? "text-destructive"
                              : "text-muted-foreground",
                        )}
                      >
                        {side.deltaPerWeek > 0 ? "+" : ""}
                        {side.deltaPerWeek} pts/wk
                      </span>
                      {side.dynastyLabel ? <span className="block text-[10px] font-semibold text-dynasty">{side.dynastyLabel}</span> : null}
                    </span>
                  </div>
                  <p className="mt-2 flex items-center gap-1 text-[10px] uppercase tracking-widest text-muted-foreground">
                    <ArrowLeftRight className="h-3 w-3" /> Gets
                  </p>
                  <div className="mt-1 space-y-1">
                    {side.receives.map((p) => (
                      <PlayerChip key={p.id} p={p} onOpen={openPlayer} />
                    ))}
                    {(side.receivesPicks ?? []).map((k) => (
                      <div key={k.id} className="flex min-h-[40px] w-full items-center gap-2 rounded-lg border border-dynasty/40 bg-dynasty/5 px-2 py-1.5">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-dynasty/15 text-[9px] font-bold text-dynasty">PICK</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-semibold">{k.label}</span>
                          <span className="block truncate text-[10px] uppercase text-muted-foreground">Draft pick</span>
                        </span>
                        {k.vor > 0 ? <ValueGrade value={k.vor} compact /> : null}
                      </div>
                    ))}
                    {side.receives.length === 0 && !(side.receivesPicks ?? []).length && (
                      <p className="text-[11px] text-muted-foreground">Nothing back.</p>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setOpenId(expanded ? null : story.id)}
              className="flex min-h-[40px] w-full items-center justify-center gap-1 border-t border-border/50 px-3 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"
            >
              {expanded ? "Hide breakdown" : "Read the breakdown"}
              <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", expanded && "rotate-180")} />
            </button>

            {expanded && (
              <div className="space-y-2 px-3 pb-3 pt-2">
                <p className="text-xs leading-relaxed text-muted-foreground">{story.summary}</p>
                {sides.map((side) => (
                  <p key={side.teamId} className="text-xs leading-relaxed">
                    <span className="font-semibold">
                      {side.teamName} ({side.letter}):{" "}
                    </span>
                    <span className="text-muted-foreground">{side.note}</span>
                  </p>
                ))}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
