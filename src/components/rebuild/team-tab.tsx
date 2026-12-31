/**
 * Rebuild — Team: the lineup drawn on a field with each position room ranked against the league,
 * the depth chart, and the full roster. Every change goes through the save's depth chart.
 * Dec 2026 redesign: room ranks and needs come from lib/rebuild/insight.ts, money from the league year.
 */
import { DEPTH_ASKED, takeWanted } from "./use-arrival";
import { whySits } from "@/lib/rebuild/newcomer";
import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, RotateCcw } from "lucide-react";
import { capHit, fmtMoney, lastSeason } from "@/lib/rebuild/contracts";
import { autoDepth, FALLBACK, isActive, lineupFrom, lineupWarnings, moveInDepth, outOfPosition, placeInDepth } from "@/lib/rebuild/depth";
import { leagueRanks } from "@/lib/rebuild/hq";
import { leagueRooms, NEED_LABEL, ordinal, trendOf, type Room } from "@/lib/rebuild/insight";
import { injuryLabel } from "@/lib/rebuild/office";
import { phaseOf } from "@/lib/rebuild/phase";
import { DEFENSE, OFFENSE, POS_LABEL, POSITIONS, STARTERS } from "@/lib/rebuild/positions";
import { traitFlag } from "@/lib/rebuild/dev-view";
import { potentialRead } from "@/lib/rebuild/traits";
import { depthOf, rosterOf, type RebuildSave } from "@/lib/rebuild/season";
import type { Player, Pos } from "@/lib/rebuild/types";
import { Chips, Face, Ovr, Segmented, Sheet, lastName } from "./kit";
import { StaffView } from "./staff-tab";
import { GamePlanView } from "./gameplan-tab";
import { LineupField } from "./lineup-field";
import type { FormId, Slot as PlaySlot } from "@/lib/rebuild/play/design";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { Delta, Flag, Ghost, Plate, PlayerRow, SecLink, Section, StatStrip, Tabs } from "./ui";
import { stampOf } from "./use-save";

export type TeamView = "lineup" | "depth" | "roster" | "plan" | "staff";

type Update = (fn: (s: RebuildSave) => void) => void;

