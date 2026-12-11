import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import type { PlayerRow } from "@/lib/lineup.server";
import { lastName, lineSupported, needLines, reachedCount, winNeed, type NeedPlayer, type WinNeed } from "@/lib/win-need";
import { winNeedDetail } from "@/lib/engine.functions";

/** Football team-week slots; typed loosely because the screen's team week is shared with the daily sports. */
type Slot = { player?: unknown };

const asNeed = (slots: Slot[]): NeedPlayer[] =>
  slots.flatMap((s) => {
    const p = s.player as PlayerRow | null | undefined;
    if (!p || typeof p.id !== "string") return [];
    return [{
      id: p.id,
      name: p.name,
      position: p.position,
      points: Number(p.points) || 0,
      projected: Number(p.projected) || 0,
      liveProjected: Number(p.liveProjected) || 0,
      gameStatus: p.gameStatus,
      stats: p.stats,
    }];
  });

const f1 = (n: number) => n.toFixed(1);

/** Share of the matchup's starters that must have kicked off before the strip shows. */
export const WIN_NEED_MIN_STARTED = 0.4;

/**
 * "What you need to win" (football): one line under the win chance, tap for the
 * detail. Shows the trailing side's need once the week's games have started.
 */
export function WinNeedStrip({
  leagueId,
  week,
  left,
  right,
  leftName,
  rightName,
  leftIsMine,
  rightIsMine,
}: {
  leagueId: string;
  week: number;
  left: Slot[];
  right: Slot[];
  leftName: string;
  rightName: string;
  leftIsMine: boolean;
  rightIsMine: boolean;
}) {
  const [open, setOpen] = useState(false);
  const leftPlayers = useMemo(() => asNeed(left), [left]);
  const rightPlayers = useMemo(() => asNeed(right), [right]);
  const need = useMemo(
    () => winNeed({ side: "left", starters: leftPlayers }, { side: "right", starters: rightPlayers }),
    [leftPlayers, rightPlayers],
  );
  // Dec 11, 2026 (Cory): early in the week, at 0-0 or after one Thursday player, "what everyone needs" is just
  // the projections read back. Wait until a real share of the matchup has kicked off (in practice, the
  // Sunday early games): at least 40% of both lineups' starters who have a game this week.
  const all = [...leftPlayers, ...rightPlayers].filter((p) => p.gameStatus !== "bye");
  const started = all.filter((p) => p.gameStatus === "in" || p.gameStatus === "post").length;
  if (!need || !all.length || started / all.length < WIN_NEED_MIN_STARTED) return null;

  const mine = need.side === "left" ? leftIsMine : rightIsMine;
  const who = mine ? "You need" : `${need.side === "left" ? leftName : rightName} needs`;
  const shares = need.shares;
  const summary =
    shares.length === 1 && shares[0]
      ? `from ${lastName(shares[0].name)}`
      : shares.length <= 3
        ? `· ${shares.map((s) => `${lastName(s.name)} ${Math.round(s.need)}`).join(" + ")}`
        : `from ${shares.length} players`;
  const reachable = need.expected >= need.need;
  const players = need.side === "left" ? leftPlayers : rightPlayers;

  return (
    <div className="mt-2 border-t border-border pt-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2 text-left"
        aria-expanded={open}
      >
        <span className="min-w-0 flex-1 truncate text-[12px] leading-tight">
          <span className="text-muted-foreground">{who} </span>
          <span className="font-semibold tabular-nums text-foreground">{f1(need.need)}</span>
          <span className="text-muted-foreground"> {summary}</span>
        </span>
        <span className={`shrink-0 text-[10px] font-semibold uppercase tracking-wider tabular-nums ${reachable ? "text-primary" : "text-muted-foreground"}`}>
          Proj {f1(need.expected)}
        </span>
        <ChevronDown className={`h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <NeedDetail leagueId={leagueId} week={week} need={need} players={players} />}
    </div>
  );
}

function NeedDetail({ leagueId, week, need, players }: { leagueId: string; week: number; need: WinNeed; players: NeedPlayer[] }) {
  const ids = need.shares.map((s) => s.id);
  const detail = useQuery({
    queryKey: ["engine", "winneed", leagueId, week, ids.join(",")],
    queryFn: () => winNeedDetail({ data: { leagueId, week, playerIds: ids } }),
    staleTime: 10 * 60_000,
  });
  const byId = new Map(players.map((p) => [p.id, p]));
  const gap = need.need - need.expected;

  return (
    <div className="mt-2 space-y-2.5">
      <p className="text-[11px] leading-snug text-muted-foreground">
        Target {f1(need.target)}
        {need.targetMoving ? " (their players still to play counted at projection, so it moves)" : " (they're done)"}.{" "}
        {gap > 0
          ? `Projected ${f1(need.expected)}, ${f1(gap)} short.`
          : `Projected ${f1(need.expected)}, ${f1(-gap)} to spare.`}
      </p>
      {need.shares.map((s) => {
        const p = byId.get(s.id);
        const games = detail.data?.games[s.id] ?? [];
        const reached = detail.data ? reachedCount(games.map((g) => g.points), s.finish) : null;
        const lines =
          detail.data && p && lineSupported(s.position)
            ? needLines(s.position, s.finish, games.map((g) => g.stats), s.playing ? (p.stats ?? {}) : {}, detail.data.scoring)
            : [];
        return (
          <div key={s.id} className="rounded-lg bg-surface-2 px-2.5 py-2">
            <div className="flex items-baseline justify-between gap-2">
              <p className="min-w-0 truncate text-[12px] font-semibold text-foreground">
                {s.name} <span className="font-normal text-muted-foreground">{s.position}</span>
              </p>
              <p className="shrink-0 text-[12px] tabular-nums">
                <span className="font-semibold text-foreground">{f1(s.need)}</span>
                <span className="text-muted-foreground"> / proj {f1(s.expected)}</span>
              </p>
            </div>
            <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
              {s.playing ? `Has ${f1(s.have)} now, needs to finish at ${f1(s.finish)}.` : `Needs ${f1(s.finish)} for the game.`}
              {reached && reached.games > 0 && (
                <> Hit that in {reached.hit} of {reached.games} games this season{reached.best !== null ? `, best ${f1(reached.best)}` : ""}.</>
              )}
            </p>
            {lines.length > 0 && (
              <ul className="mt-1.5 space-y-0.5">
                {lines.map((l, i) => (
                  <li key={l.text} className="flex items-baseline justify-between gap-2 text-[11px]">
                    <span className={i === 0 ? "text-foreground" : "text-muted-foreground"}>{l.text}</span>
                    <span className="shrink-0 tabular-nums text-muted-foreground">{f1(l.points)}</span>
                  </li>
                ))}
              </ul>
            )}
            {detail.isPending && lineSupported(s.position) && (
              <p className="mt-1.5 text-[11px] text-muted-foreground">Working out his lines…</p>
            )}
          </div>
        );
      })}
      {need.shares.length > 1 && (
        <p className="text-[10px] leading-snug text-muted-foreground">Split by how much each is still projected to score. Lines are whole-game finishes from his own season games under your league's scoring.</p>
      )}
    </div>
  );
}
