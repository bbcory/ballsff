/**
 * One add-player flow for every screen (Players, player card, weekly rankings, watchlist…).
 *
 *  - Room on the roster: adds right away, marks him taken in the cached player list, and
 *    refreshes everything else in the background (waiting on every refetch was the slow part).
 *  - Roster full: opens your roster in a sheet. Pick who to drop, confirm, or Cancel.
 *    When the roster is already known to be full it opens without a trip to the server.
 *  - Football: the sheet is "Make room" — each player can be dropped, moved to IR or
 *    stashed on the taxi squad, and the new player can go to the roster or straight to
 *    taxi, all in one go (lib/roster-bundle.ts). In leagues with an open taxi squad the
 *    sheet also opens for a taxi-eligible player, so a rookie can go straight to taxi.
 */
import { useEffect, useRef, useSyncExternalStore, useState } from "react";
import { speedOn } from "@/lib/speed-switches";
import { timeSave } from "@/lib/speed-marks";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowRight, Loader2, UserMinus, UserPlus } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { InjuryTag } from "@/components/league/injury-tag";
import { getDropChoices, rosterAddDrop, runRosterMoves } from "@/lib/engine.functions";
import { emptyMoves, type BundleMoves } from "@/lib/roster-bundle";
import { AddDestination, PlanStatus, planFor, RosterMoveEditor, rosterMovesQuery, targetTaxiEligible, taxiOpen } from "@/components/league/roster-moves";
import { invalidateRosterMove } from "@/lib/engine-queries";
import { haptic } from "@/lib/haptics";
import { logAction } from "@/lib/activity";

export interface AddTarget { id: string; name: string; position?: string; team?: string; headshot?: string | null }
interface Pending { leagueId: string; teamId: string; player: AddTarget; onDone?: (() => void) | undefined }

let pending: Pending | null = null;
const subs = new Set<() => void>();
const set = (p: Pending | null) => { pending = p; subs.forEach((f) => f()); };
const usePending = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => pending, () => null);

export const dropChoicesQuery = (leagueId: string | null, teamId: string | null) => ({
  queryKey: ["engine", "drop-choices", leagueId, teamId] as const,
  queryFn: () => getDropChoices({ data: { leagueId: leagueId!, teamId: teamId! } }),
  enabled: Boolean(leagueId && teamId),
  staleTime: 30_000,
});

/** Mark players taken / free in every cached player list right away, then refresh for real in the background. */
function afterMove(qc: QueryClient, leagueId: string, teamId: string, addId: string | null, dropId: string | null) {
  qc.setQueriesData({ queryKey: ["engine", "pool", leagueId] }, (old: unknown) => {
    const o = old as { players?: { id: string; ownedByTeamId?: string | null }[] } | undefined;
    if (!o?.players) return old;
    return { ...o, players: o.players.map((p) => (p.id === addId ? { ...p, ownedByTeamId: teamId } : p.id === dropId ? { ...p, ownedByTeamId: null } : p)) };
  });
  void qc.invalidateQueries({ queryKey: ["engine", "drop-choices", leagueId] });
  void invalidateRosterMove(qc, leagueId);
}

/**
 * Quick saves: show the player as yours in the player list the moment Add is tapped. Returns the
 * undo for when the server says no (roster full, on waivers, someone got there first).
 */
function showAsMine(qc: QueryClient, leagueId: string, teamId: string, addId: string): () => void {
  type Row = { id: string; ownedByTeamId?: string | null };
  let was: string | null | undefined;
  const put = (owner: string | null | undefined) => qc.setQueriesData({ queryKey: ["engine", "pool", leagueId] }, (old: unknown) => {
    const o = old as { players?: Row[] } | undefined;
    if (!o?.players) return old;
    return { ...o, players: o.players.map((p) => { if (p.id !== addId) return p; if (owner === teamId) was = p.ownedByTeamId; return { ...p, ownedByTeamId: owner }; }) };
  });
  put(teamId);
  return () => { put(was ?? null); };
}

const isFull = (m: string) => /roster (is )?full/i.test(m);

/** Leagues known to have no open taxi squad (or not football): skip the extra check on add. */
const noTaxi = new Set<string>();

