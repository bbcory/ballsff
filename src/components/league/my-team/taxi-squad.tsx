/**
 * Dynasty taxi squad on My Team (football): the section under the bench, the button in the action row, and the
 * sheet with a Taxi Grade for every stashed player (lib/taxi-grade.ts). Works for any team you're looking at;
 * the moves (promote, stash, swap) only show on a team you manage.
 */
import { useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeftRight, ArrowUp, ChevronRight, Crown } from "lucide-react";
import { toast } from "sonner";

import { PlayerAvatar } from "@/components/league/player-avatar";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { taxiBoardQuery } from "@/lib/dynasty-queries";
import { swapTaxiSpot, toggleTaxiSpot } from "@/lib/dynasty.functions";
import { invalidateRosterMove } from "@/lib/engine-queries";
import { TAXI_WEIGHTS, type TaxiGrade, type TaxiVerdict } from "@/lib/taxi-grade";

type Board = NonNullable<ReturnType<typeof useTaxiBoard>["data"]>;
type BoardPlayer = Board["taxi"][number];

/** The graded taxi board for one team. Off (no request) outside football dynasty leagues. */
export function useTaxiBoard(leagueId: string | null, teamId: string | null, enabled: boolean) {
  return useQuery(taxiBoardQuery(leagueId, teamId, enabled));
}

/** Promote, stash and swap, with the toasts and refreshes. */
export function useTaxiMoves(leagueId: string | null, teamId: string | null) {
  const qc = useQueryClient();
  const toggle = useServerFn(toggleTaxiSpot);
  const swapFn = useServerFn(swapTaxiSpot);
  const [busy, setBusy] = useState(false);
  const run = async (work: () => Promise<unknown>, done: string) => {
    if (!leagueId || !teamId || busy) return false;
    setBusy(true);
    try {
      await work();
      toast.success(done);
      await invalidateRosterMove(qc, leagueId);
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That move didn't go through. Try again.");
      return false;
    } finally {
      setBusy(false);
    }
  };
  return {
    busy,
    stash: (playerId: string, name: string) => run(() => toggle({ data: { leagueId: leagueId!, teamId: teamId!, playerId, on: true } }), `${name} is on your taxi squad.`),
    promote: (playerId: string, name: string) => run(() => toggle({ data: { leagueId: leagueId!, teamId: teamId!, playerId, on: false } }), `${name} is back on your active roster.`),
    swap: (promoteId: string, upName: string, stashId: string, downName: string) =>
      run(() => swapFn({ data: { leagueId: leagueId!, teamId: teamId!, promoteId, stashId } }), `${upName} promoted, ${downName} to the taxi squad.`),
  };
}

const NEUTRAL = "border-border bg-surface-2 text-foreground";
const TONE: Record<string, string> = { A: "border-success/50 bg-success/15 text-success", B: "border-primary/50 bg-primary/15 text-primary", C: NEUTRAL, D: "border-destructive/40 bg-destructive/10 text-destructive", F: "border-destructive/40 bg-destructive/10 text-destructive" };
const VERDICT: Record<TaxiVerdict, { label: string; tone: string }> = {
  stash: { label: "Keep stashed", tone: "text-muted-foreground" },
  promote: { label: "Promote", tone: "text-success" },
  clock: { label: "Last taxi year", tone: "text-primary" },
  cut: { label: "Cut candidate", tone: "text-destructive" },
};

export function TaxiGradeBadge({ grade, size = "md" }: { grade: TaxiGrade; size?: "sm" | "md" }) {
  return (
    <span
      aria-label={`Taxi grade ${grade.letter}`}
      className={`flex shrink-0 items-center justify-center rounded-lg border font-display leading-none ${size === "sm" ? "h-7 w-8 text-sm" : "h-9 w-10 text-lg"} ${TONE[grade.letter.charAt(0)] ?? NEUTRAL}`}
    >
      {grade.letter}
    </span>
  );
}

/** Small button for the My Team action row: the crown and how full the squad is. */
export function TaxiButton({ board, onOpen }: { board: Board | undefined; onOpen: () => void }) {
  if (!board?.enabled) return null;
  return (
    <Button variant="outline" size="sm" className="h-8 shrink-0 gap-1 border-dynasty/40 px-2 text-xs" onClick={onOpen} aria-label="Taxi squad">
      <Crown className="h-3.5 w-3.5 text-dynasty" fill="currentColor" />
      Taxi <span className="num text-muted-foreground">{board.taxi.length}/{board.size}</span>
    </Button>
  );
}

