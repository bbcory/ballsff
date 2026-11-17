/** Player tab: searchable, filterable card board with queue + draft actions. */
import { useMemo, useState } from "react";
import { Bookmark, BookmarkCheck, ChevronDown, ChevronUp, Crown } from "lucide-react";
import { Button } from "@/components/ui/button";

import type { DraftBoardPlayer } from "@/lib/draft-board.server";
import { InjuryTag } from "@/components/league/injury-tag";
import { PosChip, TierChip } from "./shared";

const POS_FILTERS = ["ALL", "QB", "RB", "WR", "TE", "K", "DEF"];

export function PlayerList({
  board,
  positions,
  queue,
  onQueueToggle,
  myTurn,
  onDraft,
  note,
}: {
  note?: string | undefined;
  board: DraftBoardPlayer[];
  positions?: string[] | undefined;
  queue: string[];
  onQueueToggle: (id: string) => void;
  myTurn: boolean;
  onDraft: (player: DraftBoardPlayer) => void;
}) {
  const [search, setSearch] = useState("");
  const [pos, setPos] = useState("ALL");
  const [injuredOnly, setInjuredOnly] = useState(false);
  const [limit, setLimit] = useState(60);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return board.filter((p) => {
      if (pos !== "ALL" && p.position !== pos) return false;
      if (injuredOnly && !p.injury) return false;
      if (q && !p.name.toLowerCase().includes(q) && !p.nflTeam.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [board, search, pos, injuredOnly]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 space-y-2 px-3 pt-2.5">
        {note && <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-dynasty">{note}</p>}
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search players or teams…"
          className="h-9 w-full rounded-lg border border-border bg-surface-2 px-3 text-sm outline-none placeholder:text-muted-foreground focus:border-primary/50"
        />
        <div className="flex gap-1 overflow-x-auto pb-0.5">
          {(positions ? ["ALL", ...positions] : POS_FILTERS).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => {
                setPos(f);
                setLimit(60);
              }}
              className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${
                pos === f ? "border-primary bg-primary/15 text-primary" : "border-border bg-surface-2 text-muted-foreground"
              }`}
            >
              {f}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setInjuredOnly((v) => !v)}
            className={`ml-1 shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${
              injuredOnly ? "border-warning bg-warning/15 text-warning" : "border-border bg-surface-2 text-muted-foreground"
            }`}
          >
            Injured
          </button>
        </div>
      </div>

      <ul className="min-h-0 flex-1 space-y-1.5 overflow-y-auto px-3 py-2.5">
        {filtered.slice(0, limit).map((p) => (
          <li key={p.id}>
            <PlayerCard
              player={p}
              queued={queue.includes(p.id)}
              queueIndex={queue.indexOf(p.id)}
              myTurn={myTurn}
              onQueueToggle={onQueueToggle}
              onDraft={onDraft}
            />
          </li>
        ))}
        {filtered.length === 0 && (
          <li className="py-10 text-center text-sm text-muted-foreground">No players match.</li>
        )}
        {filtered.length > limit && (
          <li className="pt-1 text-center">
            <button
              type="button"
              onClick={() => setLimit((l) => l + 60)}
              className="rounded-full border border-border bg-surface-2 px-4 py-1.5 text-xs font-semibold text-muted-foreground"
            >
              Show more ({filtered.length - limit})
            </button>
          </li>
        )}
      </ul>
    </div>
  );
}

export function PlayerCard({
  player,
  queued,
  queueIndex,
  myTurn,
  onQueueToggle,
  onDraft,
}: {
  player: DraftBoardPlayer;
  queued: boolean;
  queueIndex: number;
  myTurn: boolean;
  onQueueToggle: (id: string) => void;
  onDraft: (player: DraftBoardPlayer) => void;
}) {
  const delta = player.adp != null ? Math.round(player.adp - player.rank) : null;
  return (
    <div className="rounded-xl border border-border bg-surface-2/60 p-2">
      <div className="flex items-center gap-2.5">
        <span className="num w-7 shrink-0 text-center text-xs font-bold text-muted-foreground">{player.rank}</span>
        {player.headshot ? (
          <img
            src={player.headshot}
            alt=""
            loading="lazy"
            className="h-11 w-11 shrink-0 rounded-full border border-border object-cover"
            onError={(e) => (e.currentTarget.style.visibility = "hidden")}
          />
        ) : (
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-surface-2 text-[10px] font-bold text-muted-foreground">
            {player.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 truncate text-sm font-bold leading-tight">
            <span className="truncate">{player.name}</span>
            <InjuryTag status={player.injury} />
          </p>
          <p className="num mt-0.5 flex items-center gap-1.5 text-[10px] text-muted-foreground">
            <span>{player.position} · {player.nflTeam || "FA"}</span>
            {player.playoffSeed != null ? <span>· Seed {player.playoffSeed}</span> : player.bye != null && <span>· Bye {player.bye}</span>}
            {delta != null && delta !== 0 && (
              <span className={`inline-flex items-center gap-0 ${delta > 0 ? "text-success" : "text-destructive"}`}>
                {delta > 0 ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                {Math.abs(delta)}
              </span>
            )}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-0.5">
          <span className="num text-sm font-bold text-primary">{player.proj.toFixed(1)}</span>
          <span className="text-[9px] uppercase tracking-wide text-muted-foreground">{player.basis ? "ROS/gm" : "proj/gm"}</span>
        </div>
      </div>

      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
        <TierChip tier={player.tier} label={player.rookieLabel ?? player.tierLabel} />
        {player.basis === "dynasty" && (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-dynasty">
            <Crown className="h-3 w-3" />
            {player.age != null ? `Age ${player.age}` : "Dynasty"}
          </span>
        )}
        {player.playoffGames != null && (
          <span className="num rounded border border-primary/40 bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
            ~{player.playoffGames.toFixed(1)} games{player.wildCardBye ? " · Wild Card bye" : ""}
          </span>
        )}
        {player.form.length > 0 && (
          <span className="num rounded border border-border bg-background px-1.5 py-0.5 text-[10px] text-muted-foreground">
            last 3: {player.form.map((f) => f.toFixed(1)).join(" · ")}
          </span>
        )}
        <span className="flex-1" />
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={() => onQueueToggle(player.id)}
          aria-label={queued ? "Remove from queue" : "Add to queue"}
          className={`rounded-lg border p-1.5 ${
            queued ? "border-primary bg-primary/15 text-primary" : "border-border bg-surface-2 text-muted-foreground"
          }`}
        >
          {queued ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
        </Button>
        {queued && queueIndex >= 0 && (
          <span className="num rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold text-primary">
            Q{queueIndex + 1}
          </span>
        )}
        <Button
          type="button"
          onClick={() => onDraft(player)}
          className={`h-8 rounded-lg px-3 text-xs font-bold uppercase tracking-wide ${
            myTurn ? "bg-primary text-primary-foreground" : "border border-border bg-surface-2 text-muted-foreground"
          }`}
        >
          Draft
        </Button>
      </div>
      {player.basis === "dynasty" && player.dynastyValue != null && (
        <div className="mt-1 flex flex-wrap gap-x-3 text-[10px] text-muted-foreground">
          <span className="num text-dynasty">Long-term value {player.dynastyValue.toFixed(1)}/100</span>
          {player.ageMult != null && <span className="num">5-year age outlook {player.ageMult.toFixed(2)}×</span>}
        </div>
      )}
    </div>
  );
}
