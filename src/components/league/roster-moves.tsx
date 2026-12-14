/**
 * Bundled roster moves (football): pick what happens to each player — Drop, IR or Taxi —
 * and where the new player goes (roster or taxi squad), then run it all at once.
 * The phone checks the plan with the same rules the server uses (lib/roster-bundle.ts),
 * so the button explains what's wrong before anything is sent.
 */
import { Lock } from "lucide-react";

import { InjuryTag } from "@/components/league/injury-tag";
import { getRosterMoveOptions } from "@/lib/engine.functions";
import { actionOf, planBundle, setAction, taxiEligibleYears, type BundleMoves, type BundlePlan, type BundlePlayer, type BundleRules } from "@/lib/roster-bundle";

export const rosterMovesQuery = (leagueId: string | null, teamId: string | null, addPlayerId: string | null) => ({
  queryKey: ["engine", "roster-moves", leagueId, teamId, addPlayerId] as const,
  queryFn: () => getRosterMoveOptions({ data: { leagueId: leagueId!, teamId: teamId!, addPlayerId } }),
  enabled: Boolean(leagueId && teamId),
  staleTime: 20_000,
  retry: 1,
});

export type MoveOptions = Awaited<ReturnType<typeof getRosterMoveOptions>>;
type Row = MoveOptions["players"][number];

export const taxiOpen = (rules: BundleRules) => rules.taxi.enabled && !rules.taxi.closedReason;

/** Can the player being added go straight to the taxi squad? */
export function targetTaxiEligible(o: MoveOptions | undefined) {
  return Boolean(o?.target && taxiOpen(o.rules) && taxiEligibleYears(o.target.yearsExp, o.rules.taxi.maxYears));
}

/** Plan the moves against the loaded roster. `ignoreLocks` for waiver claims (they run after games). */
export function planFor(o: MoveOptions, moves: BundleMoves, ignoreLocks = false): BundlePlan {
  const roster: BundlePlayer[] = o.players.map((p) => ({ ...p, locked: ignoreLocks ? false : p.locked }));
  return planBundle(roster, o.rules, moves);
}

const SLOT_ORDER = ["QB", "RB", "WR", "TE", "FLEX", "WRRB", "RBWR", "WRTE", "SUPERFLEX", "OP", "K", "DEF"];

