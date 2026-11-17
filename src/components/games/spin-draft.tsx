/**
 * Spin Draft screens: the draft table (spin reveal, roster with no stats, your seven
 * spots, re-spins) and the reveal (each pick's real PPR season, round by round).
 * Used by solo (/games/spin) and multiplayer rooms (/games/room/$id).
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Check, ChevronRight, Crown, RefreshCw, Shuffle } from "lucide-react";

import { player, row, type PackIndex } from "@/lib/games/pack";
import {
  currentSpin,
  openSlots,
  pickable,
  slotFor,
  spinLabel,
  spinPos,
  spinRoster,
  stuck,
  SPIN_RESPINS,
  SPIN_ROUNDS,
  SPIN_SLOTS,
  type SpinAction,
  type SpinResult,
  type SpinSlot,
  type SpinState,
} from "@/lib/games/spin";
import { Face, confetti, sfx, useShuffleFrames } from "./kit";

const SEAT_TONES = ["var(--ga)", "var(--gb)", "#22c55e", "#f97316", "#a855f7", "#06b6d4", "#ef4444", "#eab308"];
export const seatTone = (i: number) => SEAT_TONES[i % SEAT_TONES.length]!;

/** Big team-season reveal; shuffles through teams for a beat whenever the spin changes. */
function SpinCard({ index, ts, spinning }: { index: PackIndex; ts: number; spinning: boolean }) {
  const decoys = useMemo(() => {
    const out: number[] = [];
    const seasons = index.fullSeasons;
    for (let i = 0; i < 14; i++) {
      const s = seasons[(ts * 7 + i * 13) % seasons.length]!;
      const list = index.tsBySeason.get(s) ?? [];
      if (list.length) out.push(list[(ts + i * 5) % list.length]!);
    }
    return out;
  }, [index, ts]);
  const frame = useShuffleFrames(decoys, spinning, 65);
  const shown = spinning && frame !== undefined ? frame : ts;
  const l = spinLabel(index, shown);
  return (
    <div
      className={`relative overflow-hidden rounded-[1.3rem] border border-[color:var(--g-line)] px-4 py-5 text-center ${spinning ? "" : "g-pop"}`}
      style={{ background: `linear-gradient(135deg, ${l.color} 0%, color-mix(in srgb, ${l.color2} 55%, #0b0b10) 100%)` }}
    >
      <div className="pointer-events-none absolute inset-0 opacity-25" style={{ background: "repeating-linear-gradient(115deg, transparent 0 18px, rgba(255,255,255,.08) 18px 20px)" }} />
      <p className="relative font-display text-6xl leading-none text-white drop-shadow-[0_3px_0_rgba(0,0,0,.45)]">{l.season}</p>
      <p className="relative mt-1 g-title text-3xl text-white drop-shadow-[0_2px_0_rgba(0,0,0,.45)]">{l.name}</p>
    </div>
  );
}