export function TeamTab({ save, view, setView, update, openPlayer }: { save: RebuildSave; view: TeamView; setView: (v: TeamView) => void; update: Update; openPlayer: (id: string) => void }) {
  // The depth chart opens on the position someone tapped in the lineup.
  const [depthPos, setDepthPos] = useState<Pos>(() => takeWanted() ?? "QB");
  useEffect(() => {
    const go = () => {
      const p = takeWanted();
      if (p) setDepthPos(p);
    };
    window.addEventListener(DEPTH_ASKED, go);
    return () => window.removeEventListener(DEPTH_ASKED, go);
  }, []);
  return (
    <div>
      <Tabs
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
      <div className="pt-3">
        {view === "lineup" && (
          <LineupView
            save={save}
            update={update}
            openPlayer={openPlayer}
            openRoom={(pos) => {
              setDepthPos(pos);
              setView("depth");
            }}
          />
        )}
        {view === "depth" && <DepthView save={save} update={update} openPlayer={openPlayer} pos={depthPos} setPos={setDepthPos} />}
        {view === "roster" && <RosterView save={save} openPlayer={openPlayer} />}
        {view === "plan" && <GamePlanView save={save} update={update} openPlayer={openPlayer} />}
        {view === "staff" && <StaffView save={save} update={update} openPlayer={openPlayer} />}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- lineup

type Unit = "off" | "def" | "st";
interface Slot {
  pos: Pos;
  i: number;
  label: string;
  /** Behind the starters: picked from the bench, and the starters stay as they are. */
  bench?: boolean;
  /** One of the five spots a formation can have its own man for, and who stands there now. */
  only?: { form: FormId; name: string; slot: PlaySlot; out: string[] } | undefined;
  now?: Player | undefined;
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

function LineupView({ save, update, openPlayer, openRoom }: { save: RebuildSave; update: Update; openPlayer: (id: string) => void; openRoom: (pos: Pos) => void }) {
  const [unit, setUnit] = useState<Unit>("off");
  const [swap, setSwap] = useState<Slot | null>(null);
  const [poster] = useState(arcadeOn);
  const me = save.team;
  const team = save.teams[me];
  const roster = rosterOf(save, me);
  const depth = depthOf(save, me);
  const lineup = lineupFrom(depth, roster);
  const ranks = useMemo(() => leagueRanks(save)[me], [save, me, stampOf(save)]);
  const rooms = useMemo(() => leagueRooms(save)[me], [save, me, stampOf(save)]);
  const warnings = lineupWarnings(depth, roster);
  // The player lineupFrom actually starts in a slot: walk the position's starters in order.
  const starterAt = (s: Slot): Player | undefined => {
    const list: Player[] =
      s.pos === "QB" ? [lineup.QB] : s.pos === "K" ? [lineup.K] : s.pos === "P" ? [lineup.P] : (lineup[s.pos as Exclude<Pos, "QB" | "K" | "P">] as Player[]);
    return list[s.i];
  };
  /** Behind the starters the depth chart goes on in its order (a third linebacker, a fourth corner). */
  const standingAt = (x: Slot) => roster.find((p) => p.id === depth[x.pos]?.[x.i]);
  const unitPos = unit === "off" ? OFFENSE : unit === "def" ? DEFENSE : [];
  return (
    <>
      <Segmented
        value={unit}
        onChange={setUnit}
        options={[
          { v: "off", label: `Offense ${ranks?.off ?? ""} · ${ordinal(ranks?.offRank ?? 0)}` },
          { v: "def", label: `Defense ${ranks?.def ?? ""} · ${ordinal(ranks?.defRank ?? 0)}` },
          { v: "st", label: "Special" },
        ]}
      />
      {poster && unit !== "st" ? (
        <LineupField save={save} unit={unit} lineup={lineup} onSpot={(x, only, now) => setSwap({ pos: x.pos as Pos, i: x.i, label: x.label, ...(x.extra ? { bench: true } : {}), only, now })} update={update} openPlayer={openPlayer} />
      ) : (
        <>
          {/* The field: the line of scrimmage is the team-color line; the offense faces up, the defense faces down. */}
          <div className="rb-field mt-3 px-1.5 py-3">
            {unit === "def" && <div className="mb-1 text-center text-[10px] font-semibold text-muted-foreground">Deep</div>}
            {unit === "off" && <i className="rb-scrimmage" aria-hidden />}
            <div className="space-y-3">
              {FORMATION[unit].map((row, r) => (
                <div key={r} className="grid gap-1" style={{ gridTemplateColumns: `repeat(${row.length}, minmax(0, 1fr))` }}>
                  {row.map((s) => {
                    const p = starterAt(s);
                    const rating = p ? (lineup.rating.get(p.id) ?? p.ovr) : 0;
                    const hurt = !!(p?.inj && p.inj.w > 0);
                    return (
                      <button key={`${s.pos}${s.i}`} type="button" onClick={() => setSwap(s)} className="flex min-w-0 flex-col items-center gap-1 py-1 active:opacity-70">
                        <span className="text-[10px] font-semibold text-muted-foreground">{s.label}</span>
                        <span className="relative">
                          {p ? <Face p={p} team={team} size={40} /> : <span className="block h-10 w-10 border border-dashed border-border" />}
                          {p && <Plate v={rating} size="sm" className="absolute -bottom-1.5 -right-2.5" />}
                        </span>
                        <span className={`mt-1 w-full truncate text-center text-[11px] font-semibold leading-tight ${hurt ? "text-destructive" : ""}`}>{p ? lastName(p.n) : "Empty"}</span>
                        {p && rating < p.ovr && <span className="text-[9px] font-semibold leading-none text-warning">Out of position</span>}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
            {unit === "def" && <i className="rb-scrimmage !mb-0 !mt-3" aria-hidden />}
          </div>
          <p className="ps-note mt-2 text-xs text-muted-foreground">
            {unit === "off" ? "Tap a spot to change who starts. RB1 takes about two-thirds of the carries, RB2 the rest." : unit === "def" ? "Tap a spot to change who starts. Nickel is the base: three corners on the field." : "Tap a spot to change who kicks or punts."}
          </p>
        </>
      )}

      {unitPos.length > 0 && rooms && (
        <Section title="Position rooms" action={<span className="shrink-0 text-[11px] text-muted-foreground">Starters, rank of 32</span>}>
          <div className="rb-list">
            {unitPos.map((pos) => (
              <RoomRow key={pos} room={rooms[pos]} warn={warnings.some((w) => w.pos === pos)} of={save.teams.length} onClick={() => openRoom(pos)} />
            ))}
          </div>
        </Section>
      )}

      {swap && (
        <SwapSheet
          save={save}
          slot={swap}
          current={starterAt(swap) ?? standingAt(swap)}
          onClose={() => setSwap(null)}
          openPlayer={openPlayer}
          onPick={(id, one) => {
            update((s) => {
              const o = swap.only;
              if (o) {
                // For this formation only; or for all of them, and then this one has no man of its own any more.
                const at = { ...(s.men?.[o.form] ?? {}) };
                if (one) at[o.slot] = id;
                else delete at[o.slot];
                s.men = { ...s.men, [o.form]: at };
                if (one) return;
              }
              const d = depthOf(s, me);
              s.depth[me] = placeInDepth(d, swap.pos, id, swap.i);
            });
            setSwap(null);
          }}
        />
      )}
    </>
  );
}

/** One position room: its starters' average, where that ranks in the league, and whether it's a need. */
function RoomRow({ room, warn, of, onClick }: { room: Room; warn: boolean; of: number; onClick: () => void }) {
  const tone = room.need === "hole" ? "bad" : room.need === "thin" ? "gold" : room.rank <= 8 ? "good" : undefined;
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-2.5 py-2 text-left active:bg-surface-2/60">
      <span className="rb-pos" data-tone={room.need === "hole" ? "hurt" : room.rank <= 8 ? "team" : undefined}>
        {room.pos}
      </span>
      <span className="rb-num w-9 shrink-0 text-xl">{Math.round(room.avg)}</span>
      <span className="min-w-0 flex-1">
        <span className="rb-rank block">
          <i style={{ left: `${((room.rank - 1) / Math.max(1, of - 1)) * 100}%` }} />
        </span>
        <span className="mt-1.5 block truncate text-[11px] text-muted-foreground">
          {room.starters.map((p) => lastName(p.n)).join(", ") || "Nobody"}
          {room.bench[0] ? ` · next: ${lastName(room.bench[0].n)} ${room.bench[0].ovr}` : " · no depth"}
        </span>
      </span>
      <span className="flex w-12 shrink-0 flex-col items-end gap-0.5">
        <span className={`text-xs font-semibold tabular-nums ${room.rank <= 8 ? "text-success" : room.rank > of - 8 ? "text-destructive" : "text-muted-foreground"}`}>{ordinal(room.rank)}</span>
        {(room.need !== "set" || warn) && <Flag tone={warn ? "gold" : tone}>{warn ? "Check" : NEED_LABEL[room.need]}</Flag>}
      </span>
    </button>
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
  onPick: (id: string, /** For this formation only. */ one: boolean) => void;
  openPlayer: (id: string) => void;
}) {
  const me = save.team;
  const team = save.teams[me];
  const mine = slot.only ? save.men?.[slot.only.form]?.[slot.only.slot] : undefined;
  const [one, setOne] = useState(!!mine);
  if (one && slot.now) current = slot.now;
  const starts = slot.bench ? lineupFrom(depthOf(save, me), rosterOf(save, me)) : null;
  const out = new Set(starts ? [starts.QB, starts.K, starts.P, ...starts.OT, ...starts.IOL, ...starts.WR.slice(0, 3), starts.TE[0], ...starts.RB, ...starts.EDGE, ...starts.IDL, ...starts.LB, ...starts.CB, ...starts.S].map((p) => p?.id) : []);
  const roster = rosterOf(save, me).filter((p) => isActive(p) && !out.has(p.id) && !(one && slot.only?.out.includes(p.id)));
  const same = roster.filter((p) => p.p === slot.pos).sort((a, b) => b.ovr - a.ovr);
  const alt = roster.filter((p) => FALLBACK[slot.pos].includes(p.p)).sort((a, b) => outOfPosition(b, slot.pos) - outOfPosition(a, slot.pos)).slice(0, 6);
  const row = (p: Player) => {
    const r = outOfPosition(p, slot.pos);
    const isCur = current?.id === p.id;
    return (
      <div key={p.id} className={`flex items-center gap-2 ${isCur ? "rb-edge -ml-4 pl-4" : ""}`}>
        <div className="min-w-0 flex-1">
          <PlayerRow p={p} team={team} sub={<span className="ps-wrap block truncate">{`${p.arch} · Age ${p.age}${r < p.ovr ? ` · plays here at ${r}` : ""}`}</span>} right={<Plate v={r} />} onClick={() => openPlayer(p.id)} />
        </div>
        <button type="button" disabled={isCur} onClick={() => onPick(p.id, one)} className="h-9 w-[4.6rem] shrink-0 bg-foreground text-xs font-semibold text-background disabled:bg-surface-2 disabled:text-muted-foreground">
          {slot.bench ? (isCur ? "There now" : "Pick") : isCur ? "Starting" : "Start"}
        </button>
      </div>
    );
  };
  return (
    <Sheet title={`${slot.label} · ${POS_LABEL[slot.pos]}`} onClose={onClose}>
      {slot.only && (
        <Segmented
          className="mb-3"
          value={one ? "one" : "all"}
          onChange={(v) => setOne(v === "one")}
          options={[
            { v: "all", label: "In every formation" },
            { v: "one", label: `Only in ${slot.only.name}` },
          ]}
        />
      )}
      <div className="rb-list">{same.map(row)}</div>
      {same.length === 0 && <p className="py-2 text-sm text-muted-foreground">Nobody healthy at this position.</p>}
      {alt.length > 0 && (
        <>
          <div className="mb-1 mt-4 text-xs font-semibold text-muted-foreground">From another position (plays at a lower rating)</div>
          <div className="rb-list">{alt.map(row)}</div>
        </>
      )}
    </Sheet>
  );
}

// ---------------------------------------------------------------- depth chart

function DepthView({ save, update, openPlayer, pos, setPos }: { save: RebuildSave; update: Update; openPlayer: (id: string) => void; pos: Pos; setPos: (p: Pos) => void }) {
  const me = save.team;
  const team = save.teams[me];
  const roster = rosterOf(save, me);
  const depth = depthOf(save, me);
  const byId = new Map(roster.map((p) => [p.id, p]));
  const list = (depth[pos] ?? []).map((id) => byId.get(id)).filter((p): p is Player => !!p && isActive(p));
  const out = roster.filter((p) => p.p === pos && !isActive(p));
  const starters = pos === "RB" ? 2 : STARTERS[pos];
  const warnings = lineupWarnings(depth, roster);
  const rooms = useMemo(() => leagueRooms(save)[me], [save, me, stampOf(save)]);
  const room = pos === "K" || pos === "P" ? undefined : rooms?.[pos];
  const warn = warnings.filter((w) => w.pos === pos);
  const move = (id: string, dir: -1 | 1) =>
    update((s) => {
      s.depth[me] = moveInDepth(depthOf(s, me), pos, id, dir);
    });
  return (
    <>
      {/* Every position at once: its room rank colors the tab, a gold dot means the order needs a look. */}
      <div className="ps-picks grid grid-cols-7 gap-1">
        {POSITIONS.map((p) => {
          const r = p === "K" || p === "P" ? undefined : rooms?.[p];
          const flag = warnings.some((w) => w.pos === p);
          const on = pos === p;
          return (
            <button key={p} type="button" onClick={() => setPos(p)} aria-pressed={on} className={`relative flex h-11 flex-col items-center justify-center border ${on ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground"}`}>
              <span className="font-display text-base leading-none">{p}</span>
              {r && <span className={`mt-0.5 text-[9px] font-semibold leading-none tabular-nums ${on ? "" : r.rank <= 8 ? "text-success" : r.rank > 24 ? "text-destructive" : ""}`}>{ordinal(r.rank)}</span>}
              {flag && <span className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-primary" />}
            </button>
          );
        })}
      </div>

      <Section
        title={POS_LABEL[pos]}
        action={
          <SecLink
            onClick={() =>
              update((s) => {
                const fresh = autoDepth(rosterOf(s, me));
                s.depth[me] = { ...depthOf(s, me), [pos]: fresh[pos] ?? [] };
              })
            }
          >
            <RotateCcw className="mr-1 h-3.5 w-3.5" /> Auto-set
          </SecLink>
        }
      >
        {room && (
          <p className="ps-note mb-2 text-xs text-muted-foreground">
            Starters average <span className="font-semibold text-foreground">{Math.round(room.avg)}</span>, {ordinal(room.rank)} of {save.teams.length}
            {room.need === "hole" ? ". This is a hole: other teams know it and so does the draft board." : room.need === "thin" ? ". Thin: one injury from a problem." : room.need === "deep" ? ". Deep enough to trade from." : "."}
          </p>
        )}
        {warn.map((w) => (
          <div key={w.starter.id} className="rb-alert mb-2 text-sm" data-tone="warn">
            <span className="min-w-0 flex-1">
              {w.better.n} ({w.better.ovr}) is rated higher than {w.starter.n} ({w.starter.ovr}) but sits behind him.{arcadeOn() ? ` ${whySits(save, pos, w.better.id)}` : ""}
            </span>
          </div>
        ))}
        {list.length > starters && <p className="ps-note mb-1 text-[11px] text-muted-foreground">Above the team-color line starts. Below it is the bench, in the order they come in.</p>}
        <div className="rb-list">
          {list.map((p, i) => {
            const t = trendOf(p);
            return (
              <div key={p.id} className={`relative flex items-center gap-1.5 ${i === starters ? "ps-line !border-t-2 !border-t-[var(--tm-ink)]" : ""}`}>
                <span className={`w-5 shrink-0 text-center font-display text-lg tabular-nums ${i < starters ? "" : "text-muted-foreground"}`}>{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <PlayerRow
                    p={p}
                    team={team}
                    tone={i < starters ? "team" : undefined}
                    sub={
                      <>
                        {p.arch} · {p.age}
                        {pos === "RB" && i === 1 ? " · rotation" : ""}
                        {p.inj && p.inj.w > 0 ? ` · ${injuryLabel(p)}` : ""}
                      </>
                    }
                    right={
                      <span className="flex items-center gap-1.5">
                        <Delta v={t.last} />
                        <Plate v={p.ovr} />
                      </span>
                    }
                    onClick={() => openPlayer(p.id)}
                  />
                </div>
                <div className="flex shrink-0 flex-col">
                  <button type="button" aria-label={`Move ${p.n} up`} disabled={i === 0} onClick={() => move(p.id, -1)} className="flex h-6 w-9 items-center justify-center text-muted-foreground disabled:opacity-25">
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button type="button" aria-label={`Move ${p.n} down`} disabled={i === list.length - 1} onClick={() => move(p.id, 1)} className="flex h-6 w-9 items-center justify-center text-muted-foreground disabled:opacity-25">
                    <ArrowDown className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        {list.length === 0 && <p className="py-3 text-sm text-muted-foreground">Nobody healthy here. On game day this spot is filled from a nearby position at a lower rating.</p>}
        {out.length > 0 && (
          <div className="mt-4">
            <div className="ps-note mb-1 text-xs font-semibold text-muted-foreground">Not available</div>
            <div className="rb-list">
              {out.map((p) => (
                <PlayerRow key={p.id} p={p} team={team} dim sub={p.st === "ir" ? "Injured reserve" : p.st === "ps" ? "Practice squad" : p.ho ? "Holding out" : (injuryLabel(p) ?? "")} right={<Plate v={p.ovr} />} onClick={() => openPlayer(p.id)} />
              ))}
            </div>
          </div>
        )}
      </Section>
      <Ghost
        className="mt-4 w-full"
        icon={RotateCcw}
        onClick={() =>
          update((s) => {
            s.depth[me] = autoDepth(rosterOf(s, me));
          })
        }
      >
        Auto-set the whole depth chart
      </Ghost>
    </>
  );
}

// ---------------------------------------------------------------- roster

type Group = "all" | "off" | "def" | "st";
type Status = "act" | "ps" | "ir";
type SortKey = "pos" | "ovr" | "pot" | "age" | "cap";

function RosterView({ save, openPlayer }: { save: RebuildSave; openPlayer: (id: string) => void }) {
  const [group, setGroup] = useState<Group>("all");
  const [status, setStatus] = useState<Status>("act");
  const [sort, setSort] = useState<SortKey>("pos");
  const me = save.team;
  const team = save.teams[me];
  const roster = rosterOf(save, me);
  // Money on this screen belongs to the league year (next year once the season is over).
  const year = phaseOf(save).leagueYear;
  const counts = { act: roster.filter((p) => p.st === "act").length, ps: roster.filter((p) => p.st === "ps").length, ir: roster.filter((p) => p.st === "ir").length };
  const rows = useMemo(() => {
    const inGroup = (p: Player) => group === "all" || (group === "off" ? OFFENSE.includes(p.p) : group === "def" ? DEFENSE.includes(p.p) : p.p === "K" || p.p === "P");
    const list = roster.filter((p) => p.st === status && inGroup(p));
    const posIdx = (p: Pos) => POSITIONS.indexOf(p);
    return list.sort((a, b) => (sort === "ovr" ? b.ovr - a.ovr : sort === "age" ? a.age - b.age : sort === "pot" ? potentialRead(save, b).mid - potentialRead(save, a).mid : sort === "cap" ? capHit(b.k, year) - capHit(a.k, year) : posIdx(a.p) - posIdx(b.p) || b.ovr - a.ovr));
  }, [roster, group, status, sort, year, save]);
  const active = roster.filter((p) => p.st === "act");
  const avgAge = active.length ? active.reduce((s, p) => s + p.age, 0) / active.length : 0;
  const stars = active.filter((p) => p.ovr >= 85).length;
  const ending = roster.filter((p) => p.k && lastSeason(p.k) === year && p.st !== "ps").length;
  let lastPos: Pos | null = null;
  return (
    <>
      <StatStrip
        cells={[
          { label: "Average age", value: avgAge.toFixed(1), sub: "Active roster" },
          { label: "Rated 85+", value: stars, sub: stars === 1 ? "Player" : "Players" },
          { label: `Deals ending ${year}`, value: ending, sub: "Final year", tone: ending >= 12 ? "gold" : undefined },
        ]}
      />
      <Segmented
        className="mt-3"
        value={status}
        onChange={setStatus}
        options={[
          { v: "act", label: `Active ${counts.act}` },
          { v: "ps", label: `Practice ${counts.ps}` },
          { v: "ir", label: `IR ${counts.ir}` },
        ]}
      />
      <Chips
        className="mt-2"
        value={group}
        onChange={setGroup}
        options={[
          { v: "all", label: "All" },
          { v: "off", label: "Offense" },
          { v: "def", label: "Defense" },
          { v: "st", label: "Specialists" },
        ]}
      />
      <div className="ps-paper ps-sort flex items-center gap-3 text-xs" data-no-pull>
        <span className="text-muted-foreground">Sort</span>
        {(
          [
            ["pos", "Position"],
            ["ovr", "Rating"],
            ["pot", "Potential"],
            ["age", "Age"],
            ["cap", `${year} cap hit`],
          ] as [SortKey, string][]
        ).map(([k, label]) => (
          <button key={k} type="button" onClick={() => setSort(k)} aria-pressed={sort === k} className={`min-h-9 font-semibold ${sort === k ? "text-foreground underline decoration-[var(--tm-ink)] decoration-2 underline-offset-4" : "text-muted-foreground"}`}>
            {label}
          </button>
        ))}
      </div>
      <div className="rb-list mt-1">
        {rows.map((p) => {
          const head = sort === "pos" && p.p !== lastPos;
          lastPos = p.p;
          const hit = capHit(p.k, year);
          const final = !!p.k && lastSeason(p.k) === year;
          const expired = !!p.k && lastSeason(p.k) < year;
          return (
            <div key={p.id}>
              {head && <div className="ps-group bg-surface px-2 py-1 text-[11px] font-semibold text-muted-foreground">{POS_LABEL[p.p]}</div>}
              <PlayerRow
                p={p}
                team={team}
                tag={
                  <>
                    {p.ho ? <Flag tone="bad">Holdout</Flag> : null}
                    {p.td ? <Flag tone="bad">Wants out</Flag> : null}
                    {final ? <Flag tone="gold">Final year</Flag> : null}
                    {expired ? <Flag tone="gold">Deal up</Flag> : null}
                    {p.exp === 0 ? <Flag>Rookie</Flag> : null}
                    {traitFlag(save, p) ? <Flag tone="gold">{traitFlag(save, p)}</Flag> : null}
                  </>
                }
                sub={
                  <>
                    Age {p.age} · {expired ? "free agent when the league year opens" : `${fmtMoney(hit)}${p.k ? ` · thru ${lastSeason(p.k)}` : ""}`}
                    {p.inj ? ` · ${injuryLabel(p) ?? ""}` : ""}
                  </>
                }
                right={
                  <span className="flex items-center gap-2">
                    <span className="w-10 text-right text-xs font-semibold text-muted-foreground" title="Potential">
                      {potentialRead(save, p).text}
                    </span>
                    <Ovr v={p.ovr} />
                  </span>
                }
                onClick={() => openPlayer(p.id)}
              />
            </div>
          );
        })}
      </div>
      {rows.length === 0 && <p className="ps-note py-6 text-center text-sm text-muted-foreground">{status === "ir" ? "Nobody on injured reserve." : status === "ps" ? "The practice squad is empty." : "Nobody here."}</p>}
    </>
  );
}
