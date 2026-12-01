import { useState } from "react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, TrendingDown, TrendingUp } from "lucide-react";
import { PlayerAvatar } from "@/components/league/player-avatar";
import { projectionMovesQuery } from "@/lib/engine-queries";
import { HomeTile } from "@/components/league/home/home-tile";
import type { MovePlayer } from "@/lib/projection-moves";

const f1 = (n: number) => (Math.round(n * 10) / 10).toFixed(1);

/** "+3.2" with an arrow, coloured up/down; MNF / BYE / NEW chips otherwise. */
export function MoveChip({ p, size = "md" }: { p: Pick<MovePlayer, "before" | "after" | "pending" | "bye">; size?: "sm" | "md" }) {
  const text = size === "sm" ? "text-[10px]" : "text-[11px]";
  if (p.pending) return <span className={`rounded-full bg-surface-2 px-1.5 py-0.5 font-semibold uppercase tracking-wide text-muted-foreground ${text}`}>MNF</span>;
  if (p.bye) return <span className={`rounded-full bg-surface-2 px-1.5 py-0.5 font-semibold uppercase tracking-wide text-muted-foreground ${text}`}>Bye</span>;
  if (p.before === null) return <span className={`rounded-full bg-surface-2 px-1.5 py-0.5 font-semibold uppercase tracking-wide text-muted-foreground ${text}`}>New</span>;
  const move = Math.round((p.after - p.before) * 10) / 10;
  if (Math.abs(move) < 0.1) return <span className={`tabular-nums font-semibold text-muted-foreground ${text}`}>0.0</span>;
  const up = move > 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-bold tabular-nums ${text} ${up ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive"}`}>
      <Icon className={size === "sm" ? "h-2.5 w-2.5" : "h-3 w-3"} />
      {up ? "+" : "−"}{f1(Math.abs(move))}
    </span>
  );
}

