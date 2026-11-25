/**
 * Rebuild — Team tab: the lineup laid out in formation, the full depth chart
 * and the roster table. Every change goes through the save's depth chart.
 */
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, RotateCcw, X } from "lucide-react";
import { capHit, fmtMoney, lastSeason } from "@/lib/rebuild/contracts";
import { autoDepth, FALLBACK, isActive, lineupFrom, lineupWarnings, moveInDepth, outOfPosition, placeInDepth } from "@/lib/rebuild/depth";
import { DEFENSE, DEV_LABEL, OFFENSE, POS_LABEL, POSITIONS, STARTERS, potGrade } from "@/lib/rebuild/positions";
import { depthOf, rosterOf, teamOverall, type RebuildSave } from "@/lib/rebuild/season";
import type { Player, Pos } from "@/lib/rebuild/types";
import { Chips, Face, Ovr, Panel, Segmented, lastName } from "./kit";
import { StaffView } from "./staff-tab";
import { GamePlanView } from "./gameplan-tab";

export type TeamView = "lineup" | "depth" | "roster" | "plan" | "staff";

type Update = (fn: (s: RebuildSave) => void) => void;

export function TeamTab({ save, view, setView, update, openPlayer }: { save: RebuildSave; view: TeamView; setView: (v: TeamView) => void; update: Update; openPlayer: (id: string) => void }) {
  return (
    <div className="space-y-3">
      <Chips
        value={view}
        onChange={setView}
        options={[
          { v: "lineup", label: "Lineup" },
          { v: "depth", label: "Depth chart" },
          { v: "roster", label: "Roster" },
          { v: "plan", label: "Game plan" },
          { v: "staff", label: "Staff" },
        ]}
      />
      {view === "lineup" && <LineupView save={save} update={update} openPlayer={openPlayer} />}
      {view === "depth" && <DepthView save={save} update={update} openPlayer={openPlayer} />}
      {view === "roster" && <RosterView save={save} openPlayer={openPlayer} />}
      {view === "plan" && <GamePlanView save={save} update={update} openPlayer={openPlayer} />}
      {view === "staff" && <StaffView save={save} update={update} openPlayer={openPlayer} />}
    </div>
  );
}

// ---------------------------------------------------------------- lineup

type Unit = "off" | "def" | "st";
interface Slot {
  pos: Pos;
  i: number;
  label: string;
}

const FORMATION: Record<Unit, Slot[][]> = {
  off: [
    [
      { pos: "WR", i: 0, label: "WR1" },
      { pos: "WR", i: 2, label: "Slot" },
      { pos: "TE", i: 0, label: "TE" },
      { pos: "WR", i: 1, label: "WR2" },
    ],
    [
      { pos: "OT", i: 0, label: "LT" },
      { pos: "IOL", i: 0, label: "LG" },
      { pos: "IOL", i: 1, label: "C" },
      { pos: "IOL", i: 2, label: "RG" },
      { pos: "OT", i: 1, label: "RT" },
    ],
    [
      { pos: "QB", i: 0, label: "QB" },
      { pos: "RB", i: 0, label: "RB1" },
      { pos: "RB", i: 1, label: "RB2" },
    ],
  ],
  def: [
    [
      { pos: "CB", i: 0, label: "CB1" },
      { pos: "S", i: 0, label: "FS" },
      { pos: "S", i: 1, label: "SS" },
      { pos: "CB", i: 1, label: "CB2" },
    ],
    [
      { pos: "LB", i: 0, label: "LB" },
      { pos: "CB", i: 2, label: "Nickel" },
      { pos: "LB", i: 1, label: "LB" },
    ],
    [
      { pos: "EDGE", i: 0, label: "EDGE" },
      { pos: "IDL", i: 0, label: "DT" },
      { pos: "IDL", i: 1, label: "DT" },
      { pos: "EDGE", i: 1, label: "EDGE" },
    ],
  ],
  st: [
    [
      { pos: "K", i: 0, label: "Kicker" },
      { pos: "P", i: 0, label: "Punter" },
    ],
  ],
};