/** The taxi squad as a section of the team, right under the bench and IR. */
export function TaxiSquadSection({ board, onOpen, weekLive }: { board: Board | undefined; onOpen: () => void; /** Each taxi player's numbers for the week on screen (from the team's week); the board's own are this week's. */ weekLive?: Record<string, NonNullable<WeekLive>> | undefined }) {
  if (!board?.enabled) return null;
  return (
    <section className="overflow-hidden rounded-2xl border border-dynasty/30 bg-card">
      <button type="button" onClick={onOpen} className="flex h-10 w-full items-center gap-2 border-b border-border px-3 text-left active:bg-surface-2">
        <Crown className="h-3.5 w-3.5 text-dynasty" fill="currentColor" />
        <h2 className="flex-1 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Taxi squad · {board.taxi.length}/{board.size}</h2>
        <span className="flex items-center text-[11px] font-semibold text-dynasty">{board.mine ? "Grades and moves" : "Grades"}<ChevronRight className="h-3.5 w-3.5" /></span>
      </button>
      {board.taxi.length === 0 ? (
        <p className="px-3 py-2.5 text-[11px] text-muted-foreground">
          {board.mine
            ? `Empty. Stash ${board.maxYears === 1 ? "rookies" : `players in their first ${board.maxYears} seasons`} here so they don't take a bench spot. Tap a player in your lineup, then "Send to taxi squad".`
            : "Nobody stashed."}
        </p>
      ) : (
        <ul className="divide-y divide-border/60">
          {board.taxi.map((p) => (
            <li key={p.playerId}>
              <button type="button" onClick={onOpen} className="grid w-full grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-2.5 px-3 py-2 text-left active:bg-surface-2">
                <PlayerAvatar playerId={p.playerId} headshot={p.headshot} name={p.name} position={p.position} proTeam={p.nflTeam} size={32} />
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-semibold">{p.name}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">
                    {p.position} · {p.nflTeam || "FA"} · <span className={VERDICT[p.grade.verdict].tone}>{VERDICT[p.grade.verdict].label}</span>
                  </span>
                  <WeekLine live={weekLive?.[p.playerId] ?? p.live} />
                </span>
                <span className="flex items-center gap-2">
                  <WeekPoints live={weekLive?.[p.playerId] ?? p.live} />
                  <TaxiGradeBadge grade={p.grade} size="sm" />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Bar({ label, value, weight }: { label: string; value: number; weight: number }) {
  return (
    <div className="grid grid-cols-[5.5rem_minmax(0,1fr)_2rem] items-center gap-2 text-[11px]">
      <span className="text-muted-foreground">{label} <span className="opacity-70">{Math.round(weight * 100)}%</span></span>
      <span className="h-1.5 overflow-hidden rounded-full bg-surface-2"><span className="block h-full rounded-full bg-dynasty" style={{ width: `${Math.max(3, value)}%` }} /></span>
      <span className="num text-right font-semibold">{value}</span>
    </div>
  );
}

function PlayerCard({ p, children, open, onToggle }: { p: BoardPlayer; children?: ReactNode; open: boolean; onToggle: () => void }) {
  const years = p.yearsExp === null ? "" : p.yearsExp === 0 ? "Rookie" : `Year ${p.yearsExp + 1}`;
  return (
    <li className="border-t border-border first:border-t-0">
      <button type="button" onClick={onToggle} className="grid w-full grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-2.5 px-3 py-2.5 text-left active:bg-surface-2" aria-expanded={open}>
        <PlayerAvatar playerId={p.playerId} headshot={p.headshot} name={p.name} position={p.position} proTeam={p.nflTeam} size={36} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{p.name}</span>
          <span className="block truncate text-[11px] text-muted-foreground">{[p.position, p.nflTeam || "FA", years, p.age ? `age ${p.age}` : ""].filter(Boolean).join(" · ")}</span>
          <WeekLine live={p.live} />
          <span className={`block text-[11px] font-semibold leading-4 ${VERDICT[p.grade.verdict].tone}`}>{p.grade.note}</span>
        </span>
        <span className="flex items-center gap-2">
          <WeekPoints live={p.live} />
          <TaxiGradeBadge grade={p.grade} />
        </span>
      </button>
      {open && (
        <div className="space-y-1.5 px-3 pb-3">
          <Bar label="Upside" value={p.grade.upside} weight={TAXI_WEIGHTS.upside} />
          <Bar label="Runway" value={p.grade.runway} weight={TAXI_WEIGHTS.runway} />
          <Bar label="Free to hold" value={p.grade.free} weight={TAXI_WEIGHTS.free} />
          <p className="pt-0.5 text-[11px] leading-4 text-muted-foreground">
            {p.grade.pickLike ? `Trade market: about ${p.grade.pickLike}. ` : "The trade market has no value for him yet. "}
            {p.grade.seasonsLeft === 0 ? "This is the last season he can sit on a taxi squad." : `He can sit here ${p.grade.seasonsLeft} more season${p.grade.seasonsLeft === 1 ? "" : "s"} after this one.`}
          </p>
        </div>
      )}
      {children ? <div className="px-3 pb-3">{children}</div> : null}
    </li>
  );
}

/** The whole taxi squad, graded, with the moves when it's your team. */
export function TaxiSheet({
  open,
  onOpenChange,
  board,
  teamName,
  leagueId,
  teamId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  board: Board | undefined;
  teamName: string;
  leagueId: string | null;
  teamId: string | null;
}) {
  const moves = useTaxiMoves(leagueId, teamId);
  const [detail, setDetail] = useState<string | null>(null);
  // Swap: which taxi player comes up, picked first; then who goes down in his place.
  const [swapFor, setSwapFor] = useState<string | null>(null);
  const [how, setHow] = useState(false);
  if (!board?.enabled) return null;
  const mine = board.mine;
  const full = board.taxi.length >= board.size;
  const up = board.taxi.find((t) => t.playerId === swapFor) ?? null;

  return (
    <Sheet open={open} onOpenChange={(o) => { if (!o) { setSwapFor(null); setDetail(null); } onOpenChange(o); }}>
      <SheetContent side="bottom" className="max-h-[88vh] overflow-y-auto rounded-t-3xl border-border bg-card px-0 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" />
        <SheetHeader className="pl-4 pr-12 text-left">
          <SheetTitle className="flex items-center gap-2 text-base"><Crown className="h-4 w-4 text-dynasty" fill="currentColor" />Taxi squad · {board.taxi.length}/{board.size}</SheetTitle>
          <SheetDescription className="text-xs">
            {mine ? "Your stashed players, graded as stashes." : `${teamName}'s stashed players.`} {board.maxYears === 1 ? "Rookies only." : `Players in their first ${board.maxYears} seasons.`}
          </SheetDescription>
        </SheetHeader>

        {mine && board.closed ? <p className="mx-4 mt-3 rounded-xl bg-surface-2 px-3 py-2 text-[11px] text-muted-foreground">{board.closed}</p> : null}
        {mine && board.movesNote ? <p className="mx-4 mt-3 rounded-xl border border-dynasty/40 bg-dynasty/10 px-3 py-2 text-[11px] font-semibold text-foreground">{board.movesNote}</p> : null}

        <div className="mt-3 px-4">
          {board.taxi.length === 0 ? (
            <p className="rounded-xl bg-surface-2 px-3 py-3 text-xs text-muted-foreground">{mine ? "Nobody stashed yet. Pick someone below." : "Nobody stashed."}</p>
          ) : (
            <ul className="overflow-hidden rounded-xl border border-border">
              {board.taxi.map((p) => (
                <PlayerCard key={p.playerId} p={p} open={detail === p.playerId} onToggle={() => setDetail(detail === p.playerId ? null : p.playerId)}>
                  {mine ? (
                    <div className="grid grid-cols-2 gap-2">
                      <Button size="sm" variant="outline" className="h-9 text-xs" disabled={moves.busy || board.outOfMoves} onClick={() => void moves.promote(p.playerId, p.name)}><ArrowUp className="mr-1 h-3.5 w-3.5" />Promote</Button>
                      <Button size="sm" variant={swapFor === p.playerId ? "default" : "outline"} className="h-9 text-xs" disabled={moves.busy || Boolean(board.closed) || board.candidates.length === 0} onClick={() => setSwapFor(swapFor === p.playerId ? null : p.playerId)}>
                        <ArrowLeftRight className="mr-1 h-3.5 w-3.5" />{swapFor === p.playerId ? "Cancel swap" : "Swap"}
                      </Button>
                    </div>
                  ) : null}
                </PlayerCard>
              ))}
            </ul>
          )}
        </div>

        {mine && !board.closed && board.candidates.length > 0 && (
          <div className="mt-4 px-4">
            <h3 className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
              {up ? `Who goes down for ${up.name}?` : full ? "Could be stashed (squad is full: use Swap)" : "Could be stashed"}
            </h3>
            <ul className="overflow-hidden rounded-xl border border-border">
              {board.candidates.map((p) => (
                <PlayerCard key={p.playerId} p={p} open={detail === p.playerId} onToggle={() => setDetail(detail === p.playerId ? null : p.playerId)}>
                  {(board.cantReturn ?? []).includes(p.playerId) ? (
                    <p className="rounded-lg bg-surface-2 px-3 py-2 text-[11px] text-muted-foreground">He already came off your taxi squad. In this league he can't go back on it.</p>
                  ) : up ? (
                    <Button size="sm" className="h-9 w-full text-xs" disabled={moves.busy} onClick={async () => { if (await moves.swap(up.playerId, up.name, p.playerId, p.name)) setSwapFor(null); }}>
                      <ArrowLeftRight className="mr-1 h-3.5 w-3.5" />Swap: {p.name} down, {up.name} up
                    </Button>
                  ) : !full ? (
                    <Button size="sm" variant="outline" className="h-9 w-full text-xs" disabled={moves.busy} onClick={() => void moves.stash(p.playerId, p.name)}>Stash on taxi squad</Button>
                  ) : null}
                </PlayerCard>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-4 px-4">
          <button type="button" onClick={() => setHow(!how)} className="flex w-full items-center justify-between rounded-xl bg-surface-2 px-3 py-2.5 text-left text-xs font-semibold" aria-expanded={how}>
            How the Taxi Grade works <ChevronRight className={`h-4 w-4 transition-transform ${how ? "rotate-90" : ""}`} />
          </button>
          {how && (
            <div className="space-y-1.5 px-1 pt-2 text-[11px] leading-4 text-muted-foreground">
              <p>It grades how good a stash he is, which is not the same as how good a player he is. A taxi spot is a free roster spot for someone who can't help you yet.</p>
              <p><span className="font-semibold text-foreground">Upside ({Math.round(TAXI_WEIGHTS.upside * 100)}%).</span> His dynasty trade value, measured against rookie picks. A mid first-round pick's worth is a 100.</p>
              <p><span className="font-semibold text-foreground">Runway ({Math.round(TAXI_WEIGHTS.runway * 100)}%).</span> How much time the spot buys: taxi seasons he has left, how long his position takes to develop (QB and TE longest, RB shortest) and how young he is.</p>
              <p><span className="font-semibold text-foreground">Free to hold ({Math.round(TAXI_WEIGHTS.free * 100)}%).</span> How little he'd help your lineup today. If he'd start for you, he scores 0 here and gets a Promote tag: a starter is a waste of a taxi spot.</p>
              <p>Tap a player to see his three numbers.</p>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}


type WeekLive = BoardPlayer["live"];

/** This week's game for a taxi player: score / clock / kickoff, then his stat line. */
function WeekLine({ live }: { live: WeekLive }) {
  if (!live || !live.gameLabel) return null;
  const on = live.gameStatus === "in";
  const played = on || live.gameStatus === "post";
  return (
    <span className={`block truncate text-[11px] leading-4 ${on ? "text-success" : "text-muted-foreground"}`}>
      {live.gameLabel}{played && live.statLine ? <span className="text-foreground/80"> · {live.statLine}</span> : null}
    </span>
  );
}

/** His points this week (or projection before his game). Taxi points never count for your team. */
function WeekPoints({ live }: { live: WeekLive }) {
  if (!live || live.gameStatus === "bye") return null;
  const played = live.gameStatus === "in" || live.gameStatus === "post";
  return (
    <span className="text-right">
      <span className={`block font-display text-[15px] leading-none tabular-nums ${live.gameStatus === "in" ? "text-success" : played ? "" : "text-muted-foreground"}`}>{(played ? live.points : live.projected).toFixed(1)}</span>
      <span className="block text-[8px] font-bold uppercase tracking-wide text-muted-foreground">{live.gameStatus === "post" ? "Final" : live.gameStatus === "in" ? "Live" : "Proj"}</span>
    </span>
  );
}