function MoveRowView({ p, open, onToggle, week }: { p: MovePlayer; open: boolean; onToggle: () => void; week: number }) {
  const injury = p.injury.trim().toUpperCase();
  return (
    <li className="border-b border-border last:border-b-0">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-2.5 px-3 py-1.5 text-left">
        <PlayerAvatar headshot={p.headshot} name={p.name} position={p.position} proTeam={p.team} size={34} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-[13px] font-semibold text-foreground">{p.name}</span>
            {injury && injury !== "ACTIVE" && <span className="shrink-0 rounded bg-destructive/15 px-1 text-[9px] font-bold text-destructive">{injury === "O" ? "OUT" : injury.slice(0, 4)}</span>}
          </span>
          <span className="block truncate text-[11px] text-muted-foreground">
            {p.position} · {p.team || "FA"}{p.opponent && !p.bye ? ` · vs ${p.opponent}` : ""}
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-0.5">
          <span className="text-[15px] font-bold leading-none tabular-nums text-foreground">{f1(p.pending && p.before !== null ? p.before : p.after)}</span>
          <MoveChip p={p} size="sm" />
        </span>
      </button>
      {open && (
        <div className="px-3 pb-2.5 pl-[58px]">
          {p.before !== null && !p.pending && (
            <p className="text-[11px] font-semibold tabular-nums text-muted-foreground">Week {week}: {f1(p.before)} → {f1(p.after)}</p>
          )}
          <ul className="mt-0.5 space-y-1">
            {p.why.map((line) => (
              <li key={line} className="text-[12px] leading-snug text-foreground">{line}</li>
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}

/** The full list: headshot rows, tap one for the why, or open them all. */
export function ProjectionMovesList({ leagueId, teamId = null }: { leagueId: string | null; teamId?: string | null }) {
  const q = useQuery(projectionMovesQuery(leagueId, teamId));
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());
  const [all, setAll] = useState(false);
  const data = q.data;
  if (!data) return q.isError ? <p className="panel px-4 py-6 text-center text-sm text-muted-foreground">Couldn't load projection moves. Pull to try again.</p> : <div className="panel h-64 animate-pulse" />;
  if (!data.ready) {
    return (
      <div className="panel px-5 py-7 text-center">
        <p className="text-sm font-semibold">Week {data.week} projection moves land Monday at 12 AM</p>
        <p className="mt-1 text-[12px] text-muted-foreground">
          {data.waitingFor === "monday"
            ? "Each player's number is saved before this week's games. After Sunday's games it's rebuilt and you'll see who moved and why. Monday night players update at the Tuesday rollover."
            : "Each player's number for next week is saved before this week's first kickoff, then compared after Sunday's games."}
        </p>
      </div>
    );
  }
  const players = data.players ?? [];
  const moved = players.filter((p) => p.before !== null && !p.pending && !p.bye);
  const up = moved.filter((p) => p.after - (p.before ?? 0) >= 0.1).length;
  const down = moved.filter((p) => (p.before ?? 0) - p.after >= 0.1).length;
  const pendingCount = players.filter((p) => p.pending).length;
  const net = data.net ?? 0;
  const updated = data.afterAt ? new Date(data.afterAt).toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" }) : "";
  const toggle = (id: string) => setOpenIds((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <div>
      <div className="panel mb-2 flex items-center gap-3 px-3 py-2.5">
        <div className="min-w-0 flex-1">
          <p className={`font-display text-2xl leading-none tabular-nums ${net > 0 ? "text-success" : net < 0 ? "text-destructive" : "text-foreground"}`}>
            {net > 0 ? "+" : net < 0 ? "−" : ""}{f1(Math.abs(net))}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Across your roster for Week {data.week} · {up} up, {down} down{pendingCount ? ` · ${pendingCount} MNF` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={() => { setAll((v) => !v); setOpenIds(new Set()); }}
          className="shrink-0 rounded-full border border-border px-3 py-1 text-[11px] font-semibold text-foreground"
        >
          {all ? "Hide reasons" : "Show reasons"}
        </button>
      </div>
      <ul className="panel overflow-hidden">
        {players.map((p) => (
          <MoveRowView key={p.id} p={p} week={data.week} open={all || openIds.has(p.id)} onToggle={() => toggle(p.id)} />
        ))}
      </ul>
      <p className="mt-2 px-1 text-[10px] leading-snug text-muted-foreground">
        Compared with each player's Week {data.week} projection before this week's games, under your league's scoring.
        {updated ? ` Updated ${updated}.` : ""}
        {!data.final ? " Monday night players update at the Tuesday rollover." : ""}
      </p>
    </div>
  );
}

/** League home: the biggest movers, while next week hasn't kicked off. */
export function ProjectionMovesHomeCard({ leagueId }: { leagueId: string | null }) {
  const q = useQuery(projectionMovesQuery(leagueId));
  const d = q.data;
  if (!d?.ready || !d.fresh || !d.players?.length) return null;
  const top = d.players.filter((p) => p.before !== null && !p.pending && !p.bye).slice(0, 4);
  if (!top.length) return null;
  const net = d.net ?? 0;
  return (
    <Link to="/" search={{ moves: 1 }} className="panel mb-3 block px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Week {d.week} projection moves</p>
        <span className="flex items-center gap-1 text-[11px] font-semibold tabular-nums text-foreground">
          <span className={net > 0 ? "text-success" : net < 0 ? "text-destructive" : ""}>{net > 0 ? "+" : net < 0 ? "−" : ""}{f1(Math.abs(net))}</span>
          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
        </span>
      </div>
      <div className="mt-2 grid grid-cols-4 gap-1.5">
        {top.map((p) => (
          <div key={p.id} className="flex min-w-0 flex-col items-center gap-1">
            <PlayerAvatar headshot={p.headshot} name={p.name} position={p.position} proTeam={p.team} size={40} />
            <span className="w-full truncate text-center text-[11px] font-semibold text-foreground">{p.name.split(" ").slice(-1)[0]}</span>
            <MoveChip p={p} size="sm" />
          </div>
        ))}
      </div>
    </Link>
  );
}

/** Home tile: the net change and the biggest mover. */
export function ProjectionMovesTile({ leagueId }: { leagueId: string | null }) {
  const q = useQuery(projectionMovesQuery(leagueId));
  const d = q.data;
  if (!d?.ready || !d.fresh || !d.players?.length) return null;
  const top = d.players.filter((p) => p.before !== null && !p.pending && !p.bye)[0];
  if (!top) return null;
  const net = d.net ?? 0;
  const move = (top.after ?? 0) - (top.before ?? 0);
  return (
    <HomeTile
      to="/"
      search={{ moves: 1 }}
      label="Projection moves"
      value={`${net > 0 ? "+" : net < 0 ? "−" : ""}${f1(Math.abs(net))}`}
      tone={net > 0 ? "text-success" : net < 0 ? "text-destructive" : ""}
      sub={`${top.name.split(" ").slice(-1)[0]} ${move >= 0 ? "up" : "down"} ${f1(Math.abs(move))}`}
    />
  );
}

/** Full-height sheet over the league home (?moves=1). */
export function ProjectionMovesSheet({ leagueId, open, onClose }: { leagueId: string | null; open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <SheetContent side="bottom" className="flex h-[92dvh] flex-col rounded-t-2xl px-3 pb-[calc(var(--safe-bottom)+0.75rem)]">
        <SheetHeader className="px-1 text-left">
          <SheetTitle>Projection moves</SheetTitle>
          <SheetDescription className="text-[12px]">How your players' projections for next week moved after this week's games.</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" data-no-pull>
          {open && <ProjectionMovesList leagueId={leagueId} />}
        </div>
      </SheetContent>
    </Sheet>
  );
}
