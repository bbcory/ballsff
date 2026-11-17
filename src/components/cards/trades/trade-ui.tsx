/**
 * Shared pieces for card trading: people chips, the fairness meter, small card strips,
 * tier warnings, and the global openers for the trade builder and a trade's detail sheet
 * (hosts are mounted once in CardsShell, so any Cards screen can open them).
 */
import { useEffect, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Lock, Scale } from "lucide-react";
import { fairness, type TierShift } from "@/lib/card-trade";
import { FINISH_LABEL } from "@/lib/packs";
import { TIER_LABEL } from "@/lib/cards";
import { CARD_TYPE_LABEL } from "@/lib/card-types";
import type { SetCardView } from "@/lib/packs.server";
import { SetCardArt, specFromSetCard } from "../set-card-art";

export type PersonLite = { userId: string; username: string; name: string };

/* ---------------------------------------------------------------- openers */

export type BuilderOpen = {
  partner?: PersonLite | null;
  give?: string[];
  get?: string[];
  parentId?: string | null;
  listingId?: string | null;
  note?: string;
};

type Listener<T> = (v: T) => void;
function channel<T>() {
  let l: Listener<T> | null = null;
  return {
    emit: (v: T) => l?.(v),
    on: (fn: Listener<T>) => { l = fn; return () => { if (l === fn) l = null; }; },
  };
}
const builderCh = channel<BuilderOpen>();
const detailCh = channel<string>();

/** Open the trade builder from anywhere in Cards. */
export function openTradeBuilder(opts: BuilderOpen = {}) {
  builderCh.emit(opts);
}
/** Open one trade's detail sheet. */
export function openTrade(tradeId: string) {
  detailCh.emit(tradeId);
}
export function useBuilderRequests(): [BuilderOpen | null, (v: BuilderOpen | null) => void] {
  const [v, set] = useState<BuilderOpen | null>(null);
  useEffect(() => builderCh.on((o) => set({ ...o })), []);
  return [v, set];
}
export function useDetailRequests(): [string | null, (v: string | null) => void] {
  const [v, set] = useState<string | null>(null);
  useEffect(() => detailCh.on((id) => set(id)), []);
  return [v, set];
}

/* ------------------------------------------------------------------ bits */

export const handleOf = (p: PersonLite) => (p.username ? `@${p.username}` : p.name);

export function Avatar({ p, size = 32 }: { p: PersonLite; size?: number }) {
  const letter = (p.username || p.name || "?").slice(0, 1).toUpperCase();
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary/60 to-primary/20 font-display text-primary-foreground"
      style={{ width: size, height: size, fontSize: size * 0.45 }}
    >
      {letter}
    </span>
  );
}

