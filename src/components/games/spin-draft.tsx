/**
 * Spin Draft screens, built to fit one phone screen without scrolling:
 * - SpinTable: compact spin banner, your seven spots as a strip, position tabs and a
 *   two-column player grid (players stay hidden until the spin lands), fixed action bar.
 * - SpinReveal: one round at a time on a focus card, then SpinSummary (letter grade,
 *   your team, the best team your spins allowed, standings in rooms).
 * Used by solo (/games/spin) and multiplayer rooms (/games/room/$id).
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, ChevronRight, Crown, Shuffle, X } from "lucide-react";

import { player, row, type PackIndex } from "@/lib/games/pack";
import {
  bestPossible,
  currentSpin,
  openSlots,
  pickable,
  slotFor,
  spinGrade,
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
const POSITIONS = ["QB", "RB", "WR", "TE"] as const;
type Pos = (typeof POSITIONS)[number];
const slotShort = (k: string) => (k === "FLEX" ? "FLX" : k.replace(/\d/, ""));
const fitsOf = (k: string) => (SPIN_SLOTS.find((s) => s.key === k)?.fits ?? []) as readonly string[];

/** Back to the top of whatever scrolls (the window and any scrolling parent). */
export function scrollToTop(el: HTMLElement | null) {
  if (typeof window === "undefined") return;
  window.scrollTo({ top: 0, behavior: "auto" });
  let p = el?.parentElement ?? null;
  while (p) {
    if (p.scrollTop > 0) p.scrollTop = 0;
    p = p.parentElement;
  }
}

/** Compact team-season banner; shuffles through teams for a beat when the spin changes. */
function SpinBanner({ index, ts, spinning }: { index: PackIndex; ts: number; spinning: boolean }) {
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
      className={`relative flex h-[76px] items-center gap-3 overflow-hidden rounded-2xl border border-[color:var(--g-line)] px-4 ${spinning ? "" : "g-pop"}`}
      style={{ background: `linear-gradient(120deg, ${l.color} 0%, color-mix(in srgb, ${l.color2} 50%, #0b0b10) 100%)` }}
    >
      <div className="pointer-events-none absolute inset-0 opacity-25" style={{ background: "repeating-linear-gradient(115deg, transparent 0 18px, rgba(255,255,255,.08) 18px 20px)" }} />
      <span className="relative font-display text-5xl leading-none text-white drop-shadow-[0_3px_0_rgba(0,0,0,.45)]">{l.season}</span>
      <span className="relative min-w-0 flex-1 g-title text-2xl leading-tight text-white drop-shadow-[0_2px_0_rgba(0,0,0,.45)]">{l.name}</span>
    </div>
  );
}

/** Your seven spots in one row: filled spots show the player's last name. */
function SlotStrip({ index, seat, highlight }: { index: PackIndex; seat: SpinState["seatsState"][number]; highlight: SpinSlot | null }) {
  const bySlot = new Map(seat.picks.map((p) => [p.slot, p]));
  return (
    <div className="grid grid-cols-7 gap-1">
      {SPIN_SLOTS.map((s) => {
        const p = bySlot.get(s.key);
        const last = p ? player(index, row(index, p.row).p).n.split(" ").slice(-1)[0] : "";
        return (
          <div key={s.key} className={`flex h-11 flex-col items-center justify-center rounded-lg px-0.5 text-center ${p ? "g-panel" : "border border-dashed border-[color:var(--g-line)]"} ${highlight === s.key ? "ring-2 ring-[color:var(--ga)]" : ""}`}>
            <span className="text-[9px] font-extrabold uppercase tracking-wide g-dim">{slotShort(s.key)}</span>
            <span className={`w-full truncate text-[10px] font-bold leading-tight ${p ? "" : "g-dim"}`}>{p ? last : "—"}</span>
          </div>
        );
      })}
    </div>
  );
}

