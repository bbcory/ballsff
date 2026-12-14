import { useMemo, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Clock, Maximize2, Search, X } from "lucide-react";

import { InjuryTag } from "@/components/lab/lab-ui";
import { buildNameIndex, normName, searchPlayers } from "@/lib/lab-ask";
import type { LabIntel } from "@/lib/lab-boards";
import type { LabPlayer } from "@/lib/lab";
import {
  ALL_BOARD, POS_BOARDS, TREND_LABEL, fmt, positionLeaders, minQualifyingGames, volumeFloor, MIN_GAME_SNAP, snapStreaks, trendValue, usageMoves, weeksOf, type TrendKey,
} from "@/lib/trends-board";

import { POSITIONS } from "./positions";
export { POSITIONS };

export function Avatar({ p, size = 40 }: { p: LabPlayer; size?: number }) {
  return p.headshot
    ? <img loading="lazy" decoding="async" src={p.headshot} alt="" style={{ width: size, height: size }} className="shrink-0 rounded-full bg-surface-2 object-cover" />
    : <span style={{ width: size, height: size }} className="flex shrink-0 items-center justify-center rounded-full bg-surface-2 text-[10px] font-bold">{p.pos}</span>;
}

/** Tiny sparkline; null weeks are gaps. */
export function Spark({ values, className = "h-6 w-16" }: { values: (number | null)[]; className?: string }) {
  const nums = values.filter((v): v is number => v != null);
  if (nums.length < 2) return <span className={className} />;
  const min = Math.min(...nums), max = Math.max(...nums), span = max - min || 1;
  const step = 100 / Math.max(1, values.length - 1);
  const pts = values.map((v, i) => (v == null ? null : `${i * step},${30 - ((v - min) / span) * 26 - 2}`));
  const segs: string[][] = [[]];
  for (const p of pts) { if (p) segs.at(-1)!.push(p); else segs.push([]); }
  const up = nums.at(-1)! >= nums[0]!;
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className={className}>
      {segs.filter((s) => s.length > 1).map((s, i) => <polyline key={i} points={s.join(" ")} fill="none" strokeWidth={2.5} vectorEffect="non-scaling-stroke" className={up ? "stroke-success" : "stroke-destructive"} />)}
    </svg>
  );
}

export function Delta({ v, unit = "" }: { v: number | null; unit?: string }) {
  if (v == null || v === 0) return <span className="text-muted-foreground">—</span>;
  const up = v > 0;
  return <span className={`inline-flex items-center font-semibold tabular-nums ${up ? "text-success" : "text-destructive"}`}>{up ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}{Math.abs(Math.round(v * 10) / 10)}{unit}</span>;
}

