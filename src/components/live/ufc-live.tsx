import { useEffect, useRef, useState } from "react";

import type { UfcFight } from "@/lib/ufc-types";

/**
 * Live fight tracker. The public feed only publishes running totals every few
 * seconds, so each refresh is compared with the last one and the difference
 * becomes a short "moment" card (knockdown, strike flurry, takedown, sub try).
 * Round-by-round splits come from the totals at each round change. Everything
 * is kept per fight in session storage so reopening the screen keeps history.
 */

type Moment = { id: string; round: number; clock: string; side: 0 | 1; kind: "kd" | "strikes" | "td" | "sub" | "rev" | "round"; text: string; big: boolean };
type Snapshot = Record<string, number[]>;
type Saved = { last: Snapshot | null; lastRound: number; baselines: Record<number, Snapshot>; moments: Moment[] };

const TRACK = ["Knockdowns", "Sig. strikes", "Head", "Body", "Legs", "Takedowns", "Sub attempts", "Reversals"];

function snap(fight: UfcFight): Snapshot {
  const out: Snapshot = {};
  for (const s of fight.stats) if (TRACK.includes(s.label)) out[s.label] = [s.raw[0] ?? 0, s.raw[1] ?? 0];
  return out;
}

function parseClock(c: string) {
  const m = /^(\d+):(\d{2})$/.exec(c.trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** Counts the round clock down between refreshes so it feels live. */
function useTickingClock(clock: string, live: boolean) {
  const [now, setNow] = useState(() => Date.now());
  const anchor = useRef({ secs: parseClock(clock), at: Date.now() });
  useEffect(() => { anchor.current = { secs: parseClock(clock), at: Date.now() }; }, [clock]);
  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [live]);
  const { secs, at } = anchor.current;
  if (secs == null) return clock;
  const left = Math.max(0, secs - Math.floor((now - at) / 1000));
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
}

function describe(fight: UfcFight, prev: Snapshot, next: Snapshot): Array<Omit<Moment, "id" | "round" | "clock">> {
  const out: Array<Omit<Moment, "id" | "round" | "clock">> = [];
  const names = fight.fighters.map((f) => f.name.split(" ").slice(-1)[0] ?? f.name);
  const d = (label: string, i: number) => (next[label]?.[i] ?? 0) - (prev[label]?.[i] ?? 0);
  for (const i of [0, 1] as const) {
    const me = names[i];
    const them = names[i ? 0 : 1];
    const kd = d("Knockdowns", i);
    if (kd > 0) out.push({ side: i, kind: "kd", big: true, text: `${me} drops ${them}!${kd > 1 ? ` (${kd} knockdowns)` : ""}` });
    const td = d("Takedowns", i);
    if (td > 0) out.push({ side: i, kind: "td", big: false, text: `${me} lands ${td > 1 ? `${td} takedowns` : "a takedown"}` });
    const sub = d("Sub attempts", i);
    if (sub > 0) out.push({ side: i, kind: "sub", big: true, text: `${me} goes for a submission` });
    const rev = d("Reversals", i);
    if (rev > 0) out.push({ side: i, kind: "rev", big: false, text: `${me} reverses position` });
    const sig = d("Sig. strikes", i);
    if (sig >= 3) {
      const where = [["Head", "head"], ["Body", "body"], ["Legs", "legs"]]
        .map(([l, w]) => [d(l ?? "", i), w] as const)
        .filter(([n]) => n > 0)
        .sort((a, b) => b[0] - a[0])
        .map(([n, w]) => `${n} ${w}`)
        .join(", ");
      out.push({ side: i, kind: "strikes", big: sig >= 10, text: `${me} lands ${sig} sig. strikes${where ? ` · ${where}` : ""}` });
    }
  }
  return out;
}

function useFightMoments(fight: UfcFight) {
  const key = `ufc-live:${fight.id}`;
  const [state, setState] = useState<Saved>({ last: null, lastRound: 0, baselines: {}, moments: [] });
  const loaded = useRef(false);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(key);
      if (raw) setState(JSON.parse(raw) as Saved);
    } catch { /* ignore */ }
    loaded.current = true;
  }, [key]);

  useEffect(() => {
    if (!loaded.current || !fight.stats.length) return;
    setState((prev) => {
      const next = snap(fight);
      const round = fight.period || 1;
      const clock = fight.clock;
      const baselines = { ...prev.baselines };
      const moments = [...prev.moments];
      if (!baselines[round]) baselines[round] = round === 1 ? {} : (prev.last ?? next);
      if (round !== prev.lastRound && prev.lastRound) {
        moments.unshift({ id: `r${round}`, round, clock: "", side: 0, kind: "round", big: false, text: `Round ${round} underway` });
      }
      if (prev.last) {
        const stamp = Date.now();
        describe(fight, prev.last, next).forEach((m, i) => moments.unshift({ ...m, id: `${stamp}-${i}`, round, clock }));
      }
      const out: Saved = { last: next, lastRound: round, baselines, moments: moments.slice(0, 40) };
      try { sessionStorage.setItem(key, JSON.stringify(out)); } catch { /* ignore */ }
      return out;
    });
  }, [fight, key]);

  return state;
}