export function PersonChip({ p, sub, right }: { p: PersonLite; sub?: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <Avatar p={p} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{handleOf(p)}</p>
        {sub && <p className="truncate text-[11px] text-muted-foreground">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

export function cardLine(c: SetCardView): string {
  const insert = c.cardType && c.cardType !== "base" ? `${CARD_TYPE_LABEL[c.cardType]} · ` : "";
  const serial = c.finish === "black" ? " 1/1" : c.serial && c.printRun ? ` #${c.serial}/${c.printRun}` : "";
  return `${insert}${FINISH_LABEL[c.finish]}${serial}`;
}

/** A tappable card thumbnail with name and finish under it. */
export function MiniCard({ c, width = 92, onClick, selected, badge, dim }: { c: SetCardView; width?: number; onClick?: () => void; selected?: boolean; badge?: ReactNode; dim?: boolean }) {
  const body = (
    <>
      <div className={`relative rounded-[6px] transition ${selected ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : ""} ${dim ? "opacity-40" : ""}`}>
        <SetCardArt spec={specFromSetCard(c)} width={width} interactive={false} />
        {badge && <div className="pointer-events-none absolute inset-x-1 top-1 flex justify-between gap-1">{badge}</div>}
        {c.locked && <span className="absolute bottom-1 right-1 rounded-full bg-background/85 p-1"><Lock className="h-3 w-3 text-primary" /></span>}
      </div>
      <p className="mt-1 truncate text-[11px] font-semibold">{c.name}</p>
      <p className="truncate text-[10px] text-muted-foreground">{cardLine(c)}</p>
    </>
  );
  return onClick ? <button type="button" onClick={onClick} className="block w-full min-w-0 text-left" style={{ maxWidth: width }}>{body}</button> : <div className="min-w-0" style={{ maxWidth: width }}>{body}</div>;
}

export function Pill({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "primary" | "good" | "warn" }) {
  const cls = tone === "primary" ? "bg-primary text-primary-foreground" : tone === "good" ? "bg-success/20 text-success" : tone === "warn" ? "bg-destructive/15 text-destructive" : "bg-background/85 text-foreground";
  return <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ${cls}`}>{children}</span>;
}

/** Horizontal strip of small cards. */
export function CardStrip({ cards, width = 64, empty = "Nothing" }: { cards: SetCardView[]; width?: number; empty?: string }) {
  if (!cards.length) return <p className="py-3 text-center text-[11px] text-muted-foreground">{empty}</p>;
  return (
    <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {cards.map((c) => (
        <div key={c.id} className="shrink-0" style={{ width }}>
          <SetCardArt spec={specFromSetCard(c)} width={width} interactive={false} />
          <p className="mt-0.5 truncate text-[9px] font-semibold">{c.name}</p>
        </div>
      ))}
    </div>
  );
}

/** The fairness meter: where the trade leans for the person looking at it. */
export function FairnessMeter({ give, get, compact = false }: { give: SetCardView[]; get: SetCardView[]; compact?: boolean }) {
  const f = fairness(give, get);
  const pos = 50 + f.lean * 50;
  const tone = f.label === "Even" || f.label === "Close" ? "text-success" : f.label === "Leans" ? "text-primary" : "text-destructive";
  return (
    <div className={compact ? "" : "rounded-3xl bg-gradient-to-b from-surface-2/90 to-surface-1 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.9)] ring-1 ring-inset ring-border/70 p-3"}>
      <div className="flex items-baseline justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-muted-foreground"><Scale className="h-3.5 w-3.5" /> Trade value</p>
        <p className={`text-sm font-bold ${tone}`}>
          {f.label}{f.favors ? <span className="ml-1 text-[11px] font-semibold text-muted-foreground">· {f.favors === "you" ? "you come out ahead" : "they come out ahead"}</span> : null}
        </p>
      </div>
      <div className="relative mt-2 h-2.5 rounded-full bg-gradient-to-r from-destructive/50 via-success/60 to-destructive/50">
        <span className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-foreground shadow transition-all duration-500" style={{ left: `${Math.max(3, Math.min(97, pos))}%` }} />
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] tabular-nums text-muted-foreground">
        <span>You give <b className="text-foreground">{Math.round(f.give).toLocaleString()}</b></span>
        <span>You get <b className="text-foreground">{Math.round(f.get).toLocaleString()}</b></span>
      </div>
      {!compact && <p className="mt-1 text-[10px] text-muted-foreground">Binder Value points. A guide, not a rule — you decide what's fair.</p>}
    </div>
  );
}

/** Player Card tier changes a trade causes for you. */
export function TierWarnings({ shifts }: { shifts: TierShift[] }) {
  if (!shifts.length) return null;
  return (
    <div className="space-y-1.5 rounded-3xl bg-gradient-to-b from-surface-2/90 to-surface-1 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.9)] ring-1 ring-inset ring-border/70 p-3">
      <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Your Player Cards</p>
      {shifts.map((s) => {
        const down = s.xpAfter < s.xpBefore;
        return (
          <p key={`${s.sport}:${s.athleteId}`} className="flex items-center gap-1.5 text-[13px]">
            {down ? <ArrowDown className="h-4 w-4 shrink-0 text-destructive" /> : <ArrowUp className="h-4 w-4 shrink-0 text-success" />}
            <span className="min-w-0 flex-1 truncate"><b>{s.name}</b> {down ? "drops" : "moves up"} {TIER_LABEL[s.from]} → {TIER_LABEL[s.to]}</span>
            <span className="shrink-0 tabular-nums text-[11px] text-muted-foreground">{Math.floor(s.xpBefore).toLocaleString()} → {Math.floor(s.xpAfter).toLocaleString()} XP</span>
          </p>
        );
      })}
    </div>
  );
}

export function SectionTitle({ icon, children, right }: { icon?: ReactNode; children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-2 flex items-center justify-between gap-2">
      <h2 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">{icon}{children}</h2>
      {right}
    </div>
  );
}
