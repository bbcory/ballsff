/**
 * Shared 1v1 pieces: ladder tier chip, the ladder card, the rating change on a
 * result, and the face-to-face intro shown once when a match starts.
 */
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Ghost, TrendingDown, TrendingUp } from "lucide-react";

import { sfx } from "@/components/games/kit";

export function TierChip({ tier, label, className = "" }: { tier: string; label: string; className?: string }) {
  return (
    <span className={`g-tier ${className}`} data-tier={tier}>
      <i aria-hidden />
      {label}
    </span>
  );
}

export interface LadderCardData {
  rating: number;
  tier: string;
  tierLabel: string;
  nextLabel: string | null;
  toNext: number;
  pct: number;
  seasonName: string;
  daysLeft: number;
  seasonPlayed: number;
  wins: number;
  played: number;
}

/** Your place on the ladder: tier, rating, the road to the next tier, and the season clock. */
export function LadderCard({ ladder, open, record }: { ladder: LadderCardData; open: boolean; record?: string | undefined }) {
  return (
    <section className="g-panel g-felt relative overflow-hidden p-4" data-tier={ladder.tier}>
      <div className="flex items-center gap-3">
        <div className="g-medal" data-tier={ladder.tier} aria-hidden>
          <span>{ladder.tierLabel.charAt(0)}</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] g-dim">1v1 ladder · {ladder.seasonName}</p>
          <p className="g-title text-3xl leading-none g-chrome">{ladder.tierLabel}</p>
          <p className="mt-0.5 text-[12px] g-dim">
            <b className="font-display text-lg tabular-nums text-[color:var(--g-ink)]">{ladder.rating}</b> rating
            {record ? <> · {record}</> : null}
          </p>
        </div>
        <div className="text-right">
          <p className="font-display text-2xl tabular-nums leading-none">{ladder.daysLeft}</p>
          <p className="text-[10px] font-bold uppercase tracking-wider g-dim">{ladder.daysLeft === 1 ? "day left" : "days left"}</p>
        </div>
      </div>
      <div className="mt-3 g-bar"><i style={{ width: `${Math.round(ladder.pct * 100)}%` }} /></div>
      <p className="mt-1.5 text-[11px] g-dim">
        {!open
          ? "Ranked opens at Level 3. Play now matches are friendly until then."
          : ladder.nextLabel
            ? `${ladder.toNext} to ${ladder.nextLabel}. Play now matches count; your tier pays BB Points when the season ends (5 matches needed).`
            : "Top tier. Hold it until the season ends."}
      </p>
    </section>
  );
}

export function LadderDelta({ delta, after, tierLabel, tierUp, half }: { delta: number; after: number; tierLabel: string; tierUp: boolean; half?: boolean }) {
  const up = delta >= 0;
  return (
    <div className="mt-3 inline-flex items-center gap-2 rounded-full g-panel-2 px-3 py-1.5 g-rise">
      {up ? <TrendingUp className="h-4 w-4 g-good" /> : <TrendingDown className="h-4 w-4 g-bad" />}
      <span className={`font-display text-xl tabular-nums ${up ? "g-good" : "g-bad"}`}>{up ? "+" : ""}{delta}</span>
      <span className="text-[12px] g-dim">{after} · {tierUp ? `Up to ${tierLabel}` : tierLabel}{half ? " · half weight" : ""}</span>
    </div>
  );
}

interface Seat { id: string; name: string; tier?: string | undefined; tierLabel?: string | undefined }

/**
 * Face to face before a 1v1: both names and tiers slide in, hold, and clear.
 * Shown once per match per device; skipped for people who turn motion down.
 */
export function MatchIntro({ id, a, b, me, ghost }: { id: string; a: Seat; b: Seat; me: number | null; ghost: boolean }) {
  const key = `bb-vs-seen:${id}`;
  const [show, setShow] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return false;
      return sessionStorage.getItem(key) !== "1";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    if (!show) return;
    try { sessionStorage.setItem(key, "1"); } catch { /* private mode */ }
    sfx("horn");
    const t = setTimeout(() => setShow(false), 2100);
    return () => clearTimeout(t);
  }, [show, key]);
  if (!show || typeof document === "undefined") return null;
  const side = (s: Seat, i: number) => (
    <div className={`g-vs-side ${i === 0 ? "g-vs-left" : "g-vs-right"}`}>
      <div className="g-medal g-medal-lg" data-tier={s.tier ?? "silver"} aria-hidden><span>{s.name.charAt(0).toUpperCase()}</span></div>
      <p className="mt-2 max-w-[38vw] truncate g-title text-2xl">{me === i ? "You" : s.name}</p>
      {s.tier && <TierChip tier={s.tier} label={s.tierLabel ?? ""} className="mt-1" />}
      {ghost && i === 0 && me !== 0 && <p className="mt-1 flex items-center justify-center gap-1 text-[11px] g-dim"><Ghost className="h-3.5 w-3.5" /> posted run</p>}
    </div>
  );
  return createPortal(
    <button type="button" aria-label="Skip intro" onClick={() => setShow(false)} className="games-arcade g-vs">
      {side(a, 0)}
      <span className="g-vs-mark g-title g-chrome">VS</span>
      {side(b, 1)}
    </button>,
    document.body,
  );
}