export function UfcLiveTracker({ fight }: { fight: UfcFight }) {
  const [a, b] = fight.fighters;
  const clock = useTickingClock(fight.clock, fight.state === "in");
  const { moments, baselines, last } = useFightMoments(fight);
  if (!a || !b) return null;
  const now = last ?? snap(fight);
  const sig = [now["Sig. strikes"]?.[0] ?? 0, now["Sig. strikes"]?.[1] ?? 0] as const;
  const total = sig[0] + sig[1];
  const pct = total ? (sig[0] / total) * 100 : 50;

  const rounds = Array.from({ length: fight.period || 1 }, (_, i) => i + 1).map((r) => {
    const start = baselines[r] ?? {};
    const end = baselines[r + 1] ?? now;
    const s = (i: number) => (end["Sig. strikes"]?.[i] ?? 0) - (start["Sig. strikes"]?.[i] ?? 0);
    return { r, a: Math.max(0, s(0)), b: Math.max(0, s(1)) };
  });

  const face = (src: string) => src
    ? <img loading="lazy" decoding="async" src={src} alt="" className="h-6 w-6 shrink-0 rounded-full border border-border/70 bg-surface-2 object-cover object-top" />
    : <span className="h-6 w-6 shrink-0 rounded-full bg-surface-2" />;

  return (
    <section className="overflow-hidden rounded-md border border-destructive/40 bg-destructive/5">
      <div className="flex items-center gap-2 border-b border-destructive/30 px-2.5 py-1.5">
        <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-destructive">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-destructive" />Live
        </span>
        <span className="font-display text-sm tabular-nums">R{fight.period} · {clock}</span>
        <span className="ml-auto text-[9px] uppercase text-muted-foreground">Updates every few sec</span>
      </div>

      <div className="px-2.5 py-2">
        <div className="flex items-center justify-between text-[10px] font-semibold uppercase text-muted-foreground">
          <span>{a.name.split(" ").slice(-1)[0]}</span><span>Sig. strike share</span><span>{b.name.split(" ").slice(-1)[0]}</span>
        </div>
        <div className="mt-1 flex items-center gap-2">
          <span className="w-6 font-display text-base tabular-nums">{sig[0]}</span>
          <div className="flex h-2.5 flex-1 overflow-hidden rounded-full bg-background">
            <span className="bg-primary transition-all duration-700" style={{ width: `${pct}%` }} />
            <span className="flex-1 bg-muted-foreground/40" />
          </div>
          <span className="w-6 text-right font-display text-base tabular-nums">{sig[1]}</span>
        </div>
        {rounds.length > 0 && Object.keys(baselines).length > 0 && (
          <div className="mt-2 flex gap-1 overflow-x-auto">
            {rounds.map((r) => (
              <div key={r.r} className={`min-w-14 rounded border px-1.5 py-0.5 text-center ${r.r === fight.period ? "border-destructive/50" : "border-border/60"}`}>
                <p className="text-[8px] font-bold uppercase text-muted-foreground">Rd {r.r}</p>
                <p className={`text-[11px] font-semibold tabular-nums ${r.a > r.b ? "text-primary" : ""}`}>{r.a}<span className="text-muted-foreground">–</span><span className={r.b > r.a ? "text-primary" : ""}>{r.b}</span></p>
              </div>
            ))}
          </div>
        )}
      </div>

      <ol aria-label="Live fight moments" className="max-h-72 divide-y divide-border/40 overflow-y-auto border-t border-border/50">
        {moments.length === 0 ? (
          <li className="px-2.5 py-2 text-[11px] text-muted-foreground">Watching the fight — knockdowns, strike flurries, takedowns and submission tries show up here as the stats come in.</li>
        ) : moments.map((m, i) => {
          const f = fight.fighters[m.side];
          return (
            <li key={m.id} className={`flex items-center gap-2 px-2.5 py-1.5 ${i === 0 ? "animate-in fade-in slide-in-from-top-1" : ""} ${m.big ? "bg-destructive/10" : ""}`}>
              {m.kind === "round" ? <span className="h-6 w-6 shrink-0 rounded-full border border-border bg-background text-center text-[10px] font-bold leading-6">R</span> : face(f?.headshot ?? "")}
              <p className={`min-w-0 flex-1 text-[12px] leading-tight ${m.big ? "font-bold" : "font-medium"}`}>
                {m.kind === "kd" && "💥 "}{m.kind === "sub" && "🔒 "}{m.text}
              </p>
              <span className="shrink-0 text-[9px] tabular-nums text-muted-foreground">R{m.round}{m.clock ? ` ${m.clock}` : ""}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