export function useAddPlayer() {
  const qc = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  async function addPlayer(o: Pending) {
    const known = qc.getQueryData(dropChoicesQuery(o.leagueId, o.teamId).queryKey) as { limit: number; used: number } | undefined;
    if (known && known.limit > 0 && known.used >= known.limit) { haptic("light"); set(o); return; }
    setBusy(o.player.id);
    // Dynasty leagues with an open taxi squad: a young player gets the Make room sheet so he can go straight to taxi.
    if (!noTaxi.has(o.leagueId)) {
      try {
        const opts = await qc.fetchQuery(rosterMovesQuery(o.leagueId, o.teamId, o.player.id));
        if (!taxiOpen(opts.rules)) noTaxi.add(o.leagueId);
        else if (targetTaxiEligible(opts)) { haptic("light"); setBusy(null); set(o); return; }
      } catch {
        noTaxi.add(o.leagueId);
      }
    }
    const undo = speedOn("quickSaves") ? showAsMine(qc, o.leagueId, o.teamId, o.player.id) : null;
    try {
      await timeSave("Add player", rosterAddDrop({ data: { leagueId: o.leagueId, teamId: o.teamId, addPlayerId: o.player.id } }));
      haptic("success");
      toast.success(`${o.player.name} added to your team.`);
      logAction("Player added", { player: o.player.name });
      afterMove(qc, o.leagueId, o.teamId, o.player.id, null);
      o.onDone?.();
    } catch (e) {
      undo?.();
      const m = e instanceof Error ? e.message : "Could not add that player.";
      if (isFull(m)) set(o);
      else toast.error(undo ? `${m} ${o.player.name} was not added.` : m);
    } finally {
      setBusy(null);
    }
  }
  return { addPlayer, busyId: busy };
}

const SLOT_ORDER = ["QB", "RB", "WR", "TE", "FLEX", "WRRB", "RBWR", "WRTE", "SUPERFLEX", "OP", "K", "DEF", "BN", "IR"];
const slotRank = (s: string | null) => { const i = SLOT_ORDER.indexOf(s ?? "BN"); return i < 0 ? 50 : i; };

/** Mounted once (inside PlayerSheetProvider): football gets Make room, other sports the drop picker. */
export function DropToAddHost() {
  const p = usePending();
  const choices = useQuery(dropChoicesQuery(p?.leagueId ?? null, p?.teamId ?? null));
  // Football (or not known yet) gets Make room; daily sports keep the drop picker.
  if (p && (!choices.data || choices.data.sport === "nfl")) return <MakeRoomSheet key={`${p.leagueId}:${p.player.id}`} p={p} />;
  return <DropOnlySheet />;
}