function LineupView({ save, update, openPlayer }: { save: RebuildSave; update: Update; openPlayer: (id: string) => void }) {
  const [unit, setUnit] = useState<Unit>("off");
  const [swap, setSwap] = useState<Slot | null>(null);
  const me = save.team;
  const team = save.teams[me];
  const roster = rosterOf(save, me);
  const depth = depthOf(save, me);
  const lineup = lineupFrom(depth, roster);
  const o = teamOverall(save, me);
  const byId = new Map(roster.map((p) => [p.id, p]));
  // The player lineupFrom actually starts in a slot: walk the position's starters in order.
  const starterAt = (s: Slot): Player | undefined => {
    const list: Player[] =
      s.pos === "QB" ? [lineup.QB] : s.pos === "K" ? [lineup.K] : s.pos === "P" ? [lineup.P] : (lineup[s.pos as Exclude<Pos, "QB" | "K" | "P">] as Player[]);
    return list[s.i];
  };
  return (
    <>
      <div className="flex items-center gap-2">
        <Segmented
          className="flex-1"
          value={unit}
          onChange={setUnit}
          options={[
            { v: "off", label: `Offense ${o.off}` },
            { v: "def", label: `Defense ${o.def}` },
            { v: "st", label: "Special" },
          ]}
        />
      </div>
      <div className="rounded-2xl border border-border bg-surface p-3">
        <div className="space-y-3">
          {FORMATION[unit].map((row, r) => (
            <div key={r} className="grid gap-2" style={{ gridTemplateColumns: `repeat(${row.length}, minmax(0, 1fr))` }}>
              {row.map((s) => {
                const p = starterAt(s);
                const rating = p ? (lineup.rating.get(p.id) ?? p.ovr) : 0;
                return (
                  <button key={`${s.pos}${s.i}`} type="button" onClick={() => setSwap(s)} className="flex min-w-0 flex-col items-center gap-1 rounded-xl bg-surface-2 px-1 py-2 active:opacity-80">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{s.label}</span>
                    {p ? <Face p={p} team={team} size={38} /> : <span className="h-[38px] w-[38px] rounded-xl bg-muted" />}
                    <span className="w-full truncate text-center text-[11px] font-semibold leading-tight">{p ? lastName(p.n) : "Empty"}</span>
                    {p && <Ovr v={rating} size="sm" className={rating < p.ovr ? "ring-1 ring-warning" : ""} />}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        {unit === "off" && <p className="mt-3 text-xs text-muted-foreground">RB1 takes about two-thirds of the carries; RB2 the rest. Tap any spot to swap.</p>}
        {unit === "def" && <p className="mt-3 text-xs text-muted-foreground">Nickel base: three corners on the field. Tap any spot to swap.</p>}
      </div>
      {swap && (
        <SwapSheet
          save={save}
          slot={swap}
          current={starterAt(swap)}
          onClose={() => setSwap(null)}
          openPlayer={openPlayer}
          onPick={(id) => {
            update((s) => {
              const d = depthOf(s, me);
              s.depth[me] = placeInDepth(d, swap.pos, id, swap.i);
            });
            setSwap(null);
          }}
          byId={byId}
        />
      )}
    </>
  );
}

function SwapSheet({
  save,
  slot,
  current,
  onClose,
  onPick,
  openPlayer,
}: {
  save: RebuildSave;
  slot: Slot;
  current: Player | undefined;
  onClose: () => void;
  onPick: (id: string) => void;
  openPlayer: (id: string) => void;
  byId: Map<string, Player>;
}) {
  const me = save.team;
  const team = save.teams[me];
  const roster = rosterOf(save, me).filter(isActive);
  const same = roster.filter((p) => p.p === slot.pos).sort((a, b) => b.ovr - a.ovr);
  const alt = roster.filter((p) => FALLBACK[slot.pos].includes(p.p)).sort((a, b) => outOfPosition(b, slot.pos) - outOfPosition(a, slot.pos)).slice(0, 6);
  const Row = ({ p }: { p: Player }) => {
    const r = outOfPosition(p, slot.pos);
    const isCur = current?.id === p.id;
    return (
      <div className={`flex items-center gap-2.5 rounded-xl px-2 py-1.5 ${isCur ? "bg-surface-2" : ""}`}>
        <button type="button" onClick={() => openPlayer(p.id)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
          <Face p={p} team={team} size={36} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold">{p.n}</div>
            <div className="text-xs text-muted-foreground">
              {p.p} · {p.arch} · Age {p.age}
            </div>
          </div>
        </button>
        <Ovr v={r} size="sm" />
        <button type="button" disabled={isCur} onClick={() => onPick(p.id)} className="h-8 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:bg-surface-2 disabled:text-muted-foreground">
          {isCur ? "Starting" : "Start"}
        </button>
      </div>
    );
  };
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-background/80 backdrop-blur-sm" onClick={onClose}>
      <div className="max-h-[80dvh] w-full overflow-y-auto rounded-t-2xl border-t border-border bg-background p-4 pb-[calc(1rem+var(--safe-bottom,0px))] desk:mx-auto desk:max-w-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-2 flex items-center justify-between">
          <div className="font-display text-xl">
            {slot.label} · {POS_LABEL[slot.pos]}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1 text-muted-foreground">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="space-y-0.5">
          {same.map((p) => (
            <Row key={p.id} p={p} />
          ))}
        </div>
        {alt.length > 0 && (
          <>
            <div className="mt-3 mb-1 text-xs font-semibold text-muted-foreground">Out of position (plays at a lower rating)</div>
            <div className="space-y-0.5">
              {alt.map((p) => (
                <Row key={p.id} p={p} />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- depth chart

function DepthView({ save, update, openPlayer }: { save: RebuildSave; update: Update; openPlayer: (id: string) => void }) {
  const [pos, setPos] = useState<Pos>("QB");
  const me = save.team;
  const team = save.teams[me];
  const roster = rosterOf(save, me);
  const depth = depthOf(save, me);
  const byId = new Map(roster.map((p) => [p.id, p]));
  const list = (depth[pos] ?? []).map((id) => byId.get(id)).filter((p): p is Player => !!p && isActive(p));
  const out = roster.filter((p) => p.p === pos && !isActive(p));
  const starters = pos === "RB" ? 2 : STARTERS[pos];
  const warnings = lineupWarnings(depth, roster);
  const move = (id: string, dir: -1 | 1) =>
    update((s) => {
      s.depth[me] = moveInDepth(depthOf(s, me), pos, id, dir);
    });
  return (
    <>
      <div className="flex flex-wrap gap-1.5">
        {POSITIONS.map((p) => {
          const warn = warnings.some((w) => w.pos === p);
          return (
            <button key={p} type="button" onClick={() => setPos(p)} className={`relative h-8 rounded-full border px-3 text-xs font-semibold ${pos === p ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground"}`}>
              {p}
              {warn && <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-warning" />}
            </button>
          );
        })}
      </div>
      <Panel
        title={POS_LABEL[pos]}
        action={
          <button
            type="button"
            onClick={() =>
              update((s) => {
                const fresh = autoDepth(rosterOf(s, me));
                s.depth[me] = { ...depthOf(s, me), [pos]: fresh[pos] ?? [] };
              })
            }
            className="flex items-center gap-1 text-xs font-semibold text-primary"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Auto-set
          </button>
        }
      >
        <div className="space-y-1">
          {list.map((p, i) => (
            <div key={p.id} className={`flex items-center gap-2 rounded-xl px-2 py-1.5 ${i < starters ? "bg-surface-2" : ""}`}>
              <span className="w-5 text-center font-display text-sm tabular-nums text-muted-foreground">{i + 1}</span>
              <button type="button" onClick={() => openPlayer(p.id)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                <Face p={p} team={team} size={34} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{p.n}</div>
                  <div className="text-xs text-muted-foreground">
                    {i < starters ? (pos === "RB" && i === 1 ? "Rotation" : "Starter") : "Backup"} · {p.arch} · Age {p.age}
                  </div>
                </div>
              </button>
              <Ovr v={p.ovr} size="sm" />
              <div className="flex flex-col">
                <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(p.id, -1)} className="p-1 text-muted-foreground disabled:opacity-30">
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button type="button" aria-label="Move down" disabled={i === list.length - 1} onClick={() => move(p.id, 1)} className="p-1 text-muted-foreground disabled:opacity-30">
                  <ArrowDown className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
          {list.length === 0 && <p className="py-3 text-sm text-muted-foreground">Nobody here. The engine fills this spot from a nearby position.</p>}
        </div>
        {out.length > 0 && (
          <div className="mt-3 border-t border-border pt-2">
            <div className="mb-1 text-xs font-semibold text-muted-foreground">Not available</div>
            {out.map((p) => (
              <button key={p.id} type="button" onClick={() => openPlayer(p.id)} className="flex w-full items-center gap-2 py-1 text-left text-sm text-muted-foreground">
                <span className="flex-1 truncate">{p.n}</span>
                <span className="text-xs">{p.st === "ir" ? "Injured reserve" : p.st === "ps" ? "Practice squad" : p.inj ? `Hurt · ${p.inj.w >= 99 ? "season" : `${p.inj.w} wk`}` : ""}</span>
                <Ovr v={p.ovr} size="sm" />
              </button>
            ))}
          </div>
        )}
      </Panel>
      <button
        type="button"
        onClick={() =>
          update((s) => {
            s.depth[me] = autoDepth(rosterOf(s, me));
          })
        }
        className="h-11 w-full rounded-xl border border-border text-sm font-semibold"
      >
        Auto-set the whole depth chart
      </button>
    </>
  );
}

// ---------------------------------------------------------------- roster

type Group = "all" | "off" | "def" | "st";
type Status = "act" | "ps" | "ir";
type SortKey = "ovr" | "pos" | "age" | "pot";

function RosterView({ save, openPlayer }: { save: RebuildSave; openPlayer: (id: string) => void }) {
  const [group, setGroup] = useState<Group>("all");
  const [status, setStatus] = useState<Status>("act");
  const [sort, setSort] = useState<SortKey>("pos");
  const me = save.team;
  const team = save.teams[me];
  const roster = rosterOf(save, me);
  const counts = { act: roster.filter((p) => p.st === "act").length, ps: roster.filter((p) => p.st === "ps").length, ir: roster.filter((p) => p.st === "ir").length };
  const rows = useMemo(() => {
    const inGroup = (p: Player) => group === "all" || (group === "off" ? OFFENSE.includes(p.p) : group === "def" ? DEFENSE.includes(p.p) : p.p === "K" || p.p === "P");
    const list = roster.filter((p) => p.st === status && inGroup(p));
    const posIdx = (p: Pos) => POSITIONS.indexOf(p);
    return list.sort((a, b) => (sort === "ovr" ? b.ovr - a.ovr : sort === "age" ? a.age - b.age : sort === "pot" ? b.pot - a.pot : posIdx(a.p) - posIdx(b.p) || b.ovr - a.ovr));
  }, [roster, group, status, sort]);
  return (
    <>
      <Segmented
        value={status}
        onChange={setStatus}
        options={[
          { v: "act", label: `Active ${counts.act}` },
          { v: "ps", label: `Practice ${counts.ps}` },
          { v: "ir", label: `IR ${counts.ir}` },
        ]}
      />
      <div className="flex items-center gap-1.5 overflow-x-auto" data-no-pull>
        {(
          [
            ["all", "All"],
            ["off", "Offense"],
            ["def", "Defense"],
            ["st", "Specialists"],
          ] as [Group, string][]
        ).map(([k, label]) => (
          <button key={k} type="button" onClick={() => setGroup(k)} className={`h-8 shrink-0 rounded-full border px-3 text-xs font-semibold ${group === k ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground"}`}>
            {label}
          </button>
        ))}
        <span className="mx-1 h-5 w-px shrink-0 bg-border" />
        {(
          [
            ["pos", "Pos"],
            ["ovr", "OVR"],
            ["pot", "Potential"],
            ["age", "Age"],
          ] as [SortKey, string][]
        ).map(([k, label]) => (
          <button key={k} type="button" onClick={() => setSort(k)} className={`h-8 shrink-0 rounded-full px-2.5 text-xs font-semibold ${sort === k ? "text-primary underline underline-offset-4" : "text-muted-foreground"}`}>
            {label}
          </button>
        ))}
      </div>
      <div className="overflow-hidden rounded-2xl border border-border">
        {rows.map((p, i) => (
          <button key={p.id} type="button" onClick={() => openPlayer(p.id)} className={`flex w-full items-center gap-2.5 px-3 py-2 text-left active:bg-surface-2 ${i % 2 ? "bg-surface" : "bg-background"}`}>
            <Face p={p} team={team} size={34} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold">{p.n}</div>
              <div className="truncate text-xs text-muted-foreground">
                {p.p} · Age {p.age} · {fmtMoney(capHit(p.k, save.season))}
                {p.k ? ` thru ${lastSeason(p.k)}` : ""}
                {p.inj ? ` · ${p.inj.w >= 99 ? "Out for season" : p.inj.w > 0 ? `Out ${p.inj.w} wk` : "Returning"}` : ""}
              </div>
            </div>
            <span className="w-7 text-center text-xs font-semibold text-muted-foreground">{potGrade(p.pot)}</span>
            <Ovr v={p.ovr} size="sm" />
          </button>
        ))}
        {rows.length === 0 && <div className="p-4 text-sm text-muted-foreground">Nobody here.</div>}
      </div>
    </>
  );
}