/** The draft table. Everything fits one phone screen; the action bar is fixed at the bottom. */
export function SpinTable({
  index,
  state,
  seat,
  names,
  onAction,
  busy,
  onNudge,
  onQuit,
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
  /** Solo: quit this draft (the X). */
  onQuit?: (() => void) | undefined;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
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
  const [tab, setTab] = useState<Pos>("QB");
  const lastTs = useRef<number | null>(null);
  const open = me ? openSlots(me) : [];
  const posOpen = (pos: string) => open.some((k) => fitsOf(k).includes(pos));
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const i of roster) { const pos = spinPos(player(index, row(index, i).p).p); c[pos] = (c[pos] ?? 0) + 1; }
    return c;
  }, [index, roster]);

  // A new spin: back to the top, hide the players until it lands, open the first useful tab.
  useLayoutEffect(() => {
    if (lastTs.current === ts) return;
    lastTs.current = ts;
    setPicked(null);
    setSlotChoice(null);
    setSpinning(true);
    scrollToTop(rootRef.current);
    const has = (p: Pos) => (counts[p] ?? 0) > 0;
    const own = (p: Pos) => open.some((k) => k !== "FLEX" && fitsOf(k).includes(p));
    setTab(POSITIONS.find((p) => has(p) && (!me || own(p))) ?? POSITIONS.find((p) => has(p) && (!me || posOpen(p))) ?? "QB");
    sfx("spin");
    const t = setTimeout(() => { setSpinning(false); sfx("stamp"); }, 950);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ts]);

  const takenBy = useMemo(() => {
    const m = new Map<number, number>();
    state.seatsState.forEach((s, i) => s.picks.forEach((p) => m.set(p.row, i)));
    return m;
  }, [state]);
  const multi = state.seats > 1;
  const pickedPos = picked !== null ? player(index, row(index, picked).p).p : "";
  const slotOptions = picked !== null && me ? SPIN_SLOTS.filter((s) => open.includes(s.key) && fitsOf(s.key).includes(spinPos(pickedPos))).map((s) => s.key) : [];
  const slot = slotChoice && slotOptions.includes(slotChoice) ? slotChoice : (picked !== null && me ? slotFor(me, pickedPos) : null);
  const list = roster.filter((i) => spinPos(player(index, row(index, i).p).p) === tab);
  const picksAway = seat !== null && onClock !== null && !mine ? state.order.indexOf(seat) - state.order.indexOf(onClock) : -1;
  const color = spinLabel(index, ts).color;

  return (
    <div ref={rootRef} className="space-y-2 pb-24">
      <div className="flex items-center gap-2">
        <p className="g-title text-2xl leading-none">Round {Math.min(state.round + 1, SPIN_ROUNDS)}<span className="g-dim">/{SPIN_ROUNDS}</span></p>
        {multi ? (
          <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto [scrollbar-width:none]">
            {state.order.map((s) => (
              <span key={s} className={`flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold ${s === onClock ? "g-glow" : "opacity-60"}`} style={{ borderColor: seatTone(s) }}>
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: seatTone(s) }} />
                {s === seat ? "You" : (names[s] ?? "Player").split(" ")[0]}
              </span>
            ))}
          </div>
        ) : (
          <span className="flex-1" />
        )}
        {me && <span className="shrink-0 text-[11px] font-bold g-dim">{SPIN_RESPINS - me.respins} re-spin{SPIN_RESPINS - me.respins === 1 ? "" : "s"}</span>}
        {onQuit && (
          <button type="button" aria-label="Quit this draft" onClick={onQuit} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full g-panel-2"><X className="h-4 w-4" /></button>
        )}
      </div>

      <SpinBanner index={index} ts={ts} spinning={spinning} />
      {me && <SlotStrip index={index} seat={me} highlight={slot} />}

      {!mine && onClock !== null && (
        <div className="g-panel flex items-center justify-between gap-2 px-3 py-2">
          <div className="min-w-0">
            <p className="truncate font-display text-lg leading-tight">{names[onClock] ?? "Your rival"} is picking</p>
            <p className="text-[11px] g-dim">{picksAway > 0 ? `You're up in ${picksAway} pick${picksAway === 1 ? "" : "s"}.` : seat !== null ? "You're up next round." : "Watching."}</p>
          </div>
          {onNudge && <button type="button" className="g-btn-ghost !min-h-9 shrink-0 text-[12px]" onClick={onNudge}>Pick for them</button>}
        </div>
      )}

      <div className="grid grid-cols-4 gap-1">
        {POSITIONS.map((p) => {
          const has = (counts[p] ?? 0) > 0;
          const need = me ? posOpen(p) : true;
          return (
            <button key={p} type="button" disabled={!has} onClick={() => { sfx("tap"); setTab(p); }}
              className={`relative h-9 rounded-full text-[12px] font-extrabold ${tab === p ? "g-btn !min-h-9 !rounded-full" : "g-panel-2"} ${!has || !need ? "opacity-45" : ""}`}>
              {p} <span className="font-mono text-[10px] opacity-70">{counts[p] ?? 0}</span>
              {need && has && me && tab !== p && <span className="absolute right-2 top-1.5 h-1.5 w-1.5 rounded-full bg-[color:var(--ga)]" />}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        {spinning
          ? Array.from({ length: 6 }, (_, i) => <div key={i} className="h-[58px] rounded-xl g-panel-2 opacity-60" />)
          : list.map((i) => {
              const r = row(index, i);
              const p = player(index, r.p);
              const owner = takenBy.get(i);
              const ok = canTake.has(i);
              const on = picked === i;
              return (
                <button
                  key={i}
                  type="button"
                  disabled={!ok || busy}
                  onClick={() => { sfx("tap"); setPicked(on ? null : i); setSlotChoice(null); }}
                  className={`flex h-[58px] items-center gap-2 rounded-xl px-2 text-left g-rise ${on ? "g-panel ring-2 ring-[color:var(--ga)]" : "g-panel-2"} ${!ok && mine ? "opacity-40" : ""}`}
                >
                  <Face index={index} p={r.p} size={40} color={color} />
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-[13px] font-bold leading-tight ${owner !== undefined ? "line-through" : ""}`}>{p.n}</span>
                    <span className="block truncate text-[10px] g-dim">
                      {owner !== undefined ? (owner === seat ? "Yours" : multi ? `Taken by ${(names[owner] ?? "").split(" ")[0]}` : "Taken") : `${spinPos(p.p)}${p.j ? ` · #${p.j}` : ""}`}
                    </span>
                  </span>
                  {on && <Check className="h-4 w-4 shrink-0 g-accent" />}
                </button>
              );
            })}
        {!spinning && list.length === 0 && <p className="col-span-2 py-4 text-center text-[12px] g-dim">No {tab}s on this roster.</p>}
      </div>
      {!spinning && mine && !posOpen(tab) && list.length > 0 && <p className="text-center text-[11px] g-dim">Your {tab} spots are full. Try another tab.</p>}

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
              <button type="button" disabled={busy || spinning || (!isStuck && me!.respins >= SPIN_RESPINS)} onClick={() => { sfx("spin"); onAction({ by: seat!, t: "respin" }); }} className="g-btn-ghost !min-h-12 shrink-0 px-3">
                <Shuffle className="h-4 w-4" /> {isStuck ? "Free spin" : "Re-spin"}
              </button>
              <button type="button" disabled={busy || spinning || picked === null || !slot} onClick={() => { if (picked === null || !slot) return; sfx("lock"); onAction({ by: seat!, t: "pick", row: picked, slot }); }} className="g-btn !min-h-12 flex-1">
                {picked === null ? (isStuck ? "Nobody fits. Spin free" : "Pick a player") : `Draft ${player(index, row(index, picked).p).n.split(" ").slice(-1)[0]} → ${slot === "FLEX" ? "FLEX" : (slot ?? "").replace(/\d/, "")}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Round-by-round reveal on one focus card, then the summary. */
export function SpinReveal({
  index,
  result,
  names,
  seat,
  footer,
  board,
  startAtSummary = false,
  onSummary,
}: {
  index: PackIndex;
  result: SpinResult;
  names: string[];
  seat: number | null;
  /** Buttons under the summary (New draft, Rematch…). */
  footer?: ReactNode;
  /** Extra summary block (solo: best teams this week). */
  board?: ReactNode;
  /** Already watched: go straight to the summary. */
  startAtSummary?: boolean;
  onSummary?: (() => void) | undefined;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(startAtSummary ? SPIN_ROUNDS : 1);
  const [auto, setAuto] = useState(!startAtSummary);
  const seats = result.totals.length;
  const done = shown >= SPIN_ROUNDS;
  useEffect(() => {
    if (!auto || done) return;
    const t = setTimeout(() => { setShown((n) => n + 1); sfx("tick"); }, 1600);
    return () => clearTimeout(t);
  }, [auto, shown, done]);
  useEffect(() => {
    scrollToTop(rootRef.current);
    if (!done) return;
    onSummary?.();
    if (startAtSummary) return;
    if (seat !== null && (result.winner === seat || seats === 1)) { confetti(); sfx("win"); }
    else if (seat !== null && result.winner !== null) sfx("lose");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  if (done) return <div ref={rootRef}><SpinSummary index={index} result={result} names={names} seat={seat} footer={footer} board={board} /></div>;

  const r = shown - 1;
  const running = result.picks.map((list) => list.slice(0, shown).reduce((n, p) => n + p.pts, 0));
  return (
    <div ref={rootRef} className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="g-title text-2xl">The reveal</p>
        <div className="flex gap-1">{Array.from({ length: SPIN_ROUNDS }, (_, i) => <span key={i} className={`h-1.5 w-5 rounded-full ${i < shown ? "bg-[color:var(--ga)]" : "g-panel-2"}`} />)}</div>
      </div>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.min(seats, 4)}, minmax(0,1fr))` }}>
        {[...Array(seats).keys()].map((s) => (
          <div key={s} className="rounded-xl px-2 py-1.5 text-center" style={{ background: `color-mix(in srgb, ${seatTone(s)} 16%, transparent)` }}>
            <p className="truncate text-[10px] font-bold" style={{ color: seatTone(s) }}>{seats === 1 ? "Your team" : s === seat ? "You" : names[s] ?? "Player"}</p>
            <p className="font-display text-2xl leading-none tabular-nums">{running[s]!.toFixed(1)}</p>
          </div>
        ))}
      </div>
      <div key={r} className="g-panel g-pop overflow-hidden p-0">
        <p className="border-b border-[color:var(--g-line)] px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.25em] g-dim">Round {r + 1}</p>
        {result.picks.map((list, s) => {
          const p = list[r];
          if (!p) return null;
          const pl = player(index, row(index, p.row).p);
          const l = spinLabel(index, p.ts);
          const bestPl = p.best && p.best.row !== p.row ? player(index, row(index, p.best.row).p) : null;
          return (
            <div key={s} className="flex items-center gap-3 border-b border-[color:var(--g-line)]/60 px-3 py-3 last:border-0">
              <span className="h-12 w-1 shrink-0 rounded-full" style={{ background: seatTone(s) }} />
              <Face index={index} p={row(index, p.row).p} size={seats > 2 ? 40 : 56} color={l.color} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-bold">{pl.n} <span className="text-[11px] font-normal g-dim">{slotShort(p.slot)}</span></span>
                <span className="block text-[11px] g-dim">{l.season} {l.name} · {p.gp} games</span>
                {bestPl ? <span className="block truncate text-[11px] g-dim">Best there: {bestPl.n} ({p.best!.pts.toFixed(1)})</span> : <span className="block text-[11px] font-bold g-good">Best pick on that spin</span>}
              </span>
              <span className="shrink-0 font-display text-3xl tabular-nums">{p.pts.toFixed(1)}</span>
            </div>
          );
        })}
      </div>
      <div className="flex gap-2">
        <button type="button" className="g-btn flex-1" onClick={() => { setAuto(false); setShown((n) => n + 1); sfx("tick"); }}>{shown === SPIN_ROUNDS - 1 ? "Results" : "Next"} <ChevronRight className="h-4 w-4" /></button>
        <button type="button" className="g-btn-ghost" onClick={() => { setAuto(false); setShown(SPIN_ROUNDS); }}>Skip</button>
      </div>
    </div>
  );
}

function GradeBadge({ grade, size = "lg" }: { grade: string; size?: "lg" | "sm" }) {
  const tone = grade.startsWith("A") ? "var(--g-good)" : grade.startsWith("B") ? "var(--ga)" : grade.startsWith("C") ? "#f59e0b" : "var(--g-bad)";
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-2xl font-display leading-none ${size === "lg" ? "h-20 w-20 text-5xl" : "h-9 w-9 text-xl"}`} style={{ background: `color-mix(in srgb, ${tone} 22%, transparent)`, color: tone, boxShadow: `inset 0 0 0 2px ${tone}` }}>
      {grade}
    </span>
  );
}

/** Results: grade, your team, the best team your spins allowed; standings in rooms. */
export function SpinSummary({ index, result, names, seat, footer, board }: { index: PackIndex; result: SpinResult; names: string[]; seat: number | null; footer?: ReactNode; board?: ReactNode }) {
  const seats = result.totals.length;
  const me = seat ?? 0;
  // Shown in roster order (QB, RB, RB, WR, WR, TE, FLEX), not draft order.
  const slotIdx = (k: string) => SPIN_SLOTS.findIndex((x) => x.key === k);
  const order = result.picks[me]!.map((_, i) => i).sort((x, y) => slotIdx(result.picks[me]![x]!.slot) - slotIdx(result.picks[me]![y]!.slot));
  const mine = order.map((i) => result.picks[me]![i]!);
  const best = bestPossible(mine);
  const g = spinGrade(result.totals[me]!, best.total);
  const [showBest, setShowBest] = useState(false);
  return (
    <div className="space-y-2.5">
      <div className="g-panel flex items-center gap-4 p-4">
        <GradeBadge grade={g.grade} />
        <div className="min-w-0 flex-1">
          {seats > 1 && <p className="g-title text-2xl leading-tight">{result.winner === null ? "Dead heat" : result.winner === seat ? "You win" : `${names[result.winner] ?? "Rival"} wins`}</p>}
          <p className="font-display text-4xl leading-none tabular-nums">{result.totals[me]!.toFixed(1)} <span className="text-base g-dim">pts</span></p>
          <p className="mt-1 text-[12px] g-dim">{g.pct}% of the best team your spins allowed ({best.total.toFixed(1)})</p>
        </div>
      </div>

      {seats > 1 && (
        <div className="g-panel p-2">
          {result.standings.map((s, place) => (
            <div key={s} className="flex items-center gap-2 rounded-xl px-2 py-1.5">
              <span className="w-4 font-display text-lg g-dim">{place + 1}</span>
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: seatTone(s) }} />
              <span className="min-w-0 flex-1 truncate text-[14px] font-bold">{s === seat ? "You" : names[s] ?? "Player"}{result.winner === s && <Crown className="ml-1 inline h-4 w-4 g-accent" />}</span>
              <GradeBadge grade={spinGrade(result.totals[s]!, bestPossible(result.picks[s]!).total).grade} size="sm" />
              <span className="w-16 text-right font-display text-xl tabular-nums">{result.totals[s]!.toFixed(1)}</span>
            </div>
          ))}
        </div>
      )}

      <div className="g-panel overflow-hidden p-0">
        <p className="border-b border-[color:var(--g-line)] px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.25em] g-dim">Your team</p>
        {mine.map((p, i) => {
          const l = spinLabel(index, p.ts);
          const hit = !p.best || p.best.row === p.row;
          return (
            <div key={i} className="flex items-center gap-2 border-b border-[color:var(--g-line)]/50 px-3 py-1.5 last:border-0">
              <span className="w-8 shrink-0 text-[10px] font-extrabold g-dim">{slotShort(p.slot)}</span>
              <span className="min-w-0 flex-1 truncate text-[13px] font-bold">{player(index, row(index, p.row).p).n} <span className="text-[11px] font-normal g-dim">{l.season} {l.abbr}</span></span>
              {hit && <Check className="h-3.5 w-3.5 shrink-0 g-good" />}
              <span className="w-12 shrink-0 text-right font-display text-lg tabular-nums">{p.pts.toFixed(1)}</span>
            </div>
          );
        })}
      </div>

      <div className="g-panel overflow-hidden p-0">
        <button type="button" onClick={() => setShowBest((v) => !v)} className="flex w-full items-center justify-between px-3 py-2">
          <span className="text-[10px] font-extrabold uppercase tracking-[0.25em] g-dim">Best possible team · {best.total.toFixed(1)}</span>
          <ChevronDown className={`h-4 w-4 g-dim transition-transform ${showBest ? "rotate-180" : ""}`} />
        </button>
        {showBest && best.picks.map((p, i) => {
          const l = spinLabel(index, p.ts);
          const same = mine[i]?.row === p.row;
          return (
            <div key={i} className="flex items-center gap-2 border-t border-[color:var(--g-line)]/50 px-3 py-1.5">
              <span className="w-8 shrink-0 text-[10px] font-extrabold g-dim">{slotShort(p.slot)}</span>
              <span className={`min-w-0 flex-1 truncate text-[13px] font-bold ${same ? "g-good" : ""}`}>{player(index, row(index, p.row).p).n} <span className="text-[11px] font-normal g-dim">{l.season} {l.abbr}</span></span>
              <span className="w-12 shrink-0 text-right font-display text-lg tabular-nums">{p.pts.toFixed(1)}</span>
            </div>
          );
        })}
      </div>

      {board}
      {footer}
    </div>
  );
}