/** Football: drop / IR / taxi any players and pick where the new one goes, then run it all at once. */
function MakeRoomSheet({ p }: { p: Pending }) {
  const qc = useQueryClient();
  const options = useQuery(rosterMovesQuery(p.leagueId, p.teamId, p.player.id));
  const [moves, setMoves] = useState<BundleMoves>(() => ({ ...emptyMoves(), add: { playerId: p.player.id, name: p.player.name, to: "roster", yearsExp: null } }));
  const [saving, setSaving] = useState(false);
  const seeded = useRef(false);
  // Fill in his experience once loaded; a taxi-eligible rookie defaults to the taxi squad when the roster is full.
  useEffect(() => {
    const o = options.data;
    if (!o || seeded.current) return;
    seeded.current = true;
    const full = o.players.filter((x) => x.spot !== "taxi").length >= o.rules.limit;
    setMoves((m) => (m.add ? { ...m, add: { ...m.add, yearsExp: o.target?.yearsExp ?? null, to: full && targetTaxiEligible(o) ? "taxi" : "roster" } } : m));
  }, [options.data]);
  const close = () => set(null);
  const plan = options.data ? planFor(options.data, moves) : null;

  async function confirm() {
    if (!plan?.ok) return;
    setSaving(true);
    try {
      await runRosterMoves({ data: { leagueId: p.leagueId, teamId: p.teamId, addPlayerId: p.player.id, addTo: moves.add?.to ?? "roster", drop: moves.drop, toIr: moves.toIr, toTaxi: moves.toTaxi } });
      haptic("success");
      toast.success(plan.steps.length > 1 ? "Moves done." : `${p.player.name} added.`, { description: plan.steps.join(" · ") });
      logAction("Player added", { player: p.player.name, moves: plan.steps.join(", ") });
      afterMove(qc, p.leagueId, p.teamId, p.player.id, moves.drop[0] ?? null);
      for (const id of moves.drop.slice(1)) afterMove(qc, p.leagueId, p.teamId, null, id);
      void qc.invalidateQueries({ queryKey: ["engine", "roster-moves", p.leagueId] });
      void qc.invalidateQueries({ queryKey: ["dynasty"] });
      p.onDone?.();
      close();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not make those moves.");
    } finally {
      setSaving(false);
    }
  }

  const count = moves.drop.length + moves.toIr.length + moves.toTaxi.length;
  return (
    <Sheet open onOpenChange={(o) => { if (!o && !saving) close(); }}>
      <SheetContent side="bottom" className="flex max-h-[90vh] flex-col rounded-t-2xl px-4 pb-[calc(var(--safe-bottom)+0.75rem)]">
        <SheetHeader className="px-0 text-left">
          <SheetTitle>Make room</SheetTitle>
          <SheetDescription>Drop, move to IR or stash on taxi — it all happens at once.</SheetDescription>
        </SheetHeader>
        <div className="space-y-2 rounded-xl border border-success/40 bg-success/10 px-3 py-2">
          <div className="flex items-center gap-3">
            <UserPlus className="h-4 w-4 shrink-0 text-success" />
            <span className="min-w-0 flex-1">
              <span className="block text-[10px] font-bold uppercase text-success">Adding</span>
              <span className="block truncate text-sm font-semibold">{p.player.name}<span className="font-normal text-muted-foreground">{p.player.position ? ` · ${p.player.position}` : ""}{p.player.team ? ` · ${p.player.team}` : ""}</span></span>
            </span>
          </div>
          {options.data && <AddDestination options={options.data} moves={moves} onChange={setMoves} />}
        </div>
        <div className="-mx-1 mt-1 min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 pb-2">
          {options.isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Loading your roster…</p>
          ) : options.isError || !options.data ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Couldn't load your roster. Close and try again.</p>
          ) : (
            <RosterMoveEditor options={options.data} moves={moves} onChange={setMoves} />
          )}
        </div>
        <div className="space-y-2 border-t border-border pt-2">
          {options.data && plan && <PlanStatus options={options.data} plan={plan} />}
          <div className="grid grid-cols-[1fr_2fr] gap-2">
            <Button variant="outline" onClick={close} disabled={saving}>Cancel</Button>
            <Button onClick={() => void confirm()} disabled={!plan?.ok || saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : !plan?.ok ? "Can't do that yet" : count === 0 ? `Add ${p.player.name.split(" ").slice(-1)[0]}` : `Make ${count + 1} moves`}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** Other sports: the "drop someone to add him" sheet. */
