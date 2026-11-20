import { GameImplicationsChip, MyStakesLine } from "@/components/league/season-implications";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronDown, MessageCircle } from "lucide-react";

import { TeamLogo } from "@/components/league/identity";
import { PlayerAvatar } from "@/components/league/player-avatar";
import { WinBar } from "@/components/league/win-bar";
import type { ScoreboardSide, ScoreboardWeek, TopPerformer } from "@/lib/engine-queries";
import { winChance } from "@/lib/win-probability";
import { RivalryBanner } from "@/components/league/rivalry-banner";
import { ManagerLink, ManagerTag } from "@/components/account/manager-link";

function statusFor(a: ScoreboardSide, b: ScoreboardSide) {
  if (a.inPlay > 0 || b.inPlay > 0) return "live" as const;
  if (a.yetToPlay + b.yetToPlay === 0) return "final" as const;
  return "upcoming" as const;
}

function LiveDot() {
  return (
    <span className="relative inline-flex h-2 w-2" aria-hidden>
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent-foreground opacity-60" />
      <span className="relative inline-flex h-2 w-2 rounded-full bg-accent-foreground" />
    </span>
  );
}

function statusPill(a: ScoreboardSide, b: ScoreboardSide) {
  const status = statusFor(a, b);
  if (status === "live") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-primary-foreground">
        <LiveDot /> Live
      </span>
    );
  }
  if (status === "final") {
    return (
      <span className="rounded-full border border-border px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
        Final
      </span>
    );
  }
  const pending = a.yetToPlay + b.yetToPlay;
  return (
    <span className="rounded-full border border-border px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
      Upcoming · {pending} to play
    </span>
  );
}

// Team names everywhere, not abbreviations: auto-made ones ("6", "WRU", "K9") told nobody which team it was.
/** Leaders only mean something once somebody has scored. */
function hasPoints(...sides: ScoreboardSide[]) {
  return sides.some((s) => (s.top ?? []).some((p) => p.points !== 0));
}

function marginNote(a: ScoreboardSide, b: ScoreboardSide) {
  const chance = winChance(a, b);
  const leader = chance.margin >= 0 ? a : b;
  return `${leader.name} +${Math.abs(chance.margin).toFixed(1)}`;
}

/** One dot per starter still to play (filled = playing now). */
function LeftDots({ side }: { side: ScoreboardSide }) {
  const live = Math.max(0, side.inPlay);
  const waiting = Math.max(0, side.yetToPlay);
  if (live + waiting === 0) return null;
  const shown = Math.min(live + waiting, 9);
  return (
    <span className="flex items-center gap-0.5" aria-label={`${live} playing, ${waiting} yet to play`}>
      {Array.from({ length: shown }, (_, i) => (
        <span key={i} className={`h-1.5 w-1.5 rounded-full ${i < live ? "bg-success" : "border border-muted-foreground/60"}`} />
      ))}
    </span>
  );
}

function SideRow({
  side,
  other,
  you,
  big = false,
  pct,
}: {
  side: ScoreboardSide;
  other: ScoreboardSide;
  you: boolean;
  big?: boolean;
  /** This side's win chance, 0–100. */
  pct?: number;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="flex min-w-0 items-center gap-2">
        <TeamLogo name={side.name} path={side.logo_url ?? null} size={big ? 32 : 28} />
        <span className="min-w-0">
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="truncate text-sm font-medium">{side.name}</span>
            <ManagerLink teamId={side.id} />
            {you && (
              <span className="rounded bg-primary/15 px-1.5 text-[10px] font-bold uppercase text-primary">
                You
              </span>
            )}
          </span>
          <ManagerTag teamId={side.id} link={false} className="-mt-0.5" />
          <LeftDots side={side} />
        </span>
      </span>
      <span className="flex shrink-0 items-baseline gap-2">
        {pct !== undefined && (
          <span className={`text-[11px] font-bold tabular-nums ${pct >= 50 ? "text-primary" : "text-muted-foreground"}`}>{Math.round(pct)}%</span>
        )}
        <span className="text-[11px] text-muted-foreground">
          {(side.liveProjected ?? side.projected).toFixed(1)} proj
        </span>
        <span
          className={`font-display tabular-nums ${big ? "text-2xl" : "text-lg"} ${
            side.actual > other.actual ? "text-primary" : ""
          }`}
        >
          {side.actual.toFixed(1)}
        </span>
      </span>
    </div>
  );
}

function LeaderChips({ side }: { side: ScoreboardSide }) {
  if (!side.top?.length) return null;
  return (
    <div className="mt-1 flex flex-wrap items-center gap-1.5">
      {side.top.map((starter) => (
        <span
          key={starter.id}
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-2/70 py-0.5 pl-0.5 pr-2"
        >
          <PlayerAvatar
            playerId={starter.id}
            headshot={starter.headshot}
            name={starter.name}
            position={starter.position}
            proTeam={starter.team}
            size={18}
          />
          <span className="text-[11px] font-medium">{starter.name}</span>
          <span className="text-[10px] text-muted-foreground">{starter.position}</span>
          <span className="num text-[11px] font-semibold">{starter.points.toFixed(1)}</span>
        </span>
      ))}
    </div>
  );
}