/** The draft table for whoever is on the clock (or a spectator view when it isn't you). */
export function SpinTable({
  index,
  state,
  seat,
  names,
  onAction,
  busy,
  onNudge,
}: {
  index: PackIndex;
  state: SpinState;
  /** Your seat, or null when watching. */
  seat: number | null;
  names: string[];
  onAction: (a: SpinAction) => void;
  busy: boolean;
  /** Multiplayer: pick for a stalled drafter (shown after a while). */
  onNudge?: (() => void) | undefined;
}) {
  const onClock = state.turn;
  const mine = onClock !== null && onClock === seat;
  const viewSeat = onClock ?? seat ?? 0;
  const ts = currentSpin(index, state, viewSeat);
  const me = seat !== null ? state.seatsState[seat]! : null;
  const roster = spinRoster(index, ts);
  const canTake = new Set(mine ? pickable(index, state, seat!) : []);
  const isStuck = mine && stuck(index, state, seat!);
  const [picked, setPicked] = useState<number | null>(null);
  const [slotChoice, setSlotChoice] = useState<SpinSlot | null>(null);
  const [spinning, setSpinning] = useState(true);
  const lastTs = useRef<number | null>(null);
  useEffect(() => {
    if (lastTs.current === ts) return;
    lastTs.current = ts;
    setPicked(null);
    setSlotChoice(null);
    setSpinning(true);
    sfx("spin");
    const t = setTimeout(() => { setSpinning(false); sfx("stamp"); }, 900);
    return () => clearTimeout(t);
  }, [ts]);
  const takenBy = useMemo(() => {
    const m = new Map<number, number>();
    state.seatsState.forEach((s, i) => s.picks.forEach((p) => m.set(p.row, i)));
    return m;
  }, [state]);
  const multi = state.seats > 1;
  const pickedPos = picked !== null ? player(index, row(index, picked).p).p : "";
  const slotOptions = picked !== null && me ? SPIN_SLOTS.filter((s) => openSlots(me).includes(s.key) && (s.fits as readonly string[]).includes(spinPos(pickedPos))).map((s) => s.key) : [];
  const slot = slotChoice && slotOptions.includes(slotChoice) ? slotChoice : (picked !== null && me ? slotFor(me, pickedPos) : null);
  const groups = ["QB", "RB", "WR", "TE"].map((pos) => ({ pos, rows: roster.filter((i) => spinPos(player(index, row(index, i).p).p) === pos) })).filter((g) => g.rows.length);
  const picksAway = seat !== null && onClock !== null && !mine ? state.order.indexOf(seat) - state.order.indexOf(onClock) : -1;

  return (
    <div className="space-y-3 pb-28">
      <div className="flex items-center justify-between px-1">
        <p className="g-title text-2xl">Round {Math.min(state.round + 1, SPIN_ROUNDS)}<span className="g-dim"> / {SPIN_ROUNDS}</span></p>
        {me && <p className="text-[12px] font-bold g-dim">{SPIN_RESPINS - me.respins} re-spin{SPIN_RESPINS - me.respins === 1 ? "" : "s"} left</p>}
      </div>
      {multi && (
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 [scrollbar-width:none]">
          {state.order.map((s, i) => (
            <span key={s} className={`flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[12px] font-bold ${s === onClock ? "g-glow" : "opacity-70"}`} style={{ borderColor: seatTone(s) }}>
              <span className="font-mono text-[10px] g-dim">{i + 1}</span>
              <span className="h-2 w-2 rounded-full" style={{ background: seatTone(s) }} />
              {s === seat ? "You" : names[s] ?? "Player"}
            </span>
          ))}
        </div>
      )}

      <SpinCard index={index} ts={ts} spinning={spinning} />

      {!mine && onClock !== null && (
        <div className="g-panel flex items-center justify-between p-3">
          <div>
            <p className="font-display text-xl">{names[onClock] ?? "Your rival"} is picking</p>
            <p className="text-[12px] g-dim">{picksAway > 0 ? `You're up in ${picksAway} pick${picksAway === 1 ? "" : "s"}.` : seat !== null ? "You're up next round." : "Watching."}</p>
          </div>
          {onNudge && <button type="button" className="g-btn-ghost !min-h-9 text-[12px]" onClick={onNudge}>Pick for them</button>}
        </div>
      )}
      {mine && <p className="px-1 text-center text-[13px] font-bold g-accent">Your pick. Stats stay hidden until the reveal.</p>}

      <div className="g-panel overflow-hidden p-0">
        {groups.map((g) => (
          <div key={g.pos}>
            <p className="border-b border-[color:var(--g-line)] bg-[color:var(--g-panel-2)] px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.25em] g-dim">{g.pos}</p>
            {g.rows.map((i) => {
              const r = row(index, i);
              const p = player(index, r.p);
              const owner = takenBy.get(i);
              const ok = canTake.has(i);
              const on = picked === i;
              const fit = me && owner === undefined ? slotFor(me, p.p) : null;
              return (
                <button
                  key={i}
                  type="button"
                  disabled={!ok || busy}
                  onClick={() => { sfx("tap"); setPicked(on ? null : i); setSlotChoice(null); }}
                  className={`flex w-full items-center gap-3 border-b border-[color:var(--g-line)]/60 px-3 py-2.5 text-left last:border-0 ${on ? "bg-[color:var(--ga)]/15" : ""} ${!ok && mine ? "opacity-40" : ""}`}
                >
                  <Face index={index} p={r.p} size={46} color={spinLabel(index, ts).color} />
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-[15px] font-bold ${owner !== undefined ? "line-through" : ""}`}>{p.n}</span>
                    <span className="text-[11px] g-dim">{spinPos(p.p)}{p.j ? ` · #${p.j}` : ""}</span>
                  </span>
                  {owner !== undefined ? (
                    <span className="rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: `color-mix(in srgb, ${seatTone(owner)} 25%, transparent)`, color: seatTone(owner) }}>{owner === seat ? "Yours" : multi ? `${names[owner] ?? "Taken"}` : "Taken"}</span>
                  ) : mine ? (
                    <span className={`text-[11px] font-extrabold uppercase ${on ? "g-accent" : "g-dim"}`}>{fit ? (on ? <Check className="h-5 w-5" /> : fit.replace(/\d/, "")) : "No spot"}</span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {me && <MyRoster index={index} seat={me} names={null} />}

      {mine && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[color:var(--g-line)] bg-[color:var(--g-bg)]/95 px-3 pb-[max(0.75rem,var(--safe-bottom))] pt-2 backdrop-blur">
          <div className="mx-auto max-w-xl space-y-2">
            {picked !== null && slotOptions.length > 1 && (
              <div className="flex gap-1.5">
                {slotOptions.map((k) => (
                  <button key={k} type="button" onClick={() => setSlotChoice(k)} className={`h-8 flex-1 rounded-full text-[12px] font-extrabold ${slot === k ? "g-btn !min-h-8 !rounded-full" : "g-panel-2"}`}>{k === "FLEX" ? "FLEX" : k.replace(/\d/, "")}</button>
                ))}
              </div>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy || (!isStuck && me!.respins >= SPIN_RESPINS)}
                onClick={() => { sfx("spin"); onAction({ by: seat!, t: "respin" }); }}
                className="g-btn-ghost !min-h-12 shrink-0 px-3"
              >
                <Shuffle className="h-4 w-4" /> {isStuck ? "Free spin" : "Re-spin"}
              </button>
              <button
                type="button"
                disabled={busy || picked === null || !slot}
                onClick={() => { if (picked === null || !slot) return; sfx("lock"); onAction({ by: seat!, t: "pick", row: picked, slot }); }}
                className="g-btn !min-h-12 flex-1"
              >
                {picked === null ? (isStuck ? "Nobody fits. Spin free" : "Pick a player") : `Draft ${player(index, row(index, picked).p).n.split(" ").slice(-1)[0]} → ${slot === "FLEX" ? "FLEX" : (slot ?? "").replace(/\d/, "")}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Your seven spots (names only until the reveal). */
export function MyRoster({ index, seat, names }: { index: PackIndex; seat: SpinState["seatsState"][number]; names: string | null }) {
  const bySlot = new Map(seat.picks.map((p) => [p.slot, p]));
  return (
    <div className="g-panel p-3">
      <p className="mb-2 text-[11px] font-extrabold uppercase tracking-[0.2em] g-dim">{names ?? "Your team"}</p>
      <div className="grid grid-cols-1 gap-1">
        {SPIN_SLOTS.map((s) => {
          const p = bySlot.get(s.key);
          const pl = p ? player(index, row(index, p.row).p) : null;
          const l = p ? spinLabel(index, p.ts) : null;
          return (
            <div key={s.key} className="flex items-center gap-2 rounded-xl g-panel-2 px-2.5 py-1.5">
              <span className="w-11 shrink-0 text-center font-display text-base g-dim">{s.label}</span>
              {pl && l ? (
                <span className="min-w-0 flex-1 truncate text-[14px] font-bold">{pl.n} <span className="text-[11px] font-normal g-dim">{l.season} {l.abbr}</span></span>
              ) : (
                <span className="flex-1 text-[13px] g-dim">—</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** The reveal: round by round, every drafter's pick with his real season. */
export function SpinReveal({
  index,
  result,
  names,
  seat,
  onAgain,
  againLabel = "Play again",
  extra,
}: {
  index: PackIndex;
  result: SpinResult;
  names: string[];
  seat: number | null;
  onAgain?: (() => void) | undefined;
  againLabel?: string;
  extra?: ReactNode;
}) {
  const [shown, setShown] = useState(0);
  const [auto, setAuto] = useState(true);
  const seats = result.totals.length;
  useEffect(() => {
    if (!auto || shown >= SPIN_ROUNDS) return;
    const t = setTimeout(() => { setShown((n) => n + 1); sfx("tick"); }, shown === 0 ? 500 : 1300);
    return () => clearTimeout(t);
  }, [auto, shown]);
  const done = shown >= SPIN_ROUNDS;
  useEffect(() => {
    if (!done) return;
    if (seat !== null && (result.winner === seat || seats === 1)) { confetti(); sfx("win"); }
    else if (seat !== null && result.winner !== null) sfx("lose");
  }, [done, seat, result.winner, seats]);
  const running = result.picks.map((list) => list.slice(0, shown).reduce((n, p) => n + p.pts, 0));
  const order = [...Array(seats).keys()].sort((a, b) => (done ? result.totals[b]! - result.totals[a]! : running[b]! - running[a]!));

  return (
    <div className="space-y-3">
      <div className="g-panel p-3">
        <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.min(seats, 4)}, minmax(0,1fr))` }}>
          {order.map((s) => (
            <div key={s} className="rounded-xl px-2 py-2 text-center" style={{ background: `color-mix(in srgb, ${seatTone(s)} 18%, transparent)` }}>
              <p className="truncate text-[11px] font-bold" style={{ color: seatTone(s) }}>
                {done && result.winner === s && <Crown className="mr-0.5 inline h-3.5 w-3.5" />}{seats === 1 ? "Your team" : s === seat ? "You" : names[s] ?? "Player"}
              </p>
              <p className="font-display text-3xl leading-none tabular-nums">{(done ? result.totals[s]! : running[s]!).toFixed(1)}</p>
              <p className="text-[9px] font-bold uppercase tracking-wide g-dim">PPR pts</p>
            </div>
          ))}
        </div>
        {done && seats > 1 && (
          <p className="mt-2 text-center g-title text-2xl">
            {result.winner === null ? "Dead heat" : result.winner === seat ? "You win" : `${names[result.winner] ?? "Rival"} wins`}
          </p>
        )}
      </div>

      {Array.from({ length: SPIN_ROUNDS }, (_, r) => r).map((r) => {
        if (r >= shown) return null;
        return (
          <div key={r} className="g-panel g-pop p-0">
            <p className="border-b border-[color:var(--g-line)] px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.25em] g-dim">Round {r + 1}</p>
            {result.picks.map((list, s) => {
              const p = list[r];
              if (!p) return null;
              const pl = player(index, row(index, p.row).p);
              const l = spinLabel(index, p.ts);
              const bestPl = p.best && p.best.row !== p.row ? player(index, row(index, p.best.row).p) : null;
              return (
                <div key={s} className="flex items-center gap-3 border-b border-[color:var(--g-line)]/60 px-3 py-2.5 last:border-0">
                  <span className="h-10 w-1 shrink-0 rounded-full" style={{ background: seatTone(s) }} />
                  <Face index={index} p={row(index, p.row).p} size={44} color={l.color} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-bold">{pl.n}</span>
                    <span className="block text-[11px] g-dim">{p.slot.replace(/\d/, "")} · {l.season} {l.name} · {p.gp} games</span>
                    {bestPl ? <span className="block truncate text-[11px] g-dim">Best there: {bestPl.n} ({p.best!.pts.toFixed(1)})</span> : <span className="block text-[11px] font-bold g-good">Best pick on that spin</span>}
                  </span>
                  <span className="shrink-0 font-display text-2xl tabular-nums">{p.pts.toFixed(1)}</span>
                </div>
              );
            })}
          </div>
        );
      })}

      {!done ? (
        <div className="flex gap-2">
          <button type="button" className="g-btn flex-1" onClick={() => { setAuto(false); setShown((n) => n + 1); sfx("tick"); }}>Reveal next <ChevronRight className="h-4 w-4" /></button>
          <button type="button" className="g-btn-ghost" onClick={() => { setAuto(false); setShown(SPIN_ROUNDS); }}>Show all</button>
        </div>
      ) : (
        <div className="space-y-2">
          {extra}
          {onAgain && <button type="button" className="g-btn w-full" onClick={onAgain}><RefreshCw className="h-4 w-4" /> {againLabel}</button>}
        </div>
      )}
    </div>
  );
}