function DropOnlySheet() {
  const p = usePending();
  const qc = useQueryClient();
  const choices = useQuery(dropChoicesQuery(p?.leagueId ?? null, p?.teamId ?? null));
  const [pick, setPick] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const close = () => { set(null); setPick(null); };
  const players = [...(choices.data?.players ?? [])].sort((a, b) => slotRank(a.slot) - slotRank(b.slot) || (b.value ?? 0) - (a.value ?? 0));
  const starters = players.filter((x) => x.slot && x.slot !== "BN" && x.slot !== "IR");
  const rest = players.filter((x) => !x.slot || x.slot === "BN" || x.slot === "IR");
  const chosen = players.find((x) => x.id === pick) ?? null;

  async function confirm() {
    if (!p || !chosen) return;
    setSaving(true);
    try {
      await rosterAddDrop({ data: { leagueId: p.leagueId, teamId: p.teamId, addPlayerId: p.player.id, dropPlayerId: chosen.id } });
      haptic("success");
      toast.success(`Added ${p.player.name}, dropped ${chosen.name}.`);
      logAction("Player added", { player: p.player.name, dropped: chosen.name });
      afterMove(qc, p.leagueId, p.teamId, p.player.id, chosen.id);
      p.onDone?.();
      close();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not make that move.");
    } finally {
      setSaving(false);
    }
  }

  const row = (x: (typeof players)[number]) => {
    const on = pick === x.id;
    return (
      <button key={x.id} type="button" onClick={() => setPick(on ? null : x.id)}
        className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition-colors ${on ? "border-destructive/60 bg-destructive/10" : "border-border bg-surface-2/50"}`}>
        <span className="w-9 shrink-0 text-center text-[10px] font-bold uppercase text-muted-foreground">{x.slot ?? x.position}</span>
        <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full bg-surface-1">
          {x.headshot ? <img decoding="async" src={x.headshot} alt="" loading="lazy" className="h-full w-full object-cover" /> : <span className="grid h-full w-full place-items-center text-[9px] font-bold text-muted-foreground">{x.position}</span>}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5"><span className="truncate text-sm font-semibold">{x.name}</span><InjuryTag status={x.injury} /></span>
          <span className="block text-[11px] text-muted-foreground">{x.position}{x.team ? ` · ${x.team}` : ""}{x.value != null ? ` · ${x.value} ${x.valueLabel}` : ""}</span>
        </span>
        <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${on ? "bg-destructive text-destructive-foreground" : "bg-surface-1 text-muted-foreground"}`}><UserMinus className="h-4 w-4" /></span>
      </button>
    );
  };

  return (
    <Sheet open={Boolean(p)} onOpenChange={(o) => { if (!o && !saving) close(); }}>
      <SheetContent side="bottom" className="flex max-h-[88vh] flex-col rounded-t-2xl px-4 pb-[calc(var(--safe-bottom)+0.75rem)]">
        <SheetHeader className="px-0 text-left">
          <SheetTitle>Your roster is full</SheetTitle>
          <SheetDescription>Pick someone to drop to make room{choices.data ? ` (${choices.data.used}/${choices.data.limit} spots)` : ""}.</SheetDescription>
        </SheetHeader>
        {p && (
          <div className="flex items-center gap-3 rounded-xl border border-success/40 bg-success/10 px-3 py-2">
            <UserPlus className="h-4 w-4 shrink-0 text-success" />
            <span className="min-w-0 flex-1">
              <span className="block text-[10px] font-bold uppercase text-success">Adding</span>
              <span className="block truncate text-sm font-semibold">{p.player.name}<span className="font-normal text-muted-foreground">{p.player.position ? ` · ${p.player.position}` : ""}{p.player.team ? ` · ${p.player.team}` : ""}</span></span>
            </span>
          </div>
        )}
        <div className="-mx-1 mt-2 min-h-0 flex-1 space-y-1.5 overflow-y-auto overscroll-contain px-1 pb-2">
          {choices.isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Loading your roster…</p>
          ) : choices.isError ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Couldn't load your roster. Close and try again.</p>
          ) : (
            <>
              {starters.length > 0 && <p className="pt-1 text-[10px] font-bold uppercase text-muted-foreground">Starters</p>}
              {starters.map(row)}
              {rest.length > 0 && <p className="pt-2 text-[10px] font-bold uppercase text-muted-foreground">{starters.length ? "Bench" : "Roster"}</p>}
              {rest.map(row)}
            </>
          )}
        </div>
        <div className="grid grid-cols-[1fr_2fr] gap-2 border-t border-border pt-3">
          <Button variant="outline" onClick={close} disabled={saving}>Cancel</Button>
          <Button onClick={() => void confirm()} disabled={!chosen || saving} variant={chosen ? "destructive" : "default"}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : chosen ? <span className="flex min-w-0 items-center gap-1.5 truncate">Drop {chosen.name.split(" ").slice(-1)[0]} <ArrowRight className="h-3.5 w-3.5" /> add {p?.player.name.split(" ").slice(-1)[0]}</span> : "Pick a player to drop"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** Imperative opener for screens that already know the roster is full. */
export function openDropToAdd(p: Pending) { set(p); }