function StarterRows({ side }: { side: ScoreboardSide }) {
  if (!side.top?.length) {
    return <p className="text-xs text-muted-foreground">No starters recorded yet.</p>;
  }
  return (
    <ul className="space-y-1">
      {side.top.map((starter) => (
        <li key={starter.id} className="flex items-center gap-2">
          <PlayerAvatar
            playerId={starter.id}
            headshot={starter.headshot}
            name={starter.name}
            position={starter.position}
            proTeam={starter.team}
            size={22}
          />
          <span className="min-w-0 flex-1 truncate text-xs">
            {starter.name}
            <span className="ml-1.5 text-[10px] uppercase text-muted-foreground">
              {starter.position} · {starter.team || "—"}
            </span>
          </span>
          <span className="num shrink-0 text-xs font-semibold">{starter.points.toFixed(1)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Pinned, slightly richer card for your own matchup. */
export function PinnedMyMatchupCard({
  game,
  myTeamId,
  rivalryName,
}: {
  game: ScoreboardWeek["games"][number];
  myTeamId: string | null;
  rivalryName?: string;
}) {
  // Your team always on top and on the "mine" side of the win bar.
  const mineSide = game.away.id === myTeamId ? game.away : game.home;
  const theirSide = mineSide === game.home ? game.away : game.home;
  const chance = winChance(mineSide, theirSide);
  return (
    <div className="relative overflow-hidden rounded-xl border border-primary/40 bg-surface-2/70 p-3 shadow-sm">
      <span className="absolute inset-y-0 left-0 w-1 bg-primary" aria-hidden />
      {rivalryName && (
        <div className="mb-2">
          <RivalryBanner name={rivalryName} compact />
        </div>
      )}
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
          Your matchup
        </span>
        {statusPill(game.home, game.away)}
      </div>
      <Link to="/scores/$week/$home" params={{ week: String(game.week), home: game.home.id }} className="block space-y-1.5" aria-label="Open your matchup">
        <SideRow side={mineSide} other={theirSide} you={mineSide.id === myTeamId} big pct={chance.mine} />
        <SideRow side={theirSide} other={mineSide} you={theirSide.id === myTeamId} big pct={chance.theirs} />
      </Link>
      <div className="mt-2 border-t border-border/60 pt-2">
        <WinBar
          chance={chance}
          mineLabel={mineSide.name}
          themLabel={theirSide.name}
          compact
        />
      </div>
      <MyStakesLine week={game.week} homeId={game.home.id} awayId={game.away.id} myTeamId={myTeamId} />
      {hasPoints(mineSide, theirSide) && (
        <div className="mt-2 grid grid-cols-2 gap-3 border-t border-border/60 pt-2">
          <div className="min-w-0">
            <p className="mb-1 truncate text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Your leaders</p>
            <StarterRows side={mineSide} />
          </div>
          <div className="min-w-0">
            <p className="mb-1 truncate text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Their leaders</p>
            <StarterRows side={theirSide} />
          </div>
        </div>
      )}
      <div className="mt-2 grid grid-cols-2 gap-2 border-t border-border/60 pt-2">
        <Link to="/scores/$week/$home" params={{ week: String(game.week), home: game.home.id }} className="flex h-9 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground">Open matchup</Link>
        <Link to="/scores/$week/$home" params={{ week: String(game.week), home: game.home.id }} hash="talk" className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border text-xs font-semibold"><MessageCircle className="h-3.5 w-3.5" />Talk</Link>
      </div>
    </div>
  );
}

/** Compact card with an in-place expand for win bar + leaders. */
export function MatchupBroadcastCard({
  game,
  myTeamId,
  rivalryName,
}: {
  game: ScoreboardWeek["games"][number];
  myTeamId: string | null;
  rivalryName?: string;
}) {
  const [open, setOpen] = useState(false);
  const chance = winChance(game.home, game.away);
  return (
    <div className="relative overflow-hidden rounded-lg border border-border bg-surface-2/60 shadow-sm before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-primary">
      {rivalryName && (
        <div className="px-3 pt-2">
          <RivalryBanner name={rivalryName} compact />
        </div>
      )}
      <div className="flex items-center justify-between gap-2 px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
        <span>{statusPill(game.home, game.away)}</span>
        <span className="flex items-center gap-0.5">
        <Link
          to="/scores/$week/$home"
          params={{ week: String(game.week), home: game.home.id }}
          hash="talk"
          aria-label={`Matchup talk: ${game.home.name} vs ${game.away.name}`}
          className="flex min-h-8 items-center rounded px-1.5 hover:bg-surface-2"
        >
          <MessageCircle className="h-3.5 w-3.5" />
        </Link>
        <button
          type="button"
          aria-expanded={open}
          aria-label={open ? "Hide matchup details" : "Show matchup details"}
          onClick={() => setOpen((v) => !v)}
          className="flex min-h-8 items-center gap-1 rounded px-1.5 hover:bg-surface-2"
        >
          <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
        </span>
      </div>
      <div className="px-3 pb-1 empty:hidden"><GameImplicationsChip week={game.week} homeId={game.home.id} awayId={game.away.id} myTeamId={myTeamId} /></div>
      <Link
        to="/scores/$week/$home"
        params={{ week: String(game.week), home: game.home.id }}
        className="block px-3 pb-3"
      >
        <div className="space-y-1.5">
          <SideRow side={game.home} other={game.away} you={game.home.id === myTeamId} pct={chance.mine} />
          <SideRow side={game.away} other={game.home} you={game.away.id === myTeamId} pct={chance.theirs} />
        </div>
        <div className="mt-2 flex items-center justify-between gap-2 border-t border-border/60 pt-1.5 text-[10px] uppercase tracking-widest text-muted-foreground">
          <span>{marginNote(game.home, game.away)}</span>
          <span>
            {game.home.inPlay + game.away.inPlay > 0
              ? `${game.home.inPlay + game.away.inPlay} in play`
              : game.home.yetToPlay + game.away.yetToPlay > 0
                ? `${game.home.yetToPlay + game.away.yetToPlay} yet to play`
                : "Complete"}
          </span>
        </div>
      </Link>
      {open && (
        <div className="space-y-2 border-t border-border/60 bg-surface/40 px-3 py-2">
          <WinBar
            chance={chance}
            mineLabel={game.home.name}
            themLabel={game.away.name}
            compact
          />
          {hasPoints(game.home, game.away) ? (
            <>
              <div>
                <p className="mb-1 truncate text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{game.home.name} leaders</p>
                <StarterRows side={game.home} />
              </div>
              <div>
                <p className="mb-1 truncate text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{game.away.name} leaders</p>
                <StarterRows side={game.away} />
              </div>
            </>
          ) : (
            <p className="text-[11px] text-muted-foreground">Leaders show once someone scores.</p>
          )}
        </div>
      )}
    </div>
  );
}

export function TopPerformersSection({
  performers,
}: {
  performers: ScoreboardWeek["topPerformers"];
}) {
  if (!performers?.length) {
    return <p className="text-sm text-muted-foreground">No starters recorded for this week yet.</p>;
  }
  return (
    <ol className="space-y-1.5">
      {performers.map((performer: TopPerformer, index) => (
        <li key={performer.id} className="flex items-center gap-2.5">
          <span className="num w-4 shrink-0 text-right text-xs text-muted-foreground">
            {index + 1}
          </span>
          <PlayerAvatar
            playerId={performer.id}
            headshot={performer.headshot}
            name={performer.name}
            position={performer.position}
            proTeam={performer.team}
            size={36}
          />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{performer.name}</span>
            <span className="block text-[10px] uppercase tracking-widest text-muted-foreground">
              {performer.position} · {performer.team || "—"}
              {performer.projected > 0 ? ` · proj ${performer.projected.toFixed(1)}` : ""}
            </span>
          </span>
          <span className="font-display shrink-0 text-xl tabular-nums text-primary">
            {performer.points.toFixed(1)}
          </span>
        </li>
      ))}
    </ol>
  );
}

export type StandingsRow = {
  seed?: number;
  id: string;
  name: string;
  abbr?: string | null;
  logo_url: string | null;
  wins: number;
  losses: number;
  ties?: number;
  pointsFor: number;
  /** Roto leagues: season roto points. */
  roto?: { points: number } | undefined;
};

export function StandingsSnapshotCard({
  standings,
  games,
  myTeamId,
}: {
  standings: StandingsRow[];
  games: ScoreboardWeek["games"];
  myTeamId: string | null;
}) {
  const weekPoints = new Map<string, number>();
  for (const g of games) {
    weekPoints.set(g.home.id, g.home.actual);
    weekPoints.set(g.away.id, g.away.actual);
  }
  const rows = standings.slice(0, 6);
  return (
    <div className="space-y-1">
      {rows.map((row, index) => (
        <div
          key={row.id}
          className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 ${
            row.id === myTeamId
              ? "border-primary/50 bg-primary/5"
              : "border-border/60 bg-surface-2/40"
          }`}
        >
          <span className="num w-5 shrink-0 text-right text-xs text-muted-foreground">
            {row.seed ?? index + 1}
          </span>
          <TeamLogo name={row.name} path={row.logo_url ?? null} size={22} />
          <span className="min-w-0 flex-1 truncate text-sm">{row.name}</span>
          <ManagerLink teamId={row.id} />
          <span className="num shrink-0 text-xs text-muted-foreground">
            {row.roto ? `${row.roto.points} roto` : `${row.wins}-${row.losses}`}
          </span>
          <span className="num w-14 shrink-0 text-right text-xs">
            {weekPoints.get(row.id) != null ? weekPoints.get(row.id)!.toFixed(1) : "—"}
          </span>
        </div>
      ))}
    </div>
  );
}