/** Sticky search bar with live results and recent history. */
export function TrendSearch({ players, intel, pos, recent, onPick, onClearRecent, placeholder = "Search a player or team (DET)", exclude }: {
  players: LabPlayer[]; intel: LabIntel | null; pos: string; recent: LabPlayer[]; onPick: (p: LabPlayer) => void; onClearRecent?: () => void; placeholder?: string; exclude?: Set<string>;
}) {
  const [q, setQ] = useState("");
  const [focus, setFocus] = useState(false);
  const pool = useMemo(() => players.filter((p) => ["QB", "RB", "WR", "TE"].includes(p.pos) && (pos === "ALL" || p.pos === pos) && !exclude?.has(p.id)), [players, pos, exclude]);
  const index = useMemo(() => buildNameIndex(pool.map((p, i) => ({ id: p.id, name: p.name, rank: i }))), [pool]);
  const byId = useMemo(() => new Map(pool.map((p) => [p.id, p])), [pool]);
  const hits = useMemo(() => {
    const t = normName(q).toUpperCase();
    if (t.length >= 2 && t.length <= 3 && pool.some((p) => p.team === t)) return pool.filter((p) => p.team === t).sort((a, b) => b.value - a.value).slice(0, 10);
    return searchPlayers(q, index, 10).map((r) => byId.get(r.id)).filter((p): p is LabPlayer => !!p);
  }, [q, pool, index, byId]);
  const pick = (p: LabPlayer) => { onPick(p); setQ(""); setFocus(false); };
  const last = (p: LabPlayer) => {
    const w = weeksOf(intel, p.id).at(-1);
    if (!w) return "No games yet";
    const snap = trendValue(intel, p.id, w.w, "snap");
    return `W${w.w}: ${w.ppr} pts${snap != null ? ` · ${Math.round(snap)}% snaps` : ""}`;
  };
  return (
    <div className="relative">
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-primary" />
        <input value={q} onChange={(e) => setQ(e.target.value)} onFocus={() => setFocus(true)} onBlur={() => setTimeout(() => setFocus(false), 150)} placeholder={placeholder}
          className="h-12 w-full rounded-2xl border border-primary/40 bg-surface-1 pl-11 pr-10 text-base outline-none focus:border-primary" />
        {q && <button type="button" aria-label="Clear" onClick={() => setQ("")} className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground"><X className="h-4 w-4" /></button>}
      </div>
      {q.trim() && focus && (
        <div className="absolute inset-x-0 top-full z-20 mt-1 max-h-[60dvh] overflow-y-auto rounded-2xl border border-border bg-popover p-1 shadow-xl">
          {hits.map((p) => (
            <button key={p.id} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(p)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left active:bg-surface-2">
              <Avatar p={p} size={36} />
              <span className="min-w-0 flex-1"><span className="flex items-center gap-1.5 truncate text-sm font-semibold">{p.name}<InjuryTag injury={p.injury} /></span><span className="block text-[11px] text-muted-foreground">{p.pos} · {p.team || "FA"} · {last(p)}</span></span>
            </button>
          ))}
          {!hits.length && <p className="px-3 py-4 text-center text-sm text-muted-foreground">No match. Try a last name or team code.</p>}
        </div>
      )}
      {!q && recent.length > 0 && (
        <div className="mt-2 flex items-center gap-2 overflow-x-auto pb-1">
          <Clock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          {recent.map((p) => (
            <button key={p.id} type="button" onClick={() => pick(p)} className="flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-surface-1 py-1 pl-1 pr-2.5 text-xs font-semibold">
              <Avatar p={p} size={22} />{p.name.split(" ").slice(-1)[0]}
            </button>
          ))}
          {onClearRecent && <button type="button" onClick={onClearRecent} className="shrink-0 text-[11px] text-muted-foreground">Clear</button>}
        </div>
      )}
    </div>
  );
}

function Board({ players, intel, pos, keys, onPick }: { players: LabPlayer[]; intel: LabIntel | null; pos: string; keys: TrendKey[]; onPick: (p: LabPlayer) => void }) {
  const [k, setK] = useState(0);
  const [limit, setLimit] = useState(5);
  const [win, setWin] = useState(0);
  const [minSnap, setMinSnap] = useState(0);
  const [healthy, setHealthy] = useState(false);
  const [full, setFull] = useState(false);
  const key = keys[k % keys.length]!;
  const all = useMemo(() => positionLeaders(players, intel, pos, key, full ? 150 : 50, { window: win, minSnap, healthy }), [players, intel, pos, key, win, minSnap, healthy, full]);
  const rows = full ? all : all.slice(0, limit);
  const pill = (on: boolean) => `shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${on ? "bg-primary/20 text-primary" : "bg-surface-2 text-muted-foreground"}`;
  const wrap = full ? "fixed inset-0 z-[80] overflow-y-auto bg-background px-3 pb-[calc(var(--safe-bottom,0px)+1rem)] pt-[calc(var(--safe-top,0px)+0.75rem)]" : "rounded-2xl border border-border bg-surface-1 p-3";
  return (
    <section className={wrap} data-no-swipe-back={full ? "" : undefined}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{pos === "ALL" ? "All skill" : pos} leaders · {win ? `last ${win}` : "season"}</h3>
          <p className="text-[10px] text-muted-foreground">Min {minQualifyingGames(win, intel?.lastWeek ?? 0)} games at {Math.max(minSnap, MIN_GAME_SNAP)}%+ snaps{volumeFloor(key, pos) ? ` · ${volumeFloor(key, pos)!.min}+ ${({ routes: "routes", tgt: "targets", car: "carries", att: "attempts" } as const)[volumeFloor(key, pos)!.field]}/game` : ""}</p>
        </div>
        <button type="button" aria-label={full ? "Close full screen" : "Expand"} onClick={() => setFull((f) => !f)} className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-2 text-muted-foreground">{full ? <X className="h-4 w-4" /> : <Maximize2 className="h-3.5 w-3.5" />}</button>
      </div>
      <div className="mb-1.5 flex items-center gap-1 overflow-x-auto">
        {([[3, "L3"], [5, "L5"], [10, "L10"], [0, "Season"]] as const).map(([n, l]) => <button key={n} type="button" onClick={() => setWin(n)} className={pill(win === n)}>{l}</button>)}
        <span className="mx-1 h-3 w-px shrink-0 bg-border" />
        {([[0, "Any snaps"], [50, "50%+ snaps"], [70, "70%+"]] as const).map(([n, l]) => <button key={n} type="button" onClick={() => setMinSnap(n)} className={pill(minSnap === n)}>{l}</button>)}
        <button type="button" onClick={() => setHealthy((h) => !h)} className={pill(healthy)}>Healthy only</button>
      </div>
      {minSnap > 0 && <p className="mb-1.5 text-[10px] text-muted-foreground">Games under {minSnap}% snaps (early exits, cameos) are left out of the average.</p>}
      <div className="mb-2 flex gap-1 overflow-x-auto">
        {keys.map((x, i) => (
          <button key={x} type="button" onClick={() => setK(i)} className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${i === k % keys.length ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>{TREND_LABEL[x]}</button>
        ))}
      </div>
      {rows.length === 0 && <p className="py-3 text-center text-xs text-muted-foreground">Not available from the current source yet.</p>}
      {rows.map((r, i) => (
        <button key={r.player.id} type="button" onClick={() => onPick(r.player)} className="flex w-full items-center gap-2.5 border-b border-border py-1.5 text-left last:border-0">
          <span className="w-4 font-display text-sm text-muted-foreground">{i + 1}</span>
          <Avatar p={r.player} size={30} />
          <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{r.player.name}</span><span className="text-[10px] text-muted-foreground">{r.player.pos} · {r.player.team}</span></span>
          <Spark values={r.spark} />
          <span className="w-12 text-right font-display text-base tabular-nums">{fmt(key, r.value)}</span>
        </button>
      ))}
      {!full && all.length > 5 && <div className="mt-2 flex gap-2">
        {limit < all.length && <button type="button" onClick={() => setLimit((l) => Math.min(all.length, l < 15 ? 15 : l + 15))} className="flex-1 rounded-xl bg-surface-2 py-2 text-xs font-semibold text-foreground">Show more ({all.length - limit} left)</button>}
        {limit > 5 && <button type="button" onClick={() => setLimit(5)} className="flex-1 rounded-xl border border-border py-2 text-xs font-semibold text-muted-foreground">Top 5 only</button>}
      </div>}
    </section>
  );
}

/** What the page shows before a player is picked. */
export function TrendsLanding({ players, intel, pos, onPick }: { players: LabPlayer[]; intel: LabIntel | null; pos: string; onPick: (p: LabPlayer) => void }) {
  const moves = useMemo(() => usageMoves(players, intel, pos, 10), [players, intel, pos]);
  const ups = useMemo(() => snapStreaks(players, intel, pos, "up"), [players, intel, pos]);
  const downs = useMemo(() => snapStreaks(players, intel, pos, "down"), [players, intel, pos]);
  const boards = pos === "ALL" ? [ALL_BOARD] : [POS_BOARDS[pos] ?? ALL_BOARD];
  return (
    <div className="space-y-3">
      <section>
        <h3 className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Biggest usage moves{intel?.lastWeek ? ` · Week ${intel.lastWeek}` : ""}</h3>
        {moves.length === 0 ? <p className="rounded-2xl border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground">No big role changes recorded last game.</p> : (
          <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1">
            {moves.map((m) => (
              <button key={m.player.id} type="button" onClick={() => onPick(m.player)} className="w-36 shrink-0 rounded-2xl border border-border bg-surface-1 p-2.5 text-left">
                <div className="flex items-center gap-2"><Avatar p={m.player} size={32} /><span className="min-w-0"><span className="block truncate text-xs font-semibold">{m.player.name}</span><span className="text-[10px] text-muted-foreground">{m.player.pos} · {m.player.team}</span></span></div>
                <div className="mt-2 text-[10px] uppercase text-muted-foreground">{TREND_LABEL[m.key]}</div>
                <div className="flex items-baseline justify-between"><span className="text-xs tabular-nums text-muted-foreground">{fmt(m.key, m.before)} → <b className="text-foreground">{fmt(m.key, m.now)}</b></span><Delta v={m.delta} /></div>
              </button>
            ))}
          </div>
        )}
      </section>
      {boards.map((keys) => <Board key={pos + keys.join()} players={players} intel={intel} pos={pos} keys={keys} onPick={onPick} />)}
      {pos !== "QB" && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Streak title="Snaps rising 3 straight" rows={ups} onPick={onPick} />
          <Streak title="Snaps falling 3 straight" rows={downs} onPick={onPick} />
        </div>
      )}
    </div>
  );
}

function Streak({ title, rows, onPick }: { title: string; rows: { player: LabPlayer; values: number[] }[]; onPick: (p: LabPlayer) => void }) {
  return (
    <section className="rounded-2xl border border-border bg-surface-1 p-3">
      <h3 className="mb-1 text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{title}</h3>
      {rows.length === 0 && <p className="py-2 text-xs text-muted-foreground">Nobody right now.</p>}
      {rows.map((r) => (
        <button key={r.player.id} type="button" onClick={() => onPick(r.player)} className="flex w-full items-center gap-2 border-b border-border py-1.5 text-left last:border-0">
          <Avatar p={r.player} size={26} />
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">{r.player.name}</span>
          <span className="text-[11px] tabular-nums text-muted-foreground">{r.values.map((v) => Math.round(v)).join(" → ")}%</span>
        </button>
      ))}
    </section>
  );
}