export function RosterMoveEditor({
  options,
  moves,
  onChange,
  ignoreLocks = false,
}: {
  options: MoveOptions;
  moves: BundleMoves;
  onChange: (m: BundleMoves) => void;
  ignoreLocks?: boolean;
}) {
  const { rules } = options;
  const canTaxi = taxiOpen(rules);
  const groups: { title: string; rows: Row[] }[] = [
    { title: "Starters", rows: options.players.filter((p) => p.spot === "start").sort((a, b) => SLOT_ORDER.indexOf(a.slot ?? "") - SLOT_ORDER.indexOf(b.slot ?? "")) },
    { title: "Bench", rows: options.players.filter((p) => p.spot === "bench").sort((a, b) => (b.value ?? 0) - (a.value ?? 0)) },
    { title: "IR", rows: options.players.filter((p) => p.spot === "ir") },
    { title: "Taxi squad", rows: options.players.filter((p) => p.spot === "taxi") },
  ].filter((g) => g.rows.length > 0);

  const chip = (p: Row, action: "drop" | "ir" | "taxi", label: string) => {
    const on = actionOf(moves, p.id) === action;
    const tone = action === "drop" ? (on ? "border-destructive bg-destructive text-destructive-foreground" : "border-destructive/40 text-destructive") : action === "ir" ? (on ? "border-warning bg-warning text-warning-foreground" : "border-warning/50 text-warning") : on ? "border-dynasty bg-dynasty text-background" : "border-dynasty/50 text-dynasty";
    return (
      <button key={action} type="button" aria-pressed={on} onClick={() => onChange(setAction(moves, p.id, action))}
        className={`h-8 min-w-[2.75rem] rounded-full border px-2.5 text-[11px] font-bold uppercase transition-colors ${tone}`}>
        {label}
      </button>
    );
  };

  const row = (p: Row) => {
    const locked = !ignoreLocks && p.locked;
    const showIr = rules.irSlots > 0 && p.spot !== "ir" && p.spot !== "taxi" && p.irEligible;
    const showTaxi = canTaxi && p.spot !== "taxi" && taxiEligibleYears(p.yearsExp, rules.taxi.maxYears) && !(locked && p.spot === "start");
    const action = actionOf(moves, p.id);
    return (
      <li key={p.id} className={`flex items-center gap-2.5 rounded-xl border px-2.5 py-2 ${action === "keep" ? "border-border bg-surface-2/50" : action === "drop" ? "border-destructive/50 bg-destructive/10" : action === "ir" ? "border-warning/50 bg-warning/10" : "border-dynasty/50 bg-dynasty/10"}`}>
        <span className="w-9 shrink-0 text-center text-[10px] font-bold uppercase text-muted-foreground">{p.slot === "TAXI" ? "TAXI" : p.slot ?? p.position}</span>
        <span className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full bg-surface-1">
          {p.headshot ? <img decoding="async" src={p.headshot} alt="" loading="lazy" className="h-full w-full object-cover" /> : <span className="grid h-full w-full place-items-center text-[9px] font-bold text-muted-foreground">{p.position}</span>}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5"><span className="truncate text-sm font-semibold">{p.name}</span><InjuryTag status={p.injury} />{locked && <Lock className="h-3 w-3 shrink-0 text-muted-foreground" aria-label="Game started" />}</span>
          <span className="block text-[11px] text-muted-foreground">{p.position}{p.nflTeam ? ` · ${p.nflTeam}` : ""}{p.value != null ? ` · ${p.value} season proj` : ""}</span>
        </span>
        <span className="flex shrink-0 gap-1">
          {showIr && !locked && chip(p, "ir", "IR")}
          {showTaxi && chip(p, "taxi", "Taxi")}
          {chip(p, "drop", "Drop")}
        </span>
      </li>
    );
  };

  return (
    <div className="space-y-1.5">
      {groups.map((g) => (
        <div key={g.title} className="space-y-1.5">
          <p className="pt-1.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{g.title}</p>
          <ul className="space-y-1.5">{g.rows.map(row)}</ul>
        </div>
      ))}
    </div>
  );
}

/** "Adding X → Roster | Taxi" picker for the new player. */
export function AddDestination({ options, moves, onChange }: { options: MoveOptions; moves: BundleMoves; onChange: (m: BundleMoves) => void }) {
  if (!moves.add) return null;
  const eligible = targetTaxiEligible(options);
  const to = moves.add.to;
  const set = (t: "roster" | "taxi") => onChange({ ...moves, add: moves.add ? { ...moves.add, to: t } : null });
  return (
    <div className="flex items-center gap-2">
      <span className="text-[11px] font-semibold text-muted-foreground">Goes to</span>
      <div className="flex rounded-full border border-border bg-surface-2 p-0.5">
        <button type="button" onClick={() => set("roster")} className={`h-7 rounded-full px-3 text-[11px] font-bold ${to === "roster" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>Roster</button>
        {eligible && <button type="button" onClick={() => set("taxi")} className={`h-7 rounded-full px-3 text-[11px] font-bold ${to === "taxi" ? "bg-dynasty text-background" : "text-muted-foreground"}`}>Taxi squad</button>}
      </div>
    </div>
  );
}

/** Roster / IR / taxi counts as they'll end up, plus what's wrong if the plan can't run. */
export function PlanStatus({ options, plan }: { options: MoveOptions; plan: BundlePlan }) {
  const { rules } = options;
  const a = plan.after;
  const over = (n: number, max: number) => (n > max ? "text-destructive" : "text-foreground");
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
        <span>Roster <b className={`num ${over(a.active, rules.limit)}`}>{a.active}/{rules.limit}</b></span>
        {rules.irSlots > 0 && <span>IR <b className={`num ${over(a.ir, rules.irSlots)}`}>{a.ir}/{rules.irSlots}</b></span>}
        {rules.taxi.enabled && <span>Taxi <b className={`num ${over(a.taxi, rules.taxi.size)}`}>{a.taxi}/{rules.taxi.size}</b></span>}
      </div>
      {!plan.ok && <p className="text-[11px] font-medium text-destructive">{plan.error}</p>}
      {plan.ok && plan.steps.length > 1 && <p className="text-[11px] text-muted-foreground">{plan.steps.join(" · ")}</p>}
    </div>
  );
}
